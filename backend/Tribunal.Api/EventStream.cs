using System.Globalization;
using System.Text.Json;
using Tribunal.Core;

namespace Tribunal.Api;

/// <summary>Sends a trial's events as they happen: first the past ones, then live ones, until the trial is over.</summary>
public static class EventStream
{
    private static readonly TimeSpan KeepAlive = TimeSpan.FromSeconds(15);

    public static async Task SendAsync(HttpContext context, string id, ITrialStore store, TrialSignal signal)
    {
        var cancellationToken = context.RequestAborted;
        _ = int.TryParse(context.Request.Headers["Last-Event-ID"], NumberStyles.None, CultureInfo.InvariantCulture, out var seen);

        var next = signal.Next;
        var page = await store.EventsAfterAsync(id, seen, cancellationToken);
        if (page is null || (!page.Running && page.Events.Count == 0))
        {
            // 204 tells a browser that has everything to stop reconnecting.
            context.Response.StatusCode = page is null ? StatusCodes.Status404NotFound : StatusCodes.Status204NoContent;
            return;
        }

        context.Response.ContentType = "text/event-stream";
        context.Response.Headers.CacheControl = "no-cache";
        context.Response.Headers["X-Accel-Buffering"] = "no";
        try
        {
            while (true)
            {
                foreach (var item in page.Events)
                {
                    var data = JsonSerializer.Serialize(item, TribunalJson.Options); // one line: line breaks inside text are escaped
                    await context.Response.WriteAsync($"id: {item.Seq}\nevent: {Wire.Name(item.Type)}\ndata: {data}\n\n", cancellationToken);
                    seen = item.Seq;
                }

                await context.Response.Body.FlushAsync(cancellationToken);
                if (!page.Running) return;

                while (await Task.WhenAny(next, Task.Delay(KeepAlive, cancellationToken)) != next)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    await context.Response.WriteAsync(": still here\n\n", cancellationToken);
                    await context.Response.Body.FlushAsync(cancellationToken);
                }

                next = signal.Next;
                page = (await store.EventsAfterAsync(id, seen, cancellationToken))!;
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // The reader left.
        }
    }
}
