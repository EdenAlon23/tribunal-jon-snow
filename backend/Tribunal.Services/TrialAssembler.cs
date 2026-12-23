using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>Builds the contract's view of a trial from its record. The API, the files and the recordings all use this.</summary>
public static class TrialAssembler
{
    public static Trial ToTrial(TrialRecord record)
    {
        var (header, _, events) = record;
        var finished = events.LastOrDefault(item => item.Type == TrialEventType.TrialFinished);
        var status = finished?.Status ?? TrialStatus.Running;
        var budget = ToBudget(record);

        return new Trial
        {
            Id = header.Id,
            CaseId = header.CaseId,
            PanelId = header.PanelId,
            PanelName = header.PanelName,
            Status = status,
            StartedAt = header.StartedAt,
            FinishedAt = finished is null ? null : header.StartedAt.AddMilliseconds(finished.AtMs),
            Scripted = header.Seats.Any(seat => seat.Provider == Provider.Scripted),
            Models = [.. header.Seats.Select(seat => seat.Model).Distinct().Order(StringComparer.Ordinal)],
            TotalCostUsd = budget.Totals.CostUsd,
            ChargeSheetVersion = header.ChargeSheetVersion,
            Seats = header.Seats,
            Arguments = [.. events.Where(item => item.Argument is not null).Select(item => item.Argument!).OrderBy(argument => Agents.Order(argument.AgentId))],
            Rulings = [.. Agents.Judges.Select(judge => Slot(judge.Id, events, finished))],
            Budget = budget,
            Events = events,
            Failure = status == TrialStatus.Failed ? finished!.Message : null,
        };
    }

    public static Budget ToBudget(TrialRecord record)
    {
        // Calls run side by side, so sort them: the same trial then always gives the same file.
        var calls = record.Calls
            .OrderBy(call => call.StartedAt).ThenBy(call => Agents.Order(call.AgentId)).ThenBy(call => call.Attempt)
            .ThenBy(call => call.Id.Length).ThenBy(call => call.Id, StringComparer.Ordinal) // the ids of one attempt end in a number
            .ToList();
        var byAgent = Agents.All.Select(agent =>
        {
            var own = calls.Where(call => call.AgentId == agent.Id).ToList();
            return new AgentCost(agent.Id, own.Count, own.Sum(call => call.InputTokens), own.Sum(call => call.OutputTokens), own.Sum(call => call.CostUsd));
        }).ToList();

        var totals = new BudgetTotals(
            calls.Count,
            calls.Count(call => call.Outcome != CallOutcome.Accepted),
            calls.Sum(call => call.InputTokens),
            calls.Sum(call => call.CachedInputTokens),
            calls.Sum(call => call.OutputTokens),
            calls.Sum(call => call.CostUsd),
            calls.Sum(call => call.DurationMs),
            record.Events.Count == 0 ? 0 : record.Events[^1].AtMs);
        return new Budget(record.Header.Id, "USD", record.Header.MaxCostUsd, calls, byAgent, totals);
    }

    private static RulingSlot Slot(string judgeId, IReadOnlyList<TrialEvent> events, TrialEvent? finished)
    {
        var last = events.LastOrDefault(item => item.AgentId == judgeId
            && item.Type is TrialEventType.AgentCompleted or TrialEventType.AgentFailed);
        if (last?.Ruling is { } ruling) return new(judgeId, RulingState.Recorded, ruling, null);
        if (last is not null) return new(judgeId, RulingState.NotRecorded, null, last.Message);
        return finished is null
            ? new(judgeId, RulingState.Pending, null, null)
            : new(judgeId, RulingState.NotRecorded, null, "The trial ended before this judge could rule.");
    }
}
