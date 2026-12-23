using System.Text.RegularExpressions;
using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>Finds what is wrong with a charge sheet (AC-14), the seven prompts, a panel, or the list of models.</summary>
public static partial class CaseValidator
{
    public static IReadOnlyList<string> Problems(ChargeSheet sheet)
    {
        var problems = new List<string>();

        void Need(string? text, string what)
        {
            if (string.IsNullOrWhiteSpace(text)) problems.Add($"The charge sheet has no {what}.");
        }

        Need(sheet.CaseId, "case id");
        Need(sheet.Version, "version");
        Need(sheet.Title, "title");
        Need(sheet.Source, "source");
        Need(sheet.Defendant, "defendant");
        Need(sheet.Deceased, "deceased");
        Need(sheet.Act, "act");
        Need(sheet.Question, "question");
        Need(sheet.JudgmentType, "type of judgment");
        Need(sheet.NoteToJudges, "note to the judges");
        Need(sheet.NotAllowed, "list of what is not allowed");

        var verdicts = sheet.AllowedVerdicts ?? [];
        var expected = Enum.GetValues<Verdict>().Select(Wire.Name).ToHashSet(StringComparer.Ordinal);
        if (verdicts.Count != expected.Count || !expected.SetEquals(verdicts))
            problems.Add("The charge sheet must allow exactly the verdicts JUSTIFIED and NOT JUSTIFIED.");

        CheckList(sheet.Facts?.Select(fact => ((string?)fact.Id, (string?)fact.Text)), "fact", problems);
        CheckList(sheet.OpenQuestions?.Select(question => ((string?)question.Id, (string?)question.Text)), "open question", problems);
        CheckList(sheet.EvidenceRules?.Select(rule => ((string?)rule.Id, (string?)rule.Text)), "evidence rule", problems);
        return problems;
    }

    public static IReadOnlyList<string> Problems(IReadOnlyList<AgentProfile> agents)
    {
        var problems = new List<string>();
        if (!agents.Select(agent => agent.Id).SequenceEqual(Agents.All.Select(agent => agent.Id)))
        {
            problems.Add("The prompts must be for the seven agents, each once, in the fixed order.");
            return problems;
        }

        foreach (var agent in agents)
        {
            var expected = Agents.Get(agent.Id);
            if (agent.Role != expected.Role || agent.Side != expected.Side)
                problems.Add($"The prompt of {agent.Id} has the wrong role or side.");
            if (string.IsNullOrWhiteSpace(agent.Name) || string.IsNullOrWhiteSpace(agent.Tagline) || string.IsNullOrWhiteSpace(agent.PromptText))
                problems.Add($"The prompt of {agent.Id} has no name, tagline or text.");
        }

        return problems;
    }

    public static IReadOnlyList<string> Problems(PanelDefinition panel)
    {
        var problems = new List<string>();
        if (panel.Id is null || !IdPattern().IsMatch(panel.Id))
        {
            problems.Add("A panel id must be lower-case letters, digits and hyphens.");
            return problems;
        }

        if (string.IsNullOrWhiteSpace(panel.Name) || string.IsNullOrWhiteSpace(panel.Description))
            problems.Add($"Panel {panel.Id} has no name or description.");

        var seats = panel.Seats ?? [];
        if (!seats.Select(seat => seat.AgentId).SequenceEqual(Agents.All.Select(agent => agent.Id)))
            problems.Add($"Panel {panel.Id} must seat the seven agents, each once, in the fixed order.");
        if (seats.Any(seat => string.IsNullOrWhiteSpace(seat.Model)))
            problems.Add($"Panel {panel.Id} has a seat with no model.");
        if (panel.MaxCostUsd < 0 || (panel.MaxCostUsd == 0 && seats.Any(seat => seat.Provider != Provider.Scripted)))
            problems.Add($"Panel {panel.Id} needs a cost ceiling above zero.");
        return problems;
    }

    /// <summary>AC-26. A listed model that no panel reaches through OpenRouter is most likely misspelled, here or there.</summary>
    public static IReadOnlyList<string> Problems(IReadOnlyList<string>? schemaInPrompt, IReadOnlyList<PanelDefinition> panels)
    {
        if (schemaInPrompt is null) return ["models.json has no list schemaInPrompt. It may be empty."];
        if (schemaInPrompt.Any(string.IsNullOrWhiteSpace)) return ["models.json lists a model with no name."];

        var seated = panels.SelectMany(panel => panel.Seats ?? []).Where(seat => seat.Provider == Provider.OpenRouter).Select(seat => seat.Model).ToHashSet(StringComparer.Ordinal);
        return [.. schemaInPrompt.Where(model => !seated.Contains(model)).Select(model => $"models.json lists {model}, but no panel seats it through openrouter.")];
    }

    private static void CheckList(IEnumerable<(string? Id, string? Text)>? items, string what, List<string> problems)
    {
        var list = items?.ToList() ?? [];
        if (list.Count == 0)
            problems.Add($"The charge sheet has no {what}s.");
        if (list.Any(item => string.IsNullOrWhiteSpace(item.Id) || string.IsNullOrWhiteSpace(item.Text)))
            problems.Add($"The charge sheet has a {what} with no id or text.");
        if (list.Select(item => item.Id).Distinct().Count() != list.Count)
            problems.Add($"The charge sheet uses the same {what} id twice.");
    }

    [GeneratedRegex(@"\A[a-z0-9]+(-[a-z0-9]+)*\z")]
    private static partial Regex IdPattern();
}
