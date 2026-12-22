using System.Text.Json.Nodes;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Tests;

public class AnswerCheckerTests
{
    private const string Advocate = "jon-snow";
    private const string Judge = "judge-a-duty-and-right";
    private readonly AnswerChecker _checker = new(Given.Docket.Case.ChargeSheet);

    private static string Words(int count) => string.Join(' ', Enumerable.Repeat("word", count));

    private static JsonObject Point(params string[] facts) =>
        new() { ["title"] = "t", ["point"] = "p", ["facts"] = new JsonArray([.. facts.Select(fact => (JsonNode)fact)]) };

    private static JsonObject Reason(params string[] facts) =>
        new() { ["reason"] = "r", ["facts"] = new JsonArray([.. facts.Select(fact => (JsonNode)fact)]) };

    [Fact]
    public void AC06_A_whole_argument_is_accepted_word_for_word()
    {
        var answer = Given.Answer(Advocate, "He said: “no” & left <b>.");
        answer["closing"] = Words(120);
        var result = _checker.Argument(Advocate, answer.ToJsonString());

        Assert.Null(result.Problem);
        Assert.Equal("He said: “no” & left <b>.", result.Answer!.Position);
        Assert.Equal(["F3", "F5"], result.Answer.Arguments[2].Facts);
    }

    public static TheoryData<string, Action<JsonObject>> BrokenArguments() => new()
    {
        { "no position", answer => answer.Remove("position") },
        { "null position", answer => answer["position"] = null },
        { "blank position", answer => answer["position"] = " " },
        { "position is a number", answer => answer["position"] = 3 },
        { "two points", answer => answer["arguments"]!.AsArray().RemoveAt(0) },
        { "four points", answer => answer["arguments"]!.AsArray().Add(Point("F1")) },
        { "a point without facts", answer => answer["arguments"]![1] = Point() },
        { "a fact that does not exist", answer => answer["arguments"]![1] = Point("F1", "F9") },
        { "a fact in lower case", answer => answer["arguments"]![1] = Point("f1") },
        { "an open question as a fact", answer => answer["arguments"]![1] = Point("Q1") },
        { "a point that is text", answer => answer["arguments"]![1] = "point" },
        { "no objection", answer => answer.Remove("strongestPointAgainst") },
        { "an objection without an answer", answer => answer["strongestPointAgainst"]!.AsObject().Remove("answer") },
        { "no doubt", answer => answer["doubt"] = "" },
        { "no closing", answer => answer["closing"] = "" },
        { "a closing with no words", answer => answer["closing"] = "..." },
        { "a closing of 121 words", answer => answer["closing"] = Words(121) },
        { "no list of guesses", answer => answer.Remove("guesses") },
        { "a guess with nothing behind it", answer => answer["guesses"] = new JsonArray(new JsonObject { ["claim"] = "c", ["basedOn"] = new JsonArray() }) },
        { "a guess behind a fact that does not exist", answer => answer["guesses"] = new JsonArray(new JsonObject { ["claim"] = "c", ["basedOn"] = new JsonArray("F0") }) },
        { "a character the database cannot hold", answer => answer["doubt"] = "a\0b" },
    };

    [Theory]
    [MemberData(nameof(BrokenArguments))]
    public void AC06_A_broken_argument_is_refused(string name, Action<JsonObject> damage)
    {
        var answer = Given.Answer(Advocate);
        damage(answer);
        var result = _checker.Argument(Advocate, answer.ToJsonString());

        Assert.True(result.Answer is null, name);
        Assert.False(string.IsNullOrWhiteSpace(result.Problem));
    }

    [Theory]
    [InlineData("JUSTIFIED", Verdict.Justified)]
    [InlineData("NOT JUSTIFIED", Verdict.NotJustified)]
    public void AC07_The_two_exact_verdicts_are_accepted(string text, Verdict expected)
    {
        var answer = Given.Answer(Judge);
        answer["verdict"] = text;

        Assert.Equal(expected, _checker.Ruling(Judge, answer.ToJsonString()).Answer!.Verdict);
    }

