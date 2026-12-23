using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;

namespace Tribunal.Tests;

public sealed class OpenRouterModelClientTests
{
    private const string Key = "sk-or-test-key";
    private static readonly ModelRequest Request = new("jon-snow", "maker/model", "SYSTEM", "USER", "{\"type\":\"object\"}");

    private sealed class StubHandler(HttpStatusCode status, string body, string? retryAfter, string? reset = null) : HttpMessageHandler
    {
        public HttpRequestMessage? Seen { get; private set; }
        public JsonNode? SeenBody { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Seen = request;
            SeenBody = JsonNode.Parse(await request.Content!.ReadAsStringAsync(cancellationToken));
            var response = new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
            if (retryAfter is not null) response.Headers.TryAddWithoutValidation("Retry-After", retryAfter);
            if (reset is not null) response.Headers.TryAddWithoutValidation("X-RateLimit-Reset", reset);
            return response;
        }
    }

    private static string Reply(string finish = "stop", string usage = "\"cost\":0.00123,", string choice = "") => $$$"""
        {"id":"gen-1","model":"maker/model-0901","choices":[{ {{{choice}}} "finish_reason":"{{{finish}}}","message":{"role":"assistant","content":"{\"a\":1}"}}],
         "usage":{ {{{usage}}} "prompt_tokens":1200,"completion_tokens":300,"prompt_tokens_details":{"cached_tokens":1000} } }
        """;

    private static (OpenRouterModelClient Client, StubHandler Handler) Stub(string body, HttpStatusCode status = HttpStatusCode.OK, string? retryAfter = null, string? reset = null)
    {
        var handler = new StubHandler(status, body, retryAfter, reset);
        var clock = new TestClock(new DateTimeOffset(2026, 12, 22, 12, 0, 0, TimeSpan.Zero));
        return (new OpenRouterModelClient(new HttpClient(handler), Key, new HashSet<string> { "maker/loose" }, clock), handler);
    }

    [Fact]
    public async Task It_asks_for_strict_JSON_from_the_right_model()
    {
        var (client, handler) = Stub(Reply());
        await client.AskAsync(Request, CancellationToken.None);

        Assert.Equal("https://openrouter.ai/api/v1/chat/completions", handler.Seen!.RequestUri!.ToString());
        Assert.Equal($"Bearer {Key}", handler.Seen.Headers.Authorization!.ToString());
        var body = handler.SeenBody!;
        Assert.Equal("maker/model", (string)body["model"]!);
        Assert.Equal(("system", "SYSTEM"), ((string)body["messages"]![0]!["role"]!, (string)body["messages"]![0]!["content"]!));
        Assert.Equal(("user", "USER"), ((string)body["messages"]![1]!["role"]!, (string)body["messages"]![1]!["content"]!));
        Assert.Equal("json_schema", (string)body["response_format"]!["type"]!);
        Assert.True((bool)body["response_format"]!["json_schema"]!["strict"]!);
        Assert.Equal("object", (string)body["response_format"]!["json_schema"]!["schema"]!["type"]!);
        Assert.False(string.IsNullOrEmpty((string)body["response_format"]!["json_schema"]!["name"]!));
        Assert.True((bool)body["provider"]!["require_parameters"]!);
        Assert.Equal(16000, (int)body["max_tokens"]!);
    }

    [Fact]
    public async Task AC26_A_model_on_the_list_gets_the_schema_as_text_and_nothing_else_changes()
    {
        var (strict, strictHandler) = Stub(Reply());
        await strict.AskAsync(Request, CancellationToken.None);
        var (loose, looseHandler) = Stub(Reply());
        await loose.AskAsync(Request with { Model = "maker/loose" }, CancellationToken.None);

        var body = looseHandler.SeenBody!.AsObject();
        Assert.DoesNotContain("response_format", body.ToJsonString());
        Assert.DoesNotContain("require_parameters", body.ToJsonString());
        var user = (string)body["messages"]![1]!["content"]!;
        Assert.StartsWith("USER\n", user);
        Assert.Contains("one JSON object and nothing else", user);
        Assert.Contains(Request.AnswerSchema, user);

        // Apart from that the two requests are the same.
        var expected = strictHandler.SeenBody!.AsObject();
        expected.Remove("response_format");
        expected.Remove("provider");
        expected["model"] = "maker/loose";
        expected["messages"]![1]!["content"] = user;
        Assert.True(JsonNode.DeepEquals(expected, body), body.ToJsonString());
    }

