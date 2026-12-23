using Tribunal.Core;

namespace Tribunal.Data;

// One class per table. They stay inside this project: the rest of the program sees the records of Tribunal.Core.

public sealed class TrialRow
{
    public required string Id { get; init; }
    public required string CaseId { get; init; }
    public required string ChargeSheetVersion { get; init; }
    public required string PanelId { get; init; }
    public required string PanelName { get; init; }
    public required decimal MaxCostUsd { get; init; }
    public required TrialStatus Status { get; set; }
    public required DateTime StartedAt { get; init; }
    public DateTime? FinishedAt { get; set; }
    public List<SeatRow> Seats { get; init; } = [];
    public List<ModelCallRow> Calls { get; init; } = [];
}

public sealed class SeatRow
{
    public required string TrialId { get; init; }
    public required string AgentId { get; init; }
    public required Provider Provider { get; init; }
    public required string Model { get; init; }
    public required int PromptVersion { get; init; }
    public required string PromptSha256 { get; init; }
}

public sealed class ArgumentRow
{
    public required string TrialId { get; init; }
    public required string AgentId { get; init; }
    public required string Position { get; init; }
    public required IReadOnlyList<ArgumentPoint> Points { get; init; }
    public required string Objection { get; init; }
    public required string ObjectionAnswer { get; init; }
    public required string Doubt { get; init; }
    public required IReadOnlyList<Guess> Guesses { get; init; }
    public required string Closing { get; init; }

    public static ArgumentRow From(string trialId, Argument argument) => new()
    {
        TrialId = trialId,
        AgentId = argument.AgentId,
        Position = argument.Position,
        Points = argument.Arguments,
        Objection = argument.StrongestPointAgainst.Text,
        ObjectionAnswer = argument.StrongestPointAgainst.Answer,
        Doubt = argument.Doubt,
        Guesses = argument.Guesses,
        Closing = argument.Closing,
    };

    public Argument ToArgument() => new(AgentId, Position, Points, new Objection(Objection, ObjectionAnswer), Doubt, Guesses, Closing);
}

public sealed class RulingRow
{
    public required string TrialId { get; init; }
    public required string AgentId { get; init; }
    public required Verdict Verdict { get; init; }
    public required string MainPrinciple { get; init; }
    public required IReadOnlyList<Reason> Reasons { get; init; }
    public required string Objection { get; init; }
    public required string ObjectionAnswer { get; init; }
    public required string Doubt { get; init; }
    public required IReadOnlyList<Guess> Guesses { get; init; }

    public static RulingRow From(string trialId, Ruling ruling) => new()
    {
        TrialId = trialId,
        AgentId = ruling.AgentId,
        Verdict = ruling.Verdict,
        MainPrinciple = ruling.MainPrinciple,
        Reasons = ruling.Reasons,
        Objection = ruling.StrongestObjection.Text,
        ObjectionAnswer = ruling.StrongestObjection.Answer,
        Doubt = ruling.Doubt,
        Guesses = ruling.Guesses,
    };

    public Ruling ToRuling() => new(AgentId, Verdict, MainPrinciple, Reasons, new Objection(Objection, ObjectionAnswer), Doubt, Guesses);
}

public sealed class ModelCallRow
{
    public required string TrialId { get; init; }
    public required string Id { get; init; }
    public required string AgentId { get; init; }
    public required int Attempt { get; init; }
    public required Provider Provider { get; init; }
    public required string RequestedModel { get; init; }
    public required string? ServedModel { get; init; }
    public required DateTime StartedAt { get; init; }
    public required long DurationMs { get; init; }
    public required long InputTokens { get; init; }
    public required long CachedInputTokens { get; init; }
    public required long OutputTokens { get; init; }
    public required decimal CostUsd { get; init; }
    public required CostSource CostSource { get; init; }
    public required CallOutcome Outcome { get; init; }
    public required string? Detail { get; init; }

    public static ModelCallRow From(string trialId, ModelCall call) => new()
    {
        TrialId = trialId,
        Id = call.Id,
        AgentId = call.AgentId,
        Attempt = call.Attempt,
        Provider = call.Provider,
        RequestedModel = call.RequestedModel,
        ServedModel = call.ServedModel,
        StartedAt = call.StartedAt,
        DurationMs = call.DurationMs,
        InputTokens = call.InputTokens,
        CachedInputTokens = call.CachedInputTokens,
        OutputTokens = call.OutputTokens,
        CostUsd = call.CostUsd,
        CostSource = call.CostSource,
        Outcome = call.Outcome,
        Detail = call.Detail,
    };

    public ModelCall ToCall() => new(
        Id, AgentId, Attempt, Provider, RequestedModel, ServedModel, StartedAt, DurationMs,
        InputTokens, CachedInputTokens, OutputTokens, CostUsd, CostSource, Outcome, Detail);
}

/// <summary>An event. The argument or ruling it brought has its own row and is joined back when read.</summary>
public sealed class EventRow
{
    public required string TrialId { get; init; }
    public required int Seq { get; init; }
    public required long AtMs { get; init; }
    public required TrialEventType Type { get; init; }
    public required string? AgentId { get; init; }
    public required int? Round { get; init; }
    public required int? Attempt { get; init; }
    public required string Message { get; init; }
    public required TrialStatus? Status { get; init; }
}
