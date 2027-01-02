using System.Collections.Concurrent;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Npgsql;
using Tribunal.Core;
using Tribunal.Data;
using Tribunal.Data.ModelClients;

namespace Tribunal.Api.Tests;

/// <summary>A fresh, migrated PostgreSQL database for one test class. It fails when TRIBUNAL_TEST_DB is missing.</summary>
public sealed class TestDatabase : IAsyncLifetime
{
    private readonly string _name = $"tribunal_test_{Guid.NewGuid():N}";
    private string _admin = "";

    public string ConnectionString { get; private set; } = "";

    public async Task InitializeAsync()
    {
        _admin = Environment.GetEnvironmentVariable("TRIBUNAL_TEST_DB")
            ?? throw new InvalidOperationException("Set TRIBUNAL_TEST_DB to a PostgreSQL connection string whose user may create databases.");
        await ExecuteAsync(_admin, $"create database {_name}");
        ConnectionString = new NpgsqlConnectionStringBuilder(_admin) { Database = _name }.ConnectionString;
        await using var db = Contexts().CreateDbContext();
        await db.Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        NpgsqlConnection.ClearAllPools();
        await ExecuteAsync(_admin, $"drop database if exists {_name} with (force)");
    }

    public IDbContextFactory<TribunalDbContext> Contexts() => new Factory(ConnectionString);
    public TrialStore Store() => new(Contexts());
    public Task SqlAsync(string sql) => ExecuteAsync(ConnectionString, sql);

    /// <summary>Removes every trial, so that each test starts with an empty court.</summary>
    public Task EmptyAsync() => SqlAsync("truncate trials cascade");

    public async Task<string> DumpAsync()
    {
        var text = new System.Text.StringBuilder();
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        foreach (var table in new[] { "trials", "seats", "arguments", "rulings", "model_calls", "events" })
        {
            await using var command = new NpgsqlCommand($"select coalesce(json_agg(t)::text, '') from {table} t", connection);
            text.Append(await command.ExecuteScalarAsync());
        }

        return text.ToString();
    }

    private static async Task ExecuteAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    private sealed class Factory(string connectionString) : IDbContextFactory<TribunalDbContext>
    {
        public TribunalDbContext CreateDbContext() =>
            new(new DbContextOptionsBuilder<TribunalDbContext>().UseNpgsql(connectionString).Options);
    }
}

/// <summary>The canned answers, with a counter and a gate that can hold every call back, or those of one agent only.</summary>
public sealed class GatedModel : IModelClient
{
    private readonly ScriptedModelClient _inner = new(TimeSpan.Zero);
    private readonly TaskCompletionSource _gate = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private int _calls;

    private readonly string? _onlyAgent;

    public GatedModel(bool open = true, string? onlyAgent = null, Provider provider = Provider.Scripted)
    {
        Provider = provider;
        _onlyAgent = onlyAgent;
        if (open) Open();
    }

    public Provider Provider { get; }
    public bool IsReady => true;
    public int Calls => _calls;
    public void Open() => _gate.TrySetResult();

    public async Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref _calls);
        if (_onlyAgent is null || _onlyAgent == request.AgentId) await _gate.Task.WaitAsync(cancellationToken);
        return await _inner.AskAsync(request, cancellationToken);
    }
}

/// <summary>A clock that stands still until the test moves it on. Whatever is due by then happens at once.</summary>
public sealed class HandClock(DateTimeOffset start) : TimeProvider
{
    private readonly Lock _lock = new();
    private readonly List<Alarm> _alarms = [];
    private TimeSpan _passed;

    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override long GetTimestamp()
    {
        lock (_lock) return _passed.Ticks;
    }

    public override DateTimeOffset GetUtcNow() => start.AddTicks(GetTimestamp());

    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var alarm = new Alarm(this, () => callback(state));
        alarm.Change(dueTime, period);
        return alarm;
    }

    public void Advance(TimeSpan by)
    {
        List<Alarm> due;
        lock (_lock)
        {
            _passed += by;
            due = [.. _alarms.Where(alarm => alarm.At <= _passed)];
            _alarms.RemoveAll(due.Contains);
        }

        foreach (var alarm in due) alarm.Ring();
    }

    /// <summary>Rings once. Nothing here repeats.</summary>
    private sealed class Alarm(HandClock clock, Action ring) : ITimer
    {
        public TimeSpan At { get; private set; }
        public void Ring() => ring();

        public bool Change(TimeSpan dueTime, TimeSpan period)
        {
            lock (clock._lock)
            {
                clock._alarms.Remove(this);
                if (dueTime == Timeout.InfiniteTimeSpan) return true;
                At = clock._passed + dueTime;
                clock._alarms.Add(this);
                return true;
            }
        }

        public void Dispose() => Change(Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);

        public ValueTask DisposeAsync()
        {
            Dispose();
            return ValueTask.CompletedTask;
        }
    }
}

/// <param name="model">Stands in for every model client. Null keeps the server's own clients.</param>
/// <param name="provider">Stands in for the network behind the server's own clients.</param>
public sealed class ApiHost(string connectionString, GatedModel? model, Dictionary<string, string?>? settings = null, TimeProvider? clock = null, HttpMessageHandler? provider = null) : WebApplicationFactory<Program>
{
    public const string Code = "the-test-access-code";
    public ConcurrentQueue<string> Logs { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Tribunal", connectionString);
        builder.UseSetting("Tribunal:AccessCode", Code);
        builder.UseSetting("Tribunal:DailyLimit", "100");
        foreach (var (key, value) in settings ?? []) builder.UseSetting(key, value);
        builder.ConfigureLogging(logging => logging.SetMinimumLevel(LogLevel.Trace).AddFilter((_, _) => true).AddProvider(new Recorder(Logs)));
        builder.ConfigureTestServices(services =>
        {
            if (model is not null)
            {
                services.RemoveAll<IModelClient>();
                services.AddSingleton<IModelClient>(model);
            }

            if (provider is not null) services.AddSingleton(provider);
            if (clock is not null) services.AddSingleton(clock);
        });
    }

    private sealed class Recorder(ConcurrentQueue<string> logs) : ILoggerProvider, ILogger
    {
        public ILogger CreateLogger(string categoryName) => this;
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            logs.Enqueue(formatter(state, exception) + exception);
        public void Dispose() { }
    }
}
