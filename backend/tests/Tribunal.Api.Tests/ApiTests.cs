using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.DependencyInjection;
using Tribunal.Core;
using Tribunal.Data.ModelClients;
using Tribunal.Services;
using Tribunal.Tests;

namespace Tribunal.Api.Tests;

public sealed class ApiTests(TestDatabase database) : IClassFixture<TestDatabase>, IAsyncLifetime
{
    public Task InitializeAsync() => database.EmptyAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private ApiHost Host(GatedModel? model = null, params (string Key, string? Value)[] settings) =>
        new(database.ConnectionString, model ?? new GatedModel(), settings.ToDictionary(item => item.Key, item => item.Value));

    private static HttpRequestMessage Start(string? code = ApiHost.Code, string body = "{\"panelId\":\"scripted\"}")
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/trials") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        if (code is not null) request.Headers.Add("X-Access-Code", code);
        return request;
    }

    private static async Task<string> StartedAsync(HttpClient client, string body = "{\"panelId\":\"scripted\"}")
    {
        using var response = await client.SendAsync(Start(body: body));
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var id = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        Assert.Equal($"/api/trials/{id}", response.Headers.Location!.ToString());
        return id;
    }

    private static async Task<List<(int Id, string Type, JsonElement Data)>> EventsAsync(HttpClient client, string id, int? after = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/trials/{id}/events");
        if (after is not null) request.Headers.Add("Last-Event-ID", after.ToString());
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType!.MediaType);
        var text = await response.Content.ReadAsStringAsync().WaitAsync(TimeSpan.FromSeconds(20)); // ends only when the server closes
        return [.. text.Split("\n\n", StringSplitOptions.RemoveEmptyEntries).Where(block => !block.StartsWith(':')).Select(block =>
        {
            var match = Regex.Match(block, @"\Aid: (\d+)\nevent: (\S+)\ndata: (.+)\z");
            Assert.True(match.Success, block);
            return (int.Parse(match.Groups[1].Value), match.Groups[2].Value, JsonSerializer.Deserialize<JsonElement>(match.Groups[3].Value));
        })];
    }

    private static async Task AssertProblemAsync(HttpStatusCode expected, HttpResponseMessage response, string? title = null)
    {
        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType!.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)expected, problem.GetProperty("status").GetInt32());
        if (title is not null) Assert.Equal(title, problem.GetProperty("title").GetString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("wrong")]
    [InlineData("the-test-access-codE")]
    public async Task AC16_A_wrong_or_missing_code_gets_401_and_calls_no_model(string? code)
    {
        var model = new GatedModel();
        await using var host = Host(model);
        var client = host.CreateClient();

        await AssertProblemAsync(HttpStatusCode.Unauthorized, await client.SendAsync(Start(code)));
        await AssertProblemAsync(HttpStatusCode.BadRequest, await client.SendAsync(Start(code, body: "{not json"))); // the panel is looked up first

        Assert.Equal(0, model.Calls);
        Assert.Equal("[]", await client.GetStringAsync("/api/trials"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public async Task AC16_With_no_code_configured_nobody_can_start(string? configured)
    {
        var model = new GatedModel();
        await using var host = Host(model, ("Tribunal:AccessCode", configured));
        var client = host.CreateClient();

        foreach (var code in new[] { null, "", ApiHost.Code })
            await AssertProblemAsync(HttpStatusCode.Unauthorized, await client.SendAsync(Start(code)));
        Assert.Equal(0, model.Calls);
        Assert.False((await client.GetFromJsonAsync<JsonElement>("/api/health")).GetProperty("liveTrials").GetBoolean());
    }

    [Fact]
    public async Task AC16_Guessing_is_cut_off_after_a_few_wrong_codes()
    {
        await using var host = Host();
        var client = host.CreateClient();
        for (var attempt = 0; attempt < 5; attempt++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(Start($"guess {attempt}"))).StatusCode);

        // The right code no longer helps either, or a guesser would learn that it is right.
        using var response = await client.SendAsync(Start());
        await AssertProblemAsync(HttpStatusCode.TooManyRequests, response, "Too many wrong access codes from this address. Try again later."); // the contract fixes these words
        Assert.NotNull(response.Headers.RetryAfter);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/trials")).StatusCode);
    }

    private const string FreePanel = "{\"panelId\":\"free-models\"}";
    private const string MixedPanel = "{\"panelId\":\"mixed\"}";

    /// <summary>A server that has a key for OpenRouter, and beside the real panels one with a single paid seat.</summary>
    private async Task WithMixedPanelAsync(GatedModel model, Func<HttpClient, Task> test, params (string Key, string? Value)[] settings)
    {
        var root = Directory.CreateTempSubdirectory("tribunal-content-").FullName;
        try
        {
            ContentCopy.To(root);
            var file = await File.ReadAllTextAsync(Path.Combine(root, "config/panels/free-models.json"));
            var last = file.LastIndexOf(":free\"", StringComparison.Ordinal);
            await File.WriteAllTextAsync(Path.Combine(root, "config/panels/mixed.json"), file.Remove(last, ":free".Length).Replace("\"free-models\"", "\"mixed\""));
            await using var host = Host(model, [("Tribunal:ContentRoot", root), .. settings]);
            await test(host.CreateClient());
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Theory]
    [InlineData(null, ApiHost.Code)]
    [InlineData("", ApiHost.Code)]
    [InlineData("wrong", ApiHost.Code)]
    [InlineData(null, null)] // a server without any code
    [InlineData("wrong", null)]
    public async Task AC16_Anyone_may_start_a_panel_of_free_models(string? sent, string? configured)
    {
        var model = new GatedModel(provider: Provider.OpenRouter);
        await using var host = Host(model, ("Tribunal:AccessCode", configured));
        var client = host.CreateClient();

        using var response = await client.SendAsync(Start(sent, FreePanel));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var id = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        Assert.Equal("completed", (await EventsAsync(client, id))[^1].Data.GetProperty("status").GetString());
        Assert.Equal(7, model.Calls);
    }

    [Theory]
    [InlineData(ApiHost.Code)]
    [InlineData(null)]
    public async Task AC16_One_paid_seat_closes_a_panel_of_free_models(string? configured)
    {
        var model = new GatedModel(provider: Provider.OpenRouter);
        await WithMixedPanelAsync(model, async client =>
        {
            foreach (var code in new[] { null, "", "wrong" })
                await AssertProblemAsync(HttpStatusCode.Unauthorized, await client.SendAsync(Start(code, MixedPanel)));
            Assert.Equal(0, model.Calls);
            Assert.Equal("[]", await client.GetStringAsync("/api/trials"));
        }, ("Tribunal:AccessCode", configured));
    }

    [Fact]
    public async Task AC16_An_address_that_is_shut_out_can_still_start_an_open_panel() =>
        await WithMixedPanelAsync(new GatedModel(provider: Provider.OpenRouter), async client =>
        {
            for (var attempt = 0; attempt < 5; attempt++)
                Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(Start("wrong", MixedPanel))).StatusCode);
            await AssertProblemAsync(HttpStatusCode.TooManyRequests, await client.SendAsync(Start(body: MixedPanel)));

            using var open = await client.SendAsync(Start(null, FreePanel));
            Assert.Equal(HttpStatusCode.Accepted, open.StatusCode);
            await AssertProblemAsync(HttpStatusCode.TooManyRequests, await client.SendAsync(Start(body: MixedPanel))); // and stays shut out
        });

    [Fact]
    public async Task AC16_A_wrong_code_on_an_open_panel_does_not_count() =>
        await WithMixedPanelAsync(new GatedModel(provider: Provider.OpenRouter), async client =>
        {
            for (var attempt = 0; attempt < 6; attempt++)
            {
                using var open = await client.SendAsync(Start("wrong", FreePanel));
                Assert.Equal(HttpStatusCode.Accepted, open.StatusCode);
                await EventsAsync(client, (await open.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!);
            }

            await StartedAsync(client, MixedPanel); // the right code still works
        });

    /// <summary>What a page of another site can send without asking the server first (a CORS "simple request").</summary>
    [Theory]
    [InlineData("text/plain")]
    [InlineData("text/plain;application/json")]
    [InlineData("application/x-www-form-urlencoded")]
    [InlineData("multipart/form-data; boundary=x")]
    [InlineData(null)]
    public async Task AC16_A_page_of_another_site_cannot_start_an_open_panel(string? contentType)
    {
        var model = new GatedModel(provider: Provider.OpenRouter);
        await using var host = Host(model);
        var client = host.CreateClient();
        HttpRequestMessage Simple(string? type)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/trials") { Content = new ByteArrayContent(Encoding.UTF8.GetBytes(FreePanel)) };
            if (type is not null) Assert.True(request.Content.Headers.TryAddWithoutValidation("Content-Type", type));
            request.Headers.Add("Origin", "https://bad.example");
            return request;
        }

        await AssertProblemAsync(HttpStatusCode.BadRequest, await client.SendAsync(Simple(contentType)));
        Assert.Equal(0, model.Calls);
        Assert.Equal("[]", await client.GetStringAsync("/api/trials"));

        // JSON would start the trial, but for JSON a browser asks first, and another site gets no permission.
        using var question = new HttpRequestMessage(HttpMethod.Options, "/api/trials");
        question.Headers.Add("Origin", "https://bad.example");
        question.Headers.Add("Access-Control-Request-Method", "POST");
        question.Headers.Add("Access-Control-Request-Headers", "content-type");
        Assert.False((await client.SendAsync(question)).Headers.Contains("Access-Control-Allow-Origin"));
        using var json = await client.SendAsync(Simple("application/json"));
        Assert.Equal(HttpStatusCode.Accepted, json.StatusCode);
    }

    [Theory]
    [InlineData(Provider.OpenRouter, null, true)] // the free panel is open
    [InlineData(Provider.OpenRouter, ApiHost.Code, true)]
    [InlineData(Provider.Scripted, null, false)] // what could run needs a code that nobody has
    [InlineData(Provider.Scripted, ApiHost.Code, true)]
    [InlineData(Provider.ClaudeCode, ApiHost.Code, true)]
    [InlineData((Provider)99, ApiHost.Code, false)] // no panel can run
    public async Task AC16_Live_trials_means_that_some_panel_can_be_started(Provider provider, string? configured, bool expected)
    {
        await using var host = Host(new GatedModel(provider: provider), ("Tribunal:AccessCode", configured));
        Assert.Equal(expected, (await host.CreateClient().GetFromJsonAsync<JsonElement>("/api/health")).GetProperty("liveTrials").GetBoolean());
    }

    [Theory]
    [InlineData("0", HttpStatusCode.TooManyRequests)] // the header is not trusted, so writing it changes nothing
    [InlineData("1", HttpStatusCode.Unauthorized)] // behind a known proxy each caller has an own count
    public async Task AC16_A_forwarded_address_counts_only_behind_a_trusted_proxy(string proxies, HttpStatusCode expected)
    {
        await using var host = Host(null, ("Tribunal:TrustedProxies", proxies));
        var client = host.CreateClient();
        var last = HttpStatusCode.OK;
        for (var caller = 1; caller <= 6; caller++)
        {
            using var request = Start("wrong");
            request.Headers.Add("X-Forwarded-For", $"203.0.113.{caller}");
            last = (await client.SendAsync(request)).StatusCode;
        }

        Assert.Equal(expected, last);
    }

    [Fact]
    public async Task AC17_A_second_trial_waits_for_the_first()
    {
        var model = new GatedModel(open: false);
        await using var host = Host(model);
        var client = host.CreateClient();
        var id = await StartedAsync(client);

        await AssertProblemAsync(HttpStatusCode.Conflict, await client.SendAsync(Start()));
        await AssertProblemAsync(HttpStatusCode.Conflict, await client.GetAsync($"/api/trials/{id}/protocol.md"));
        await AssertProblemAsync(HttpStatusCode.Conflict, await client.GetAsync($"/api/trials/{id}/budget.json"));

        model.Open();
        await EventsAsync(client, id);
        await StartedAsync(client);
    }

    [Fact]
    public async Task AC17_Only_so_many_trials_a_day()
    {
        var clock = new TestClock(new DateTimeOffset(2026, 12, 22, 21, 30, 0, 500, TimeSpan.Zero)); // two and a half hours before midnight
        await using var host = new ApiHost(database.ConnectionString, new GatedModel(), new() { ["Tribunal:DailyLimit"] = "1" }, clock);
        var client = host.CreateClient();
        await EventsAsync(client, await StartedAsync(client));

        using var refused = await client.SendAsync(Start());
        await AssertProblemAsync(HttpStatusCode.TooManyRequests, refused, "No more trials can start today."); // the contract fixes these words
        Assert.Equal(TimeSpan.FromSeconds(9000), refused.Headers.RetryAfter?.Delta);
        await database.SqlAsync("update trials set started_at = started_at - interval '1 day'");
        await StartedAsync(client);
    }

    [Fact]
    public async Task AC17_The_limits_hold_for_an_open_panel_too()
    {
        var model = new GatedModel(open: false, provider: Provider.OpenRouter);
        await using var host = Host(model, ("Tribunal:DailyLimit", "1"));
        var client = host.CreateClient();
        using var first = await client.SendAsync(Start(null, FreePanel));
        Assert.Equal(HttpStatusCode.Accepted, first.StatusCode);

        await AssertProblemAsync(HttpStatusCode.Conflict, await client.SendAsync(Start(null, FreePanel)));

        model.Open();
        await EventsAsync(client, (await first.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!);
        using var refused = await client.SendAsync(Start(null, FreePanel));
        await AssertProblemAsync(HttpStatusCode.TooManyRequests, refused);
        Assert.NotNull(refused.Headers.RetryAfter);
        Assert.Equal(7, model.Calls);
    }

    [Fact]
    public async Task AC17_Of_many_open_starts_at_the_same_moment_only_one_runs()
    {
        const int starts = 20;
        var model = new GatedModel(open: false, provider: Provider.OpenRouter); // the trial that wins cannot end before every answer is in
        await using var host = Host(model);
        var client = host.CreateClient();

        var answers = await Task.WhenAll(Enumerable.Range(0, starts).Select(_ => Task.Run(() => client.SendAsync(Start(null, FreePanel)))));

        var started = Assert.Single(answers, answer => answer.StatusCode == HttpStatusCode.Accepted);
        foreach (var answer in answers.Where(answer => answer != started)) await AssertProblemAsync(HttpStatusCode.Conflict, answer);
        var id = (await started.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        Assert.Equal(id, Assert.Single((await client.GetFromJsonAsync<JsonElement>("/api/trials")).EnumerateArray()).GetProperty("id").GetString());

        model.Open();
        await EventsAsync(client, id);
        Assert.Equal(7, model.Calls);
    }

    [Fact]
    public void AC17_Five_trials_a_day_unless_set_otherwise()
    {
        Assert.Equal(5, new ServerOptions().DailyLimit);
        var file = JsonSerializer.Deserialize<JsonElement>(File.ReadAllText(Path.Combine(CaseLoader.FindRoot(AppContext.BaseDirectory), "backend/Tribunal.Api/appsettings.json")));
        Assert.Equal(5, file.GetProperty("Tribunal").GetProperty("DailyLimit").GetInt32());
    }

    [Theory]
    [InlineData("{\"panelId\":\"nowhere\"}")]
    [InlineData("{\"panelId\":\"one-model\"}")] // claude-code never runs on a server
    [InlineData("{}")]
    [InlineData("null")]
    [InlineData("{not json")]
    [InlineData("")]
    public async Task An_unknown_or_unusable_panel_gets_400(string body)
    {
        await using var host = Host();
        var client = host.CreateClient();
        await AssertProblemAsync(HttpStatusCode.BadRequest, await client.SendAsync(Start(body: body)));
        await AssertProblemAsync(HttpStatusCode.BadRequest, await client.SendAsync(Start(code: null, body: body))); // the panel is looked up before the code
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)] // chunked, so the length is not known beforehand
    public async Task A_body_that_is_too_large_gets_413_and_starts_nothing(bool withLength)
    {
        var model = new GatedModel();
        await using var host = Host(model);
        host.UseKestrel(0); // the test server has no limit to exceed
        var client = host.CreateClient();
        HttpRequestMessage Large(string code)
        {
            var request = Start(code, $"{{\"panelId\":\"scripted\",\"more\":\"{new string('x', 5000)}\"}}");
            request.Headers.TransferEncodingChunked = !withLength;
            return request;
        }

        await AssertProblemAsync(HttpStatusCode.RequestEntityTooLarge, await client.SendAsync(Large(ApiHost.Code)));
        await AssertProblemAsync(HttpStatusCode.RequestEntityTooLarge, await client.SendAsync(Large("wrong"))); // the body is read before the code
        Assert.Equal(0, model.Calls);
        await StartedAsync(client);
    }

    [Fact]
    public async Task The_event_stream_sends_the_whole_trial_and_closes()
    {
        var model = new GatedModel(open: false);
        await using var host = Host(model);
        var client = host.CreateClient();
        var id = await StartedAsync(client);

        var reading = EventsAsync(client, id); // connected while the trial waits, so most events arrive live
        await Task.Delay(300);
        Assert.False(reading.IsCompleted);
        model.Open();
        var live = await reading;

        Assert.Equal(Enumerable.Range(1, live.Count), live.Select(item => item.Id));
        Assert.Equal("trial.finished", live[^1].Type);
        Assert.Equal("completed", live[^1].Data.GetProperty("status").GetString());
        Assert.Equal(4, live.Count(item => item.Data.GetProperty("argument").ValueKind == JsonValueKind.Object));
        Assert.Equal(3, live.Count(item => item.Data.GetProperty("ruling").ValueKind == JsonValueKind.Object));

        var replay = await EventsAsync(client, id);
        Assert.Equal(live.Select(item => item.Data.GetRawText()), replay.Select(item => item.Data.GetRawText()));
        Assert.Equal(replay.Skip(5).Select(item => item.Id), (await EventsAsync(client, id, after: 5)).Select(item => item.Id));

        // Nothing is left to send: 204 tells the browser not to reconnect.
        using var done = new HttpRequestMessage(HttpMethod.Get, $"/api/trials/{id}/events");
        done.Headers.Add("Last-Event-ID", live.Count.ToString());
        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(done)).StatusCode);
    }

    [Fact]
    public async Task A_finished_trial_can_be_read_listed_and_downloaded()
    {
        await using var host = Host();
        var client = host.CreateClient();
        var id = await StartedAsync(client);
        await EventsAsync(client, id);

        var trial = await client.GetFromJsonAsync<JsonElement>($"/api/trials/{id}");
        Assert.Equal("completed", trial.GetProperty("status").GetString());
        Assert.Equal(3, trial.GetProperty("rulings").GetArrayLength());
        Assert.Equal(id, (await client.GetFromJsonAsync<JsonElement>("/api/trials"))[0].GetProperty("id").GetString());

        using var protocol = await client.GetAsync($"/api/trials/{id}/protocol.md");
        Assert.Equal(("text/markdown", "attachment"), (protocol.Content.Headers.ContentType!.MediaType, protocol.Content.Headers.ContentDisposition!.DispositionType));
        Assert.Contains("## The three verdicts", await protocol.Content.ReadAsStringAsync());
        using var budget = await client.GetAsync($"/api/trials/{id}/budget.json");
        Assert.Equal("attachment", budget.Content.Headers.ContentDisposition!.DispositionType);
        Assert.True(JsonElement.DeepEquals(trial.GetProperty("budget"), await budget.Content.ReadFromJsonAsync<JsonElement>()));
    }

    [Fact]
    public async Task AC05_No_answer_of_the_API_combines_the_verdicts()
    {
        await using var host = Host();
        var client = host.CreateClient();
        var id = await StartedAsync(client);
        await EventsAsync(client, id);

        var names = new HashSet<string>();
        void Collect(JsonElement element)
        {
            if (element.ValueKind == JsonValueKind.Array) foreach (var item in element.EnumerateArray()) Collect(item);
            if (element.ValueKind == JsonValueKind.Object)
                foreach (var property in element.EnumerateObject())
                {
                    names.Add(property.Name);
                    Collect(property.Value);
                }
        }

        foreach (var path in new[] { "/api/trials", $"/api/trials/{id}", "/api/panels", "/api/health" }) Collect(await client.GetFromJsonAsync<JsonElement>(path));

        Assert.Equal(["verdict"], names.Where(name => name.Contains("verdict", StringComparison.OrdinalIgnoreCase)));
        Assert.DoesNotContain(names, name => Regex.IsMatch(name, "majority|overall|tally|score|consensus|winner|decision", RegexOptions.IgnoreCase));
    }

    [Fact]
    public async Task The_case_and_the_panels_follow_the_contract()
    {
        await using var host = Host();
        var client = host.CreateClient();

        var caseFile = await client.GetFromJsonAsync<JsonElement>("/api/case");
        Assert.Equal(8, caseFile.GetProperty("chargeSheet").GetProperty("facts").GetArrayLength());
        Assert.Equal(7, caseFile.GetProperty("agents").GetArrayLength());
        Assert.StartsWith("# Jon Snow", caseFile.GetProperty("agents")[0].GetProperty("promptText").GetString());
        Assert.Equal(JsonValueKind.Null, caseFile.GetProperty("agents")[4].GetProperty("side").ValueKind);

        var panels = (await client.GetFromJsonAsync<JsonElement>("/api/panels")).EnumerateArray().ToDictionary(panel => panel.GetProperty("id").GetString()!);
        Assert.True(panels["scripted"].GetProperty("usable").GetBoolean());
        Assert.False(panels["one-model"].GetProperty("usable").GetBoolean());
        Assert.True(panels["scripted"].GetProperty("needsCode").GetBoolean());
        Assert.False(panels["free-models"].GetProperty("needsCode").GetBoolean());

        var health = await client.GetFromJsonAsync<JsonElement>("/api/health");
        Assert.Equal(("ok", true), (health.GetProperty("status").GetString(), health.GetProperty("liveTrials").GetBoolean()));
    }

    [Theory]
    [InlineData("/api/trials/nothing")]
    [InlineData("/api/trials/nothing/events")]
    [InlineData("/api/trials/nothing/protocol.md")]
    [InlineData("/api/trials/nothing/budget.json")]
    [InlineData("/api/elsewhere")]
    public async Task What_does_not_exist_is_404(string path)
    {
        await using var host = Host();
        await AssertProblemAsync(HttpStatusCode.NotFound, await host.CreateClient().GetAsync(path));
    }

    [Fact]
    public async Task AC18_The_code_and_the_key_reach_no_log_no_answer_and_no_record()
    {
        const string key = "sk-or-the-test-key";
        await using var host = Host(null, ("OPENROUTER_API_KEY", key));
        var client = host.CreateClient();
        await client.SendAsync(Start("almost-the-right-code"));
        var id = await StartedAsync(client);
        await EventsAsync(client, id);

        var everything = new StringBuilder(await database.DumpAsync());
        foreach (var path in new[] { "/api/health", "/api/case", "/api/panels", "/api/trials", $"/api/trials/{id}", $"/api/trials/{id}/protocol.md" })
            everything.Append(await client.GetStringAsync(path));
        Assert.NotEmpty(host.Logs);
        everything.AppendJoin('\n', host.Logs);

        Assert.DoesNotContain(ApiHost.Code, everything.ToString());
        Assert.DoesNotContain(key, everything.ToString());
        Assert.DoesNotContain("almost-the-right-code", everything.ToString());
    }

    /// <summary>A provider that fails in every way it can, and repeats the key each time.</summary>
    private sealed class LeakyProvider : HttpMessageHandler
    {
        private int _calls;
        public ConcurrentQueue<string> Keys { get; } = new();

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var key = request.Headers.Authorization!.Parameter!;
            Keys.Enqueue(key);
            HttpResponseMessage Reply(HttpStatusCode status, string body) => new(status) { RequestMessage = request, ReasonPhrase = key, Content = new StringContent(body) };
            return (Interlocked.Increment(ref _calls) % 5) switch
            {
                0 => throw new HttpRequestException($"No route for Bearer {key}"),
                1 => Task.FromResult(Reply(HttpStatusCode.Unauthorized, $"{{\"error\":{{\"message\":\"bad key {key}\"}}}}")),
                2 => Task.FromResult(Reply(HttpStatusCode.OK, $"{{\"error\":{{\"code\":429,\"message\":\"{key}\"}}}}")),
                3 => Task.FromResult(Reply(HttpStatusCode.OK, $"<html>{key}</html>")),
                _ => Task.FromResult(Reply(HttpStatusCode.OK, $"{{\"choices\":[{{\"finish_reason\":\"stop\",\"message\":{{\"content\":\"{key}\"}}}}]}}")),
            };
        }
    }

    [Fact]
    public async Task AC18_The_client_that_holds_the_key_leaks_it_nowhere_when_the_provider_fails()
    {
        const string key = "sk-or-the-test-key";
        var root = Directory.CreateTempSubdirectory("tribunal-content-").FullName;
        try
        {
            ContentCopy.To(root);

            var panel = (await File.ReadAllTextAsync(Path.Combine(root, "config/panels/one-model.json"))).Replace("\"claude-code\"", "\"openrouter\"").Replace("\"one-model\"", "\"paid\"");
            await File.WriteAllTextAsync(Path.Combine(root, "config/panels/paid.json"), panel);

            var provider = new LeakyProvider();
            var settings = new Dictionary<string, string?> { ["OPENROUTER_API_KEY"] = key, ["Tribunal:ContentRoot"] = root };
            await using var host = new ApiHost(database.ConnectionString, model: null, settings, new TestClock(), provider);
            var client = host.CreateClient();
            var id = await StartedAsync(client, "{\"panelId\":\"paid\"}");
            var events = await EventsAsync(client, id);

            Assert.True(provider.Keys.Count >= 5); // every kind of failure came up
            Assert.All(provider.Keys, sent => Assert.Equal(key, sent));
            var everything = new StringBuilder(await database.DumpAsync()).AppendJoin('\n', host.Logs).AppendJoin('\n', events.Select(item => item.Data.GetRawText()));
            foreach (var path in new[] { "/api/health", "/api/case", "/api/panels", "/api/trials", $"/api/trials/{id}", $"/api/trials/{id}/protocol.md", $"/api/trials/{id}/budget.json" })
                everything.Append(await client.GetStringAsync(path));
            Assert.Contains("OpenRouter could not be reached.", everything.ToString());
            Assert.DoesNotContain(key, everything.ToString());
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData("{")]
    public async Task AC26_The_server_does_not_start_without_a_good_models_file(string? content)
    {
        var root = Directory.CreateTempSubdirectory("tribunal-content-").FullName;
        try
        {
            ContentCopy.To(root);
            var file = Path.Combine(root, "config/models.json");
            if (content is null) File.Delete(file);
            else await File.WriteAllTextAsync(file, content);

            await using var host = Host(null, ("Tribunal:ContentRoot", root));
            var refusal = Assert.Throws<CaseRefusedException>(() => host.CreateClient());
            Assert.Contains("models.json", Assert.Single(refusal.Problems));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    /// <summary>Keeps every request and turns it away.</summary>
    private sealed class Listener : HttpMessageHandler
    {
        public ConcurrentQueue<string> Bodies { get; } = new();

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Bodies.Enqueue(await request.Content!.ReadAsStringAsync(cancellationToken));
            return new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = new StringContent("") };
        }
    }

    [Fact]
    public async Task AC26_The_server_takes_the_list_from_the_models_file()
    {
        var listener = new Listener();
        await using var host = new ApiHost(database.ConnectionString, model: null, new() { ["OPENROUTER_API_KEY"] = "sk-or-the-test-key" }, new TestClock(), listener);
        var client = host.CreateClient();
        await EventsAsync(client, await StartedAsync(client, "{\"panelId\":\"free-models\"}"));

        var strict = listener.Bodies.Select(body => JsonSerializer.Deserialize<JsonElement>(body))
            .ToLookup(body => body.GetProperty("model").GetString()!, body => body.TryGetProperty("response_format", out _));
        Assert.Equal([false], strict["nvidia/nemotron-3-ultra-550b-a55b:free"].Distinct());
        Assert.Equal([false], strict["nvidia/nemotron-3.5-lightning:free"].Distinct());
        Assert.Equal([true], strict["particle-ai/particle-1:free"].Distinct());
    }

    [Fact]
    public async Task Only_configured_origins_may_call_from_a_browser()
    {
        await using var host = Host(null, ("Tribunal:AllowedOrigins:0", "https://good.example"));
        var client = host.CreateClient();

        async Task<bool> AllowedAsync(string origin)
        {
            using var request = new HttpRequestMessage(HttpMethod.Options, "/api/trials");
            request.Headers.Add("Origin", origin);
            request.Headers.Add("Access-Control-Request-Method", "POST");
            request.Headers.Add("Access-Control-Request-Headers", "x-access-code,content-type");
            return (await client.SendAsync(request)).Headers.Contains("Access-Control-Allow-Origin");
        }

        Assert.True(await AllowedAsync("https://good.example"));
        Assert.False(await AllowedAsync("https://bad.example"));
    }

    [Fact]
    public async Task AC09_The_server_gives_a_call_300_seconds()
    {
        await using var host = Host();
        Assert.Equal(TimeSpan.FromSeconds(300), host.Services.GetRequiredService<TrialOptions>().CallTimeout);
        Assert.Equal(300, new ServerOptions().CallTimeoutSeconds); // when the settings file says nothing
    }

    [Fact]
    public async Task AC27_A_trial_that_runs_for_30_minutes_is_stopped_keeps_its_record_and_frees_the_court()
    {
        var model = new GatedModel(open: false, onlyAgent: "judge-b-harm-and-liberty");
        var clock = new HandClock(new DateTimeOffset(2026, 12, 23, 9, 0, 0, TimeSpan.Zero));
        // One call that is allowed to take an hour stands in for a trial of many slow ones.
        await using var host = new ApiHost(database.ConnectionString, model, new() { ["Tribunal:CallTimeoutSeconds"] = "3600" }, clock);
        var client = host.CreateClient();
        var id = await StartedAsync(client);
        async Task<Trial> TrialAsync() => TrialAssembler.ToTrial((await database.Store().FindAsync(id, CancellationToken.None))!);
        await UntilAsync(() => model.Calls == 7);
        using (var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10)))
            while ((await TrialAsync()).Rulings.Count(slot => slot.State == RulingState.Recorded) < 2) await Task.Delay(20, limit.Token);

        clock.Advance(new TimeSpan(0, 29, 59));
        await Task.Delay(300);
        Assert.Equal(TrialStatus.Running, (await TrialAsync()).Status);
        await AssertProblemAsync(HttpStatusCode.Conflict, await client.SendAsync(Start()));

        clock.Advance(TimeSpan.FromSeconds(1));
        Assert.Equal("trial.finished", (await EventsAsync(client, id))[^1].Type);
        var trial = await TrialAsync();
        Assert.Equal((TrialStatus.Failed, "The trial was stopped because it was still running after 30 minutes."), (trial.Status, trial.Failure));
        Assert.Equal(TimeSpan.FromMinutes(30), trial.FinishedAt - trial.StartedAt);

        // What was there stays, and the call that was cut off is on the record too (AC-12).
        Assert.Equal(4, trial.Arguments.Count);
        Assert.Equal([RulingState.Recorded, RulingState.NotRecorded, RulingState.Recorded], trial.Rulings.Select(slot => slot.State));
        Assert.Equal(6, trial.Budget.Calls.Count(call => call.Outcome == CallOutcome.Accepted));
        var cut = Assert.Single(trial.Budget.Calls, call => call.Outcome != CallOutcome.Accepted);
        Assert.Equal(("judge-b-harm-and-liberty", CallOutcome.Error, 1_800_000L), (cut.AgentId, cut.Outcome, cut.DurationMs));

        // The next trial can start, and the time the first one took does not count against it.
        model.Open();
        var next = await EventsAsync(client, await StartedAsync(client));
        Assert.Equal("completed", next[^1].Data.GetProperty("status").GetString());
    }

    [Fact]
    public async Task A_restart_ends_the_trial_that_was_running()
    {
        string id;
        await using (var host = Host(new GatedModel(open: false)))
            id = await StartedAsync(host.CreateClient());
        await database.SqlAsync("update trials set status = 'running', finished_at = null; delete from events where type = 'trial.finished'"); // as after a crash

        await using var next = Host();
        var trial = await next.CreateClient().GetFromJsonAsync<JsonElement>($"/api/trials/{id}");
        Assert.Equal("failed", trial.GetProperty("status").GetString());
        Assert.Contains("restarted", trial.GetProperty("failure").GetString());
    }

    [Fact]
    public async Task A_start_that_finds_another_server_at_work_leaves_its_trial_alone()
    {
        await using var other = Host(); // up before the trial starts, because a start-up does end every running trial
        var client = other.CreateClient();
        await using var host = Host(new GatedModel(open: false));
        var id = await StartedAsync(host.CreateClient());

        await AssertProblemAsync(HttpStatusCode.Conflict, await client.SendAsync(Start()));

        Assert.Equal("running", (await client.GetFromJsonAsync<JsonElement>($"/api/trials/{id}")).GetProperty("status").GetString());
    }

    [Fact]
    public async Task A_trial_that_breaks_does_not_end_the_trial_of_another_server()
    {
        var model = new GatedModel(open: false);
        await using var other = Host(new GatedModel(open: false));
        var client = other.CreateClient();
        await using var host = Host(model);
        await StartedAsync(host.CreateClient());
        await UntilAsync(() => model.Calls == 4);
        await database.EmptyAsync(); // the record of the first trial is gone, so its next line cannot be stored
        var id = await StartedAsync(client);

        model.Open();
        await UntilAsync(() => host.Logs.Any(line => line.Contains("broke off")));
        await host.Services.GetRequiredService<TrialRunner>().StopAsync(CancellationToken.None); // it is done with the broken trial

        Assert.Equal("running", (await client.GetFromJsonAsync<JsonElement>($"/api/trials/{id}")).GetProperty("status").GetString());
    }

    [Fact]
    public async Task A_trial_whose_end_could_not_be_stored_is_ended_by_the_next_start()
    {
        var model = new GatedModel(open: false);
        await using var host = Host(model);
        var client = host.CreateClient();
        var broken = await StartedAsync(client);
        await database.SqlAsync("alter table events rename to events_away");
        try
        {
            model.Open();
            await UntilAsync(() => host.Logs.Any(line => line.Contains("could not be stored")));
        }
        finally
        {
            await database.SqlAsync("alter table events_away rename to events");
        }

        await EventsAsync(client, await StartedAsync(client));

        var trial = await client.GetFromJsonAsync<JsonElement>($"/api/trials/{broken}");
        Assert.Equal("failed", trial.GetProperty("status").GetString());
        Assert.Contains("problem on the server", trial.GetProperty("failure").GetString());
    }

    private static async Task UntilAsync(Func<bool> condition)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        while (!condition()) await Task.Delay(20, limit.Token);
    }

    [Fact]
    public async Task A_stop_that_runs_out_of_time_is_logged_and_does_not_throw()
    {
        await using var host = Host(new GatedModel(open: false));
        await StartedAsync(host.CreateClient());

        await host.Services.GetRequiredService<TrialRunner>().StopAsync(new CancellationToken(canceled: true));

        Assert.Contains(host.Logs, line => line.Contains("did not end in time"));
    }

    /// <summary>Runs the real program: a test host does not stop the way a server does. Not for Windows.</summary>
    [Fact]
    [System.Runtime.Versioning.UnsupportedOSPlatform("windows")]
    public async Task Stopping_the_server_ends_the_trial_and_tells_whoever_is_watching()
    {
        var start = new ProcessStartInfo("dotnet", [typeof(Program).Assembly.Location]) { WorkingDirectory = AppContext.BaseDirectory, RedirectStandardOutput = true, RedirectStandardError = true };
        start.Environment["ASPNETCORE_URLS"] = "http://127.0.0.1:0";
        start.Environment["ConnectionStrings__Tribunal"] = database.ConnectionString;
        start.Environment["Tribunal__AccessCode"] = ApiHost.Code;
        start.Environment["Tribunal__ScriptedPauseMs"] = "60000";
        using var server = Process.Start(start)!;
        try
        {
            var log = new ConcurrentQueue<string>();
            var address = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
            void Read(object _, DataReceivedEventArgs line)
            {
                log.Enqueue(line.Data ?? "");
                if (Regex.Match(line.Data ?? "", @"listening on: (\S+)") is { Success: true } match) address.TrySetResult(match.Groups[1].Value);
            }

            server.OutputDataReceived += Read;
            server.ErrorDataReceived += Read;
            server.BeginOutputReadLine();
            server.BeginErrorReadLine();
            using var client = new HttpClient { BaseAddress = new Uri(await address.Task.WaitAsync(TimeSpan.FromSeconds(20))) };
            var id = await StartedAsync(client);
            var watching = EventsAsync(client, id);
            await Task.Delay(500);
            Assert.False(watching.IsCompleted);

            using (var kill = Process.Start("kill", ["-TERM", server.Id.ToString()])) await kill.WaitForExitAsync();
            using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10)); // a host kills a server that takes longer
            await server.WaitForExitAsync(limit.Token);

            var last = (await watching)[^1];
            Assert.Equal(("trial.finished", "failed"), (last.Type, last.Data.GetProperty("status").GetString()));
            Assert.True(server.ExitCode == 0, string.Join('\n', log));
            Assert.DoesNotContain(log, line => line.Contains("Exception"));
            var trial = TrialAssembler.ToTrial((await database.Store().FindAsync(id, CancellationToken.None))!);
            Assert.Equal((TrialStatus.Failed, 4, "The trial was stopped before it was over."), (trial.Status, trial.Budget.Totals.Calls, trial.Failure));
        }
        finally
        {
            if (!server.HasExited) server.Kill(entireProcessTree: true);
        }
    }
}
