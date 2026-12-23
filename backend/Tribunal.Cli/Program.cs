using System.Globalization;
using System.Runtime.InteropServices;
using Tribunal.Cli;
using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

using var stop = new CancellationTokenSource();
void Stop(PosixSignalContext signal)
{
    signal.Cancel = true; // so that running claude processes are ended and the files are written
    stop.Cancel();
}

using var interrupted = PosixSignalRegistration.Create(PosixSignal.SIGINT, Stop);
using var terminated = PosixSignalRegistration.Create(PosixSignal.SIGTERM, Stop);

var seconds = Environment.GetEnvironmentVariable("Tribunal__CallTimeoutSeconds");
var options = seconds is null ? new TrialOptions() : new TrialOptions { CallTimeout = TimeSpan.FromSeconds(double.Parse(seconds, CultureInfo.InvariantCulture)) };
IReadOnlyList<IModelClient> Clients(Docket docket) =>
[
    new ScriptedModelClient(TimeSpan.FromSeconds(1.5)),
    new ClaudeCodeModelClient(),
    new OpenRouterModelClient(new HttpClient { Timeout = Timeout.InfiniteTimeSpan }, Environment.GetEnvironmentVariable("OPENROUTER_API_KEY"), docket.SchemaInPrompt, TimeProvider.System),
];

try
{
    var root = CaseLoader.FindRoot(Directory.GetCurrentDirectory());
    return await new Commands(root, Clients, options, Console.Out, Console.Error).RunAsync(args, stop.Token);
}
catch (CaseRefusedException exception)
{
    Console.Error.WriteLine(exception.Message);
    return 1;
}
