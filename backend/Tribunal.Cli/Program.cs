using System.Globalization;
using Tribunal.Cli;
using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, pressed) =>
{
    pressed.Cancel = true; // so that a running claude process is ended too
    stop.Cancel();
};

var seconds = Environment.GetEnvironmentVariable("Tribunal__CallTimeoutSeconds");
var options = seconds is null ? new TrialOptions() : new TrialOptions { CallTimeout = TimeSpan.FromSeconds(double.Parse(seconds, CultureInfo.InvariantCulture)) };
IReadOnlyList<IModelClient> clients =
[
    new ScriptedModelClient(TimeSpan.FromSeconds(1.5)),
    new ClaudeCodeModelClient(),
    new OpenRouterModelClient(new HttpClient { Timeout = Timeout.InfiniteTimeSpan }, Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")),
];

try
{
    var root = CaseLoader.FindRoot(Directory.GetCurrentDirectory());
    return await new Commands(root, clients, options, Console.Out, Console.Error).RunAsync(args, stop.Token);
}
catch (CaseRefusedException exception)
{
    Console.Error.WriteLine(exception.Message);
    return 1;
}
catch (OperationCanceledException)
{
    Console.Error.WriteLine("Stopped. Nothing was written.");
    return 130;
}
