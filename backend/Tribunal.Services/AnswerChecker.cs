using System.Text.Json;
using Tribunal.Core;

namespace Tribunal.Services;

/// <summary>An answer is either whole or refused. Exactly one of the two fields is set.</summary>
public sealed record Checked<T>(T? Answer, string? Problem) where T : class;

/// <summary>
/// Decides whether a model's reply counts (AC-06, AC-07, AC-09). Nothing is repaired: an answer passes or is refused.
/// The problem is stored, shown and sent back to the model, so it never quotes the answer.
/// </summary>
public sealed class AnswerChecker(ChargeSheet sheet)
{
    public const int MaxClosingWords = 120;

    private readonly HashSet<string> _factIds = sheet.Facts.Select(fact => fact.Id).ToHashSet(StringComparer.Ordinal);

    public Checked<Argument> Argument(string agentId, string reply) => Check(reply, root =>
    {
        var points = List(root, "arguments").Select((item, index) =>
        {
            var name = $"arguments, point {index + 1}";
            return new ArgumentPoint(Text(item, "title", name), Text(item, "point", name), Facts(item, "facts", name));
        }).ToList();
        Require(points.Count == 3, "\"arguments\" must hold exactly three points.");

        var closing = Text(root, "closing");
        var words = closing.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Count(word => word.Any(char.IsLetterOrDigit));
        Require(words is >= 1 and <= MaxClosingWords, $"\"closing\" must have 1 to {MaxClosingWords} words.");

        return new Argument(
            agentId,
            Text(root, "position"),
            points,
            Objection(root, "strongestPointAgainst"),
            Text(root, "doubt"),
            Guesses(root),
            closing);
    });

    public Checked<Ruling> Ruling(string agentId, string reply) => Check(reply, root =>
    {
        Require(
            Wire.TryParse<Verdict>(Text(root, "verdict"), out var verdict),
            "\"verdict\" must be exactly JUSTIFIED or NOT JUSTIFIED, and nothing else.");

        var reasons = List(root, "reasons").Select((item, index) =>
        {
            var name = $"reasons, item {index + 1}";
            return new Reason(Text(item, "reason", name), Facts(item, "facts", name));
        }).ToList();
        Require(reasons.Count >= 2, "\"reasons\" must hold at least two reasons.");

        return new Ruling(
            agentId,
            verdict,
            Text(root, "mainPrinciple"),
            reasons,
            Objection(root, "strongestObjection"),
            Text(root, "doubt"),
            Guesses(root));
    });

    private static Checked<T> Check<T>(string reply, Func<JsonElement, T> read) where T : class
    {
        if (string.IsNullOrWhiteSpace(reply)) return new(null, "The reply was empty.");
        try
        {
            using var document = JsonDocument.Parse(reply, new JsonDocumentOptions { AllowDuplicateProperties = false });
            Require(document.RootElement.ValueKind == JsonValueKind.Object, "The reply was not a JSON object.");
            return new(read(document.RootElement), null);
        }
        catch (JsonException)
        {
            return new(null, "The reply was not one valid JSON object with no text around it.");
        }
        catch (RefusedException exception)
        {
            return new(null, exception.Message);
        }
    }

    private static Objection Objection(JsonElement root, string field)
    {
        var value = Field(root, field, null);
        Require(value.ValueKind == JsonValueKind.Object, $"\"{field}\" must be an object with \"objection\" and \"answer\".");
        return new Objection(Text(value, "objection", field), Text(value, "answer", field));
    }

    private List<Guess> Guesses(JsonElement root) => List(root, "guesses").Select((item, index) =>
    {
        var name = $"guesses, item {index + 1}";
        return new Guess(Text(item, "claim", name), Facts(item, "basedOn", name));
    }).ToList();

    private List<string> Facts(JsonElement item, string field, string where)
    {
        var ids = List(item, field, where).Select(value => value.ValueKind == JsonValueKind.String ? Read(value, field) : "").ToList();
        Require(ids.Count > 0, $"\"{field}\" in {where} must cite at least one fact.");
        Require(ids.All(_factIds.Contains), $"\"{field}\" in {where} cites something that is not a fact id from the charge sheet.");
        return ids;
    }

    private static List<JsonElement> List(JsonElement parent, string field, string? where = null)
    {
        var value = Field(parent, field, where);
        Require(value.ValueKind == JsonValueKind.Array, $"\"{field}\"{In(where)} must be a list.");
        return [.. value.EnumerateArray()];
    }

    private static string Text(JsonElement parent, string field, string? where = null)
    {
        var value = Field(parent, field, where);
        Require(value.ValueKind == JsonValueKind.String, $"\"{field}\"{In(where)} must be text.");
        var text = Read(value, field);
        Require(!string.IsNullOrWhiteSpace(text), $"\"{field}\"{In(where)} is empty.");
        return text;
    }

    private static string Read(JsonElement value, string field)
    {
        try
        {
            var text = value.GetString()!;
            Require(!text.Contains('\0'), $"\"{field}\" holds a character that is not text.");
            return text;
        }
        catch (InvalidOperationException) // half of a surrogate pair
        {
            throw new RefusedException($"\"{field}\" holds a character that is not text.");
        }
    }

    private static JsonElement Field(JsonElement parent, string field, string? where)
    {
        Require(parent.ValueKind == JsonValueKind.Object, $"{where ?? "The reply"} must be an object.");
        Require(parent.TryGetProperty(field, out var value), $"\"{field}\"{In(where)} is missing.");
        return value;
    }

    private static string In(string? where) => where is null ? "" : $" in {where}";

    private static void Require(bool condition, string problem)
    {
        if (!condition) throw new RefusedException(problem);
    }

    private sealed class RefusedException(string problem) : Exception(problem);
}
