using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>Everything an advocate may know: the case and its own profile.</summary>
public sealed record AdvocateBrief(ChargeSheet ChargeSheet, AgentProfile Profile);

/// <summary>
/// Everything a judge may know: the case, its own profile and the four arguments.
/// There is deliberately no place here for a ruling (AC-03). Do not add one.
/// </summary>
public sealed record JudgeBrief(ChargeSheet ChargeSheet, AgentProfile Profile, FourArguments Arguments);

/// <summary>The four arguments, complete and in the AC-04 order. It cannot be made any other way.</summary>
public sealed class FourArguments
{
    public FourArguments(IEnumerable<Argument> arguments)
    {
        InOrder = [.. arguments.OrderBy(argument => Agents.Order(argument.AgentId))];
        if (!InOrder.Select(argument => argument.AgentId).SequenceEqual(Agents.Advocates.Select(agent => agent.Id)))
            throw new ArgumentException("Judges must hear all four advocates, each once.", nameof(arguments));
    }

    public IReadOnlyList<Argument> InOrder { get; }
}
