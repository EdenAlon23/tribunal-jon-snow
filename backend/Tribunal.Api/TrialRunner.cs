using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Api;

public enum StartOutcome
{
    Started,
    AlreadyRunning,
    DailyLimitReached,
}

public sealed record StartResult(StartOutcome Outcome, string? TrialId = null);

/// <summary>Wakes everyone who waits for the next event. One signal is enough, because one trial runs at a time.</summary>
public sealed class TrialSignal
{
    private TaskCompletionSource _next = New();

    /// <summary>Take this before reading the store: an event that arrives in between then still wakes the reader.</summary>
    public Task Next => Volatile.Read(ref _next).Task;

    public void Raise() => Interlocked.Exchange(ref _next, New()).SetResult();

    private static TaskCompletionSource New() => new(TaskCreationOptions.RunContinuationsAsynchronously);
}

/// <summary>Runs trials in the background, one at a time (AC-17). The server is meant to run as a single instance.</summary>
public sealed class TrialRunner(
    TrialEngine engine,
    ITrialStore store,
    TrialSignal signal,
    ServerOptions options,
    TimeProvider time,
    ILogger<TrialRunner> log) : IHostedService
{
    private readonly SemaphoreSlim _starting = new(1, 1);
    private readonly CancellationTokenSource _stopping = new();
    private Task _current = Task.CompletedTask;

    /// <summary>Before the first request: whatever was running when the last process ended is over.</summary>
    public Task StartAsync(CancellationToken cancellationToken) =>
        store.FailRunningAsync("The server restarted while this trial was running.", time.GetUtcNow().UtcDateTime, cancellationToken);

    /// <summary>Ends the trial, so that whoever is watching hears of it and the server can close their connection.</summary>
    public async Task StopAsync(CancellationToken cancellationToken)
    {
        await _stopping.CancelAsync();
        try
        {
            await _current.WaitAsync(cancellationToken);
        }
        catch (OperationCanceledException)
        {
            log.LogWarning("The trial did not end in time. The next start will mark it as failed.");
        }
    }

    public async Task<StartResult> TryStartAsync(CaseFile caseFile, PanelDefinition panel, CancellationToken cancellationToken)
    {
        await _starting.WaitAsync(cancellationToken);
        try
        {
            var prepared = engine.Prepare(caseFile, panel);
            var today = prepared.Header.StartedAt.Date;
            if (await store.CountStartedSinceAsync(today, cancellationToken) >= options.DailyLimit)
                return new(_current.IsCompleted ? StartOutcome.DailyLimitReached : StartOutcome.AlreadyRunning);

            // From here on the caller may hang up without leaving a trial half started.
            var created = await store.TryCreateAsync(prepared.Header, CancellationToken.None);
            if (!created && _current.IsCompleted)
            {
                // Nothing runs here, so the row is a leftover of a trial whose end could not be stored.
                await store.FailRunningAsync("The trial stopped because of a problem on the server.", time.GetUtcNow().UtcDateTime, CancellationToken.None);
                created = await store.TryCreateAsync(prepared.Header, CancellationToken.None);
            }
            if (!created) return new(StartOutcome.AlreadyRunning);

            _current = Task.Run(() => RunAsync(prepared), CancellationToken.None);
            return new(StartOutcome.Started, prepared.Header.Id);
        }
        finally
        {
            _starting.Release();
        }
    }

    private async Task RunAsync(PreparedTrial prepared)
    {
        try
        {
            await engine.RunAsync(prepared, new SignallingJournal(store, signal), _stopping.Token);
        }
        catch (Exception exception)
        {
            log.LogError(exception, "Trial {TrialId} broke off", prepared.Header.Id);
            try
            {
                await store.FailRunningAsync("The trial stopped because of a problem on the server.", time.GetUtcNow().UtcDateTime, CancellationToken.None);
            }
            catch (Exception second)
            {
                log.LogError(second, "The end of trial {TrialId} could not be stored", prepared.Header.Id);
            }

            signal.Raise();
        }
    }

    private sealed class SignallingJournal(ITrialStore store, TrialSignal signal) : ITrialJournal
    {
        public Task CallMadeAsync(string trialId, ModelCall call, CancellationToken cancellationToken) =>
            store.CallMadeAsync(trialId, call, cancellationToken);

        public async Task EventHappenedAsync(string trialId, TrialEvent trialEvent, CancellationToken cancellationToken)
        {
            await store.EventHappenedAsync(trialId, trialEvent, cancellationToken);
            signal.Raise();
        }
    }
}
