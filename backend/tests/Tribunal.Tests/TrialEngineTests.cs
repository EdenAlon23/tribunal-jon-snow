using System.Reflection;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

public class TrialEngineTests
{
    private const string Prose = "I would rather explain this in my own words.";

    private static FakeModel Marked() => new((request, _) => Given.Answer(request.AgentId, Given.Marker(request.AgentId)).ToJsonString());

    [Fact]
    public async Task AC01_Four_advocates_get_one_call_each_with_the_same_charge_sheet_and_only_their_own_profile()
    {
        var model = Marked();
        await Given.TrialAsync(model);

        var profiles = Given.Docket.Case.Agents;
        foreach (var advocate in Agents.Advocates)
        {
            var request = Assert.Single(model.RequestsFor(advocate.Id));
            Assert.Equal(PromptBuilder.Text(Given.Docket.Case.ChargeSheet), request.System);
            foreach (var profile in profiles)
                Assert.Equal(profile.Id == advocate.Id, (request.System + request.User).Contains(profile.PromptText));
        }
    }

    [Fact]
    public void AC01_The_charge_sheet_text_leaves_nothing_out()
    {
        var sheet = Given.Docket.Case.ChargeSheet;
        var text = PromptBuilder.Text(sheet);

        Assert.All(
            new[] { sheet.CaseId, sheet.Title, sheet.Source, sheet.Defendant, sheet.Deceased, sheet.Act, sheet.Question, sheet.JudgmentType, sheet.NoteToJudges, sheet.NotAllowed }
                .Concat(sheet.AllowedVerdicts)
                .Concat(sheet.Facts.Select(fact => $"{fact.Id}: {fact.Text}"))
                .Concat(sheet.OpenQuestions.Select(question => question.Text))
                .Concat(sheet.EvidenceRules.Select(rule => rule.Text)),
            part => Assert.Contains(part, text));
    }

    [Fact]
    public async Task AC02_Judges_start_only_after_all_four_arguments_are_valid()
    {
        // The last advocate is slow and needs two attempts.
        var model = new FakeModel(async (request, attempt, token) =>
        {
            if (request.AgentId == "grey-worm") await Task.Delay(50, token);
            var text = request.AgentId == "grey-worm" && attempt == 1 ? Prose : Given.Answer(request.AgentId).ToJsonString();
            return new ModelReply(text, null, Given.NoCharge);
        });
        var notebook = new Notebook();
        await Given.TrialAsync(model, notebook: notebook);

        var lastArgument = notebook.Events.FindLastIndex(item => item.Argument is not null);
        var firstJudge = notebook.Events.FindIndex(item => item.Type == TrialEventType.AgentStarted && item.Round == 2);
        Assert.Equal(4, notebook.Events.Count(item => item.Argument is not null));
        Assert.True(lastArgument < firstJudge);
    }

    [Fact]
    public async Task AC02_Each_judge_gets_the_charge_sheet_four_arguments_and_the_verdict_format()
    {
        var model = Marked();
        await Given.TrialAsync(model);

        foreach (var judge in Agents.Judges)
        {
            var request = Assert.Single(model.RequestsFor(judge.Id));
            Assert.Equal(PromptBuilder.Text(Given.Docket.Case.ChargeSheet), request.System);
            Assert.All(Agents.Advocates, advocate => Assert.Contains(Given.Marker(advocate.Id), request.User));
            Assert.Contains("`JUSTIFIED` or `NOT JUSTIFIED`", request.User);
            Assert.Contains("\"enum\":[\"JUSTIFIED\",\"NOT JUSTIFIED\"]", request.AnswerSchema);
        }
    }

    [Fact]
    public async Task AC03_No_agent_sees_what_it_must_not_even_on_a_retry()
    {
        // Every agent plants its marker in a refused answer first and in a valid one after.
        var model = new FakeModel((request, attempt) => attempt == 1
            ? $"REFUSED {Given.Marker(request.AgentId)}"
            : Given.Answer(request.AgentId, Given.Marker(request.AgentId)).ToJsonString());
        await Given.TrialAsync(model);

        Assert.Equal(14, model.Requests.Count);
        foreach (var request in model.Requests)
        {
            var isJudge = Agents.Get(request.AgentId).Role == AgentRole.Judge;
            var everything = request.System + request.User + request.AnswerSchema;
            Assert.DoesNotContain("REFUSED", everything);
            foreach (var other in Agents.All)
                Assert.Equal(isJudge && other.Role == AgentRole.Advocate, everything.Contains(Given.Marker(other.Id)));
        }
    }

