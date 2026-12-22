using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tribunal.Core;

namespace Tribunal.Data.ModelClients;

/// <summary>Asks a model on OpenRouter. Needs a key, which only the server holds.</summary>
/// <remarks>The engine sets the time limit, so give this an <see cref="HttpClient"/> without one.</remarks>
public sealed class OpenRouterModelClient(HttpClient http, string? apiKey, TimeProvider time) : IModelClient
{
    private static readonly Uri Endpoint = new("https://openrouter.ai/api/v1/chat/completions");

    /// <summary>Without a limit each provider picks its own, to reserve credit for or to cut off at. An answer is far shorter.</summary>
    private const int MaxTokens = 16_000;

    public Provider Provider => Provider.OpenRouter;
    public bool IsReady => !string.IsNullOrWhiteSpace(apiKey);

    public async Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        if (!IsReady) throw new ModelCallException("OpenRouter has no key on this machine.");

        var body = new JsonObject
        {
            ["model"] = request.Model,
            ["messages"] = new JsonArray(
                new JsonObject { ["role"] = "system", ["content"] = request.System },
                new JsonObject { ["role"] = "user", ["content"] = request.User }),
            ["response_format"] = new JsonObject
            {
                ["type"] = "json_schema",
                ["json_schema"] = new JsonObject { ["name"] = "answer", ["strict"] = true, ["schema"] = JsonNode.Parse(request.AnswerSchema) },
            },
            ["max_tokens"] = MaxTokens,
            // Only use an endpoint that honours the schema.
            ["provider"] = new JsonObject { ["require_parameters"] = true },
        };
        using var message = new HttpRequestMessage(HttpMethod.Post, Endpoint)
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

        string text;
        TimeSpan? retryAfter;
        try
        {
            using var response = await http.SendAsync(message, cancellationToken);
            retryAfter = RetryAfter(response);
            if (!response.IsSuccessStatusCode)
                throw new ModelCallException($"OpenRouter answered with HTTP status {(int)response.StatusCode}.", retryAfter: retryAfter);
            text = await response.Content.ReadAsStringAsync(cancellationToken);
        }
        catch (HttpRequestException)
        {
            throw new ModelCallException("OpenRouter could not be reached.");
        }

        return Read(text, retryAfter);
    }

    /// <summary>The header holds seconds or a date. A date that has passed means now.</summary>
    private TimeSpan? RetryAfter(HttpResponseMessage response)
    {
        var header = response.Headers.RetryAfter;
        var wait = header?.Delta ?? header?.Date - time.GetUtcNow();
        return wait < TimeSpan.Zero ? TimeSpan.Zero : wait;
    }

    private static ModelReply Read(string text, TimeSpan? retryAfter)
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

        ModelCallException Failure(JsonElement error) =>
            new($"OpenRouter reported an error{(error.Long("code") is > 0 and var code ? $" with code {code}" : "")}.", served, usage, retryAfter);

        if (root.Object("error") is { ValueKind: JsonValueKind.Object } topError) throw Failure(topError);
        if (!root.TryGetProperty("choices", out var choices) || choices.ValueKind != JsonValueKind.Array || choices.GetArrayLength() == 0)
            throw new ModelCallException("OpenRouter sent a reply with no answer in it.", served, usage);

        var choice = choices[0];
        if (choice.Object("error") is { ValueKind: JsonValueKind.Object } error) throw Failure(error);

        var unusable = choice.Text("finish_reason") switch
        {
            "length" => "The reply was cut off at the length limit.",
            "content_filter" => "The reply was stopped by the provider's content filter.",
            "error" => "The provider stopped the reply with an error.",
            _ => null,
        };
        return new ModelReply(
            choice.Object("message").Text("content") ?? "",
            served,
            usage,
            unusable,
            cost is null ? "The provider did not report a cost." : null);
    }
}
