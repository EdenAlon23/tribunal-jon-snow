using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tribunal.Core;

namespace Tribunal.Data.ModelClients;

/// <summary>Asks a model on OpenRouter. Needs a key, which only the server holds.</summary>
/// <param name="schemaInPrompt">AC-26: the models that no provider holds to a schema, from config/models.json.</param>
/// <remarks>The engine sets the time limit, so give this an <see cref="HttpClient"/> without one.</remarks>
public sealed class OpenRouterModelClient(HttpClient http, string? apiKey, IReadOnlySet<string> schemaInPrompt, TimeProvider time) : IModelClient
{
    private static readonly Uri Endpoint = new("https://openrouter.ai/api/v1/chat/completions");

    /// <summary>Without a limit each provider picks its own, to reserve credit for or to cut off at. An answer is far shorter.</summary>
    private const int MaxTokens = 16_000;

    public Provider Provider => Provider.OpenRouter;
    public bool IsReady => !string.IsNullOrWhiteSpace(apiKey);

    public async Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        if (!IsReady) throw new ModelCallException("OpenRouter has no key on this machine.");

        var asText = schemaInPrompt.Contains(request.Model);
        var body = new JsonObject
        {
            ["model"] = request.Model,
            ["messages"] = new JsonArray(
                new JsonObject { ["role"] = "system", ["content"] = request.System },
                new JsonObject { ["role"] = "user", ["content"] = asText ? WithSchema(request) : request.User }),
            ["max_tokens"] = MaxTokens,
        };
        if (!asText)
        {
            body["response_format"] = new JsonObject
            {
                ["type"] = "json_schema",
                ["json_schema"] = new JsonObject { ["name"] = "answer", ["strict"] = true, ["schema"] = JsonNode.Parse(request.AnswerSchema) },
            };
            // Only use an endpoint that honours the schema.
            body["provider"] = new JsonObject { ["require_parameters"] = true };
        }

        using var message = new HttpRequestMessage(HttpMethod.Post, Endpoint)
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

