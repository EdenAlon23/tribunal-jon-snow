using System.Text.Json;
using System.Text.RegularExpressions;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

public class ProtocolTests
{
    private static async Task<(Trial Trial, string Protocol)> WriteAsync(string marker = "text")
    {
        var trial = await Given.TrialAsync(new FakeModel((request, _) => Given.Answer(request.AgentId, marker).ToJsonString()));
        return (trial, ProtocolWriter.Write(Given.Docket.Case.ChargeSheet, trial));
    }

    [Fact]
    public async Task The_protocol_holds_the_charge_sheet_four_arguments_and_three_verdicts_side_by_side()
    {
        var (_, protocol) = await WriteAsync();

        Assert.All(Given.Docket.Case.ChargeSheet.Facts, fact => Assert.Contains(fact.Text, protocol));
        Assert.Equal(4, Regex.Count(protocol, @"\*\*Position\.\*\*"));
        Assert.Contains("| | Judge A | Judge B | Judge C |", protocol);
        Assert.Contains("| **Verdict** | **NOT JUSTIFIED** | **NOT JUSTIFIED** | **NOT JUSTIFIED** |", protocol);
    }

    [Fact]
    public async Task AC05_No_file_counts_or_combines_the_verdicts()
    {
        var (trial, protocol) = await WriteAsync();
        var words = new Regex(@"majority|unanim|overall|consensus|tally|score|\d+\s*(to|-|:|–)\s*\d+\s+(for|against|justified)|(two|three|\d)\s+(of the\s+)?judges\s+(found|ruled|agree)", RegexOptions.IgnoreCase);

        // The charge sheet and the prompts are given, so only what the program adds is searched.
        var added = protocol[protocol.IndexOf("## Who took part", StringComparison.Ordinal)..];
        Assert.DoesNotMatch(words, added);
        Assert.DoesNotMatch(words, Given.Json(trial.Budget));
        Assert.DoesNotMatch(words, Given.Json(trial with { Arguments = [] }));
    }

    [Fact]
    public void AC05_No_type_has_a_field_that_combines_the_verdicts()
    {
        var names = typeof(Trial).Assembly.GetTypes().SelectMany(type => type.GetProperties()).Select(property => property.Name);
        Assert.DoesNotContain(names, name => Regex.IsMatch(name, "majority|overall|tally|winner|outcomeOfTrial|verdictCount|verdictTotal", RegexOptions.IgnoreCase));
        Assert.Equal([typeof(Ruling)], typeof(Trial).Assembly.GetTypes().Where(type => type.GetProperties().Any(property => property.PropertyType == typeof(Verdict))));
    }

    [Fact]
    public async Task AC19_Agent_text_cannot_become_HTML_or_break_the_table()
    {
        var (_, protocol) = await WriteAsync(@"<script>alert(1)</script> | ![x](http://evil) **bold**\n\n# Heading");

        Assert.DoesNotMatch(@"(?<!\\)<(?!br>)", protocol);
        Assert.DoesNotContain("![x](", protocol);
        Assert.DoesNotMatch(@"(?m)^# Heading", protocol);
        var table = protocol[protocol.IndexOf("| | Judge A", StringComparison.Ordinal)..].TrimEnd().Split('\n');
        Assert.All(table, row => Assert.Equal(5, Regex.Count(row, @"(?<!\\)\|")));
    }

    [Fact]
    public async Task The_JSON_follows_the_contract()
    {
        var (trial, _) = await WriteAsync();
        using var json = JsonDocument.Parse(Given.Json(trial));
        var root = json.RootElement;

        string[] trialFields =
        [
            "id", "caseId", "panelId", "panelName", "status", "startedAt", "finishedAt", "scripted", "models", "totalCostUsd",
            "chargeSheetVersion", "seats", "arguments", "rulings", "budget", "events", "failure",
        ];
        Assert.Equal(trialFields.Order(), Names(root));
        Assert.Equal(new[] { "agentId", "provider", "model", "promptVersion", "promptSha256" }.Order(), Names(root.GetProperty("seats")[0]));
        Assert.Equal(new[] { "agentId", "position", "arguments", "strongestPointAgainst", "doubt", "guesses", "closing" }.Order(), Names(root.GetProperty("arguments")[0]));
        Assert.Equal(new[] { "objection", "answer" }.Order(), Names(root.GetProperty("arguments")[0].GetProperty("strongestPointAgainst")));
        Assert.Equal(new[] { "agentId", "state", "ruling", "reason" }.Order(), Names(root.GetProperty("rulings")[0]));
        Assert.Equal(new[] { "agentId", "verdict", "mainPrinciple", "reasons", "strongestObjection", "doubt", "guesses" }.Order(), Names(root.GetProperty("rulings")[0].GetProperty("ruling")));
        Assert.Equal(new[] { "reason", "facts" }.Order(), Names(root.GetProperty("rulings")[0].GetProperty("ruling").GetProperty("reasons")[0]));
        Assert.Equal(new[] { "seq", "atMs", "type", "agentId", "round", "attempt", "message", "argument", "ruling", "status" }.Order(), Names(root.GetProperty("events")[0]));
        Assert.Equal(new[] { "trialId", "currency", "maxCostUsd", "calls", "byAgent", "totals" }.Order(), Names(root.GetProperty("budget")));
        Assert.Equal(new[]
        {
            "id", "agentId", "attempt", "provider", "requestedModel", "servedModel", "startedAt", "durationMs", "inputTokens",
            "cachedInputTokens", "outputTokens", "costUsd", "costSource", "outcome", "detail",
        }.Order(), Names(root.GetProperty("budget").GetProperty("calls")[0]));

        Assert.Equal("NOT JUSTIFIED", root.GetProperty("rulings")[0].GetProperty("ruling").GetProperty("verdict").GetString());
        Assert.Equal("openrouter", root.GetProperty("seats")[0].GetProperty("provider").GetString());
        Assert.Equal("trial.started", root.GetProperty("events")[0].GetProperty("type").GetString());
        Assert.EndsWith("Z", root.GetProperty("startedAt").GetString());
        Assert.Equal(JsonValueKind.Null, root.GetProperty("failure").ValueKind);

        var again = JsonSerializer.Deserialize<Trial>(root.GetRawText(), TribunalJson.Options);
        Assert.Equal(root.GetRawText(), Given.Json(again!));

        static IEnumerable<string> Names(JsonElement element) => element.EnumerateObject().Select(property => property.Name).Order();
    }
}
