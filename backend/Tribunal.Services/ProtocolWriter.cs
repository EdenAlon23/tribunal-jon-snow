using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>
/// Writes protocol.md: the charge sheet, four arguments, and the three verdicts side by side.
/// Nothing here may count or combine the verdicts (AC-05). Agent text is escaped so it stays text (AC-19).
/// </summary>
public static partial class ProtocolWriter
{
    public static string Write(ChargeSheet sheet, Trial trial)
    {
        var text = new StringBuilder();
        text.Append($"# Protocol of trial {trial.Id}\n\n");
        if (trial.Scripted) text.Append("**Scripted trial.** Canned answers stood in for at least one agent. They are not the work of a model.\n\n");
        text.Append($"Case {trial.CaseId}, charge sheet version {trial.ChargeSheetVersion}. ");
        text.Append($"Panel: {Escape(trial.PanelName)} (`{trial.PanelId}`). Status: {Wire.Name(trial.Status)}.\n\n");
        text.Append($"Started {Time(trial.StartedAt)}{(trial.FinishedAt is { } end ? $", finished {Time(end)}" : "")}. ");
        text.Append("Costs are in `budget.json`.\n\n");
        if (trial.Failure is not null) text.Append($"**The trial failed.** {Escape(trial.Failure)}\n\n");

        text.Append("## Charge sheet\n\n");
        // The charge sheet has its own headings, so they move two levels down.
        text.Append(HeadingLine().Replace(PromptBuilder.Text(sheet), "##$0"));

        text.Append("\n## Who took part\n\n| Agent | Provider | Model | Prompt | SHA-256 of the prompt |\n|---|---|---|---|---|\n");
        foreach (var seat in trial.Seats)
            text.Append($"| {Agents.Get(seat.AgentId).ShortName} | {Wire.Name(seat.Provider)} | {Escape(seat.Model)} | v{seat.PromptVersion} | `{seat.PromptSha256}` |\n");

        text.Append("\n## The four arguments\n");
        foreach (var advocate in Agents.Advocates)
        {
            text.Append($"\n### {advocate.ShortName}, for the {Wire.Name(advocate.Side!.Value)}\n\n");
            if (trial.Arguments.SingleOrDefault(argument => argument.AgentId == advocate.Id) is { } argument) Append(text, argument);
            else text.Append("No argument was recorded.\n");
        }

        text.Append("\n## The three verdicts\n\nEach judge ruled alone. The verdicts stand side by side and are not combined.\n\n");
        AppendVerdicts(text, trial.Rulings);
        return text.ToString();
    }

    private static void Append(StringBuilder text, Argument argument)
    {
        text.Append($"**Position.** {Escape(argument.Position)}\n\n");
        foreach (var (point, index) in argument.Arguments.Select((point, index) => (point, index)))
            text.Append($"{index + 1}. **{Escape(point.Title)}** {Escape(point.Point)} ({string.Join(", ", point.Facts)})\n");
        text.Append($"\n**Strongest point against.** {Escape(argument.StrongestPointAgainst.Text)}\n\n");
        text.Append($"**Answer.** {Escape(argument.StrongestPointAgainst.Answer)}\n\n");
        text.Append($"**Doubt.** {Escape(argument.Doubt)}\n\n");
        text.Append("**Guesses, not evidence.**");
        text.Append(argument.Guesses.Count == 0 ? " None listed.\n" : "\n\n");
        foreach (var guess in argument.Guesses)
            text.Append($"- {Escape(guess.Claim)} (based on {string.Join(", ", guess.BasedOn)})\n");
        text.Append($"\n**Closing.** {Escape(argument.Closing)}\n");
    }

    private static void AppendVerdicts(StringBuilder text, IReadOnlyList<RulingSlot> slots)
    {
        void Row(string title, Func<Ruling, string> cell, Func<RulingSlot, string>? empty = null)
        {
            var cells = slots.Select(slot => slot.Ruling is { } ruling ? cell(ruling) : empty?.Invoke(slot) ?? "");
            text.Append($"| **{title}** | {string.Join(" | ", cells)} |\n");
        }

        text.Append($"| | {string.Join(" | ", slots.Select(slot => Agents.Get(slot.AgentId).ShortName))} |\n");
        text.Append($"|---|{string.Concat(slots.Select(_ => "---|"))}\n");
        Row("Verdict", ruling => $"**{Wire.Name(ruling.Verdict)}**", slot => slot.State == RulingState.Pending
            ? "Not ruled yet."
            : $"**No verdict was recorded.** {Escape(slot.Reason ?? "")}");
        Row("Main principle", ruling => Escape(ruling.MainPrinciple));
        Row("Reasons", ruling => string.Join("<br><br>", ruling.Reasons.Select((reason, index) =>
            $"{index + 1}. {Escape(reason.Text)} ({string.Join(", ", reason.Facts)})")));
        Row("Strongest objection", ruling => Escape(ruling.StrongestObjection.Text));
        Row("Answer", ruling => Escape(ruling.StrongestObjection.Answer));
        Row("Doubt", ruling => Escape(ruling.Doubt));
        Row("Guesses, not evidence", ruling => ruling.Guesses.Count == 0
            ? "None listed."
            : string.Join("<br><br>", ruling.Guesses.Select(guess => $"{Escape(guess.Claim)} (based on {string.Join(", ", guess.BasedOn)})")));
    }

    private static string Time(DateTime time) => time.ToString("yyyy-MM-dd HH:mm:ss 'UTC'", CultureInfo.InvariantCulture);

    /// <summary>Keeps every word and takes away every markdown or HTML meaning. Fits on one line, so also in a table.</summary>
    private static string Escape(string text) =>
        LineBreaks().Replace(Special().Replace(text.Trim(), @"\$0"), "<br>");

    [GeneratedRegex(@"[\\`*_\[\]<>|&~#$]")]
    private static partial Regex Special();

    [GeneratedRegex(@"\s*[\r\n\u0085\u2028\u2029]\s*")]
    private static partial Regex LineBreaks();

    [GeneratedRegex("^#+ ", RegexOptions.Multiline)]
    private static partial Regex HeadingLine();
}
