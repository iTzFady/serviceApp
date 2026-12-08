using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ServiceApp.Services;

public sealed partial class GitHubReleases(IHttpClientFactory clients, IConfiguration configuration)
{
    private readonly SemaphoreSlim _refresh = new(1);
    private ReleaseInfo? _latest;
    private DateTimeOffset _nextRefresh;

    public string? Repository
    {
        get
        {
            var repository = configuration["Release:Repository"];
            return repository is not null && RepositoryPattern().IsMatch(repository) ? repository : null;
        }
    }

    public async Task<ReleaseInfo?> GetLatestAsync(CancellationToken cancellationToken)
    {
        if (Repository is not { } repository)
            return null;

        await _refresh.WaitAsync(cancellationToken);
        try
        {
            if (DateTimeOffset.UtcNow < _nextRefresh)
                return _latest;

            _nextRefresh = DateTimeOffset.UtcNow.AddMinutes(2);
            using var client = clients.CreateClient("GitHubRelease");
            using var request = new HttpRequestMessage(HttpMethod.Get, $"repos/{repository}/releases/latest");
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
            using var response = await client.SendAsync(request, cancellationToken);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                _nextRefresh = DateTimeOffset.UtcNow.AddMinutes(10);
                return _latest = null;
            }

            if (response.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.TooManyRequests)
            {
                var retry = response.Headers.RetryAfter;
                var retryAt = retry?.Date ?? DateTimeOffset.UtcNow.Add(retry?.Delta ?? TimeSpan.FromMinutes(15));
                if (retryAt > _nextRefresh)
                    _nextRefresh = retryAt;
            }

            if (!response.IsSuccessStatusCode)
                return _latest;

            using var release = JsonDocument.Parse(await response.Content.ReadAsByteArrayAsync(cancellationToken));
            var root = release.RootElement;
            var tag = root.GetProperty("tag_name").GetString();
            if (tag is null || !VersionPattern().IsMatch(tag))
                return _latest = null;

            var releasePage = $"https://github.com/{repository}/releases/tag/{tag}";
            var assetName = $"service-{tag}-android.apk";
            var hasApk = root.GetProperty("assets").EnumerateArray().Any(asset =>
                asset.GetProperty("name").GetString() == assetName && asset.GetProperty("size").GetInt64() > 0 &&
                asset.GetProperty("state").GetString() == "uploaded");
            _nextRefresh = DateTimeOffset.UtcNow.AddMinutes(10);
            return _latest = new ReleaseInfo(tag, releasePage,
                hasApk ? $"https://github.com/{repository}/releases/download/{tag}/{assetName}" : null);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested &&
            exception is HttpRequestException or OperationCanceledException or JsonException or
                KeyNotFoundException or InvalidOperationException or FormatException)
        {
            return _latest;
        }
        finally
        {
            _refresh.Release();
        }
    }

    [GeneratedRegex(@"\A[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}\z")]
    private static partial Regex RepositoryPattern();

    [GeneratedRegex(@"\Av[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z")]
    private static partial Regex VersionPattern();

    public sealed record ReleaseInfo(string Version, string ReleasePage, string? ApkUrl);
}
