using System.Reflection;
using Tribunal.Core;

namespace Tribunal.Data.ModelClients;

/// <summary>
/// Canned answers, no model, for tests and for trying the site. They are written by hand and pass the same checks.
/// Tokens and cost are zero, because nothing was spent.
/// </summary>
/// <param name="pause">How long the fastest agent seems to think. The others take up to twice as long.</param>
public sealed class ScriptedModelClient(TimeSpan pause) : IModelClient
{
    public Provider Provider => Provider.Scripted;
    public bool IsReady => true;

    public async Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        await Task.Delay(pause * (1 + (Agents.Order(request.AgentId) * 3 % 7 / 6.0)), cancellationToken);

        await using var file = Assembly.GetExecutingAssembly().GetManifestResourceStream($"{request.AgentId}.json")
            ?? throw new ModelCallException("There is no canned answer for this agent.");
        using var reader = new StreamReader(file);
        return new ModelReply(await reader.ReadToEndAsync(cancellationToken), "scripted", ModelUsage.None);
    }
}
