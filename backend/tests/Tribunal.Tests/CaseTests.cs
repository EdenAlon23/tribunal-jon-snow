using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

public class CaseTests
{
    public static TheoryData<string, Func<ChargeSheet, ChargeSheet>> BrokenSheets() => new()
    {
        { "defendant", sheet => sheet with { Defendant = "" } },
        { "act", sheet => sheet with { Act = null! } },
        { "question", sheet => sheet with { Question = " " } },
        { "facts", sheet => sheet with { Facts = [] } },
        { "facts", sheet => sheet with { Facts = null! } },
        { "verdicts", sheet => sheet with { AllowedVerdicts = ["JUSTIFIED"] } },
        { "verdicts", sheet => sheet with { AllowedVerdicts = ["JUSTIFIED", "NOT JUSTIFIED", "UNDECIDED"] } },
        { "verdicts", sheet => sheet with { AllowedVerdicts = ["GUILTY", "NOT GUILTY"] } },
        { "verdicts", sheet => sheet with { AllowedVerdicts = ["JUSTIFIED", "JUSTIFIED"] } },
        { "verdicts", sheet => sheet with { AllowedVerdicts = null! } },
    };

    [Theory]
    [MemberData(nameof(BrokenSheets))]
    public void AC14_A_broken_charge_sheet_is_refused_before_any_call(string what, Func<ChargeSheet, ChargeSheet> damage)
    {
        var model = new FakeModel((request, _) => Given.Answer(request.AgentId).ToJsonString());
        var engine = new TrialEngine([model], new TrialOptions(), TimeProvider.System);
        var broken = Given.Docket.Case with { ChargeSheet = damage(Given.Docket.Case.ChargeSheet) };

        var refusal = Assert.Throws<CaseRefusedException>(() => engine.Prepare(broken, Given.PaidPanel()));

        Assert.Contains(what, refusal.Message);
        Assert.Empty(model.Requests);
    }

    [Fact]
    public void AC14_The_real_charge_sheet_is_accepted() => Assert.Empty(CaseValidator.Problems(Given.Docket.Case.ChargeSheet));

    [Fact]
    public void AC15_A_paid_panel_needs_a_ceiling()
    {
        Assert.Empty(CaseValidator.Problems(Given.PaidPanel()));
        Assert.NotEmpty(CaseValidator.Problems(Given.PaidPanel(maxCost: 0)));
        Assert.Empty(CaseValidator.Problems(Given.Docket.Panels.Single(panel => panel.Id == "scripted")));
    }

    [Fact]
    public void A_panel_must_seat_every_agent_once()
    {
        var panel = Given.PaidPanel();
        Assert.NotEmpty(CaseValidator.Problems(panel with { Seats = [.. panel.Seats.Skip(1)] }));
        Assert.NotEmpty(CaseValidator.Problems(panel with { Seats = [.. panel.Seats.Reverse()] }));
        Assert.NotEmpty(CaseValidator.Problems(panel with { Id = "../escape" }));
    }

    [Fact]
    public void AC11_The_hash_covers_the_prompt_text_and_ignores_line_ending_style()
    {
        const string file = "---\nid: jon-snow\nversion: 2\nrole: advocate\nside: defense\nname: \"Jon: Snow\"\ntagline: \"t\"\n---\n\n# Title\n\nBody\n";
        var unix = CaseLoader.ParsePrompt(file);
        var windows = CaseLoader.ParsePrompt(file.Replace("\n", "\r\n"));

        Assert.Equal(("Jon: Snow", 2, "# Title\n\nBody"), (unix.Name, unix.PromptVersion, unix.PromptText));
        Assert.Equal(unix.PromptSha256, windows.PromptSha256);
        Assert.NotEqual(unix.PromptSha256, CaseLoader.ParsePrompt(file.Replace("Body", "Body.")).PromptSha256);
    }

    [Fact]
    public void Agents_and_seats_follow_the_contract_order()
    {
        string[] order =
        [
            "jon-snow", "daenerys-targaryen", "tyrion-lannister", "grey-worm",
            "judge-a-duty-and-right", "judge-b-harm-and-liberty", "judge-c-power-and-responsibility",
        ];
        Assert.Equal(order, Given.Docket.Case.Agents.Select(agent => agent.Id));
        Assert.All(Given.Docket.Panels, panel => Assert.Equal(order, panel.Seats.Select(seat => seat.AgentId)));
    }
}