    [Fact]
    public void AC03_The_type_a_judge_prompt_is_built_from_has_no_place_for_a_ruling()
    {
        var seen = new HashSet<Type>();
        void Visit(Type type)
        {
            foreach (var argument in type.GetGenericArguments()) Visit(argument);
            if (type.Namespace?.StartsWith("Tribunal", StringComparison.Ordinal) != true || !seen.Add(type)) return;
            foreach (var property in type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)) Visit(property.PropertyType);
        }

        Visit(typeof(JudgeBrief));

        Assert.Contains(typeof(Argument), seen);
        Assert.DoesNotContain(seen, type => type == typeof(Ruling) || type == typeof(Verdict) || type == typeof(RulingSlot) || type == typeof(Trial) || type == typeof(TrialEvent));
    }

    [Fact]
    public async Task AC04_All_judges_get_identical_arguments_in_the_fixed_order()
    {
        // Advocates finish in the opposite order on purpose.
        var model = new FakeModel(async (request, _, token) =>
        {
            if (Agents.Get(request.AgentId).Role == AgentRole.Advocate) await Task.Delay(20 * (4 - Agents.Order(request.AgentId)), token);
            return new ModelReply(Given.Answer(request.AgentId, Given.Marker(request.AgentId)).ToJsonString(), null, Given.NoCharge);
        });
        await Given.TrialAsync(model);

        var texts = Agents.Judges.Select(judge =>
        {
            var user = Assert.Single(model.RequestsFor(judge.Id)).User;
            return user[..user.IndexOf($"# {Given.Docket.Case.Agents[Agents.Order(judge.Id)].Name}", StringComparison.Ordinal)];
        }).ToList();
        Assert.Single(texts.Distinct());

        string[] order = ["jon-snow", "daenerys-targaryen", "tyrion-lannister", "grey-worm"];
        var places = order.Select(id => texts[0].IndexOf(Given.Marker(id), StringComparison.Ordinal)).ToList();
        Assert.All(places, place => Assert.True(place >= 0));
        Assert.Equal(places.Order(), places);
    }

    public static TheoryData<string, string> BadReplies() => new()
    {
        { "prose", Prose },
        { "fenced JSON", $"```json\n{Given.Answer("jon-snow").ToJsonString()}\n```" },
        { "invalid JSON", "{\"position\": " },
        { "empty", "  " },
    };

    [Theory]
    [MemberData(nameof(BadReplies))]
    public async Task AC09_A_bad_reply_is_refused_and_asked_again_from_scratch(string name, string bad)
    {
        var model = new FakeModel((request, attempt) =>
            request.AgentId == "jon-snow" && attempt < 3 ? bad : Given.Answer(request.AgentId).ToJsonString());
        var trial = await Given.TrialAsync(model);

        Assert.True(trial.Status == TrialStatus.Completed, name);
        var calls = trial.Budget.Calls.Where(call => call.AgentId == "jon-snow").ToList();
        Assert.Equal([1, 2, 3], calls.Select(call => call.Attempt));
        Assert.Equal([CallOutcome.Rejected, CallOutcome.Rejected, CallOutcome.Accepted], calls.Select(call => call.Outcome));
        Assert.All(calls, call => Assert.Equal(0.01m, call.CostUsd));
        Assert.All(calls.Take(2), call => Assert.NotNull(call.Detail));

        var requests = model.RequestsFor("jon-snow");
        Assert.StartsWith(requests[0].User, requests[1].User);
        Assert.Equal(requests[1].User, requests[2].User); // one line about the last answer, not a growing list
        Assert.Contains(calls[0].Detail!, requests[1].User);
    }

    [Fact]
    public async Task AC09_A_cut_off_reply_is_refused_even_when_it_reads_well()
    {
        var model = new FakeModel((request, attempt, _) => Task.FromResult(new ModelReply(
            Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge,
            Unusable: request.AgentId == "grey-worm" && attempt == 1 ? "The reply was cut off." : null)));
        var trial = await Given.TrialAsync(model);

        var first = trial.Budget.Calls.First(call => call.AgentId == "grey-worm");
        Assert.Equal((CallOutcome.Rejected, "The reply was cut off."), (first.Outcome, first.Detail));
        Assert.Equal(TrialStatus.Completed, trial.Status);
    }

    [Fact]
    public async Task AC09_A_call_that_hangs_times_out_and_is_retried_even_when_the_client_ignores_the_token()
    {
        var model = new FakeModel((request, attempt, _) => request.AgentId == "judge-b-harm-and-liberty" && attempt == 1
            ? new TaskCompletionSource<ModelReply>().Task
            : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge)));
        var trial = await Given.TrialAsync(model, timeout: TimeSpan.FromMilliseconds(300), cleanUp: TimeSpan.FromMilliseconds(50));

        Assert.Equal(TrialStatus.Completed, trial.Status);
        Assert.Equal([CallOutcome.Timeout, CallOutcome.Accepted], trial.Budget.Calls.Where(call => call.AgentId == "judge-b-harm-and-liberty").Select(call => call.Outcome));
    }

    [Fact]
    public void AC09_A_call_may_take_300_seconds_unless_someone_says_otherwise() =>
        Assert.Equal(TimeSpan.FromSeconds(300), new TrialOptions().CallTimeout);

    [Fact]
    public async Task AC10_An_advocate_that_fails_three_times_ends_the_trial_before_any_judge()
    {
        var model = new FakeModel((request, _) => request.AgentId == "tyrion-lannister" ? Prose : Given.Answer(request.AgentId).ToJsonString());
        var trial = await Given.TrialAsync(model);

        Assert.Equal(TrialStatus.Failed, trial.Status);
        Assert.Contains("Tyrion Lannister", trial.Failure);
        Assert.Equal(3, model.RequestsFor("tyrion-lannister").Count);
        Assert.All(Agents.Judges, judge => Assert.Empty(model.RequestsFor(judge.Id)));
        Assert.All(trial.Rulings, slot => Assert.Equal(RulingState.NotRecorded, slot.State));
        Assert.DoesNotContain(Prose, Given.Json(trial));
    }

    [Fact]
    public async Task AC10_A_judge_that_fails_three_times_leaves_the_others_standing()
    {
        var hedge = Given.Answer("judge-b-harm-and-liberty", "HEDGED");
        hedge["verdict"] = "JUSTIFIED, but";
        var model = new FakeModel((request, _) => request.AgentId == "judge-b-harm-and-liberty" ? hedge.ToJsonString() : Given.Answer(request.AgentId).ToJsonString());
        var trial = await Given.TrialAsync(model);

        Assert.Equal(TrialStatus.Incomplete, trial.Status);
        Assert.Null(trial.Failure);
        Assert.Equal([RulingState.Recorded, RulingState.NotRecorded, RulingState.Recorded], trial.Rulings.Select(slot => slot.State));
        Assert.Null(trial.Rulings[1].Ruling);
        Assert.DoesNotContain("HEDGED", Given.Json(trial));

        var protocol = ProtocolWriter.Write(Given.Docket.Case.ChargeSheet, trial);
        var verdicts = protocol.Split('\n').Single(line => line.StartsWith("| **Verdict** |", StringComparison.Ordinal)).Split(" | ");
        Assert.Contains("NOT JUSTIFIED", verdicts[1]);
        Assert.Contains("No verdict was recorded", verdicts[2]);
        Assert.Contains("NOT JUSTIFIED", verdicts[3]);
    }

    [Fact]
    public async Task AC11_The_trial_records_the_charge_sheet_version_the_panel_and_every_prompt()
    {
        var trial = await Given.TrialAsync(Marked());

        Assert.Equal(("1.0", "test-panel"), (trial.ChargeSheetVersion, trial.PanelId));
        Assert.Equal(7, trial.Seats.Count);
        foreach (var (seat, agent) in trial.Seats.Zip(Given.Docket.Case.Agents))
        {
            Assert.Equal((agent.Id, LatestVersion(agent)), (seat.AgentId, seat.PromptVersion));
            var hash = System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(agent.PromptText));
            Assert.Equal(Convert.ToHexString(hash), seat.PromptSha256, ignoreCase: true);
        }
    }

    /// <summary>Read from the names of the files, so that a new prompt version does not break this test.</summary>
    private static int LatestVersion(AgentProfile agent) => Directory
        .GetFiles(Path.Combine(Given.Root, "prompts", agent.Role == AgentRole.Judge ? "judges" : "advocates", agent.Id), "v*.md")
        .Max(file => int.Parse(Path.GetFileNameWithoutExtension(file)[1..]));

    [Fact]
    public async Task AC12_Every_call_is_recorded_failed_ones_included()
    {
        var model = new FakeModel((request, attempt, _) => request.AgentId == "jon-snow" && attempt == 1
            ? throw new ModelCallException("The provider answered 500.", "served/other", new ModelUsage(7, 0, 1, 0.002m, CostSource.Provider))
            : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), "served/other", new ModelUsage(100, 40, 20, 0.01m, CostSource.Provider))));
        var notebook = new Notebook();
        var trial = await Given.TrialAsync(model, notebook: notebook, clock: new TestClock());

        Assert.Equal(8, notebook.Calls.Count);
        Assert.Equal(8, trial.Budget.Calls.Count);
        var failed = trial.Budget.Calls.Single(call => call.Outcome == CallOutcome.Error);
        Assert.Equal(("maker/model", "served/other", 7L, 1L, 0.002m), (failed.RequestedModel, failed.ServedModel, failed.InputTokens, failed.OutputTokens, failed.CostUsd));
        Assert.All(trial.Budget.Calls, call => Assert.True(call.DurationMs >= 0));
        Assert.Equal(8, trial.Budget.Calls.Select(call => call.Id).Distinct().Count());
    }

    [Fact]
    public async Task AC12_An_unknown_error_is_recorded_without_its_text()
    {
        var model = new FakeModel((request, attempt, _) => request.AgentId == "jon-snow" && attempt == 1
            ? throw new InvalidOperationException("sk-secret-in-a-message")
            : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge)));
        var trial = await Given.TrialAsync(model, clock: new TestClock());

        Assert.Equal(TrialStatus.Completed, trial.Status);
        Assert.DoesNotContain("sk-secret", Given.Json(trial));
    }

    [Fact]
    public async Task AC13_Totals_equal_the_sum_of_the_calls()
    {
        var model = new FakeModel((request, attempt) => request.AgentId == "grey-worm" && attempt == 1 ? Prose : Given.Answer(request.AgentId).ToJsonString(), 0.0123m);
        var budget = (await Given.TrialAsync(model)).Budget;

        Assert.Equal((8, 1), (budget.Totals.Calls, budget.Totals.RejectedCalls));
        Assert.Equal((800L, 320L, 160L), (budget.Totals.InputTokens, budget.Totals.CachedInputTokens, budget.Totals.OutputTokens));
        Assert.Equal(0.0984m, budget.Totals.CostUsd);
        Assert.Equal(0.0984m, budget.ByAgent.Sum(agent => agent.CostUsd));
        Assert.Equal(budget.Calls.Sum(call => call.DurationMs), budget.Totals.ModelTimeMs);
        Assert.Equal(2, budget.ByAgent.Single(agent => agent.AgentId == "grey-worm").Calls);
    }

    [Fact]
    public async Task AC15_The_ceiling_stops_the_next_call_and_fails_a_trial_without_four_arguments()
    {
        // Three advocates cost 0.4 together before the fourth, who waits and then needs a second attempt.
        var model = new FakeModel(async (request, attempt, token) =>
        {
            if (request.AgentId == "grey-worm") await Task.Delay(100, token);
            return new ModelReply(request.AgentId == "grey-worm" ? Prose : Given.Answer(request.AgentId).ToJsonString(), null, new ModelUsage(1, 0, 1, 0.1m, CostSource.Provider));
        });
        var trial = await Given.TrialAsync(model, Given.PaidPanel(maxCost: 0.4m));

        Assert.Equal(TrialStatus.Failed, trial.Status);
        Assert.Equal(4, model.Requests.Count);
        Assert.Contains(trial.Events, item => item.Type == TrialEventType.AgentFailed && item.Message.Contains("cost ceiling"));
    }

    [Fact]
    public async Task AC15_The_ceiling_reached_after_round_one_leaves_every_judge_unasked()
    {
        var model = new FakeModel((request, _) => Given.Answer(request.AgentId).ToJsonString(), 0.1m);
        var trial = await Given.TrialAsync(model, Given.PaidPanel(maxCost: 0.4m));

        Assert.Equal(4, model.Requests.Count);
        Assert.Equal(TrialStatus.Incomplete, trial.Status);
        Assert.All(trial.Rulings, slot => Assert.Contains("cost ceiling", slot.Reason));
    }

    [Fact]
    public async Task AC15_Seven_calls_of_unknown_cost_use_up_the_ceiling_and_stay_unknown_in_the_record()
    {
        // Four arguments and two rulings arrive without a cost. Judge C then loses the seventh share.
        var model = new FakeModel(async (request, _, token) =>
        {
            if (request.AgentId != "judge-c-power-and-responsibility") return new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, ModelUsage.None);
            await Task.Delay(100, token);
            return new ModelReply(Prose, null, ModelUsage.None);
        });
        var trial = await Given.TrialAsync(model, Given.PaidPanel(maxCost: 2m)); // seven rounded sevenths of 2 are less than 2

        Assert.Equal(7, model.Requests.Count);
        Assert.Contains("cost ceiling", trial.Rulings[2].Reason);
        Assert.Equal(0m, trial.TotalCostUsd);
        Assert.All(trial.Budget.Calls, call => Assert.Equal((0m, CostSource.None), (call.CostUsd, call.CostSource)));
    }

    [Fact]
    public async Task AC15_Timeouts_do_not_pass_the_ceiling_for_free()
    {
        var model = new FakeModel((_, _, token) => Never(token));
        var trial = await Given.TrialAsync(model, Given.PaidPanel(maxCost: 0.01m), TimeSpan.FromMilliseconds(100));

        Assert.InRange(model.Requests.Count, 7, 10); // seven shares, and at most three more calls already in flight
        Assert.Contains(trial.Events, item => item.Type == TrialEventType.AgentFailed && item.Message.Contains("cost ceiling"));
        Assert.All(trial.Budget.Calls, call => Assert.Contains("unknown", call.Detail));
    }

    [Fact]
    public async Task AC15_The_scripted_stand_in_has_no_ceiling_even_when_it_fails()
    {
        var model = new FakeModel((_, _, _) => Task.FromResult(new ModelReply(Prose, null, ModelUsage.None)), Provider.Scripted);
        await Given.TrialAsync(model, Given.Docket.Panels.Single(panel => panel.Id == "scripted"));

        Assert.Equal(12, model.Requests.Count);
    }

    [Fact]
    public async Task Events_are_numbered_from_one_without_gaps_and_end_with_the_finish()
    {
        var notebook = new Notebook();
        var trial = await Given.TrialAsync(Marked(), notebook: notebook);

        Assert.Equal(Enumerable.Range(1, trial.Events.Count), trial.Events.Select(item => item.Seq));
        Assert.Equal(trial.Events, notebook.Events);
        Assert.Equal(trial.Events.Select(item => item.AtMs).Order(), trial.Events.Select(item => item.AtMs));
        Assert.Equal(TrialEventType.TrialStarted, trial.Events[0].Type);
        Assert.Equal(TrialStatus.Completed, trial.Events[^1].Status);
        Assert.Equal(trial.StartedAt.AddMilliseconds(trial.Events[^1].AtMs), trial.FinishedAt);
    }

    [Fact]
    public async Task AC12_Stopping_a_trial_records_the_calls_in_flight_as_errors_and_not_as_timeouts()
    {
        var model = new FakeModel((_, _, token) => Never(token));
        var notebook = new Notebook();
        using var stop = new CancellationTokenSource(100);
        var trial = await Given.TrialAsync(model, notebook: notebook, stop: stop.Token);

        Assert.Equal(4, model.Requests.Count);
        Assert.Equal(4, notebook.Calls.Count);
        Assert.All(notebook.Calls, call => Assert.Equal(
            (CallOutcome.Error, "The trial was stopped. What it cost is unknown.", CostSource.None), (call.Outcome, call.Detail, call.CostSource)));
        Assert.Equal((TrialStatus.Failed, "The trial was stopped before it was over."), (trial.Status, trial.Failure));
        Assert.Equal(trial.Events, notebook.Events);
        Assert.Equal(TrialEventType.TrialFinished, trial.Events[^1].Type);
    }

    [Fact]
    public async Task AC12_A_trial_stopped_among_the_judges_keeps_what_was_ruled()
    {
        using var stop = new CancellationTokenSource();
        var notebook = new Notebook();
        var model = new FakeModel((request, _, token) => request.AgentId.StartsWith("judge-b", StringComparison.Ordinal) || request.AgentId.StartsWith("judge-c", StringComparison.Ordinal)
            ? Never(token)
            : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge)));
        var running = Given.TrialAsync(model, notebook: notebook, stop: stop.Token);
        while (model.Requests.Count < 7 || !notebook.Events.ToArray().Any(item => item.Ruling is not null)) await Task.Delay(10);
        await stop.CancelAsync();
        var trial = await running;

        Assert.Equal(TrialStatus.Failed, trial.Status);
        Assert.Equal(4, trial.Arguments.Count);
        Assert.Equal([RulingState.Recorded, RulingState.NotRecorded, RulingState.NotRecorded], trial.Rulings.Select(slot => slot.State));
        Assert.Equal(7, trial.Budget.Totals.Calls);
    }

    /// <summary>Jon Snow's first two calls end in an error, everyone else answers at once.</summary>
    private static FakeModel Failing(double? retryAfter) => new((request, attempt, _) => request.AgentId == "jon-snow" && attempt < 3
        ? throw new ModelCallException("The provider answered 502.", usage: Given.NoCharge, retryAfter: retryAfter is null ? null : TimeSpan.FromSeconds(retryAfter.Value))
        : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge)));

    [Theory]
    [InlineData(null, 5, 20)]
    [InlineData(12d, 12, 12)]
    [InlineData(60d, 60, 60)]
    [InlineData(3600d, 60, 60)] // a provider cannot hold the trial for an hour
    [InlineData(0d, 0, 0)]
    public async Task AC09_After_an_error_the_next_attempt_waits(double? retryAfter, int first, int second)
    {
        var clock = new TestClock();
        var trial = await Given.TrialAsync(Failing(retryAfter), timeout: TimeSpan.FromSeconds(180), clock: clock);

        Assert.Equal(TrialStatus.Completed, trial.Status);
        Assert.Equal(new[] { first, second }.Where(wait => wait > 0).Select(wait => TimeSpan.FromSeconds(wait)), clock.Waits);
    }

    [Fact]
    public async Task AC09_No_wait_follows_a_refused_answer_or_the_last_attempt()
    {
        var refused = new TestClock();
        await Given.TrialAsync(new FakeModel((_, _) => Prose), timeout: TimeSpan.FromSeconds(180), clock: refused);
        Assert.Empty(refused.Waits);

        var lost = new TestClock();
        var model = new FakeModel((request, _, _) => request.AgentId == "jon-snow"
            ? throw new ModelCallException("The provider answered 500.", usage: Given.NoCharge)
            : Task.FromResult(new ModelReply(Given.Answer(request.AgentId).ToJsonString(), null, Given.NoCharge)));
        await Given.TrialAsync(model, timeout: TimeSpan.FromSeconds(180), clock: lost);
        Assert.Equal(2, lost.Waits.Count);
    }

    [Fact]
    public async Task AC09_Stopping_the_trial_cuts_the_wait_short()
    {
        var clock = new TestClock(hold: true);
        var model = Failing(retryAfter: null);
        using var stop = new CancellationTokenSource();
        var running = Given.TrialAsync(model, timeout: TimeSpan.FromSeconds(180), clock: clock, stop: stop.Token);
        while (clock.Waits.Count == 0) await Task.Delay(10);
        await stop.CancelAsync();
        var trial = await running.WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Equal(TrialStatus.Failed, trial.Status);
        Assert.Single(model.RequestsFor("jon-snow"));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_call_that_is_cut_off_gets_a_moment_to_clean_up(bool stopped)
    {
        var cleaned = 0;
        var model = new FakeModel(async (_, _, token) =>
        {
            try
            {
                return await Never(token);
            }
            finally
            {
                await Task.Delay(200, CancellationToken.None); // as when a process has to be ended
                Interlocked.Increment(ref cleaned);
            }
        });
        using var stop = new CancellationTokenSource(stopped ? TimeSpan.FromMilliseconds(100) : Timeout.InfiniteTimeSpan);
        await Given.TrialAsync(model, timeout: stopped ? null : TimeSpan.FromMilliseconds(100), stop: stop.Token);

        Assert.Equal(model.Requests.Count, cleaned);
    }

    private static Task<ModelReply> Never(CancellationToken token) =>
        Task.Delay(Timeout.Infinite, token).ContinueWith<ModelReply>(_ => throw new OperationCanceledException(token), TaskScheduler.Default);
}
