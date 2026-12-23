namespace Tribunal.Core;

/// <summary>One question to one model. Every request stands alone: there is no conversation to carry over.</summary>
/// <param name="System">The charge sheet, the same text for all seven agents, so a provider can cache it.</param>
/// <param name="User">What this agent alone receives.</param>
/// <param name="AnswerSchema">The JSON schema of the answer, as text.</param>
public sealed record ModelRequest(string AgentId, string Model, string System, string User, string AnswerSchema);

public sealed record ModelUsage(long InputTokens, long CachedInputTokens, long OutputTokens, decimal CostUsd, CostSource CostSource)
{
    public static readonly ModelUsage None = new(0, 0, 0, 0m, CostSource.None);
}

/// <param name="Unusable">Why the provider itself says the answer is not whole, such as a length limit. Null when it is.</param>
/// <param name="Note">Something about the record that a reader should know, kept with an accepted call.</param>
public sealed record ModelReply(string Text, string? ServedModel, ModelUsage Usage, string? Unusable = null, string? Note = null);

/// <summary>The call gave no answer. The message is stored and shown, so it must never hold provider text.</summary>
public sealed class ModelCallException(string message, string? servedModel = null, ModelUsage? usage = null, TimeSpan? retryAfter = null, bool busy = false) : Exception(message)
{
    /// <summary>AC-25: the provider turned the request away because it had no room. The model was never asked.</summary>
    public bool Busy { get; } = busy;

    /// <summary>How long the provider asked to be left alone. Null when it did not say.</summary>
    public TimeSpan? RetryAfter { get; } = retryAfter;
    public string? ServedModel { get; } = servedModel;
    public ModelUsage Usage { get; } = usage ?? ModelUsage.None;
}

/// <summary>The only way to reach a model. The engine does not know which provider answers.</summary>
public interface IModelClient
{
    Provider Provider { get; }

    /// <summary>True when this machine has what the provider needs, such as a key.</summary>
    bool IsReady { get; }

    Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken);
}

/// <summary>Receives a running trial piece by piece, one at a time and in order.</summary>
public interface ITrialJournal
{
    Task CallMadeAsync(string trialId, ModelCall call, CancellationToken cancellationToken);
    Task EventHappenedAsync(string trialId, TrialEvent trialEvent, CancellationToken cancellationToken);
}

/// <summary>When <see cref="Running"/> is false no event will follow these.</summary>
public sealed record EventPage(bool Running, IReadOnlyList<TrialEvent> Events);

public interface ITrialStore : ITrialJournal
{
    /// <summary>Stores a trial that is about to run. False when another one is already running.</summary>
    Task<bool> TryCreateAsync(TrialHeader header, CancellationToken cancellationToken);
    Task<IReadOnlyList<TrialSummary>> ListAsync(CancellationToken cancellationToken);
    Task<TrialRecord?> FindAsync(string trialId, CancellationToken cancellationToken);
    /// <summary>Null when there is no such trial.</summary>
    Task<EventPage?> EventsAfterAsync(string trialId, int seq, CancellationToken cancellationToken);
    Task<int> CountStartedSinceAsync(DateTime since, CancellationToken cancellationToken);

    /// <summary>Ends one trial, when it is still marked as running.</summary>
    Task FailAsync(string trialId, string reason, DateTime now, CancellationToken cancellationToken);

    /// <summary>Ends every trial still marked as running, because nothing is running it any more.</summary>
    Task<int> FailRunningAsync(string reason, DateTime now, CancellationToken cancellationToken);
}

/// <summary>The case, a prompt or a panel is wrong. Raised before any model is called.</summary>
public sealed class CaseRefusedException(IReadOnlyList<string> problems) : Exception(string.Join(" ", problems))
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
