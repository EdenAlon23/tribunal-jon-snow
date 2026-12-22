using System.Text.Json.Nodes;
using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>
/// The JSON schemas sent to the model. They use only what strict structured output supports everywhere.
/// Counts and lengths are asked for in words here and enforced by <see cref="AnswerChecker"/>.
/// </summary>
public static class AnswerSchemas
{
    public static string Argument(ChargeSheet sheet) => Object(
        ("position", Text("One sentence that says whether the killing was justified, and why.")),
        ("arguments", List("Exactly three points.", Object(
            ("title", Text("A short title.")),
            ("point", Text("The point itself.")),
            ("facts", Facts(sheet, "At least one agreed fact that supports the point."))))),
        ("strongestPointAgainst", Object(
            ("objection", Text("The strongest point against you, stated fairly.")),
            ("answer", Text("Your answer to it.")))),
        ("doubt", Text("One unclear fact or \"what if\" that could change the outcome.")),
        ("guesses", Guesses(sheet)),
        ("closing", Text("120 words or fewer."))).ToJsonString();

    public static string Ruling(ChargeSheet sheet) => Object(
        ("verdict", OneOf(sheet.AllowedVerdicts, "The verdict and nothing else.")),
        ("mainPrinciple", Text("The principle that matters most to the decision.")),
        ("reasons", List("At least two reasons.", Object(
            ("reason", Text("The reason itself.")),
            ("facts", Facts(sheet, "At least one agreed fact it rests on."))))),
        ("strongestObjection", Object(
            ("objection", Text("The strongest objection to the ruling.")),
            ("answer", Text("Your answer to it.")))),
        ("doubt", Text("The assumption that would most likely flip the verdict if it were wrong.")),
        ("guesses", Guesses(sheet))).ToJsonString();

    private static JsonObject Guesses(ChargeSheet sheet) => List("Every prediction or \"what if\" relied on. Empty when there is none.", Object(
        ("claim", Text("The guess.")),
        ("basedOn", Facts(sheet, "At least one agreed fact behind the guess."))));

    private static JsonObject Facts(ChargeSheet sheet, string description) =>
        List(description, OneOf(sheet.Facts.Select(fact => fact.Id), null));

    private static JsonObject Text(string description) => new() { ["type"] = "string", ["description"] = description };

    private static JsonObject OneOf(IEnumerable<string> values, string? description)
    {
        var schema = new JsonObject { ["type"] = "string", ["enum"] = new JsonArray([.. values.Select(value => (JsonNode)value)]) };
        if (description is not null) schema["description"] = description;
        return schema;
    }

    private static JsonObject List(string description, JsonObject items) =>
        new() { ["type"] = "array", ["description"] = description, ["items"] = items };

    private static JsonObject Object(params (string Name, JsonObject Schema)[] fields)
    {
        var properties = new JsonObject();
        foreach (var (name, schema) in fields) properties[name] = schema;
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = properties,
            ["required"] = new JsonArray([.. fields.Select(field => (JsonNode)field.Name)]),
            ["additionalProperties"] = false,
        };
    }
}
