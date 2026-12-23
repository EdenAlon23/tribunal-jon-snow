using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

namespace Tribunal.Api.Tests;

public sealed class TrialStoreTests(TestDatabase database) : IClassFixture<TestDatabase>, IAsyncLifetime
{
    private static readonly Docket Docket = CaseLoader.Load(CaseLoader.FindRoot(AppContext.BaseDirectory));
    private readonly TrialEngine _engine = new([new ScriptedModelClient(TimeSpan.Zero)], new TrialOptions(), TimeProvider.System);

    public Task InitializeAsync() => database.EmptyAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private PreparedTrial Prepare() => _engine.Prepare(Docket.Case, Docket.Panels.Single(panel => panel.Id == "scripted"));
    private static string Json(object value) => JsonSerializer.Serialize(value, TribunalJson.Options);

    private async Task<TrialRecord> RunAsync()
    {
        var prepared = Prepare();
        Assert.True(await database.Store().TryCreateAsync(prepared.Header, CancellationToken.None));
        return await _engine.RunAsync(prepared, database.Store(), CancellationToken.None);
    }

    [Fact]
    public async Task AC11_AC12_The_database_gives_back_exactly_what_the_engine_recorded()
    {
        var record = await RunAsync();
        var stored = await database.Store().FindAsync(record.Header.Id, CancellationToken.None);

        Assert.Equal(Json(TrialAssembler.ToTrial(record)), Json(TrialAssembler.ToTrial(stored!)));
        var summary = Assert.Single(await database.Store().ListAsync(CancellationToken.None));
        Assert.Equal((record.Header.Id, TrialStatus.Completed, true), (summary.Id, summary.Status, summary.Scripted));
        Assert.Equal(TrialAssembler.ToTrial(record).FinishedAt, summary.FinishedAt);
    }

    [Fact]
    public async Task AC13_Small_costs_keep_every_digit()
    {
        var prepared = Prepare();
        await database.Store().TryCreateAsync(prepared.Header, CancellationToken.None);
        var call = new ModelCall("jon-snow-1", "jon-snow", 1, Provider.Scripted, "m", null, prepared.Header.StartedAt, 1, 1, 0, 1, 0.000000123456789m, CostSource.Provider, CallOutcome.Error, "x");
        await database.Store().CallMadeAsync(prepared.Header.Id, call, CancellationToken.None);
        await database.Store().CallMadeAsync(prepared.Header.Id, call with { Id = "jon-snow-2", Attempt = 2 }, CancellationToken.None);

        var stored = await database.Store().FindAsync(prepared.Header.Id, CancellationToken.None);
        Assert.Equal(0.000000246913578m, TrialAssembler.ToBudget(stored!).Totals.CostUsd);
        Assert.Equal(0.000000246913578m, (await database.Store().ListAsync(CancellationToken.None)).Single().TotalCostUsd);
    }

    [Fact]
    public async Task AC25_One_attempt_can_hold_many_calls_and_the_ledger_keeps_them_in_order()
    {
        var prepared = Prepare();
        await database.Store().TryCreateAsync(prepared.Header, CancellationToken.None);
        var calls = Enumerable.Range(1, 12).Select(number => new ModelCall(
            ModelCall.IdFor("jon-snow", 1, number), "jon-snow", 1, Provider.OpenRouter, "m", null, prepared.Header.StartedAt, 1, 0, 0, 0, 0m, CostSource.Provider, CallOutcome.Error, $"Busy {number}.")).ToList();
        foreach (var call in calls.AsEnumerable().Reverse()) await database.Store().CallMadeAsync(prepared.Header.Id, call, CancellationToken.None);

        var budget = TrialAssembler.ToBudget((await database.Store().FindAsync(prepared.Header.Id, CancellationToken.None))!);
        Assert.Equal(calls, budget.Calls); // they all started in the same millisecond, so only their ids tell the order
        Assert.Equal(12, budget.Calls.Select(call => call.Id).Distinct().Count());
        Assert.Equal((12, 12), (budget.Totals.Calls, budget.ByAgent[0].Calls));
    }

