namespace Tribunal.Core;

/// <summary>One of the seven fixed roles. The prompt files carry the profile, this carries the order.</summary>
public sealed record AgentRoleDefinition(string Id, AgentRole Role, Side? Side, string ShortName);

public static class Agents
{
    /// <summary>AC-04: the order in which every judge reads the arguments. The sides alternate.</summary>
    public static readonly IReadOnlyList<AgentRoleDefinition> Advocates =
    [
        new("jon-snow", AgentRole.Advocate, Side.Defense, "Jon Snow"),
        new("daenerys-targaryen", AgentRole.Advocate, Side.Prosecution, "Daenerys Targaryen"),
        new("tyrion-lannister", AgentRole.Advocate, Side.Defense, "Tyrion Lannister"),
        new("grey-worm", AgentRole.Advocate, Side.Prosecution, "Grey Worm"),
    ];

    public static readonly IReadOnlyList<AgentRoleDefinition> Judges =
    [
        new("judge-a-duty-and-right", AgentRole.Judge, null, "Judge A"),
        new("judge-b-harm-and-liberty", AgentRole.Judge, null, "Judge B"),
        new("judge-c-power-and-responsibility", AgentRole.Judge, null, "Judge C"),
    ];

    public static readonly IReadOnlyList<AgentRoleDefinition> All = [.. Advocates, .. Judges];

    public static AgentRoleDefinition Get(string id) => All.Single(agent => agent.Id == id);

    public static int Order(string id) => All.TakeWhile(agent => agent.Id != id).Count();
}
