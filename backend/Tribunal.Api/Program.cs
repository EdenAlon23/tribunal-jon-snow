using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Tribunal.Api;
using Tribunal.Core;
using Tribunal.Data;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

var builder = WebApplication.CreateBuilder(args);
var options = builder.Configuration.GetSection("Tribunal").Get<ServerOptions>() ?? new ServerOptions();
var connection = builder.Configuration.GetConnectionString("Tribunal")
    ?? throw new InvalidOperationException("Set ConnectionStrings__Tribunal to a PostgreSQL connection string.");
var docket = CaseLoader.Load(options.ContentRoot ?? CaseLoader.FindRoot(AppContext.BaseDirectory)); // a wrong case stops the server here

var services = builder.Services;
services.AddSingleton(options);
services.AddSingleton(docket);
services.AddSingleton(TimeProvider.System);
services.AddDbContextFactory<TribunalDbContext>(database => database.UseNpgsql(connection));
services.AddSingleton<ITrialStore, TrialStore>();

// No claude-code client here: a panel that needs one is never usable from the server.
services.AddSingleton<IModelClient>(new ScriptedModelClient(TimeSpan.FromMilliseconds(options.ScriptedPauseMs)));
services.AddSingleton<HttpMessageHandler>(new HttpClientHandler()); // a test puts its own provider here
services.AddSingleton<IModelClient>(provider => new OpenRouterModelClient(
    new HttpClient(provider.GetRequiredService<HttpMessageHandler>()) { Timeout = Timeout.InfiniteTimeSpan }, // the engine sets the limit
    builder.Configuration["OPENROUTER_API_KEY"],
    docket.SchemaInPrompt,
    provider.GetRequiredService<TimeProvider>()));

services.AddSingleton(new TrialOptions { CallTimeout = TimeSpan.FromSeconds(options.CallTimeoutSeconds), TrialTimeout = TrialRunner.LongestTrial });
services.AddSingleton<TrialEngine>();
services.AddSingleton<AccessGate>();
services.AddSingleton<TrialSignal>();
services.AddSingleton<TrialRunner>();
services.AddHostedService(provider => provider.GetRequiredService<TrialRunner>());
// The web server waits for open event streams, and those wait for the trial. So the trial has to stop at the same time, not after.
services.Configure<HostOptions>(host => host.ServicesStopConcurrently = true);

services.ConfigureHttpJsonOptions(json => TribunalJson.Apply(json.SerializerOptions));
services.AddProblemDetails();
services.AddCors(cors => cors.AddDefaultPolicy(policy => policy
    .WithOrigins(options.AllowedOrigins)
    .WithMethods("GET", "POST")
    .WithHeaders("Content-Type", "X-Access-Code", "Last-Event-ID")
    .WithExposedHeaders("Location", "Content-Disposition", "Retry-After")));

var app = builder.Build();

await using (var db = await app.Services.GetRequiredService<IDbContextFactory<TribunalDbContext>>().CreateDbContextAsync())
    await db.Database.MigrateAsync();

if (options.TrustedProxies > 0)
{
    var forwarded = new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor, ForwardLimit = options.TrustedProxies };
    forwarded.KnownIPNetworks.Clear(); // the address of a host's proxy is not known in advance
    forwarded.KnownProxies.Clear();
    app.UseForwardedHeaders(forwarded);
}

app.UseExceptionHandler();
app.UseStatusCodePages();
app.Use((context, next) =>
{
    context.Response.Headers.XContentTypeOptions = "nosniff";
    return next(context);
});
app.UseCors();
app.MapTribunal();
app.Run();

public partial class Program;
