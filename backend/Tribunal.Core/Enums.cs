using System.Text.Json.Serialization;

namespace Tribunal.Core;

// The strings here are the exact ones in docs/api-contract.md. They also go into the database.

public enum AgentRole
{
    [JsonStringEnumMemberName("advocate")] Advocate,
    [JsonStringEnumMemberName("judge")] Judge,
}

public enum Side
{
    [JsonStringEnumMemberName("defense")] Defense,
    [JsonStringEnumMemberName("prosecution")] Prosecution,
}

public enum Verdict
{
    [JsonStringEnumMemberName("JUSTIFIED")] Justified,
    [JsonStringEnumMemberName("NOT JUSTIFIED")] NotJustified,
}

public enum Provider
{
    [JsonStringEnumMemberName("openrouter")] OpenRouter,
    [JsonStringEnumMemberName("claude-code")] ClaudeCode,
    [JsonStringEnumMemberName("scripted")] Scripted,
}

public enum TrialStatus
{
    [JsonStringEnumMemberName("running")] Running,
    [JsonStringEnumMemberName("completed")] Completed,
    [JsonStringEnumMemberName("incomplete")] Incomplete,
    [JsonStringEnumMemberName("failed")] Failed,
}

public enum RulingState
{
    [JsonStringEnumMemberName("pending")] Pending,
    [JsonStringEnumMemberName("recorded")] Recorded,
    [JsonStringEnumMemberName("not-recorded")] NotRecorded,
}

public enum CallOutcome
{
    [JsonStringEnumMemberName("accepted")] Accepted,
    [JsonStringEnumMemberName("rejected")] Rejected,
    [JsonStringEnumMemberName("error")] Error,
    [JsonStringEnumMemberName("timeout")] Timeout,
}

public enum CostSource
{
    [JsonStringEnumMemberName("provider")] Provider,
    [JsonStringEnumMemberName("list-price-equivalent")] ListPriceEquivalent,
    [JsonStringEnumMemberName("none")] None,
}

public enum TrialEventType
{
    [JsonStringEnumMemberName("trial.started")] TrialStarted,
    [JsonStringEnumMemberName("round.started")] RoundStarted,
    [JsonStringEnumMemberName("agent.started")] AgentStarted,
    [JsonStringEnumMemberName("agent.rejected")] AgentRejected,
    [JsonStringEnumMemberName("agent.completed")] AgentCompleted,
    [JsonStringEnumMemberName("agent.failed")] AgentFailed,
    [JsonStringEnumMemberName("trial.finished")] TrialFinished,
}
