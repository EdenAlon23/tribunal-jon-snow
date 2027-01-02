using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace Tribunal.Api;

public enum AccessResult
{
    Granted,
    Refused,
    TooManyAttempts,
}

/// <summary>Checks the access code for a panel that needs it (AC-16) and slows down anyone who guesses.</summary>
public sealed class AccessGate(ServerOptions options, TimeProvider time)
{
    public const int MaxWrongAttempts = 5;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    private const int MaxTracked = 10_000;

    private readonly Dictionary<string, (int Wrong, DateTimeOffset Until)> _wrong = [];
    private readonly Lock _lock = new();

    public AccessResult Check(string? code, IPAddress? address)
    {
        var caller = Key(address);
        var now = time.GetUtcNow();
        lock (_lock)
        {
            var known = _wrong.TryGetValue(caller, out var entry) && entry.Until > now ? entry : (Wrong: 0, Until: now + Window);
            if (known.Wrong >= MaxWrongAttempts) return AccessResult.TooManyAttempts;
            if (Matches(code)) return AccessResult.Granted;

            if (_wrong.Count >= MaxTracked)
                foreach (var old in _wrong.Where(item => item.Value.Until <= now).Select(item => item.Key).ToList())
                    _wrong.Remove(old);
            // When the table is full of live entries, a new caller is refused and not remembered.
            if (_wrong.Count < MaxTracked || _wrong.ContainsKey(caller)) _wrong[caller] = (known.Wrong + 1, known.Until);
            return AccessResult.Refused;
        }
    }

    /// <summary>Compares hashes, so neither the length nor the first wrong character shows in the time it takes.</summary>
    private bool Matches(string? code) =>
        options.HasAccessCode
        && CryptographicOperations.FixedTimeEquals(
            SHA256.HashData(Encoding.UTF8.GetBytes(code ?? "")),
            SHA256.HashData(Encoding.UTF8.GetBytes(options.AccessCode!)));

    /// <summary>One IPv6 customer usually holds a whole /64, so that is what counts as one address.</summary>
    private static string Key(IPAddress? address)
    {
        if (address is null) return "unknown";
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        return address.AddressFamily == AddressFamily.InterNetworkV6
            ? Convert.ToHexString(address.GetAddressBytes().AsSpan(0, 8))
            : address.ToString();
    }
}
