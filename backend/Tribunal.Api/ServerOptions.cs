namespace Tribunal.Api;

/// <summary>The "Tribunal" section of the configuration. Set AccessCode through the environment, never in a file.</summary>
public sealed class ServerOptions
{
    /// <summary>Starting a trial that could cost money needs this code. Empty means that nobody can start one of those.</summary>
    public string? AccessCode { get; init; }

    public string[] AllowedOrigins { get; init; } = [];

    public int DailyLimit { get; init; } = 5;
    public int CallTimeoutSeconds { get; init; } = 300;
    public int ScriptedPauseMs { get; init; } = 1500;

    /// <summary>How many reverse proxies stand in front. At 0 the X-Forwarded-For header is ignored, because anyone can write it.</summary>
    public int TrustedProxies { get; init; }

    /// <summary>The folder with case/, prompts/ and config/. Found by walking up from the program when empty.</summary>
    public string? ContentRoot { get; init; }

    public bool HasAccessCode => !string.IsNullOrWhiteSpace(AccessCode);
}
