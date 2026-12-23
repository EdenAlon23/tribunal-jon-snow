using System.Security.Cryptography;
using Tribunal.Core;

namespace Tribunal.Services;

public sealed record TrialOptions
{
    public TimeSpan CallTimeout { get; init; } = TimeSpan.FromSeconds(300);

    /// <summary>How long a whole trial may run before it is stopped (AC-27). Null means as long as it takes.</summary>
    public TimeSpan? TrialTimeout { get; init; }

    /// <summary>How long a call that was cut off may take to clean up, such as ending its process.</summary>
    public TimeSpan CleanUpTime { get; init; } = TimeSpan.FromSeconds(5);
}

/// <summary>A trial that has been checked and may start. Only <see cref="TrialEngine.Prepare"/> makes one.</summary>
public sealed class PreparedTrial
{
    internal PreparedTrial(TrialHeader header, CaseFile caseFile) => (Header, Case) = (header, caseFile);

    public TrialHeader Header { get; }
    internal CaseFile Case { get; }
}

/// <summary>Runs the two rounds. It knows no provider, no database and no HTTP.</summary>
public sealed class TrialEngine(IEnumerable<IModelClient> clients, TrialOptions options, TimeProvider time)
{
    public const int MaxAttempts = 3;

    /// <summary>After an error, before the second and the third attempt, when the provider does not say how long.</summary>
    private static readonly TimeSpan[] ErrorWaits = [TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(20)];
    private static readonly TimeSpan LongestWait = TimeSpan.FromSeconds(60);

    private readonly Dictionary<Provider, IModelClient> _clients = clients.ToDictionary(client => client.Provider);

    public bool CanRun(PanelDefinition panel) =>
        panel.Seats.All(seat => _clients.TryGetValue(seat.Provider, out var client) && client.IsReady);

    /// <summary>Checks everything that can be checked before any model is called (AC-14).</summary>
    /// <exception cref="CaseRefusedException">The case or the panel cannot be tried.</exception>
    public PreparedTrial Prepare(CaseFile caseFile, PanelDefinition panel)
    {
        List<string> problems =
        [
            .. CaseValidator.Problems(caseFile.ChargeSheet),
            .. CaseValidator.Problems(caseFile.Agents),
            .. CaseValidator.Problems(panel),
        ];
        if (problems.Count == 0 && !CanRun(panel))
            problems.Add($"This machine lacks what the providers of panel {panel.Id} need.");
        if (problems.Count > 0) throw new CaseRefusedException(problems);

        var now = Now();
        var id = $"{now:yyyyMMdd-HHmmss}-{panel.Id}-{RandomNumberGenerator.GetHexString(4, lowercase: true)}";
        var seats = panel.Seats.Zip(caseFile.Agents, (seat, agent) =>
            new TrialSeat(seat.AgentId, seat.Provider, seat.Model, agent.PromptVersion, agent.PromptSha256));
        return new PreparedTrial(
            new TrialHeader(id, caseFile.ChargeSheet.CaseId, caseFile.ChargeSheet.Version, panel.Id, panel.Name, panel.MaxCostUsd, now, [.. seats]),
            caseFile);
    }

    /// <summary>Runs a trial to its end. Cancelling stops it: it then ends as failed, with everything it did on the record.</summary>
    public Task<TrialRecord> RunAsync(PreparedTrial trial, ITrialJournal journal, CancellationToken cancellationToken) =>
        new Session(this, trial, journal).RunAsync(cancellationToken);

    /// <summary>The time in whole milliseconds, so that a database and a file agree on it.</summary>
    private DateTime Now()
    {
        var now = time.GetUtcNow().UtcDateTime;
        return new DateTime(now.Ticks - (now.Ticks % TimeSpan.TicksPerMillisecond), DateTimeKind.Utc);
    }

    private sealed class Session(TrialEngine engine, PreparedTrial trial, ITrialJournal journal)
    {
        private readonly TrialHeader _header = trial.Header;
        private readonly ChargeSheet _sheet = trial.Case.ChargeSheet;
        private readonly AnswerChecker _checker = new(trial.Case.ChargeSheet);
        private readonly List<ModelCall> _calls = [];
        private readonly List<TrialEvent> _events = [];
        private readonly SemaphoreSlim _record = new(1, 1); // agents work side by side, the record is written one line at a time
        private readonly long _start = engine.Clock.GetTimestamp();

