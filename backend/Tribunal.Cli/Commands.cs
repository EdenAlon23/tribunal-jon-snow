using System.Text.Json;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Cli;

/// <summary>The commands. They use the same engine as the API and need no database.</summary>
/// <param name="clients">Makes the clients from what was read, because one of them needs to know its models.</param>
public sealed class Commands(string root, Func<Docket, IReadOnlyList<IModelClient>> clients, TrialOptions options, TextWriter output, TextWriter errors)
{
    private const string Usage = """
        tribunal run --panel <id> [--out runs] [--recordings <folder>]
            Runs one trial. Writes protocol.md and budget.json, and a recording for the site when asked.
        tribunal export [--recordings frontend/public/recordings]
            Writes case.json, panels.json and index.json beside the recordings.
        tribunal check
            Checks the case, the prompts, the panels and the list of models.
        Exit codes: 0 good, 1 the trial or the check did not succeed, 2 the command was wrong, 130 it was stopped.
        """;

    private static readonly string[] ExportedFiles = ["case.json", "panels.json", "index.json"];

    public async Task<int> RunAsync(string[] args, CancellationToken cancellationToken)
    {
        try
        {
            return args.FirstOrDefault() switch
            {
                "run" => await RunTrialAsync(Options(args, "--panel", "--out", "--recordings"), cancellationToken),
                "export" => Export(Options(args, "--recordings")),
                "check" => Check(Options(args)),
                _ => throw new UsageException(Usage),
            };
        }
        catch (UsageException exception)
        {
            errors.WriteLine(exception.Message);
            return 2;
        }
        catch (CaseRefusedException exception)
        {
            foreach (var problem in exception.Problems) errors.WriteLine(problem);
            return 1;
        }
    }

    private async Task<int> RunTrialAsync(Dictionary<string, string> given, CancellationToken cancellationToken)
    {
        var docket = CaseLoader.Load(root);
        var engine = new TrialEngine(clients(docket), options, TimeProvider.System);
        var id = given.GetValueOrDefault("--panel") ?? throw new UsageException(Usage);
        var panel = docket.Panels.SingleOrDefault(item => item.Id == id)
            ?? throw new UsageException($"There is no panel \"{id}\". There are: {string.Join(", ", docket.Panels.Select(item => item.Id))}.");
        if (!engine.CanRun(panel))
            throw new UsageException($"This machine cannot run panel {id}. OpenRouter needs OPENROUTER_API_KEY, claude-code needs the claude command.");

        var prepared = engine.Prepare(docket.Case, panel);
        var folders = new List<string> { Path.Combine(given.GetValueOrDefault("--out") ?? Path.Combine(root, "runs"), prepared.Header.Id) };
        if (given.TryGetValue("--recordings", out var recordings)) folders.Add(Path.Combine(recordings, prepared.Header.Id));
        foreach (var folder in folders) CreateFolder(folder); // before the first call, so that no paid run ends without a place for its files

        output.WriteLine($"Trial {prepared.Header.Id}");
        var trial = TrialAssembler.ToTrial(await engine.RunAsync(prepared, new Narrator(output), cancellationToken));

        var protocol = ProtocolWriter.Write(docket.Case.ChargeSheet, trial);
        if (recordings is not null) Write(Path.Combine(recordings, $"{trial.Id}.json"), trial);
        foreach (var folder in folders)
        {
            Write(Path.Combine(folder, "budget.json"), trial.Budget);
            File.WriteAllText(Path.Combine(folder, "protocol.md"), protocol);
            output.WriteLine($"Wrote {folder}");
        }

        output.WriteLine($"{trial.Budget.Totals.Calls} calls, {trial.TotalCostUsd} USD. Status: {Wire.Name(trial.Status)}.");
        if (trial.Status == TrialStatus.Completed) return 0;
        return cancellationToken.IsCancellationRequested ? 130 : 1;
    }

    private static void CreateFolder(string folder)
    {
        try
        {
            Directory.CreateDirectory(folder);
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            throw new UsageException($"The folder {folder} cannot be created, so nothing was started.");
        }
    }

    private int Export(Dictionary<string, string> given)
    {
        var docket = CaseLoader.Load(root);
        var folder = given.GetValueOrDefault("--recordings") ?? Path.Combine(root, "frontend", "public", "recordings");
        Directory.CreateDirectory(folder);

        var trials = Directory.GetFiles(folder, "*.json")
            .Where(file => !ExportedFiles.Contains(Path.GetFileName(file)))
            .Select(ReadTrial)
            .OrderByDescending(trial => trial.StartedAt).ThenBy(trial => trial.Id, StringComparer.Ordinal)
            .ToList<TrialSummary>(); // written as summaries, so the bodies stay out of the index

        Write(Path.Combine(folder, "case.json"), docket.Case);
        // Behind static files there is no server that could run a panel.
        Write(Path.Combine(folder, "panels.json"), docket.Panels.Select(panel => Panel.From(panel, usable: false)).ToList());
        Write(Path.Combine(folder, "index.json"), trials);
        output.WriteLine($"Wrote the case, {docket.Panels.Count} panels and an index of {trials.Count} recordings to {folder}");
        return 0;
    }

    private int Check(Dictionary<string, string> _)
    {
        var docket = CaseLoader.Load(root);
        output.WriteLine($"Case {docket.Case.ChargeSheet.CaseId} version {docket.Case.ChargeSheet.Version}: good");
        foreach (var agent in docket.Case.Agents) output.WriteLine($"Prompt {agent.Id} v{agent.PromptVersion}: good, SHA-256 {agent.PromptSha256}");
        foreach (var panel in docket.Panels) output.WriteLine($"Panel {panel.Id}: good");
        foreach (var model in docket.SchemaInPrompt) output.WriteLine($"Model {model}: schema in the prompt");
        return 0;
    }

    private static Trial ReadTrial(string file)
    {
        try
        {
            return JsonSerializer.Deserialize<Trial>(File.ReadAllText(file), TribunalJson.Options) ?? throw new JsonException("The file is empty.");
        }
        catch (JsonException exception)
        {
            throw new CaseRefusedException([$"{Path.GetFileName(file)} is not a recording: {exception.Message}"]);
        }
    }

    private static void Write<T>(string file, T value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(file))!);
        File.WriteAllText(file, JsonSerializer.Serialize(value, TribunalJson.Indented) + "\n");
    }

    private static Dictionary<string, string> Options(string[] args, params string[] allowed)
    {
        var given = new Dictionary<string, string>();
        for (var index = 1; index < args.Length; index += 2)
        {
            if (!allowed.Contains(args[index]) || index + 1 == args.Length || !given.TryAdd(args[index], args[index + 1]))
                throw new UsageException(Usage);
        }

        return given;
    }

    private sealed class UsageException(string message) : Exception(message);

    /// <summary>Tells the person at the terminal what is happening.</summary>
    private sealed class Narrator(TextWriter output) : ITrialJournal
    {
        public Task CallMadeAsync(string trialId, ModelCall call, CancellationToken cancellationToken) => Task.CompletedTask;

        public Task EventHappenedAsync(string trialId, TrialEvent trialEvent, CancellationToken cancellationToken) =>
            output.WriteLineAsync($"{trialEvent.AtMs / 1000.0,7:0.0} s  {trialEvent.Message}");
    }
}
