using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>The case, the panels and what is known about models, read once and checked.</summary>
/// <param name="SchemaInPrompt">AC-26: the models that get the schema of their answer as text in the prompt.</param>
public sealed record Docket(CaseFile Case, IReadOnlyList<PanelDefinition> Panels, IReadOnlySet<string> SchemaInPrompt)
{
    public IReadOnlyList<Panel> PanelsFor(TrialEngine engine) =>
        [.. Panels.Select(panel => Panel.From(panel, engine.CanRun(panel)))];
}

/// <summary>Reads case/, prompts/ and config/ from the repository folder.</summary>
public static partial class CaseLoader
{
    private const string ChargeSheetPath = "case/TRB-JS-001/charge-sheet.json";

    /// <summary>Walks up from a folder until it finds the one that holds the case.</summary>
    public static string FindRoot(string start)
    {
        for (var folder = new DirectoryInfo(start); folder is not null; folder = folder.Parent)
            if (File.Exists(Path.Combine(folder.FullName, ChargeSheetPath)))
                return folder.FullName;
        throw new CaseRefusedException([$"No {ChargeSheetPath} in {start} or in any folder above it."]);
    }

    /// <exception cref="CaseRefusedException">Lists everything that is wrong, not only the first thing.</exception>
    public static Docket Load(string root)
    {
        var problems = new List<string>();

        var sheet = Read<ChargeSheet>(Path.Combine(root, ChargeSheetPath), problems);
        if (sheet is not null) problems.AddRange(CaseValidator.Problems(sheet));

        var agents = new List<AgentProfile>();
        foreach (var agent in Agents.All)
        {
            var folder = Path.Combine(root, "prompts", agent.Role == AgentRole.Judge ? "judges" : "advocates", agent.Id);
            if (LatestPrompt(folder, agent.Id, problems) is { } profile) agents.Add(profile);
        }
        if (agents.Count == Agents.All.Count) problems.AddRange(CaseValidator.Problems(agents));

        var panels = new List<PanelDefinition>();
        var panelFolder = Path.Combine(root, "config", "panels");
        var panelFiles = Directory.Exists(panelFolder) ? Directory.GetFiles(panelFolder, "*.json") : [];
        if (panelFiles.Length == 0) problems.Add("There is no panel in config/panels.");
        foreach (var file in panelFiles)
        {
            if (Read<PanelDefinition>(file, problems) is not { } panel) continue;
            problems.AddRange(CaseValidator.Problems(panel));
            if (panel.Id != Path.GetFileNameWithoutExtension(file))
                problems.Add($"{Path.GetFileName(file)} holds a panel with another id.");
            panels.Add(panel);
        }

        var models = Read<ModelsFile>(Path.Combine(root, "config", "models.json"), problems);
        if (models is not null) problems.AddRange(CaseValidator.Problems(models.SchemaInPrompt, panels));

        if (problems.Count > 0) throw new CaseRefusedException(problems);
        return new Docket(
            new CaseFile(sheet!, agents),
            [.. panels.OrderBy(panel => panel.Stage).ThenBy(panel => panel.Id, StringComparer.Ordinal)],
            models!.SchemaInPrompt!.ToHashSet(StringComparer.Ordinal));
    }

    /// <summary>config/models.json. A name it does not know is refused, so that a typo cannot switch a setting off.</summary>
    [JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
    private sealed record ModelsFile(IReadOnlyList<string>? SchemaInPrompt);

    /// <summary>Splits a prompt file into its front matter and its text. The hash covers the text, which is what an agent receives.</summary>
    public static AgentProfile ParsePrompt(string fileText)
    {
        var match = PromptFile().Match(fileText.Replace("\r\n", "\n"));
        if (!match.Success) throw new FormatException("it has no front matter");

        var fields = new Dictionary<string, string>();
        foreach (var line in match.Groups["head"].Value.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var colon = line.IndexOf(':');
            if (colon < 1) throw new FormatException("its front matter has a line that is not \"key: value\"");
            fields[line[..colon].Trim()] = line[(colon + 1)..].Trim().Trim('"');
        }

        string Field(string name) =>
            fields.TryGetValue(name, out var value) && value.Length > 0 ? value : throw new FormatException($"its front matter has no {name}");

        Side? side = fields.TryGetValue("side", out var sideText) ? Wire.Parse<Side>(sideText) : null;
        var text = match.Groups["body"].Value.Trim();
        return new AgentProfile(
            Field("id"),
            Wire.Parse<AgentRole>(Field("role")),
            side,
            Field("name"),
            Field("tagline"),
            int.Parse(Field("version"), CultureInfo.InvariantCulture),
            Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text))),
            text);
    }

    private static AgentProfile? LatestPrompt(string folder, string agentId, List<string> problems)
    {
        var latest = (Directory.Exists(folder) ? Directory.GetFiles(folder, "v*.md") : [])
            .Select(file => (File: file, Match: VersionFile().Match(Path.GetFileName(file))))
            .Where(item => item.Match.Success)
            .Select(item => (item.File, Version: int.Parse(item.Match.Groups[1].Value, CultureInfo.InvariantCulture)))
            .OrderByDescending(item => item.Version)
            .FirstOrDefault();
        if (latest.File is null)
        {
            problems.Add($"There is no prompt for {agentId}.");
            return null;
        }

        try
        {
            var profile = ParsePrompt(File.ReadAllText(latest.File));
            if (profile.Id != agentId || profile.PromptVersion != latest.Version)
                problems.Add($"The front matter of {agentId} v{latest.Version} has another id or version than its path.");
            return profile;
        }
        catch (FormatException exception)
        {
            problems.Add($"The prompt {agentId} v{latest.Version} cannot be read: {exception.Message}.");
            return null;
        }
    }

    private static T? Read<T>(string file, List<string> problems) where T : class
    {
        try
        {
            return JsonSerializer.Deserialize<T>(File.ReadAllText(file), TribunalJson.Options)
                ?? throw new JsonException("The file is empty.");
        }
        catch (Exception exception) when (exception is JsonException or IOException)
        {
            problems.Add($"{Path.GetFileName(file)} cannot be read: {exception.Message}");
            return null;
        }
    }

    [GeneratedRegex(@"\A---\n(?<head>.*?)\n---\n(?<body>.*)\z", RegexOptions.Singleline)]
    private static partial Regex PromptFile();

    [GeneratedRegex(@"\Av([0-9]{1,6})\.md\z")]
    private static partial Regex VersionFile();
}