    [Theory]
    [InlineData("", "", true)]
    [InlineData("```json\n", "\n```", false)] // nothing is repaired
    [InlineData("Here it is: ", "", false)]
    public async Task AC26_Its_answer_passes_the_same_checks(string before, string after, bool counts)
    {
        var answer = JsonValue.Create(before + Given.Answer("jon-snow").ToJsonString() + after).ToJsonString();
        var (client, handler) = Stub($$$"""{"choices":[{"finish_reason":"stop","message":{"content":{{{answer}}}}}],"usage":{"cost":0}}""");
        var panel = Given.PaidPanel();
        var trial = await Given.TrialAsync(client, panel with { Seats = [.. panel.Seats.Select(seat => seat with { Model = "maker/loose" })] });

        Assert.Null(handler.SeenBody!["response_format"]);
        Assert.Equal(counts ? 4 : 0, trial.Arguments.Count);
        Assert.Contains(trial.Budget.Calls, call => call.Outcome == (counts ? CallOutcome.Accepted : CallOutcome.Rejected));
    }

    [Fact]
    public async Task AC12_It_reads_the_answer_tokens_cost_and_served_model()
    {
        var reply = await Stub(Reply()).Client.AskAsync(Request, CancellationToken.None);

        Assert.Equal(("{\"a\":1}", "maker/model-0901"), (reply.Text, reply.ServedModel));
        Assert.Equal(new ModelUsage(1200, 1000, 300, 0.00123m, CostSource.Provider), reply.Usage);
        Assert.Null(reply.Unusable);
        Assert.Null(reply.Note);
    }

    [Fact]
    public async Task AC12_A_missing_cost_is_said_and_not_guessed()
    {
        var reply = await Stub(Reply(usage: "")).Client.AskAsync(Request, CancellationToken.None);

        Assert.Equal((0m, CostSource.None), (reply.Usage.CostUsd, reply.Usage.CostSource));
        Assert.NotNull(reply.Note);
    }

    [Theory]
    [InlineData("length")]
    [InlineData("content_filter")]
    [InlineData("error")]
    public async Task AC09_A_reply_the_provider_did_not_finish_is_unusable_and_keeps_its_cost(string finish)
    {
        var reply = await Stub(Reply(finish)).Client.AskAsync(Request, CancellationToken.None);

        Assert.NotNull(reply.Unusable);
        Assert.Equal(0.00123m, reply.Usage.CostUsd);
    }

    [Fact]
    public async Task AC09_An_answer_cut_off_by_our_own_limit_is_refused_even_when_it_would_pass()
    {
        var answer = JsonValue.Create(Given.Answer("jon-snow").ToJsonString()).ToJsonString();
        var (client, _) = Stub($$$"""
            {"choices":[{"finish_reason":"length","message":{"content":{{{answer}}}}}],"usage":{"cost":0.1,"completion_tokens":16000}}
            """);
        var trial = await Given.TrialAsync(client);

        var calls = trial.Budget.Calls.Where(call => call.AgentId == "jon-snow").ToList();
        Assert.NotEmpty(calls);
        Assert.All(calls, call => Assert.Equal((CallOutcome.Rejected, "The reply was cut off at the length limit.", 0.1m), (call.Outcome, call.Detail, call.CostUsd)));
        Assert.Empty(trial.Arguments);
    }

    [Fact]
    public async Task AC12_An_error_inside_a_200_reply_is_an_error_with_its_cost()
    {
        var (client, _) = Stub(Reply(choice: "\"error\":{\"code\":502,\"message\":\"upstream said sk-or-test-key\"},"));
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => client.AskAsync(Request, CancellationToken.None));

