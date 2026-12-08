namespace ServiceApp.Services;

internal static class ImageUploads
{
    public const int MaxFileSize = 5 * 1024 * 1024;
    public const int MaxRequestSize = 26 * 1024 * 1024;

    public static async Task<string?> DetectExtensionAsync(IFormFile file, CancellationToken cancellationToken)
    {
        if (file.Length is < 12 or > MaxFileSize)
            return null;

        var signature = new byte[12];
        await using var stream = file.OpenReadStream();
        await stream.ReadExactlyAsync(signature, cancellationToken);

        if (signature.AsSpan().StartsWith(new byte[] { 0xff, 0xd8, 0xff }))
            return ".jpg";
        if (signature.AsSpan().StartsWith(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a }))
            return ".png";
        if (signature.AsSpan(0, 4).SequenceEqual("RIFF"u8) &&
            signature.AsSpan(8, 4).SequenceEqual("WEBP"u8))
            return ".webp";

        return null;
    }

    public static async Task<string> SaveAsync(
        IFormFile file, string extension, string root, string directory, CancellationToken cancellationToken)
    {
        var uploadDirectory = Path.Combine(root, directory);
        Directory.CreateDirectory(uploadDirectory);
        var name = $"{Guid.NewGuid():N}{extension}";
        var path = Path.Combine(uploadDirectory, name);

        try
        {
            await using var stream = new FileStream(path, FileMode.CreateNew, FileAccess.Write);
            await file.CopyToAsync(stream, cancellationToken);
        }
        catch
        {
            File.Delete(path);
            throw;
        }

        return $"/{directory}/{name}";
    }
}
