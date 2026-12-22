using System.Text.Json;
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
        var call = new ModelCall("jon-snow", 1, Provider.Scripted, "m", null, prepared.Header.StartedAt, 1, 1, 0, 1, 0.000000123456789m, CostSource.Provider, CallOutcome.Error, "x");
        await database.Store().CallMadeAsync(prepared.Header.Id, call, CancellationToken.None);
        await database.Store().CallMadeAsync(prepared.Header.Id, call with { Attempt = 2 }, CancellationToken.None);

        var stored = await database.Store().FindAsync(prepared.Header.Id, CancellationToken.None);
        Assert.Equal(0.000000246913578m, TrialAssembler.ToBudget(stored!).Totals.CostUsd);
        Assert.Equal(0.000000246913578m, (await database.Store().ListAsync(CancellationToken.None)).Single().TotalCostUsd);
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