        Assert.Contains("502", exception.Message);
        Assert.Equal(0.00123m, exception.Usage.CostUsd);
        Assert.Equal("maker/model-0901", exception.ServedModel);
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, "{\"error\":{\"message\":\"sk-or-test-key\"}}")]
    [InlineData(HttpStatusCode.OK, "{\"error\":{\"code\":401,\"message\":\"sk-or-test-key\"}}")]
    [InlineData(HttpStatusCode.OK, "<html>sk-or-test-key</html>")]
    [InlineData(HttpStatusCode.OK, "{\"choices\":[]}")]
    [InlineData(HttpStatusCode.OK, "[]")]
    public async Task AC18_A_failed_call_says_so_without_provider_text(HttpStatusCode status, string body)
    {
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => Stub(body, status).Client.AskAsync(Request, CancellationToken.None));

        Assert.DoesNotContain(Key, exception.ToString());
        Assert.Null(exception.InnerException);
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, "30", 30)]
    [InlineData(HttpStatusCode.ServiceUnavailable, "Tue, 22 Dec 2026 12:00:45 GMT", 45)]
    [InlineData(HttpStatusCode.ServiceUnavailable, "Tue, 22 Dec 2026 11:00:00 GMT", 0)] // already past
    [InlineData(HttpStatusCode.OK, "30", 30)] // an error inside a 200 reply
    [InlineData(HttpStatusCode.TooManyRequests, "soon", null)]
    [InlineData(HttpStatusCode.TooManyRequests, null, null)]
    public async Task AC09_It_passes_on_when_the_provider_wants_to_be_asked_again(HttpStatusCode status, string? header, int? seconds)
    {
        var (client, _) = Stub("{\"error\":{\"code\":429}}", status, header);
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => client.AskAsync(Request, CancellationToken.None));

        Assert.Equal(seconds, exception.RetryAfter?.TotalSeconds);
    }

    private const string Refusal = "{\"error\":{\"message\":\"Provider returned error\",\"code\":429,\"metadata\":{\"provider_name\":\"Some Host\",\"is_byok\":false}}}";

    [Theory]
    [InlineData(400, Refusal, true)]
    [InlineData(429, Refusal, true)]
    [InlineData(499, "", true)]
    [InlineData(503, "<html>", true)]
    [InlineData(500, Refusal, false)] // the status counts, not what the body says
    [InlineData(502, "", false)]
    [InlineData(504, "", false)]
    [InlineData(200, Refusal, true)]
    [InlineData(200, "{\"error\":{\"code\":503},\"choices\":[]}", true)]
    [InlineData(200, "{\"choices\":[{\"error\":{\"code\":429},\"message\":{\"content\":\"\"}}]}", true)]
    [InlineData(200, "{\"error\":{\"code\":502}}", false)]
    [InlineData(200, "{\"error\":{\"message\":\"no code\"}}", false)]
    [InlineData(200, "{\"error\":{\"code\":429},\"usage\":{\"completion_tokens\":9}}", false)] // something ran
    [InlineData(200, "{\"choices\":[{\"error\":{\"code\":429},\"message\":{\"content\":\"Half an ans\"}}]}", false)]
    [InlineData(200, "{\"choices\":[]}", false)]
    public async Task AC15_A_request_that_was_turned_away_is_known_to_cost_nothing(int status, string body, bool free)
    {
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => Stub(body, (HttpStatusCode)status).Client.AskAsync(Request, CancellationToken.None));

        Assert.Equal((0m, free ? CostSource.Provider : CostSource.None), (exception.Usage.CostUsd, exception.Usage.CostSource));
        Assert.Equal(free, exception.Message.Contains("cost nothing"));
        Assert.DoesNotContain("Provider returned error", exception.Message);
        Assert.DoesNotContain("Some Host", exception.Message);
    }

    [Theory]
    [InlineData(429, Refusal, true)]
    [InlineData(503, "<html>", true)]
    [InlineData(200, Refusal, true)]
    [InlineData(200, "{\"choices\":[{\"error\":{\"code\":503},\"message\":{\"content\":\"\"}}]}", true)]
    [InlineData(400, Refusal, false)] // the status counts, not what the body says
    [InlineData(401, "", false)]
    [InlineData(502, "", false)]
    [InlineData(200, "{\"error\":{\"code\":402}}", false)]
    [InlineData(200, "{\"error\":{\"code\":429},\"usage\":{\"completion_tokens\":9}}", false)] // something ran, so it was an attempt
    public async Task AC25_It_says_when_the_provider_was_busy(int status, string body, bool busy)
    {
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => Stub(body, (HttpStatusCode)status).Client.AskAsync(Request, CancellationToken.None));

        Assert.Equal(busy, exception.Busy);
    }

    // The clock of these tests stands at 1797940800000, which is 12:00 on 22 December 2026.
    private const string InNineHours = "1797973200000";
    private const string DailyLimit = "{\"error\":{\"code\":429,\"message\":\"daily\"}}";
    private const string DailyLimitInTheBody = "{\"error\":{\"code\":429,\"metadata\":{\"headers\":{\"X-RateLimit-Reset\":\"1797973200000\"}}}}";
    private const string SharedPool = "{\"error\":{\"code\":429,\"metadata\":{\"limit_source\":\"upstream_provider_shared_pool\"}}}";

    [Theory]
    [InlineData(429, DailyLimit, null, InNineHours, 32400)]
    [InlineData(429, DailyLimit, "30", InNineHours, 32400)] // the later of the two
    [InlineData(200, DailyLimit, null, InNineHours, 32400)]
    [InlineData(429, DailyLimitInTheBody, null, null, 32400)]
    [InlineData(200, DailyLimitInTheBody, null, null, 32400)]
    [InlineData(429, DailyLimit, "30", "1797940810000", 30)]
    [InlineData(429, DailyLimit, null, "1797940800000", null)] // over already, so it says nothing
    [InlineData(429, DailyLimit, null, "1797973200", null)] // not milliseconds
    [InlineData(429, DailyLimit, null, "99999999999999999", null)]
    [InlineData(429, DailyLimit, null, "tomorrow", null)]
    [InlineData(429, SharedPool, null, InNineHours, null)] // our own limit is not what stood in the way
    [InlineData(429, SharedPool, "30", InNineHours, 30)]
    public async Task AC25_A_limit_on_the_key_names_a_wait_until_it_is_reset(int status, string body, string? retryAfter, string? reset, int? seconds)
    {
        var (client, _) = Stub(body, (HttpStatusCode)status, retryAfter, reset);
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => client.AskAsync(Request, CancellationToken.None));

        Assert.True(exception.Busy);
        Assert.Equal(seconds, exception.RetryAfter?.TotalSeconds);
    }

    [Fact]
    public async Task AC25_A_daily_limit_ends_the_trial_at_once()
    {
        var clock = new TestClock(new DateTimeOffset(2026, 12, 22, 12, 0, 0, TimeSpan.Zero), longest: TimeSpan.FromMinutes(10));
        var client = new OpenRouterModelClient(new HttpClient(new StubHandler(HttpStatusCode.TooManyRequests, DailyLimit, null, InNineHours)), Key, new HashSet<string>(), clock);
        var trial = await Given.TrialAsync(client, timeout: TimeSpan.FromHours(1), clock: clock);

        Assert.Empty(clock.Waits);
        Assert.Equal((TrialStatus.Failed, 4), (trial.Status, trial.Budget.Totals.Calls));
        Assert.Contains(trial.Events, item => item.Message.Contains("9 hours"));
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, false, 4 * 14)] // busy: ten minutes of waiting for each advocate
    [InlineData(HttpStatusCode.BadRequest, false, 4 * 3)]
    [InlineData(HttpStatusCode.BadGateway, true, null)]
    public async Task AC15_Refused_requests_do_not_use_up_the_ceiling_and_failed_ones_do(HttpStatusCode status, bool reached, int? calls)
    {
        var (client, _) = Stub(Refusal, status);
        var trial = await Given.TrialAsync(client, timeout: TimeSpan.FromSeconds(180), clock: new TestClock());

        Assert.Equal(reached, trial.Events.Any(item => item.Message.Contains("cost ceiling")));
        if (calls is not null) Assert.Equal(calls, trial.Budget.Totals.Calls);
        Assert.All(trial.Budget.Calls, call => Assert.Equal((CallOutcome.Error, 0m), (call.Outcome, call.CostUsd)));
    }

    [Fact]
    public void Without_a_key_it_is_not_ready() =>
        Assert.False(new OpenRouterModelClient(new HttpClient(), " ", new HashSet<string>(), TimeProvider.System).IsReady);
}

