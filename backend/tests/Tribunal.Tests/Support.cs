using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

/// <summary>A model that says what the test tells it to, and remembers what it was asked.</summary>
public sealed class FakeModel(Func<ModelRequest, int, CancellationToken, Task<ModelReply>> answer, Provider provider = Provider.OpenRouter) : IModelClient
{
    private readonly ConcurrentQueue<ModelRequest> _requests = new();

    public FakeModel(Func<ModelRequest, int, string> answer, decimal cost = 0.01m)
        : this((request, attempt, _) => Task.FromResult(new ModelReply(answer(request, attempt), "served/" + request.Model, new ModelUsage(100, 40, 20, cost, CostSource.Provider))))
    {
    }

    public Provider Provider => provider;
    public bool IsReady => true;
    public IReadOnlyList<ModelRequest> Requests => [.. _requests];
    public IReadOnlyList<ModelRequest> RequestsFor(string agentId) => [.. _requests.Where(request => request.AgentId == agentId)];

    public Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        _requests.Enqueue(request);
        return answer(request, _requests.Count(item => item.AgentId == request.AgentId), cancellationToken);
    }
}

/// <summary>Keeps what it is told. Like a database, it writes nothing for a caller that has given up.</summary>
public sealed class Notebook : ITrialJournal
{
    public List<ModelCall> Calls { get; } = [];
    public List<TrialEvent> Events { get; } = [];

    public Task CallMadeAsync(string trialId, ModelCall call, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Calls.Add(call);
        return Task.CompletedTask;
    }

    public Task EventHappenedAsync(string trialId, TrialEvent trialEvent, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Events.Add(trialEvent);
        return Task.CompletedTask;
    }
}

public static class Given
{
    public static readonly string Root = CaseLoader.FindRoot(AppContext.BaseDirectory);
    public static readonly Docket Docket = CaseLoader.Load(Root);

    /// <summary>The provider said that the call cost nothing, which is not the same as saying nothing.</summary>
    public static readonly ModelUsage NoCharge = new(1, 0, 1, 0m, CostSource.Provider);

    public static PanelDefinition PaidPanel(decimal maxCost = 1m) => new(
        "test-panel", "Test panel", "For tests.", 2, maxCost,
        [.. Agents.All.Select(agent => new Seat(agent.Id, Provider.OpenRouter, "maker/model"))]);

    /// <summary>A valid answer for a role, with a marker in every text field.</summary>
    public static JsonObject Answer(string agentId, string marker = "text") => Agents.Get(agentId).Role == AgentRole.Judge
        ? JsonNode.Parse($$"""
            {"verdict":"NOT JUSTIFIED","mainPrinciple":"{{marker}}",
             "reasons":[{"reason":"{{marker}}","facts":["F1"]},{"reason":"{{marker}}","facts":["F2","F6"]}],
             "strongestObjection":{"objection":"{{marker}}","answer":"{{marker}}"},
             "doubt":"{{marker}}","guesses":[{"claim":"{{marker}}","basedOn":["F4"]}]}
            """)!.AsObject()
        : JsonNode.Parse($$"""
            {"position":"{{marker}}",
             "arguments":[{"title":"{{marker}}","point":"{{marker}}","facts":["F1"]},{"title":"{{marker}}","point":"{{marker}}","facts":["F2"]},{"title":"{{marker}}","point":"{{marker}}","facts":["F3","F5"]}],
             "strongestPointAgainst":{"objection":"{{marker}}","answer":"{{marker}}"},
             "doubt":"{{marker}}","guesses":[],"closing":"{{marker}}"}
            """)!.AsObject();

    public static string Marker(string agentId) => $"MARKER-{agentId}-MARKER";

    public static async Task<Trial> TrialAsync(IModelClient model, PanelDefinition? panel = null, TimeSpan? timeout = null, Notebook? notebook = null, TimeSpan? cleanUp = null, TimeProvider? clock = null, CancellationToken stop = default)
    {
        var engine = new TrialEngine([model], new TrialOptions { CallTimeout = timeout ?? TimeSpan.FromSeconds(30), CleanUpTime = cleanUp ?? TimeSpan.FromSeconds(5) }, clock ?? TimeProvider.System);
        var record = await engine.RunAsync(engine.Prepare(Docket.Case, panel ?? PaidPanel()), notebook ?? new Notebook(), stop);
        return TrialAssembler.ToTrial(record);
    }

    public static string Json(object value) => JsonSerializer.Serialize(value, TribunalJson.Options);
}
