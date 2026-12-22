using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Tribunal.Core;

namespace Tribunal.Data;

public sealed partial class TribunalDbContext(DbContextOptions<TribunalDbContext> options) : DbContext(options)
{
    public const string OneRunningIndex = "ix_trials_one_running";

    public DbSet<TrialRow> Trials => Set<TrialRow>();
    public DbSet<SeatRow> Seats => Set<SeatRow>();
    public DbSet<ArgumentRow> Arguments => Set<ArgumentRow>();
    public DbSet<RulingRow> Rulings => Set<RulingRow>();
    public DbSet<ModelCallRow> ModelCalls => Set<ModelCallRow>();
    public DbSet<EventRow> Events => Set<EventRow>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configuration)
    {
        // Enums are stored as the contract's own strings.
        configuration.Properties<Provider>().HaveConversion<WireConverter<Provider>>();
        configuration.Properties<TrialStatus>().HaveConversion<WireConverter<TrialStatus>>();
        configuration.Properties<Verdict>().HaveConversion<WireConverter<Verdict>>();
        configuration.Properties<CostSource>().HaveConversion<WireConverter<CostSource>>();
        configuration.Properties<CallOutcome>().HaveConversion<WireConverter<CallOutcome>>();
        configuration.Properties<TrialEventType>().HaveConversion<WireConverter<TrialEventType>>();
    }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<TrialRow>(trial =>
        {
            trial.ToTable("trials").HasKey(row => row.Id);
            trial.HasIndex(row => row.StartedAt);
            trial.HasIndex(row => row.Status).IsUnique().HasFilter($"status = '{Wire.Name(TrialStatus.Running)}'").HasDatabaseName(OneRunningIndex);
            trial.HasMany(row => row.Seats).WithOne().HasForeignKey(row => row.TrialId);
            trial.HasMany(row => row.Calls).WithOne().HasForeignKey(row => row.TrialId);
            trial.HasMany<ArgumentRow>().WithOne().HasForeignKey(row => row.TrialId);
            trial.HasMany<RulingRow>().WithOne().HasForeignKey(row => row.TrialId);
            trial.HasMany<EventRow>().WithOne().HasForeignKey(row => row.TrialId);
        });
        model.Entity<SeatRow>().ToTable("seats").HasKey(row => new { row.TrialId, row.AgentId });
        model.Entity<ModelCallRow>().ToTable("model_calls").HasKey(row => new { row.TrialId, row.AgentId, row.Attempt });
        model.Entity<EventRow>().ToTable("events").HasKey(row => new { row.TrialId, row.Seq });

        // The key makes (trial, agent) unique: one argument per advocate, one ruling per judge.
        model.Entity<ArgumentRow>(argument =>
        {
            argument.ToTable("arguments").HasKey(row => new { row.TrialId, row.AgentId });
            AsJson(argument.Property(row => row.Points));
            AsJson(argument.Property(row => row.Guesses));
        });
        model.Entity<RulingRow>(ruling =>
        {
            var allowed = string.Join(", ", Enum.GetValues<Verdict>().Select(verdict => $"'{Wire.Name(verdict)}'"));
            ruling.ToTable("rulings", table => table.HasCheckConstraint("ck_rulings_verdict", $"verdict in ({allowed})")).HasKey(row => new { row.TrialId, row.AgentId });
            AsJson(ruling.Property(row => row.Reasons));
            AsJson(ruling.Property(row => row.Guesses));
        });

        foreach (var property in model.Model.GetEntityTypes().SelectMany(entity => entity.GetProperties()))
            property.SetColumnName(WordStart().Replace(property.Name, "_$0").ToLowerInvariant());
    }

    private static void AsJson<T>(PropertyBuilder<IReadOnlyList<T>> property) => property.HasColumnType("jsonb").HasConversion(
        value => JsonSerializer.Serialize(value, TribunalJson.Options),
        text => JsonSerializer.Deserialize<List<T>>(text, TribunalJson.Options)!,
        new ValueComparer<IReadOnlyList<T>>((left, right) => ReferenceEquals(left, right), value => value.Count, value => value)); // rows are never changed

    private sealed class WireConverter<T>() : ValueConverter<T, string>(value => Wire.Name(value), text => Wire.Parse<T>(text)) where T : struct, Enum;

    [GeneratedRegex("(?<!^)[A-Z]")]
    private static partial Regex WordStart();
}

/// <summary>Lets `dotnet ef` build the model without the API. It never connects.</summary>
public sealed class DesignTimeFactory : IDesignTimeDbContextFactory<TribunalDbContext>
{
    public TribunalDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<TribunalDbContext>().UseNpgsql("Host=design-time-only").Options);
}
