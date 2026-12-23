using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

namespace Tribunal.Cli;

/// <summary>Every way this machine can reach a model.</summary>
public static class MachineClients
{
    /// <param name="network">A test puts its own provider here.</param>
    public static IReadOnlyList<IModelClient> For(Docket docket, HttpMessageHandler network, string? openRouterKey) =>
    [
        new ScriptedModelClient(TimeSpan.FromSeconds(1.5)),
        new ClaudeCodeModelClient(),
        new OpenRouterModelClient(new HttpClient(network) { Timeout = Timeout.InfiniteTimeSpan }, openRouterKey, docket.SchemaInPrompt, TimeProvider.System),
    ];
}
