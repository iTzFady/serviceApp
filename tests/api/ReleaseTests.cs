using System.Net;
using Microsoft.Extensions.Configuration;
using ServiceApp.Services;
using Xunit;

public sealed class ReleaseTests
{
    [Fact]
    public async Task LatestReleaseUsesTheSignedAssetAndCachesTheResponse()
    {
        var handler = new ReleaseHandler(HttpStatusCode.OK, """
            {"tag_name":"v1.0.0","assets":[{"name":"service-v1.0.0-android.apk","size":10,"state":"uploaded"}]}
            """);
        var service = CreateService(handler);

        var release = await service.GetLatestAsync(default);
        Assert.NotNull(release);
        Assert.Equal("https://github.com/example/service/releases/download/v1.0.0/service-v1.0.0-android.apk",
            release.ApkUrl);
        Assert.Equal(release, await service.GetLatestAsync(default));
        Assert.Equal(1, handler.RequestCount);
    }

    [Theory]
    [InlineData(HttpStatusCode.NotFound)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.BadGateway)]
    public async Task UnavailableReleasesReturnTheFallbackWithoutRepeatedRequests(HttpStatusCode status)
    {
        var handler = new ReleaseHandler(status, "{}");
        var service = CreateService(handler);

        Assert.Null(await service.GetLatestAsync(default));
        Assert.Null(await service.GetLatestAsync(default));
        Assert.Equal(1, handler.RequestCount);
    }

    [Fact]
    public async Task MissingApkStillReturnsReleaseNotes()
    {
        var service = CreateService(new ReleaseHandler(HttpStatusCode.OK, """{"tag_name":"v1.0.0","assets":[]}"""));
        var release = await service.GetLatestAsync(default);

        Assert.NotNull(release);
        Assert.Null(release.ApkUrl);
        Assert.EndsWith("/releases/tag/v1.0.0", release.ReleasePage);
    }

    private static GitHubReleases CreateService(ReleaseHandler handler)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Release:Repository"] = "example/service" })
            .Build();
        return new GitHubReleases(new ReleaseClientFactory(handler), configuration);
    }

    private sealed class ReleaseClientFactory(ReleaseHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false)
        {
            BaseAddress = new Uri("https://api.github.com")
        };
    }

    private sealed class ReleaseHandler(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public int RequestCount { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Assert.Equal("https://api.github.com/repos/example/service/releases/latest", request.RequestUri?.AbsoluteUri);
            RequestCount++;
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body) });
        }
    }
}
