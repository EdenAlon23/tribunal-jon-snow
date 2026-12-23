namespace Tribunal.Services;

/// <summary>AC-25: how long one agent still waits for a provider that is busy, ten minutes in all.</summary>
internal sealed class BusyWaits
{
    public static readonly TimeSpan Longest = TimeSpan.FromMinutes(10);

    /// <summary>The least there is between two requests, whatever the provider names. The last one repeats.</summary>
    private static readonly TimeSpan[] Growing = [.. new[] { 5, 10, 20, 40, 60 }.Select(seconds => TimeSpan.FromSeconds(seconds))];

    private TimeSpan _left = Longest;
    private int _refusals;

    /// <summary>How long to wait after one more refusal: the longer of the named and the growing wait. Null when the agent should give up.</summary>
    /// <param name="named">What the provider asked for, if it did. Only the growing wait is cut to what is left.</param>
    public TimeSpan? Next(TimeSpan? named)
    {
        var growing = Growing[Math.Min(_refusals++, Growing.Length - 1)];
        if (growing > _left) growing = _left;
        var wait = named > growing ? named.Value : growing;
        if (_left == TimeSpan.Zero || wait > _left) return null;

        _left -= wait;
        return wait;
    }

    /// <summary>Why <see cref="Next"/> said to give up, as the end of a sentence.</summary>
    public string Reason(TimeSpan? named) => named > _left && _left > TimeSpan.Zero
        ? $"the model is busy, and the provider asks for a longer wait ({Text(named.Value)}) than the trial has left ({Text(_left)})"
        : $"the model was still busy after {Text(Longest)} of waiting";

    public static string Text(TimeSpan wait)
    {
        var seconds = Math.Ceiling(wait.TotalSeconds);
        return seconds switch
        {
            1 => "1 second",
            < 120 => $"{seconds:0} seconds",
            < 7200 => $"{Math.Ceiling(seconds / 60):0} minutes",
            _ => $"{Math.Ceiling(seconds / 3600):0} hours",
        };
    }
}