    [Theory]
    [InlineData("JUSTIFIED, but")]
    [InlineData("justified")]
    [InlineData("Not Justified")]
    [InlineData("NotJustified")]
    [InlineData("NOT_JUSTIFIED")]
    [InlineData(" JUSTIFIED")]
    [InlineData("JUSTIFIED.")]
    [InlineData("0")]
    [InlineData("")]
    public void AC07_Any_other_verdict_is_refused(string text)
    {
        var answer = Given.Answer(Judge);
        answer["verdict"] = text;

        Assert.Null(_checker.Ruling(Judge, answer.ToJsonString()).Answer);
    }

    public static TheoryData<string, Action<JsonObject>> BrokenRulings() => new()
    {
        { "no verdict", answer => answer.Remove("verdict") },
        { "no principle", answer => answer.Remove("mainPrinciple") },
        { "one reason", answer => answer["reasons"]!.AsArray().RemoveAt(0) },
        { "a reason without facts", answer => answer["reasons"]![0] = Reason() },
        { "a fact that does not exist", answer => answer["reasons"]![0] = Reason("F9") },
        { "no objection", answer => answer.Remove("strongestObjection") },
        { "an objection without an answer", answer => answer["strongestObjection"]!["answer"] = " " },
        { "no doubt", answer => answer.Remove("doubt") },
        { "no list of guesses", answer => answer["guesses"] = "none" },
    };

    [Theory]
    [MemberData(nameof(BrokenRulings))]
    public void AC07_A_broken_ruling_is_refused(string name, Action<JsonObject> damage)
    {
        var answer = Given.Answer(Judge);
        damage(answer);

        Assert.True(_checker.Ruling(Judge, answer.ToJsonString()).Answer is null, name);
    }

    [Fact]
    public void AC07_More_than_two_reasons_are_welcome()
    {
        var answer = Given.Answer(Judge);
        answer["reasons"]!.AsArray().Add(Reason("F8"));

        Assert.Equal(3, _checker.Ruling(Judge, answer.ToJsonString()).Answer!.Reasons.Count);
    }

    [Fact]
    public void AC08_Guesses_are_kept_apart_with_the_facts_behind_them()
    {
        var guess = Assert.Single(_checker.Ruling(Judge, Given.Answer(Judge, "claim").ToJsonString()).Answer!.Guesses);

        Assert.Equal("claim", guess.Claim);
        Assert.Equal(["F4"], guess.BasedOn);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("\"JUSTIFIED\"")]
    [InlineData("{\"verdict\":\"JUSTIFIED\",\"verdict\":\"NOT JUSTIFIED\"}")]
    [InlineData("{\"verdict\":\"\\ud800\"}")]
    public void AC09_Odd_JSON_is_refused_without_an_exception(string reply)
    {
        Assert.NotNull(_checker.Ruling(Judge, reply).Problem);
        Assert.NotNull(_checker.Argument(Advocate, reply).Problem);
    }

    [Fact]
    public void AC09_Two_answers_in_one_reply_are_refused()
    {
        var whole = Given.Answer(Judge).ToJsonString();

        Assert.NotNull(_checker.Ruling(Judge, whole).Answer);
        Assert.Null(_checker.Ruling(Judge, whole + whole).Answer);
    }

    [Fact]
    public void AC10_The_problem_never_quotes_the_refused_answer()
    {
        var answer = Given.Answer(Judge, "SECRETWORD");
        answer["verdict"] = "SECRETWORD";
        Assert.DoesNotContain("SECRETWORD", _checker.Ruling(Judge, answer.ToJsonString()).Problem);

        answer = Given.Answer(Judge);
        answer["reasons"]![0] = Reason("SECRETWORD");
        Assert.DoesNotContain("SECRETWORD", _checker.Ruling(Judge, answer.ToJsonString()).Problem);
    }
}