    [Fact]
    public async Task AC12_Calls_stored_before_ids_existed_keep_the_id_they_were_shown_with()
    {
        var prepared = Prepare();
        await database.Store().TryCreateAsync(prepared.Header, CancellationToken.None);
        await using var db = database.Contexts().CreateDbContext();
        await db.GetService<IMigrator>().MigrateAsync("InitialCreate");
        await database.SqlAsync($"""
            insert into model_calls (trial_id, agent_id, attempt, provider, requested_model, started_at, duration_ms, input_tokens, cached_input_tokens, output_tokens, cost_usd, cost_source, outcome)
            select '{prepared.Header.Id}', 'jon-snow', attempt, 'openrouter', 'm', now(), 1, 0, 0, 0, 0, 'none', 'timeout' from generate_series(1, 2) attempt
            """);
        await db.Database.MigrateAsync();

        var stored = await database.Store().FindAsync(prepared.Header.Id, CancellationToken.None);
        Assert.Equal([("jon-snow-1", 1), ("jon-snow-2", 2)], TrialAssembler.ToBudget(stored!).Calls.Select(call => (call.Id, call.Attempt)));
    }

    [Theory]
    [InlineData("JUSTIFIED, but")]
    [InlineData("justified")]
    [InlineData("")]
    public async Task AC10_The_database_itself_refuses_any_other_verdict(string verdict)
    {
        await RunAsync();
        var error = await Assert.ThrowsAsync<PostgresException>(() => database.SqlAsync($"update rulings set verdict = '{verdict}'"));
        Assert.Equal(PostgresErrorCodes.CheckViolation, error.SqlState);
    }

    [Theory]
    [InlineData("arguments")]
    [InlineData("rulings")]
    public async Task The_database_holds_one_answer_per_agent(string table)
    {
        await RunAsync();
        var error = await Assert.ThrowsAsync<PostgresException>(() => database.SqlAsync($"insert into {table} select * from {table}"));
        Assert.Equal(PostgresErrorCodes.UniqueViolation, error.SqlState);
    }

    [Fact]
    public async Task AC17_The_database_holds_one_running_trial()
    {
        Assert.True(await database.Store().TryCreateAsync(Prepare().Header, CancellationToken.None));
        Assert.False(await database.Store().TryCreateAsync(Prepare().Header, CancellationToken.None));
        Assert.Equal(1, await database.Store().CountStartedSinceAsync(DateTime.UtcNow.Date, CancellationToken.None));
    }

    [Fact]
    public async Task A_trial_left_running_by_a_restart_becomes_failed_with_a_reason()
    {
        var header = Prepare().Header;
        await database.Store().TryCreateAsync(header, CancellationToken.None);
        await database.Store().EventHappenedAsync(header.Id, new TrialEvent(1, 0, TrialEventType.TrialStarted, null, null, null, "Open.", null, null, null), CancellationToken.None);

        await database.Store().FailAsync("another-trial", "Not this one.", DateTime.UtcNow, CancellationToken.None);
        Assert.Equal(1, await database.Store().FailRunningAsync("The server restarted.", header.StartedAt.AddSeconds(9), CancellationToken.None));
        Assert.Equal(0, await database.Store().FailRunningAsync("The server restarted.", DateTime.UtcNow, CancellationToken.None));
        await database.Store().FailAsync(header.Id, "It is already over.", DateTime.UtcNow, CancellationToken.None);

        var trial = TrialAssembler.ToTrial((await database.Store().FindAsync(header.Id, CancellationToken.None))!);
        Assert.Equal((TrialStatus.Failed, "The server restarted."), (trial.Status, trial.Failure));
        Assert.Equal(header.StartedAt.AddSeconds(9), trial.FinishedAt);
        Assert.Equal([1, 2], trial.Events.Select(item => item.Seq));
    }
}