        public async Task<TrialRecord> RunAsync(CancellationToken cancellationToken)
        {
            using var limit = new CancellationTokenSource(engine.Options.TrialTimeout ?? Timeout.InfiniteTimeSpan, engine.Clock);
            using var either = CancellationTokenSource.CreateLinkedTokenSource(limit.Token, cancellationToken);
            try
            {
                return await HoldAsync(either.Token);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                return await FinishAsync(TrialStatus.Failed, "The trial was stopped before it was over.");
            }
            catch (OperationCanceledException) when (limit.IsCancellationRequested)
            {
                return await FinishAsync(TrialStatus.Failed, $"The trial was stopped because it was still running after {BusyWaits.Text(engine.Options.TrialTimeout!.Value)}.");
            }
        }

        // Cancelling cuts short a call or a wait. What has happened is always written down, so no write takes the token.
        private async Task<TrialRecord> HoldAsync(CancellationToken cancellationToken)
        {
            await LogAsync(new(TrialEventType.TrialStarted, "The trial has opened."));

            await LogAsync(new(TrialEventType.RoundStarted, "Round one: the four advocates prepare their arguments, each alone.", Round: 1));
            var arguments = await TogetherAsync(Agents.Advocates, ArgueAsync, cancellationToken);
            if (arguments.Any(argument => argument is null))
            {
                var missing = Agents.Advocates.Where((_, index) => arguments[index] is null).Select(agent => agent.ShortName);
                return await FinishAsync(
                    TrialStatus.Failed,
                    $"The trial ended without judges, who must hear all four advocates. No valid argument came from {string.Join(" and ", missing)}.");
            }

            var four = new FourArguments(arguments!);
            await LogAsync(new(TrialEventType.RoundStarted, "Round two: each judge reads the same four arguments and rules alone.", Round: 2));
            var rulings = await TogetherAsync(Agents.Judges, (judge, token) => RuleAsync(judge, four, token), cancellationToken);

            return rulings.All(ruling => ruling is not null)
                ? await FinishAsync(TrialStatus.Completed, "The trial is over. Every judge has ruled.")
                : await FinishAsync(TrialStatus.Incomplete, "The trial is over, but not every judge gave a valid ruling.");
        }

        private Task<Argument?> ArgueAsync(AgentRoleDefinition agent, CancellationToken cancellationToken) => AskAsync(
            agent,
            round: 1,
            PromptBuilder.Build(new AdvocateBrief(_sheet, Profile(agent))),
            AnswerSchemas.Argument(_sheet),
            reply => _checker.Argument(agent.Id, reply),
            argument => new(TrialEventType.AgentCompleted, $"{agent.ShortName} has made an argument.", Argument: argument),
            cancellationToken);

        private Task<Ruling?> RuleAsync(AgentRoleDefinition agent, FourArguments arguments, CancellationToken cancellationToken) => AskAsync(
            agent,
            round: 2,
            PromptBuilder.Build(new JudgeBrief(_sheet, Profile(agent), arguments)),
            AnswerSchemas.Ruling(_sheet),
            reply => _checker.Ruling(agent.Id, reply),
            ruling => new(TrialEventType.AgentCompleted, $"{agent.ShortName} has ruled.", Ruling: ruling),
            cancellationToken);

        private AgentProfile Profile(AgentRoleDefinition agent) => trial.Case.Agents[Agents.Order(agent.Id)];

