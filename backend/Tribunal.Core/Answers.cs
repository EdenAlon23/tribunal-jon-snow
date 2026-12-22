namespace Tribunal.Core;

public sealed record Guess(string Claim, IReadOnlyList<string> BasedOn);
public sealed record Objection([property: System.Text.Json.Serialization.JsonPropertyName("objection")] string Text, string Answer);
public sealed record ArgumentPoint(string Title, string Point, IReadOnlyList<string> Facts);
public sealed record Reason([property: System.Text.Json.Serialization.JsonPropertyName("reason")] string Text, IReadOnlyList<string> Facts);

public sealed record Argument(
    string AgentId,
    string Position,
    IReadOnlyList<ArgumentPoint> Arguments,
    Objection StrongestPointAgainst,
    string Doubt,
    IReadOnlyList<Guess> Guesses,
    string Closing);

public sealed record Ruling(
    string AgentId,
    Verdict Verdict,
    string MainPrinciple,
    IReadOnlyList<Reason> Reasons,
    Objection StrongestObjection,
    string Doubt,
    IReadOnlyList<Guess> Guesses);
