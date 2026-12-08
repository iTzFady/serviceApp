namespace ServiceApp.Services;

internal static class ChatContent
{
    public static bool IsLocalImage(string value)
    {
        const string prefix = "/chat/";
        if (!value.StartsWith(prefix, StringComparison.Ordinal))
            return false;

        var filename = value[prefix.Length..];
        if (filename.Contains('/') || filename.Contains('\\'))
            return false;
        var extension = Path.GetExtension(filename);
        return extension is ".jpg" or ".png" or ".webp" &&
            Guid.TryParseExact(Path.GetFileNameWithoutExtension(filename), "N", out _);
    }
}
