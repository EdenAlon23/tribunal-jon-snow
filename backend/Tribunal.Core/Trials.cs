namespace Tribunal.Core;

public sealed record TrialSeat(string AgentId, Provider Provider, string Model, int PromptVersion, string PromptSha256);

/// <param name="Id">Unique within a trial. An attempt has more than one call when the provider was busy (AC-25).</param>
public sealed record ModelCall(
    string Id,
    string AgentId,
    int Attempt,
    Provider Provider,
    string RequestedModel,
    string? ServedModel,
    DateTime StartedAt,
    long DurationMs,
    long InputTokens,
    long CachedInputTokens,
    long OutputTokens,
    decimal CostUsd,
    CostSource CostSource,
    CallOutcome Outcome,
    string? Detail)
{
    /// <param name="number">The place of the call within its attempt, from 1.</param>
    public static string IdFor(string agentId, int attempt, int number) =>
        number == 1 ? $"{agentId}-{attempt}" : $"{agentId}-{attempt}-{number}";
}

public sealed record TrialEvent(
    int Seq,
    long AtMs,
    TrialEventType Type,
    string? AgentId,
    int? Round,
    int? Attempt,
    string Message,
    Argument? Argument,
    Ruling? Ruling,
    TrialStatus? Status);

/// <summary>What is known about a trial before its first call (AC-11).</summary>
public sealed record TrialHeader(
    string Id,
    string CaseId,
    string ChargeSheetVersion,
    string PanelId,
    string PanelName,
    decimal MaxCostUsd,
    DateTime StartedAt,
    IReadOnlyList<TrialSeat> Seats);

/// <summary>Everything a trial consists of: how it was set up, what it called, what happened.</summary>
public sealed record TrialRecord(TrialHeader Header, IReadOnlyList<ModelCall> Calls, IReadOnlyList<TrialEvent> Events);

public sealed record RulingSlot(string AgentId, RulingState State, Ruling? Ruling, string? Reason);

public sealed record AgentCost(string AgentId, int Calls, long InputTokens, long OutputTokens, decimal CostUsd);

public sealed record BudgetTotals(
    int Calls,
    int RejectedCalls,
    long InputTokens,
    long CachedInputTokens,
    long OutputTokens,
    decimal CostUsd,
    long ModelTimeMs,
    long WallTimeMs);

public sealed record Budget(
    string TrialId,
    string Currency,
    decimal MaxCostUsd,
    IReadOnlyList<ModelCall> Calls,
    IReadOnlyList<AgentCost> ByAgent,
    BudgetTotals Totals);

public record TrialSummary
{
    public required string Id { get; init; }
    public required string CaseId { get; init; }
    public required string PanelId { get; init; }
    public required string PanelName { get; init; }
    public required TrialStatus Status { get; init; }
    public required DateTime StartedAt { get; init; }
    public required DateTime? FinishedAt { get; init; }
    public required bool Scripted { get; init; }
    public required IReadOnlyList<string> Models { get; init; }
    public required decimal TotalCostUsd { get; init; }
}

public sealed record Trial : TrialSummary
{
    public required string ChargeSheetVersion { get; init; }
    public required IReadOnlyList<TrialSeat> Seats { get; init; }
    public required IReadOnlyList<Argument> Arguments { get; init; }
    public required IReadOnlyList<RulingSlot> Rulings { get; init; }
    public required Budget Budget { get; init; }
    public required IReadOnlyList<TrialEvent> Events { get; init; }
    public required string? Failure { get; init; }
}
