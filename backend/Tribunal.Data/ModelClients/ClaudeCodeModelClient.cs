using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Tribunal.Core;

namespace Tribunal.Data.ModelClients;

/// <summary>
/// Asks a model through a separate `claude -p` process, with no tools, no settings and an empty folder,
/// so that nothing from this machine or from another call can reach the answer. For the command line only.
/// </summary>
public sealed partial class ClaudeCodeModelClient(string command = "claude") : IModelClient
{
    private static readonly UTF8Encoding Utf8 = new(encoderShouldEmitUTF8Identifier: false);

    public Provider Provider => Provider.ClaudeCode;

    public bool IsReady => Path.IsPathRooted(command)
        ? File.Exists(command)
        : (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries)
            .Any(folder => File.Exists(Path.Combine(folder, command)) || File.Exists(Path.Combine(folder, command + ".exe")));

    public async Task<ModelReply> AskAsync(ModelRequest request, CancellationToken cancellationToken)
    {
        var folder = Directory.CreateTempSubdirectory("tribunal-");
        try
        {
            var (output, exitCode) = await RunAsync(request, folder.FullName, cancellationToken);
            return Read(output, exitCode, request.Model);
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }

    private async Task<(string Output, int ExitCode)> RunAsync(ModelRequest request, string folder, CancellationToken cancellationToken)
    {
        var start = new ProcessStartInfo(command)
        {
            WorkingDirectory = folder,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = Utf8,
            StandardOutputEncoding = Utf8,
        };
        string[] arguments =
        [
            "-p", "--safe-mode", "--strict-mcp-config", "--tools", "", "--setting-sources", "", "--no-session-persistence",
            "--system-prompt", request.System, "--json-schema", request.AnswerSchema, "--effort", "medium",
            "--model", request.Model, "--output-format", "json",
        ];
        foreach (var argument in arguments) start.ArgumentList.Add(argument);

        // The child needs none of our secrets.
        foreach (var name in start.Environment.Keys.Where(IsOurs).ToList()) start.Environment.Remove(name);

        using var process = new Process { StartInfo = start };
        try
        {
            process.Start();
        }
        catch (Win32Exception)
        {
            throw new ModelCallException("The claude command could not be started.");
        }

        try
        {
            // Read while writing: a full pipe on either side would otherwise block both.
            var output = process.StandardOutput.ReadToEndAsync(cancellationToken);
            var errors = process.StandardError.ReadToEndAsync(cancellationToken);
            try
            {
                await process.StandardInput.WriteAsync(request.User.AsMemory(), cancellationToken);
                process.StandardInput.Close();
            }
            catch (IOException)
            {
                // It ended without reading the prompt. Its exit code and output say more than this would.
            }

            await Task.WhenAll(output, errors, process.WaitForExitAsync(cancellationToken));
            return (await output, process.ExitCode);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
                await process.WaitForExitAsync(CancellationToken.None);
            }
        }
    }

    private static bool IsOurs(string name) =>
        name.StartsWith("OPENROUTER_", StringComparison.OrdinalIgnoreCase)
        || name.StartsWith("Tribunal", StringComparison.OrdinalIgnoreCase)
        || name.StartsWith("ConnectionStrings", StringComparison.OrdinalIgnoreCase);

    private static ModelReply Read(string output, int exitCode, string requestedModel)
    {
        using var document = ReplyJson.Parse(output)
            ?? throw new ModelCallException($"The claude command ended with exit code {exitCode} and no reply that can be read.");
        var root = document.RootElement;

        var tokens = root.Object("usage");
        var cached = tokens.Long("cache_read_input_tokens");
        var cost = root.Decimal("total_cost_usd");
        var usage = new ModelUsage(
            tokens.Long("input_tokens") + tokens.Long("cache_creation_input_tokens") + cached,
            cached,
            tokens.Long("output_tokens"),
            cost ?? 0m,
            cost is null ? CostSource.None : CostSource.ListPriceEquivalent);
        var served = ServedModel(root.Object("modelUsage"), requestedModel);

        if (root.IsTrue("is_error") || exitCode != 0)
        {
            var kind = root.Text("subtype");
            var suffix = kind is not null && PlainWord().IsMatch(kind) && kind != "success" ? $" ({kind})" : "";
            throw new ModelCallException($"The claude command reported an error{suffix}.", served, usage);
        }

        var structured = root.Object("structured_output");
        return new ModelReply(
            structured.ValueKind == JsonValueKind.Object ? structured.GetRawText() : root.Text("result") ?? "",
            served,
            usage,
            root.Text("stop_reason") == "max_tokens" ? "The reply was cut off at the length limit." : null,
            cost is null ? "The provider did not report a cost." : null);
    }

    /// <summary>The command may use a small helper model as well. The one that wrote the most wrote the answer.</summary>
    private static string? ServedModel(JsonElement modelUsage, string requestedModel) =>
        modelUsage.ValueKind != JsonValueKind.Object
            ? null
            : modelUsage.EnumerateObject()
                .OrderByDescending(model => model.Value.Long("outputTokens"))
                .ThenByDescending(model => model.Name == requestedModel)
                .Select(model => model.Name)
                .FirstOrDefault();

    [GeneratedRegex(@"\A[a-z_]{1,40}\z")]
    private static partial Regex PlainWord();
}