// The stand-in command is a shell script, so these run on Linux and macOS, not on Windows.
[System.Runtime.Versioning.UnsupportedOSPlatform("windows")]
public sealed class ClaudeCodeModelClientTests : IDisposable
{
    private const string Good = """
        {"is_error":false,"subtype":"success","stop_reason":"tool_use","duration_api_ms":5176,"total_cost_usd":0.02508,
         "usage":{"input_tokens":2,"cache_creation_input_tokens":1824,"cache_read_input_tokens":500,"output_tokens":524},
         "modelUsage":{"small-helper":{"outputTokens":3},"claude-served-1":{"outputTokens":524}},"result":"{\"a\":1}","structured_output":{"a":1}}
        """;

    private static readonly ModelRequest Request = new("jon-snow", "claude-asked-1", "SYSTEM with \"quotes\"\nand lines", "USER é", "{\"type\":\"object\"}");
    private readonly string _folder = Directory.CreateTempSubdirectory("tribunal-stub-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    /// <summary>A stand-in for the claude command that notes how it was called.</summary>
    private ClaudeCodeModelClient Stub(string output, int exitCode = 0, string extra = "")
    {
        File.WriteAllText(Path.Combine(_folder, "reply"), output);
        var script = Path.Combine(_folder, "claude");
        File.WriteAllText(script, $"""
            #!/bin/bash
            printf '%s\0' "$@" > '{_folder}/args'
            pwd > '{_folder}/cwd'
            ls -A > '{_folder}/files'
            env > '{_folder}/env'
            echo $$ > '{_folder}/pid'
            {extra}
            cat > '{_folder}/stdin'
            cat '{_folder}/reply'
            exit {exitCode}
            """.Replace("\r", ""));
        File.SetUnixFileMode(script, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        return new ClaudeCodeModelClient(script);
    }

    private string Seen(string name) => File.ReadAllText(Path.Combine(_folder, name));

    [Fact]
    public async Task It_starts_a_bare_process_in_an_empty_folder_and_cleans_up()
    {
        await Stub(Good).AskAsync(Request, CancellationToken.None);

        Assert.Equal(
            [
                "-p", "--safe-mode", "--strict-mcp-config", "--tools", "", "--setting-sources", "", "--no-session-persistence",
                "--system-prompt", Request.System, "--json-schema", Request.AnswerSchema, "--effort", "medium",
                "--model", "claude-asked-1", "--output-format", "json",
            ],
            Seen("args").Split('\0')[..^1]);
        Assert.Equal("USER é", Seen("stdin"));
        Assert.Equal("", Seen("files"));
        Assert.False(Directory.Exists(Seen("cwd").Trim()));
    }

    [Fact]
    public async Task AC18_The_process_does_not_inherit_our_secrets()
    {
        Environment.SetEnvironmentVariable("OPENROUTER_API_KEY", "or-secret");
        Environment.SetEnvironmentVariable("Tribunal__AccessCode", "code-secret");
        try
        {
            await Stub(Good).AskAsync(Request, CancellationToken.None);
        }
        finally
        {
            Environment.SetEnvironmentVariable("OPENROUTER_API_KEY", null);
            Environment.SetEnvironmentVariable("Tribunal__AccessCode", null);
        }

        Assert.DoesNotContain("-secret", Seen("env"));
    }

    [Fact]
    public async Task AC12_It_reads_the_answer_tokens_cost_and_served_model()
    {
        var reply = await Stub(Good).AskAsync(Request, CancellationToken.None);

        Assert.Equal(("{\"a\":1}", "claude-served-1"), (reply.Text, reply.ServedModel));
        Assert.Equal(new ModelUsage(2326, 500, 524, 0.02508m, CostSource.ListPriceEquivalent), reply.Usage);
        Assert.Null(reply.Unusable);
    }

    [Fact]
    public async Task AC09_Without_structured_output_the_plain_result_goes_to_the_checks()
    {
        var node = JsonNode.Parse(Good)!.AsObject();
        node.Remove("structured_output");
        node["result"] = "Just prose.";

        Assert.Equal("Just prose.", (await Stub(node.ToJsonString()).AskAsync(Request, CancellationToken.None)).Text);
    }

    [Fact]
    public async Task AC09_A_cut_off_reply_is_unusable()
    {
        var node = JsonNode.Parse(Good)!;
        node["stop_reason"] = "max_tokens";

        Assert.NotNull((await Stub(node.ToJsonString()).AskAsync(Request, CancellationToken.None)).Unusable);
    }

    [Fact]
    public async Task AC12_An_error_reply_keeps_its_cost_and_drops_its_text()
    {
        var node = JsonNode.Parse(Good)!;
        node["is_error"] = true;
        node["subtype"] = "error_during_execution";
        node["result"] = "private text";
        var exception = await Assert.ThrowsAsync<ModelCallException>(() => Stub(node.ToJsonString(), exitCode: 1).AskAsync(Request, CancellationToken.None));

        Assert.Equal(0.02508m, exception.Usage.CostUsd);
        Assert.Contains("error_during_execution", exception.Message);
        Assert.DoesNotContain("private text", exception.Message);
    }

    [Theory]
    [InlineData("", 1)]
    [InlineData("not json", 0)]
    [InlineData("[1]", 0)]
    public async Task An_unreadable_reply_is_an_error(string output, int exitCode) =>
        await Assert.ThrowsAsync<ModelCallException>(() => Stub(output, exitCode).AskAsync(Request, CancellationToken.None));

    [Fact]
    public async Task A_missing_command_is_an_error_and_not_ready()
    {
        var client = new ClaudeCodeModelClient(Path.Combine(_folder, "nowhere"));

        Assert.False(client.IsReady);
        await Assert.ThrowsAsync<ModelCallException>(() => client.AskAsync(Request, CancellationToken.None));
        Assert.True(Stub(Good).IsReady);
    }

    [Fact]
    public async Task AC09_Cancelling_kills_the_process()
    {
        using var stop = new CancellationTokenSource(500);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Stub(Good, extra: "sleep 60").AskAsync(Request, stop.Token));

        var pid = int.Parse(Seen("pid"));
        Assert.False(Directory.Exists($"/proc/{pid}") && !File.ReadAllText($"/proc/{pid}/stat").Contains(") Z "));
        Assert.False(Directory.Exists(Seen("cwd").Trim()));
    }
}

public sealed class ScriptedModelClientTests
{
    [Fact]
    public async Task It_plays_all_seven_roles_through_the_same_checks()
    {
        var trial = await Given.TrialAsync(new ScriptedModelClient(TimeSpan.Zero), Given.Docket.Panels.Single(panel => panel.Id == "scripted"));

        Assert.Equal(TrialStatus.Completed, trial.Status);
        Assert.Equal(7, trial.Budget.Totals.Calls);
        Assert.True(trial.Scripted);
        Assert.Equal((0m, 0L), (trial.TotalCostUsd, trial.Budget.Totals.InputTokens));
        Assert.All(trial.Budget.Calls, call => Assert.Equal(CostSource.None, call.CostSource));
    }

    [Fact]
    public async Task AC23_A_scripted_protocol_says_so()
    {
        var trial = await Given.TrialAsync(new ScriptedModelClient(TimeSpan.Zero), Given.Docket.Panels.Single(panel => panel.Id == "scripted"));

        Assert.Contains("**Scripted trial.**", ProtocolWriter.Write(Given.Docket.Case.ChargeSheet, trial));
    }
}
