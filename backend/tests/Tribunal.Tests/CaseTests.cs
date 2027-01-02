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

    private const string Free = "maker/model:free";

    public static TheoryData<string, Provider, string?> SeatsThatNeedTheCode() => new()
    {
        { "a paid model", Provider.OpenRouter, "maker/model" },
        { "the scripted stand-in", Provider.Scripted, Free },
        { "a subscription", Provider.ClaudeCode, Free },
        { "a provider nobody knows yet", (Provider)99, Free },
        { "another case", Provider.OpenRouter, "maker/model:FREE" },
        { "free in the middle", Provider.OpenRouter, "maker/model:free:nitro" },
        { "free as the start of a word", Provider.OpenRouter, "maker/model:freedom" },
        { "free without the colon", Provider.OpenRouter, "maker/model-free" },
        { "free in the name of the maker", Provider.OpenRouter, "maker:free/model" },
        { "a space at the end", Provider.OpenRouter, "maker/model:free " },
        { "nothing but the ending", Provider.OpenRouter, ":free" },
        { "no model", Provider.OpenRouter, "" },
        { "a missing model", Provider.OpenRouter, null },
    };

    [Theory]
    [MemberData(nameof(SeatsThatNeedTheCode))]
    public void AC16_One_seat_that_is_not_a_free_OpenRouter_model_is_enough_to_need_the_code(string what, Provider provider, string? model)
    {
        var free = Given.PaidPanel() with { Seats = [.. Agents.All.Select(agent => new Seat(agent.Id, Provider.OpenRouter, Free))] };
        Assert.False(free.NeedsCode);

        for (var place = 0; place < free.Seats.Count; place++)
        {
            var seats = free.Seats.ToList();
            seats[place] = seats[place] with { Provider = provider, Model = model! };
            Assert.True((free with { Seats = seats }).NeedsCode, $"{what}, seat {place}");
        }
    }

    [Fact]
    public void AC16_A_panel_without_seats_needs_the_code()
    {
        Assert.True((Given.PaidPanel() with { Seats = [] }).NeedsCode);
        Assert.True((Given.PaidPanel() with { Seats = null! }).NeedsCode);
        Assert.True((Given.PaidPanel() with { Seats = [null!] }).NeedsCode);
    }

    [Fact]
    public void AC16_Of_the_real_panels_only_the_free_one_is_open() =>
        Assert.Equal(["free-models"], Given.Docket.Panels.Where(panel => !Panel.From(panel, usable: true).NeedsCode).Select(panel => panel.Id));

    [Fact]
    public void AC16_A_panel_file_cannot_declare_itself_open()
    {
        var json = Given.Json(Given.PaidPanel()).Replace("\"needsCode\":true", "\"needsCode\":false");
        Assert.Contains("\"needsCode\":false", json);
        Assert.True(System.Text.Json.JsonSerializer.Deserialize<PanelDefinition>(json, TribunalJson.Options)!.NeedsCode);
    }
}
