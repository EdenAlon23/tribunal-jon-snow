namespace Tribunal.Core;

public sealed record Fact(string Id, string Text);
public sealed record OpenQuestion(string Id, string Topic, string Text);
public sealed record EvidenceRule(string Id, string Text);

/// <summary>The case as data. Verdicts stay plain strings so a wrong one can be read and refused.</summary>
public sealed record ChargeSheet(
    string CaseId,
    string Version,
    string Title,
    string Source,
    string Defendant,
    string Deceased,
    string Act,
    string Question,
    IReadOnlyList<string> AllowedVerdicts,
    string JudgmentType,
    IReadOnlyList<Fact> Facts,
    IReadOnlyList<OpenQuestion> OpenQuestions,
    IReadOnlyList<EvidenceRule> EvidenceRules,
    string NoteToJudges,
    string NotAllowed);

public sealed record AgentProfile(
    string Id,
    AgentRole Role,
    Side? Side,
    string Name,
    string Tagline,
    int PromptVersion,
    string PromptSha256,
    string PromptText);

public sealed record CaseFile(ChargeSheet ChargeSheet, IReadOnlyList<AgentProfile> Agents);

public sealed record Seat(string AgentId, Provider Provider, string Model);

/// <summary>A panel as its file in config/panels holds it.</summary>
public sealed record PanelDefinition(
    string Id,
    string Name,
    string Description,
    int Stage,
    decimal MaxCostUsd,
    IReadOnlyList<Seat> Seats)
{
    private const string FreeEnding = ":free"; // how OpenRouter marks the variant of a model that is never charged

    /// <summary>AC-16: whether starting this panel needs the access code. Worked out from the seats, so a file cannot set it. Any doubt closes the panel.</summary>
    public bool NeedsCode => Seats is not { Count: > 0 } || !Seats.All(IsFree);

    private static bool IsFree(Seat? seat) =>
        seat is { Provider: Provider.OpenRouter, Model: { } model }
        && model.Length > FreeEnding.Length
        && model.EndsWith(FreeEnding, StringComparison.Ordinal);
}

/// <summary>A panel as the contract shows it.</summary>
public sealed record Panel(
    string Id,
    string Name,
    string Description,
    int Stage,
    decimal MaxCostUsd,
    IReadOnlyList<Seat> Seats,
    bool Usable,
    bool NeedsCode)
{
    public static Panel From(PanelDefinition panel, bool usable) =>
        new(panel.Id, panel.Name, panel.Description, panel.Stage, panel.MaxCostUsd, panel.Seats, usable, panel.NeedsCode);
}
