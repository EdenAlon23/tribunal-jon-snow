using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Json;
using Tribunal.Cli;
using Tribunal.Core;
using Tribunal.Data.ModelClients;

namespace Tribunal.Tests;

public sealed class CliTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("tribunal-cli-").FullName;
    private readonly CancellationTokenSource _stop = new();
    private readonly StringWriter _output = new();
    private readonly StringWriter _errors = new();

    public void Dispose()
    {
        _stop.Dispose();
        Directory.Delete(_folder, recursive: true);
    }

    private string Recordings => Path.Combine(_folder, "recordings");

    private Task<int> CliAsync(params string[] args) => CliAsync(new ScriptedModelClient(TimeSpan.Zero), args);

    private Task<int> CliAsync(IModelClient model, params string[] args) =>
        new Commands(Given.Root, _ => [model], new(), _output, _errors).RunAsync(args, _stop.Token);

    private static T Read<T>(params string[] path) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(path)), TribunalJson.Options)!;

    [Fact]
    public async Task Run_writes_the_two_files_and_a_recording_without_a_database()
    {
        Assert.Equal(0, await CliAsync("run", "--panel", "scripted", "--out", Path.Combine(_folder, "runs"), "--recordings", Recordings));

        var run = Assert.Single(Directory.GetDirectories(Path.Combine(_folder, "runs")));
        var id = Path.GetFileName(run);
        Assert.Equal(["budget.json", "protocol.md"], Directory.GetFiles(run).Select(Path.GetFileName).Order());

        var trial = Read<Trial>(Recordings, $"{id}.json");
        Assert.Equal((id, TrialStatus.Completed), (trial.Id, trial.Status));
        Assert.Equal(Given.Json(trial.Budget), Given.Json(Read<Budget>(run, "budget.json")));
        foreach (var name in new[] { "protocol.md", "budget.json" })
            Assert.Equal(File.ReadAllText(Path.Combine(run, name)), File.ReadAllText(Path.Combine(Recordings, id, name)));
        Assert.Contains("Judge B has ruled.", _output.ToString());
    }

    [Fact]
    public async Task AC10_A_failed_run_still_leaves_its_files_and_exits_with_one()
    {
        var model = new FakeModel((_, _, _) => Task.FromResult(new ModelReply("prose", null, ModelUsage.None)), Provider.Scripted);

        Assert.Equal(1, await CliAsync(model, "run", "--panel", "scripted", "--out", _folder));
        var run = Assert.Single(Directory.GetDirectories(_folder));
        Assert.Equal(12, Read<Budget>(run, "budget.json").Totals.Calls);
        Assert.Contains("**The trial failed.**", File.ReadAllText(Path.Combine(run, "protocol.md")));
    }

    [Fact]
    public async Task AC12_A_stopped_run_still_writes_its_two_files_and_says_why()
    {
        var folders = 0;
        var model = new FakeModel(async (_, attempt, token) =>
        {
            Interlocked.Add(ref folders, Directory.GetDirectories(_folder).Length); // the place for the files is there before the first call
            await _stop.CancelAsync();
            await Task.Delay(Timeout.Infinite, token);
            throw new InvalidOperationException();
        }, Provider.Scripted);

        Assert.Equal(130, await CliAsync(model, "run", "--panel", "scripted", "--out", _folder));

        var run = Assert.Single(Directory.GetDirectories(_folder));
        Assert.True(folders > 0);
        Assert.Equal(["budget.json", "protocol.md"], Directory.GetFiles(run).Select(Path.GetFileName).Order());
        Assert.Contains("Status: failed.", File.ReadAllText(Path.Combine(run, "protocol.md")));
        Assert.Contains("The trial was stopped before it was over.", File.ReadAllText(Path.Combine(run, "protocol.md")));
        var budget = Read<Budget>(run, "budget.json");
        Assert.Equal(model.Requests.Count, budget.Totals.Calls);
        Assert.All(budget.Calls, call => Assert.Equal((CallOutcome.Error, CostSource.None), (call.Outcome, call.CostSource)));
    }

    [Theory]
    [InlineData("--out")]
    [InlineData("--recordings")]
    public async Task A_place_that_cannot_be_written_is_refused_before_any_call(string option)
    {
        var file = Path.Combine(_folder, "a-file");
        File.WriteAllText(file, "");
        var scripted = new FakeModel((_, _, _) => Task.FromResult(new ModelReply("", null, ModelUsage.None)), Provider.Scripted);

        string[] rest = option == "--out" ? [] : ["--out", Path.Combine(_folder, "runs")];
        Assert.Equal(2, await CliAsync(scripted, ["run", "--panel", "scripted", option, file, .. rest]));
        Assert.Empty(scripted.Requests);
        Assert.NotEmpty(_errors.ToString());
    }

    [Fact]
    public async Task Export_writes_the_case_the_panels_and_an_index_with_the_newest_first()
    {
        for (var run = 0; run < 2; run++)
        {
            await CliAsync("run", "--panel", "scripted", "--out", Path.Combine(_folder, "runs"), "--recordings", Recordings);
            await Task.Delay(5);
        }

        Assert.Equal(0, await CliAsync("export", "--recordings", Recordings));
        Assert.Equal(0, await CliAsync("export", "--recordings", Recordings)); // its own files are not trials

        Assert.Equal(7, Read<CaseFile>(Recordings, "case.json").Agents.Count);
        Assert.Contains(Read<List<Panel>>(Recordings, "panels.json"), panel => panel.Id == "one-model");
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(Recordings, "index.json")));
        Assert.Equal(2, index.RootElement.GetArrayLength());
        Assert.True(index.RootElement[0].GetProperty("startedAt").GetDateTime() > index.RootElement[1].GetProperty("startedAt").GetDateTime());
        Assert.False(index.RootElement[0].TryGetProperty("events", out _));
        Assert.True(index.RootElement[0].GetProperty("scripted").GetBoolean()); // AC-23
    }

    [Fact]
    public async Task Check_passes_on_the_repository_and_names_what_is_wrong_elsewhere()
    {
        Assert.Equal(0, await CliAsync("check"));

        ContentCopy.To(_folder);
        var sheet = Path.Combine(_folder, "case/TRB-JS-001/charge-sheet.json");
        File.WriteAllText(sheet, File.ReadAllText(sheet).Replace("\"NOT JUSTIFIED\"", "\"UNSURE\""));
        File.Delete(Path.Combine(_folder, "prompts/advocates/grey-worm/v1.md"));
        File.WriteAllText(Path.Combine(_folder, "config/panels/broken.json"), "{");

        Assert.Equal(1, await new Commands(_folder, _ => [], new(), _output, _errors).RunAsync(["check"], CancellationToken.None));
        Assert.Contains("JUSTIFIED and NOT JUSTIFIED", _errors.ToString());
        Assert.Contains("grey-worm", _errors.ToString());
        Assert.Contains("broken.json", _errors.ToString());
    }

    [Theory]
    [InlineData(null, "models.json")]
    [InlineData("", "models.json")]
    [InlineData("{", "models.json")]
    [InlineData("null", "models.json")]
    [InlineData("[]", "models.json")]
    [InlineData("{}", "schemaInPrompt")]
    [InlineData("{\"schemaInPromt\":[]}", "schemaInPromt")] // a typo in the name of the list
    [InlineData("{\"schemaInPrompt\":null}", "schemaInPrompt")]
    [InlineData("{\"schemaInPrompt\":\"maker/model\"}", "models.json")]
    [InlineData("{\"schemaInPrompt\":[\"nvidia/nemotron-3.5-lightning:free\",null]}", "no name")]
    [InlineData("{\"schemaInPrompt\":[\"nvidia/nemotron-3.5-lightnin:free\"]}", "nvidia/nemotron-3.5-lightnin:free")] // a typo in a model
    [InlineData("{\"schemaInPrompt\":[\"claude-opus-5-6\"]}", "claude-opus-5-6")] // seated, but not through OpenRouter
    public async Task AC26_Check_refuses_a_models_file_that_is_missing_or_wrong(string? content, string named)
    {
        ContentCopy.To(_folder);
        var file = Path.Combine(_folder, "config/models.json");
        if (content is null) File.Delete(file);
        else File.WriteAllText(file, content);

        Assert.Equal(1, await new Commands(_folder, _ => [], new(), _output, _errors).RunAsync(["check"], CancellationToken.None));
        Assert.Contains(named, Assert.Single(_errors.ToString().TrimEnd().Split('\n')));
    }

    [Fact]
    public async Task AC26_Check_names_the_models_that_get_the_schema_in_their_prompt()
    {
        Assert.Equal(0, await CliAsync("check"));

        Assert.NotEmpty(Given.Docket.SchemaInPrompt);
        Assert.All(Given.Docket.SchemaInPrompt, model => Assert.Contains($"{model}: schema in the prompt", _output.ToString()));
    }

    /// <summary>Keeps every request and answers in prose, which is refused without a wait.</summary>
    private sealed class Listener : HttpMessageHandler
    {
        public ConcurrentQueue<string> Bodies { get; } = new();

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Bodies.Enqueue(await request.Content!.ReadAsStringAsync(cancellationToken));
            return new HttpResponseMessage { Content = new StringContent("""{"choices":[{"finish_reason":"stop","message":{"content":"Prose."}}],"usage":{"cost":0}}""") };
        }
    }

    [Fact]
    public async Task AC26_A_run_takes_the_list_from_the_models_file()
    {
        using var network = new Listener();
        var commands = new Commands(Given.Root, docket => MachineClients.For(docket, network, "sk-or-the-test-key"), new(), _output, _errors);
        Assert.Equal(1, await commands.RunAsync(["run", "--panel", "free-models", "--out", _folder], CancellationToken.None));

        var strict = network.Bodies.Select(body => JsonSerializer.Deserialize<JsonElement>(body))
            .ToLookup(body => body.GetProperty("model").GetString()!, body => body.TryGetProperty("response_format", out _));
        Assert.Equal([false], strict["nvidia/nemotron-3-ultra-550b-a55b:free"].Distinct());
        Assert.Equal([false], strict["nvidia/nemotron-3.5-lightning:free"].Distinct());
        Assert.Equal([true], strict["particle-ai/particle-1:free"].Distinct());
    }

    [Theory]
    [InlineData]
    [InlineData("dance")]
    [InlineData("run")]
    [InlineData("run", "--panel")]
    [InlineData("run", "--panel", "nowhere")]
    [InlineData("run", "--panel", "one-model")] // no claude-code client here
    [InlineData("run", "--panel", "scripted", "--speed", "9")]
    public async Task A_command_it_does_not_understand_ends_with_two_and_runs_nothing(params string[] args)
    {
        Assert.Equal(2, await CliAsync(args));
        Assert.NotEmpty(_errors.ToString());
        Assert.Empty(_output.ToString());
    }
}

