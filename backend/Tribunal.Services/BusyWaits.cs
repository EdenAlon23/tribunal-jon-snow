namespace Tribunal.Services;

/// <summary>AC-25: how long one agent still waits for a provider that is busy, ten minutes in all.</summary>
internal sealed class BusyWaits
{
    public static readonly TimeSpan Longest = TimeSpan.FromMinutes(10);

    /// <summary>When the provider names no wait. The last one repeats.</summary>
    private static readonly TimeSpan[] Growing = [.. new[] { 5, 10, 20, 40, 60 }.Select(seconds => TimeSpan.FromSeconds(seconds))];

    /// <summary>So that a provider that names next to nothing is not flooded.</summary>
    private static readonly TimeSpan Shortest = TimeSpan.FromSeconds(1);

    private TimeSpan _left = Longest;
    private int _refusals;

    /// <summary>How long to wait after one more refusal. Null when the agent should give up.</summary>
    /// <param name="named">What the provider asked for. Null or zero says nothing.</param>
    public TimeSpan? Next(TimeSpan? named)
    {
        var growing = Growing[Math.Min(_refusals++, Growing.Length - 1)];
        var wait = named > TimeSpan.Zero
            ? named.Value > Shortest ? named.Value : Shortest
            : growing < _left ? growing : _left;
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