        /// <summary>
        /// Asks one agent until it gives a valid answer, three attempts at most. Null when it never did. A provider that is
        /// busy has not answered, so the same attempt goes on after a wait (AC-25).
        /// </summary>
        private async Task<T?> AskAsync<T>(
            AgentRoleDefinition agent,
            int round,
            Prompt prompt,
            string schema,
            Func<string, Checked<T>> check,
            Func<T, Entry> completed,
            CancellationToken cancellationToken) where T : class
        {
            var seat = _header.Seats[Agents.Order(agent.Id)];
            var user = prompt.User;
            var problem = "";
            var lost = round == 1 ? "No argument was recorded" : "No verdict was recorded";
            var waits = new BusyWaits();
            var number = 1; // of the call within its attempt

            for (var attempt = 1; attempt <= MaxAttempts;)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (await CeilingReachedAsync(seat))
                {
                    await LogAsync(new(TrialEventType.AgentFailed, $"{agent.ShortName} was not asked, because the trial reached its cost ceiling.", agent.Id, round, attempt));
                    return null;
                }

                var doing = round == 1 ? "is preparing an argument" : "is reading the four arguments";
                if (number == 1) await LogAsync(new(
                    TrialEventType.AgentStarted, attempt == 1 ? $"{agent.ShortName} {doing}." : $"{agent.ShortName} {doing} again, attempt {attempt}.", agent.Id, round, attempt));

                var request = new ModelRequest(agent.Id, seat.Model, prompt.System, user, schema);
                var (answer, call, failure) = await CallAsync(seat, attempt, number, request, check, cancellationToken);
                await RecordAsync(call);
                if (answer is not null)
                {
                    await LogAsync(completed(answer) with { AgentId = agent.Id, Round = round, Attempt = attempt });
                    return answer;
                }

                cancellationToken.ThrowIfCancellationRequested();
                if (failure is { Busy: true })
                {
                    if (waits.Next(failure.RetryAfter) is not { } wait)
                    {
                        await LogAsync(new(TrialEventType.AgentFailed, $"{lost} for {agent.ShortName}, because {waits.Reason(failure.RetryAfter)}.", agent.Id, round, attempt));
                        return null;
                    }

                    await LogAsync(new(TrialEventType.AgentStarted, $"The model of {agent.ShortName} is busy. It will be asked again in {BusyWaits.Text(wait)}.", agent.Id, round, attempt));
                    await Task.Delay(wait, engine.Clock, cancellationToken);
                    number++;
                    continue;
                }

                problem = call.Detail!;
                await LogAsync(new(TrialEventType.AgentRejected, $"The answer from {agent.ShortName} did not count. {problem}", agent.Id, round, attempt));
                // Only an answer that arrived can have something wrong with it.
                user = call.Outcome == CallOutcome.Rejected ? PromptBuilder.WithProblem(prompt.User, problem) : prompt.User;

                // A provider in trouble needs time. A refused answer does not.
                if (call.Outcome == CallOutcome.Error && attempt < MaxAttempts)
                    await Task.Delay(failure?.RetryAfter is { } asked ? Min(asked, LongestWait) : ErrorWaits[attempt - 1], engine.Clock, cancellationToken);
                attempt++;
                number = 1;
            }

            await LogAsync(new(TrialEventType.AgentFailed, $"{lost} for {agent.ShortName} after {MaxAttempts} attempts. The last problem: {problem}", agent.Id, round, MaxAttempts));
            return null;
        }

        private async Task<(T? Answer, ModelCall Call, ModelCallException? Failure)> CallAsync<T>(
            TrialSeat seat,
            int attempt,
            int number,
            ModelRequest request,
            Func<string, Checked<T>> check,
            CancellationToken cancellationToken) where T : class
        {
            var startedAt = engine.Now();
            var start = engine.Clock.GetTimestamp();

            ModelCall Call(string? servedModel, ModelUsage usage, CallOutcome outcome, string? detail) => new(
                ModelCall.IdFor(seat.AgentId, attempt, number), seat.AgentId, attempt, seat.Provider, seat.Model, servedModel, startedAt,
                (long)engine.Clock.GetElapsedTime(start).TotalMilliseconds,
                usage.InputTokens, usage.CachedInputTokens, usage.OutputTokens, usage.CostUsd, usage.CostSource, outcome, detail);

            using var timeout = new CancellationTokenSource(engine.Options.CallTimeout, engine.Clock);
            using var either = CancellationTokenSource.CreateLinkedTokenSource(timeout.Token, cancellationToken);
            Task<ModelReply>? asking = null;
            try
            {
                // WaitAsync: a client that ignores the token must not be able to hang the trial.
                asking = engine._clients[seat.Provider].AskAsync(request, either.Token);
                var reply = await asking.WaitAsync(either.Token);
                var result = reply.Unusable is null ? check(reply.Text) : new Checked<T>(null, reply.Unusable);
                return result.Answer is null
                    ? (null, Call(reply.ServedModel, reply.Usage, CallOutcome.Rejected, result.Problem), null)
                    : (result.Answer, Call(reply.ServedModel, reply.Usage, CallOutcome.Accepted, reply.Note), null);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested && timeout.IsCancellationRequested)
            {
                var call = Call(null, ModelUsage.None, CallOutcome.Timeout, $"No answer came within {engine.Options.CallTimeout.TotalSeconds:0.###} seconds. What it cost is unknown.");
                await CleanUpAsync(asking);
                return (null, call, null);
            }
            catch (ModelCallException exception)
            {
                return (null, Call(exception.ServedModel, exception.Usage, CallOutcome.Error, exception.Message), exception);
            }
            catch (Exception) when (cancellationToken.IsCancellationRequested)
            {
                var call = Call(null, ModelUsage.None, CallOutcome.Error, "The trial was stopped. What it cost is unknown.");
                await CleanUpAsync(asking);
                return (null, call, null);
            }
            catch (Exception)
            {
                // The text of an unknown exception could hold anything, so it is not recorded.
                return (null, Call(null, ModelUsage.None, CallOutcome.Error, "The call failed before an answer came."), null);
            }
        }

