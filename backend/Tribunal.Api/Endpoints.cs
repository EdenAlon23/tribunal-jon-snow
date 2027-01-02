using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Http.HttpResults;
using Tribunal.Core;
using Tribunal.Services;

namespace Tribunal.Api;

public static class Endpoints
{
    private const int MaxStartBytes = 4096; // a panel id needs far less

    private sealed record StartRequest(string? PanelId);

    public static void MapTribunal(this WebApplication app)
    {
        var api = app.MapGroup("/api");
        api.MapGet("/health", (Docket docket, TrialEngine engine, ServerOptions options) =>
            new { Status = "ok", LiveTrials = docket.PanelsFor(engine).Any(panel => panel.Usable && (!panel.NeedsCode || options.HasAccessCode)) });
        api.MapGet("/case", (Docket docket) => docket.Case);
        api.MapGet("/panels", (Docket docket, TrialEngine engine) => docket.PanelsFor(engine));

        api.MapGet("/trials", (ITrialStore store, CancellationToken token) => store.ListAsync(token));
        api.MapPost("/trials", StartAsync);
        api.MapGet("/trials/{id}", async (string id, ITrialStore store, CancellationToken token) =>
            await store.FindAsync(id, token) is { } record ? Results.Ok(TrialAssembler.ToTrial(record)) : NoSuchTrial());
        api.MapGet("/trials/{id}/events", EventStream.SendAsync);
        api.MapGet("/trials/{id}/protocol.md", (string id, ITrialStore store, Docket docket, CancellationToken token) =>
            FileAsync(id, store, "protocol.md", "text/markdown; charset=utf-8", trial => ProtocolWriter.Write(docket.Case.ChargeSheet, trial), token));
        api.MapGet("/trials/{id}/budget.json", (string id, ITrialStore store, CancellationToken token) =>
            FileAsync(id, store, "budget.json", "application/json", trial => JsonSerializer.Serialize(trial.Budget, TribunalJson.Indented) + "\n", token));
    }

    private static async Task<IResult> StartAsync(
        HttpContext context, AccessGate gate, Docket docket, TrialEngine engine, TrialRunner runner, TimeProvider time, CancellationToken cancellationToken)
    {
        if (context.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size) size.MaxRequestBodySize = MaxStartBytes;
        StartRequest? request = null;
        try
        {
            request = await context.Request.ReadFromJsonAsync<StartRequest>(cancellationToken);
        }
        catch (BadHttpRequestException exception) when (exception.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            return Problem(StatusCodes.Status413PayloadTooLarge, "The request is too large.");
        }
        catch (Exception exception) when (exception is JsonException or InvalidOperationException)
        {
            // Not JSON, or not sent as JSON. The answer is the same as for an unknown panel.
            // An open panel relies on this: a page of another site can send a form or plain text without asking, but not JSON.
        }

        var panel = docket.Panels.SingleOrDefault(item => item.Id == request?.PanelId);
        if (panel is null) return Problem(StatusCodes.Status400BadRequest, "There is no such panel.");
        if (!engine.CanRun(panel)) return Problem(StatusCodes.Status400BadRequest, "This server cannot run that panel.");

        // An open panel never reaches the gate, so wrong codes neither count there nor shut anyone out of it.
        if (panel.NeedsCode)
        {
            switch (gate.Check(context.Request.Headers["X-Access-Code"], context.Connection.RemoteIpAddress))
            {
                case AccessResult.Refused:
                    return Problem(StatusCodes.Status401Unauthorized, "The access code is missing or wrong.");
                case AccessResult.TooManyAttempts:
                    context.Response.Headers.RetryAfter = AccessGate.Window.TotalSeconds.ToString(CultureInfo.InvariantCulture);
                    return Problem(StatusCodes.Status429TooManyRequests, "Too many wrong access codes from this address. Try again later.");
            }
        }

        var result = await runner.TryStartAsync(docket.Case, panel, cancellationToken);
        if (result.Outcome == StartOutcome.DailyLimitReached)
        {
            var now = time.GetUtcNow().UtcDateTime; // a new day starts at midnight UTC
            context.Response.Headers.RetryAfter = Math.Ceiling((now.Date.AddDays(1) - now).TotalSeconds).ToString(CultureInfo.InvariantCulture);
        }

        return result.Outcome switch
        {
            StartOutcome.AlreadyRunning => Problem(StatusCodes.Status409Conflict, "A trial is already running."),
            StartOutcome.DailyLimitReached => Problem(StatusCodes.Status429TooManyRequests, "No more trials can start today."),
            _ => Results.Accepted($"/api/trials/{result.TrialId}", new { Id = result.TrialId }),
        };
    }

    private static async Task<IResult> FileAsync(
        string id, ITrialStore store, string name, string contentType, Func<Trial, string> write, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } record) return NoSuchTrial();
        var trial = TrialAssembler.ToTrial(record);
        return trial.Status == TrialStatus.Running
            ? Problem(StatusCodes.Status409Conflict, "The trial is still running.")
            : Results.File(Encoding.UTF8.GetBytes(write(trial)), contentType, name);
    }

    private static ProblemHttpResult NoSuchTrial() => Problem(StatusCodes.Status404NotFound, "There is no such trial.");

    private static ProblemHttpResult Problem(int status, string title) => TypedResults.Problem(statusCode: status, title: title);
}
