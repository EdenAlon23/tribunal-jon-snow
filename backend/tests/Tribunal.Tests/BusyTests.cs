using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

/// <summary>AC-25: a provider that turns a request away because it is busy has not answered.</summary>
public class BusyTests
{
    private const string JudgeB = "judge-b-harm-and-liberty";
    private static readonly int[] GrowingWaits = [5, 10, 20, 40, 60, 60, 60, 60, 60, 60, 60, 60, 45]; // ten minutes in all

    private static ModelCallException Busy(double? retryAfter = null) => new(
        "The provider is busy.",
        usage: new ModelUsage(0, 0, 0, 0m, CostSource.Provider),
        retryAfter: retryAfter is null ? null : TimeSpan.FromSeconds(retryAfter.Value),
        busy: true);

    /// <summary>Waits of up to ten minutes are over at once. The time limit of a call is longer, so it stays real.</summary>
    private static TestClock Clock(bool hold = false) => new(hold: hold, longest: TimeSpan.FromMinutes(10));

    private static Task<Trial> TrialAsync(FakeModel model, TestClock clock, PanelDefinition? panel = null, Notebook? notebook = null, CancellationToken stop = default) =>
        Given.TrialAsync(model, panel, timeout: TimeSpan.FromHours(1), notebook: notebook, clock: clock, stop: stop);

    /// <summary>One agent meets what the script says at each of its calls, everyone else answers at once.</summary>
    private static FakeModel Only(string agentId, Func<int, string> script) => new((request, call) =>
        request.AgentId == agentId ? script(call) : Given.Answer(request.AgentId).ToJsonString());

    private static IEnumerable<int> Seconds(TestClock clock) => clock.Waits.Select(wait => (int)wait.TotalSeconds);

