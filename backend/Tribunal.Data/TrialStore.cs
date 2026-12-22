using System.Data;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Tribunal.Core;

namespace Tribunal.Data;

public sealed class TrialStore(IDbContextFactory<TribunalDbContext> contexts) : ITrialStore
{
    public async Task<bool> TryCreateAsync(TrialHeader header, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        db.Trials.Add(new TrialRow
        {
            Id = header.Id,
            CaseId = header.CaseId,
            ChargeSheetVersion = header.ChargeSheetVersion,
            PanelId = header.PanelId,
            PanelName = header.PanelName,
            MaxCostUsd = header.MaxCostUsd,
            Status = TrialStatus.Running,
            StartedAt = header.StartedAt,
            Seats =
            [
                .. header.Seats.Select(seat => new SeatRow
                {
                    TrialId = header.Id,
                    AgentId = seat.AgentId,
                    Provider = seat.Provider,
                    Model = seat.Model,
                    PromptVersion = seat.PromptVersion,
                    PromptSha256 = seat.PromptSha256,
                }),
            ],
        });
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { ConstraintName: TribunalDbContext.OneRunningIndex })
        {
            return false;
        }
    }

    public async Task CallMadeAsync(string trialId, ModelCall call, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        db.ModelCalls.Add(ModelCallRow.From(trialId, call));
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task EventHappenedAsync(string trialId, TrialEvent trialEvent, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        db.Events.Add(ToRow(trialId, trialEvent));
        if (trialEvent.Argument is { } argument) db.Arguments.Add(ArgumentRow.From(trialId, argument));
        if (trialEvent.Ruling is { } ruling) db.Rulings.Add(RulingRow.From(trialId, ruling));
        if (trialEvent.Status is { } status)
        {
            var trial = await db.Trials.SingleAsync(row => row.Id == trialId, cancellationToken);
            trial.Status = status;
            trial.FinishedAt = trial.StartedAt.AddMilliseconds(trialEvent.AtMs);
        }

        await db.SaveChangesAsync(cancellationToken); // one transaction: an answer and its event are stored together or not at all
    }

    public async Task<IReadOnlyList<TrialSummary>> ListAsync(CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        var rows = await db.Trials.AsNoTracking().OrderByDescending(row => row.StartedAt).ThenBy(row => row.Id)
            .Select(row => new
            {
                Trial = row,
                Seats = row.Seats.Select(seat => new { seat.Provider, seat.Model }).ToList(),
                Cost = row.Calls.Sum(call => call.CostUsd),
            })
            .ToListAsync(cancellationToken);
        return
        [
            .. rows.Select(row => new TrialSummary
            {
                Id = row.Trial.Id,
                CaseId = row.Trial.CaseId,
                PanelId = row.Trial.PanelId,
                PanelName = row.Trial.PanelName,
                Status = row.Trial.Status,
                StartedAt = row.Trial.StartedAt,
                FinishedAt = row.Trial.FinishedAt,
                Scripted = row.Seats.Any(seat => seat.Provider == Provider.Scripted),
                Models = [.. row.Seats.Select(seat => seat.Model).Distinct().Order(StringComparer.Ordinal)],
                TotalCostUsd = row.Cost,
            }),
        ];
    }

    public async Task<TrialRecord?> FindAsync(string trialId, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        // One snapshot, so that a running trial cannot change between the queries.
        await using var snapshot = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken);
        var trial = await db.Trials.AsNoTracking().Include(row => row.Seats).Include(row => row.Calls).AsSplitQuery()
            .SingleOrDefaultAsync(row => row.Id == trialId, cancellationToken);
        if (trial is null) return null;

        var seats = trial.Seats.OrderBy(seat => Agents.Order(seat.AgentId))
            .Select(seat => new TrialSeat(seat.AgentId, seat.Provider, seat.Model, seat.PromptVersion, seat.PromptSha256));
        return new TrialRecord(
            new TrialHeader(trial.Id, trial.CaseId, trial.ChargeSheetVersion, trial.PanelId, trial.PanelName, trial.MaxCostUsd, trial.StartedAt, [.. seats]),
            [.. trial.Calls.Select(call => call.ToCall())],
            await EventsAsync(db, trialId, after: 0, cancellationToken));
    }

    public async Task<EventPage?> EventsAfterAsync(string trialId, int seq, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        // The status comes first: once it says "finished", the events read after it are complete.
        var status = await db.Trials.Where(row => row.Id == trialId).Select(row => (TrialStatus?)row.Status).SingleOrDefaultAsync(cancellationToken);
        return status is null
            ? null
            : new EventPage(status == TrialStatus.Running, await EventsAsync(db, trialId, seq, cancellationToken));
    }

    public async Task<int> CountStartedSinceAsync(DateTime since, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        return await db.Trials.CountAsync(row => row.StartedAt >= since, cancellationToken);
    }

    public Task FailAsync(string trialId, string reason, DateTime now, CancellationToken cancellationToken) =>
        FailAsync(row => row.Id == trialId, reason, now, cancellationToken);

    public Task<int> FailRunningAsync(string reason, DateTime now, CancellationToken cancellationToken) =>
        FailAsync(_ => true, reason, now, cancellationToken);

    private async Task<int> FailAsync(Expression<Func<TrialRow, bool>> which, string reason, DateTime now, CancellationToken cancellationToken)
    {
        await using var db = await contexts.CreateDbContextAsync(cancellationToken);
        var trials = await db.Trials.Where(row => row.Status == TrialStatus.Running).Where(which).ToListAsync(cancellationToken);
        foreach (var trial in trials)
        {
            var last = await db.Events.Where(row => row.TrialId == trial.Id).OrderByDescending(row => row.Seq)
                .Select(row => new { row.Seq, row.AtMs }).FirstOrDefaultAsync(cancellationToken);
            var atMs = Math.Max((long)(now - trial.StartedAt).TotalMilliseconds, last?.AtMs ?? 0);
            db.Events.Add(ToRow(trial.Id, new TrialEvent((last?.Seq ?? 0) + 1, atMs, TrialEventType.TrialFinished, null, null, null, reason, null, null, TrialStatus.Failed)));
            trial.Status = TrialStatus.Failed;
            trial.FinishedAt = trial.StartedAt.AddMilliseconds(atMs);
        }

        await db.SaveChangesAsync(cancellationToken);
        return trials.Count;
    }

    private static async Task<IReadOnlyList<TrialEvent>> EventsAsync(TribunalDbContext db, string trialId, int after, CancellationToken cancellationToken)
    {
        var rows = await db.Events.AsNoTracking().Where(row => row.TrialId == trialId && row.Seq > after).OrderBy(row => row.Seq).ToListAsync(cancellationToken);
        if (!rows.Any(row => row.Type == TrialEventType.AgentCompleted)) return [.. rows.Select(row => ToEvent(row, null, null))];

        var arguments = await db.Arguments.AsNoTracking().Where(row => row.TrialId == trialId).ToDictionaryAsync(row => row.AgentId, cancellationToken);
        var rulings = await db.Rulings.AsNoTracking().Where(row => row.TrialId == trialId).ToDictionaryAsync(row => row.AgentId, cancellationToken);
        return
        [
            .. rows.Select(row => row.Type == TrialEventType.AgentCompleted
                ? ToEvent(row, arguments.GetValueOrDefault(row.AgentId!)?.ToArgument(), rulings.GetValueOrDefault(row.AgentId!)?.ToRuling())
                : ToEvent(row, null, null)),
        ];
    }

    private static EventRow ToRow(string trialId, TrialEvent trialEvent) => new()
    {
        TrialId = trialId,
        Seq = trialEvent.Seq,
        AtMs = trialEvent.AtMs,
        Type = trialEvent.Type,
        AgentId = trialEvent.AgentId,
        Round = trialEvent.Round,
        Attempt = trialEvent.Attempt,
        Message = trialEvent.Message,
        Status = trialEvent.Status,
    };

    private static TrialEvent ToEvent(EventRow row, Argument? argument, Ruling? ruling) =>
        new(row.Seq, row.AtMs, row.Type, row.AgentId, row.Round, row.Attempt, row.Message, argument, ruling, row.Status);
}