/// <summary>Runs the real program, because the fault this guards against was in how the process ends. Not for Windows.</summary>
[System.Runtime.Versioning.UnsupportedOSPlatform("windows")]
public sealed class CliProcessTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("tribunal-cli-process-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    private string Folder(string name) => Directory.CreateDirectory(Path.Combine(_folder, name)).FullName;

    private static bool IsAlive(string pid) =>
        Directory.Exists($"/proc/{pid}") && !File.ReadAllText($"/proc/{pid}/stat").Contains(") Z ");

    [Theory]
    [InlineData("INT")]
    [InlineData("TERM")]
    public async Task AC12_A_signal_ends_every_claude_process_and_still_leaves_the_two_files(string signal)
    {
        var (bin, pids, temp, runs) = (Folder("bin"), Folder("pids"), Folder("temp"), Folder("runs"));
        var claude = Path.Combine(bin, "claude");
        File.WriteAllText(claude, $"""
            #!/bin/bash
            sleep 300 &
            touch '{pids}'/$! '{pids}'/$$
            wait
            """.Replace("\r", ""));
        File.SetUnixFileMode(claude, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);

        var start = new ProcessStartInfo("dotnet") { WorkingDirectory = Given.Root, RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (var argument in new[] { typeof(Commands).Assembly.Location, "run", "--panel", "one-model", "--out", runs }) start.ArgumentList.Add(argument);
        start.Environment["PATH"] = $"{bin}{Path.PathSeparator}{Environment.GetEnvironmentVariable("PATH")}";
        start.Environment["TMPDIR"] = temp;
        using var cli = Process.Start(start)!;
        try
        {
            var output = cli.StandardOutput.ReadToEndAsync();
            var errors = cli.StandardError.ReadToEndAsync();
            using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            while (Directory.GetFiles(pids).Length < 8) await Task.Delay(50, limit.Token); // four advocates, each a shell and its child
            Assert.Equal(4, Directory.GetDirectories(temp, "tribunal-*").Length);

            using (var kill = Process.Start("kill", [$"-{signal}", cli.Id.ToString()])) await kill.WaitForExitAsync(limit.Token);
            await cli.WaitForExitAsync(limit.Token);

            Assert.DoesNotContain(Directory.GetFiles(pids).Select(file => Path.GetFileName(file)), IsAlive);
            Assert.Empty(Directory.GetDirectories(temp, "tribunal-*"));
            Assert.Equal((130, ""), (cli.ExitCode, await errors));
            var run = Assert.Single(Directory.GetDirectories(runs));
            Assert.Contains("The trial was stopped before it was over.", File.ReadAllText(Path.Combine(run, "protocol.md")));
            Assert.Contains("\"calls\": 4,", File.ReadAllText(Path.Combine(run, "budget.json")));
            Assert.Contains("Status: failed.", await output);
        }
        finally
        {
            if (!cli.HasExited) cli.Kill(entireProcessTree: true);
            foreach (var pid in Directory.GetFiles(pids).Select(file => Path.GetFileName(file)).Where(IsAlive))
            {
                using var left = Process.GetProcessById(int.Parse(pid));
                left.Kill();
            }
        }
    }
}