        try
        {
            using var response = await http.SendAsync(message, cancellationToken);
            var status = (int)response.StatusCode;
            if (!response.IsSuccessStatusCode && !IsBusy(status))
            {
                throw IsRefusal(status)
                    ? new ModelCallException($"OpenRouter turned the request away with HTTP status {status}{Meaning(status)}. It cost nothing.", usage: NothingRan, retryAfter: RetryAfter(response))
                    : new ModelCallException($"OpenRouter answered with HTTP status {status}.", retryAfter: RetryAfter(response));
            }

            var text = await response.Content.ReadAsStringAsync(cancellationToken);
            if (response.IsSuccessStatusCode) return Read(text, response);

            using var document = ReplyJson.Parse(text);
            throw new ModelCallException(
                $"OpenRouter turned the request away with HTTP status {status}{Meaning(status)}. It cost nothing.",
                usage: NothingRan, retryAfter: BusyFor(response, document?.RootElement.Object("error") ?? default), busy: true);
        }
        catch (HttpRequestException)
        {
            throw new ModelCallException("OpenRouter could not be reached.");
        }
    }

    private static string WithSchema(ModelRequest request) =>
        $"{request.User}\n# The form of the answer\n\nAnswer with one JSON object and nothing else. It must follow this JSON schema:\n\n{request.AnswerSchema}\n";

    /// <summary>AC-15: a request turned away like this was never answered, so its cost is known to be zero.</summary>
    private static bool IsRefusal(long code) => code is (>= 400 and < 500) or 503;

    /// <summary>AC-25: of the refusals, these say "not now".</summary>
    private static bool IsBusy(long code) => code is 429 or 503;

    private static readonly ModelUsage NothingRan = ModelUsage.None with { CostSource = CostSource.Provider };

    private static string Meaning(long code) => code switch
    {
        401 => ", key not accepted",
        402 => ", not enough credit",
        404 => ", no such model or no fitting provider",
        429 => ", too many requests",
        503 => ", no provider available",
        _ => "",
    };

    /// <summary>The header holds seconds or a date. A date that has passed means now.</summary>
    private TimeSpan? RetryAfter(HttpResponseMessage response)
    {
        var header = response.Headers.RetryAfter;
        var wait = header?.Delta ?? header?.Date - time.GetUtcNow();
        return wait < TimeSpan.Zero ? TimeSpan.Zero : wait;
    }

    /// <summary>
    /// Until when a busy provider wants to be left alone. A limit on our own key, such as the one per day, is over only
    /// when it is reset, whatever Retry-After says. When the host behind OpenRouter is full, that reset is beside the point.
    /// </summary>
    private TimeSpan? BusyFor(HttpResponseMessage response, JsonElement error)
    {
        var retryAfter = RetryAfter(response);
        var details = error.Object("metadata");
        if (details.Text("limit_source") == "upstream_provider_shared_pool") return retryAfter;

        // The body can repeat the header, which matters when the refusal comes inside a 200 reply.
        var reset = response.Headers.TryGetValues(ResetHeader, out var values) ? values.First() : details.Object("headers").Text(ResetHeader);
        var now = time.GetUtcNow().ToUnixTimeMilliseconds();
        if (!long.TryParse(reset, NumberStyles.None, CultureInfo.InvariantCulture, out var at) || at <= now || at > LastMoment) return retryAfter;

        var untilReset = TimeSpan.FromMilliseconds(at - now);
        return retryAfter > untilReset ? retryAfter : untilReset;
    }

    private const string ResetHeader = "X-RateLimit-Reset"; // milliseconds since 1970
    private static readonly long LastMoment = DateTimeOffset.MaxValue.ToUnixTimeMilliseconds();

    private ModelReply Read(string text, HttpResponseMessage response)
    {
        using var document = ReplyJson.Parse(text) ?? throw new ModelCallException("OpenRouter sent a reply that cannot be read.");
        var root = document.RootElement;
        var served = root.Text("model");
        var tokens = root.Object("usage");
        var cost = tokens.Decimal("cost");
        var usage = new ModelUsage(
            tokens.Long("prompt_tokens"),
            tokens.Object("prompt_tokens_details").Long("cached_tokens"),
            tokens.Long("completion_tokens"),
            cost ?? 0m,
            cost is null ? CostSource.None : CostSource.Provider);

        ModelCallException Failure(JsonElement error, string? answer)
        {
            var code = error.Long("code");
            return IsRefusal(code) && string.IsNullOrEmpty(answer) && tokens.ValueKind == JsonValueKind.Undefined
                ? new($"OpenRouter turned the request away with code {code}{Meaning(code)}. It cost nothing.", served, NothingRan, IsBusy(code) ? BusyFor(response, error) : RetryAfter(response), IsBusy(code))
                : new($"OpenRouter reported an error{(code > 0 ? $" with code {code}" : "")}.", served, usage, RetryAfter(response));
        }

        var choice = root.TryGetProperty("choices", out var choices) && choices.ValueKind == JsonValueKind.Array && choices.GetArrayLength() > 0 ? choices[0] : default;
        var content = choice.Object("message").Text("content");
        if (root.Object("error") is { ValueKind: JsonValueKind.Object } topError) throw Failure(topError, content);
        if (choice.ValueKind == JsonValueKind.Undefined)
            throw new ModelCallException("OpenRouter sent a reply with no answer in it.", served, usage);

        if (choice.Object("error") is { ValueKind: JsonValueKind.Object } error) throw Failure(error, content);

        var unusable = choice.Text("finish_reason") switch
        {
            "length" => "The reply was cut off at the length limit.",
            "content_filter" => "The reply was stopped by the provider's content filter.",
            "error" => "The provider stopped the reply with an error.",
            _ => null,
        };
        return new ModelReply(
            content ?? "",
            served,
            usage,
            unusable,
            cost is null ? "The provider did not report a cost." : null);
    }
}