    private static async Task UntilAsync(Func<bool> condition)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        while (!condition()) await Task.Delay(10, limit.Token);
    }

    [Fact]
    public async Task AC25_Refusals_use_up_no_attempt_and_each_is_stored_with_the_attempt_it_was_made_in()
    {
        // Busy four times, prose, busy twice, prose, busy once, and then the third and last attempt is good.
        var model = Only(JudgeB, call => call switch
        {
            5 or 8 => "Prose.",
            10 => Given.Answer(JudgeB).ToJsonString(),
            _ => throw Busy(),
        });
        var (clock, notebook) = (Clock(), new Notebook());
        var trial = await TrialAsync(model, clock, notebook: notebook);

        Assert.Equal(TrialStatus.Completed, trial.Status);
        var calls = trial.Budget.Calls.Where(call => call.AgentId == JudgeB).ToList();
        Assert.Equal([1, 1, 1, 1, 1, 2, 2, 2, 3, 3], calls.Select(call => call.Attempt));
        Assert.Equal((7, 2, 1), (calls.Count(call => call.Outcome == CallOutcome.Error), calls.Count(call => call.Outcome == CallOutcome.Rejected), calls.Count(call => call.Outcome == CallOutcome.Accepted)));
        Assert.Equal(CallOutcome.Accepted, calls[^1].Outcome);
        Assert.Equal(16, notebook.Calls.Select(call => call.Id).Distinct().Count());
        Assert.Equal((16, 9), (trial.Budget.Totals.Calls, trial.Budget.Totals.RejectedCalls));
        Assert.Equal([5, 10, 20, 40, 60, 60, 60], Seconds(clock));

        // What was wrong with the last answer is still said after a refusal in between.
        var requests = model.RequestsFor(JudgeB);
        Assert.Equal(requests[0].User, requests[4].User);
        Assert.Contains("Your last answer was refused", requests[5].User);
        Assert.Equal(requests[5].User, requests[7].User);
    }

    [Fact]
    public async Task AC12_AC25_Each_call_has_its_own_id_and_an_attempt_is_announced_once()
    {
        // Busy twice, prose, busy once, and then the second attempt is good.
        var model = Only("jon-snow", call => call switch
        {
            3 => "Prose.",
            5 => Given.Answer("jon-snow").ToJsonString(),
            _ => throw Busy(),
        });
        var trial = await TrialAsync(model, Clock());

        Assert.Equal(
            ["jon-snow-1", "jon-snow-1-2", "jon-snow-1-3", "jon-snow-2", "jon-snow-2-2"],
            trial.Budget.Calls.Where(call => call.AgentId == "jon-snow").Select(call => call.Id));
        Assert.Equal(
            ["Jon Snow is preparing an argument.", "Jon Snow is preparing an argument again, attempt 2."],
            trial.Events.Where(item => item.AgentId == "jon-snow" && item.Message.Contains("is preparing")).Select(item => item.Message));
    }

    [Fact]
    public async Task AC25_An_advocate_gives_up_after_ten_minutes_of_growing_waits()
    {
        var clock = Clock();
        var trial = await TrialAsync(Only("grey-worm", _ => throw Busy()), clock);

        Assert.Equal(GrowingWaits, Seconds(clock));
        Assert.Equal(600, Seconds(clock).Sum());
        Assert.Equal(14, trial.Budget.Calls.Count(call => call.AgentId == "grey-worm"));
        Assert.Equal(TrialStatus.Failed, trial.Status);
        Assert.Contains("busy", trial.Events.Single(item => item.Type == TrialEventType.AgentFailed).Message);
    }

    [Fact]
    public async Task AC25_A_judge_that_stays_busy_leaves_the_others_standing()
    {
        var trial = await TrialAsync(Only(JudgeB, _ => throw Busy()), Clock());

        Assert.Equal(TrialStatus.Incomplete, trial.Status);
        Assert.Equal([RulingState.Recorded, RulingState.NotRecorded, RulingState.Recorded], trial.Rulings.Select(slot => slot.State));
        Assert.StartsWith("No verdict was recorded for Judge B", trial.Rulings[1].Reason);
        Assert.Contains("busy", trial.Rulings[1].Reason);
    }

    [Theory]
    [InlineData(90d, new[] { 90 })]
    [InlineData(600d, new[] { 600 })]
    [InlineData(601d, new int[0])] // more than there is to wait, so it gives up at once
    [InlineData(30000d, new int[0])] // a daily limit
    [InlineData(5d, new[] { 5 })]
    [InlineData(1d, new[] { 5 })] // the growing wait is longer, so it counts
    [InlineData(0d, new[] { 5 })] // no wait was named
    public async Task AC25_The_wait_the_provider_names_is_kept(double named, int[] waits)
    {
        var clock = Clock();
        var model = Only("jon-snow", call => call == 1 ? throw Busy(named) : Given.Answer("jon-snow").ToJsonString());
        var trial = await TrialAsync(model, clock);

        Assert.Equal(waits, Seconds(clock));
        Assert.Equal(waits.Length + 1, model.RequestsFor("jon-snow").Count);
        Assert.Equal(waits.Length > 0 ? TrialStatus.Completed : TrialStatus.Failed, trial.Status);
    }

    [Theory]
    [InlineData(1d, new[] { 5, 10, 20, 40, 60, 60, 60, 60, 60, 60, 60, 60, 45 }, 14)] // it asks for a flood of requests and does not get one
    [InlineData(45d, new[] { 45, 45, 45, 45, 60, 60, 60, 60, 60, 60, 60 }, 12)] // longer than the growing wait at first, shorter later
    public async Task AC25_The_longer_of_the_named_and_the_growing_wait_counts_each_time(double named, int[] waits, int requests)
    {
        var clock = Clock();
        var model = Only("jon-snow", _ => throw Busy(named));
        var trial = await TrialAsync(model, clock);

        Assert.Equal(requests, model.RequestsFor("jon-snow").Count);
        Assert.Equal(waits, Seconds(clock));
        Assert.Contains("still busy after 10 minutes of waiting", trial.Events.Single(item => item.Type == TrialEventType.AgentFailed).Message);
    }

    [Fact]
    public async Task AC25_A_named_wait_longer_than_what_is_left_ends_it_even_when_an_answer_came_in_between()
    {
        var clock = Clock();
        var model = Only("jon-snow", call => call == 2 ? "Prose." : throw Busy(400));
        await TrialAsync(model, clock);

        Assert.Equal([400], Seconds(clock));
        Assert.Equal(3, model.RequestsFor("jon-snow").Count);
    }

    [Fact]
    public async Task AC25_The_event_says_the_model_is_busy_and_not_that_an_answer_did_not_count()
    {
        var trial = await TrialAsync(Only("jon-snow", call => call == 1 ? throw Busy(30) : Given.Answer("jon-snow").ToJsonString()), Clock());

        var item = Assert.Single(trial.Events, item => item.Message.Contains("busy"));
        Assert.Equal((TrialEventType.AgentStarted, "jon-snow", 1, 1), (item.Type, item.AgentId, item.Round, item.Attempt));
        Assert.Contains("30 seconds", item.Message);
        Assert.DoesNotContain(trial.Events, item => item.Type == TrialEventType.AgentRejected || item.Message.Contains("did not count"));
    }

    [Fact]
    public async Task AC25_Agents_wait_side_by_side_and_stopping_ends_every_wait_at_once()
    {
        var clock = Clock(hold: true);
        var notebook = new Notebook();
        using var stop = new CancellationTokenSource();
        var running = TrialAsync(new FakeModel((_, _) => throw Busy()), clock, notebook: notebook, stop: stop.Token);
        await UntilAsync(() => clock.Waits.Count == 4); // all four at the same time, or the clock would hold the first for ever

        await stop.CancelAsync();
        var trial = await running.WaitAsync(TimeSpan.FromSeconds(5));

        Assert.Equal((TrialStatus.Failed, "The trial was stopped before it was over."), (trial.Status, trial.Failure));
        Assert.Equal([5, 5, 5, 5], Seconds(clock));
        Assert.Equal((4, 4), (trial.Budget.Totals.Calls, notebook.Calls.Count));
        Assert.Equal(trial.Events, notebook.Events);
        Assert.Equal(TrialEventType.TrialFinished, trial.Events[^1].Type);
    }

    [Fact]
    public async Task AC25_One_agent_that_waits_holds_back_no_answer_of_another()
    {
        var clock = Clock(hold: true);
        var notebook = new Notebook();
        using var stop = new CancellationTokenSource();
        var running = TrialAsync(Only(JudgeB, _ => throw Busy()), clock, notebook: notebook, stop: stop.Token);

        await UntilAsync(() => clock.Waits.Count == 1 && notebook.Events.ToArray().Count(item => item.Ruling is not null) == 2);
        Assert.False(running.IsCompleted);

        await stop.CancelAsync();
        var trial = await running.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal([RulingState.Recorded, RulingState.NotRecorded, RulingState.Recorded], trial.Rulings.Select(slot => slot.State));
    }

    [Fact]
    public async Task AC25_AC15_The_ceiling_is_checked_again_after_a_wait()
    {
        // While Grey Worm is turned away, the others spend all there is.
        var model = new FakeModel(async (request, _, token) =>
        {
            await Task.Delay(request.AgentId == "grey-worm" ? 300 : 100, token);
            if (request.AgentId == "grey-worm") throw Busy();
            return new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, new ModelUsage(1, 0, 1, 0.2m, CostSource.Provider));
        });
        var trial = await TrialAsync(model, Clock(), Given.PaidPanel(maxCost: 0.6m));

        Assert.Single(model.RequestsFor("grey-worm"));
        Assert.Contains("cost ceiling", trial.Events.Single(item => item.Type == TrialEventType.AgentFailed).Message);
    }

    [Fact]
    public async Task AC25_Refusals_alone_never_reach_the_ceiling()
    {
        var trial = await TrialAsync(new FakeModel((_, _) => throw Busy()), Clock(), Given.PaidPanel(maxCost: 0.01m));

        Assert.Equal(4 * 14, trial.Budget.Totals.Calls);
        Assert.Equal(0m, trial.TotalCostUsd);
        Assert.DoesNotContain(trial.Events, item => item.Message.Contains("cost ceiling"));
    }
}