        /// <summary>
        /// Waits a moment for a client that was told to stop. It may still have a process to end, and the program
        /// may be over as soon as the trial is.
        /// </summary>
        private async Task CleanUpAsync(Task? asking)
        {
            if (asking is null) return;
            try
            {
                await asking.WaitAsync(engine.Options.CleanUpTime, engine.Clock);
            }
            catch (Exception)
            {
                // It was cut off, so how it ended says nothing. A client that does not end in time is left behind.
            }
        }

        /// <summary>
        /// AC-15. The scripted stand-in costs nothing, so a ceiling of zero does not stop it. A paid call of unknown cost
        /// counts here as one seat's share of the ceiling. That share is for this check only and is never recorded as a cost.
        /// </summary>
        private async Task<bool> CeilingReachedAsync(TrialSeat seat)
        {
            if (seat.Provider == Provider.Scripted) return false;
            await _record.WaitAsync();
            try
            {
                var known = _calls.Sum(call => call.CostUsd);
                var unknown = _calls.Count(call => call.Provider != Provider.Scripted && call.CostSource == CostSource.None);
                return known + (_header.MaxCostUsd * unknown / _header.Seats.Count) >= _header.MaxCostUsd; // multiplied first, so seven shares make a whole
            }
            finally
            {
                _record.Release();
            }
        }

        private async Task RecordAsync(ModelCall call)
        {
            await _record.WaitAsync();
            try
            {
                _calls.Add(call);
                await journal.CallMadeAsync(_header.Id, call, CancellationToken.None);
            }
            finally
            {
                _record.Release();
            }
        }

        private async Task LogAsync(Entry entry)
        {
            await _record.WaitAsync();
            try
            {
                var trialEvent = new TrialEvent(
                    _events.Count + 1,
                    (long)engine.Clock.GetElapsedTime(_start).TotalMilliseconds,
                    entry.Type, entry.AgentId, entry.Round, entry.Attempt, entry.Message, entry.Argument, entry.Ruling, entry.Status);
                _events.Add(trialEvent);
                await journal.EventHappenedAsync(_header.Id, trialEvent, CancellationToken.None);
            }
            finally
            {
                _record.Release();
            }
        }

        private async Task<TrialRecord> FinishAsync(TrialStatus status, string message)
        {
            await LogAsync(new(TrialEventType.TrialFinished, message, Status: status));
            return new TrialRecord(_header, _calls, _events);
        }

        /// <summary>Runs one round. When the record itself breaks, the other agents are stopped too.</summary>
        private static async Task<T?[]> TogetherAsync<T>(
            IReadOnlyList<AgentRoleDefinition> agents,
            Func<AgentRoleDefinition, CancellationToken, Task<T?>> work,
            CancellationToken cancellationToken) where T : class
        {
            using var stop = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            return await Task.WhenAll(agents.Select(async agent =>
            {
                try
                {
                    return await work(agent, stop.Token);
                }
                catch
                {
                    await stop.CancelAsync();
                    throw;
                }
            }));
        }

        private sealed record Entry(
            TrialEventType Type,
            string Message,
            string? AgentId = null,
            int? Round = null,
            int? Attempt = null,
            Argument? Argument = null,
            Ruling? Ruling = null,
            TrialStatus? Status = null);
    }

    private static TimeSpan Min(TimeSpan one, TimeSpan other) => one < other ? one : other;

    private TimeProvider Clock => time;
    private TrialOptions Options => options;
}
