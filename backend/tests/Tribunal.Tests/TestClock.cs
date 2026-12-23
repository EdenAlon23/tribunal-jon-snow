using System.Collections.Concurrent;

namespace Tribunal.Tests;

/// <summary>
/// A clock on which a wait of up to <paramref name="longest"/>, normally a minute, is over at once, or never when <paramref name="hold"/> is set. It notes how
/// long each wait would have been. Longer ones, such as the time limit of a call, take their real time.
/// </summary>
public sealed class TestClock(DateTimeOffset? now = null, bool hold = false, TimeSpan? longest = null) : TimeProvider
{
    private readonly ConcurrentQueue<TimeSpan> _waits = new();

    public IReadOnlyList<TimeSpan> Waits => [.. _waits];

    public override DateTimeOffset GetUtcNow() => now ?? base.GetUtcNow();

    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        if (dueTime < TimeSpan.Zero || dueTime > (longest ?? TimeSpan.FromMinutes(1))) return base.CreateTimer(callback, state, dueTime, period);
        _waits.Enqueue(dueTime);
        return base.CreateTimer(callback, state, hold ? Timeout.InfiniteTimeSpan : TimeSpan.Zero, period);
    }
}
