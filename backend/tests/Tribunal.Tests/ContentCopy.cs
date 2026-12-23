using Tribunal.Services;

namespace Tribunal.Tests;

public static class ContentCopy
{
    /// <summary>Copies what the program reads to a folder where a test may damage it.</summary>
    public static void To(string folder)
    {
        var root = CaseLoader.FindRoot(AppContext.BaseDirectory);
        foreach (var file in new[] { "case", "prompts", "config" }.SelectMany(name => Directory.GetFiles(Path.Combine(root, name), "*", SearchOption.AllDirectories)))
        {
            var copy = Path.Combine(folder, Path.GetRelativePath(root, file));
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }
    }
}
