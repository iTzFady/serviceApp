using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http;
using Xunit;

public sealed class LandingPageTests
{
    [Fact]
    public async Task PublishedApkTurnsTheLandingPageIntoADownload()
    {
        await using var app = BuildHost("""
            {"tag_name":"v1.2.3","assets":[{"name":"service-v1.2.3-android.apk","size":2048,"state":"uploaded"}]}
            """);
        await app.StartAsync();
        var html = await app.GetTestClient().GetStringAsync("/");

        Assert.Contains("Download Android APK", html);
        Assert.Contains("https://github.com/example/service/releases/download/v1.2.3/service-v1.2.3-android.apk", html);
        Assert.Contains("Latest release", html);
        Assert.DoesNotContain("An Android download is currently unavailable", html);
    }

    [Fact]
    public async Task ReleaseWithoutAnApkKeepsTheFallbackAndLinksTheNotes()
    {
        await using var app = BuildHost("""{"tag_name":"v1.2.3","assets":[]}""");
        await app.StartAsync();
        var html = await app.GetTestClient().GetStringAsync("/");

        Assert.Contains("An Android download is currently unavailable.", html);
        Assert.Contains("https://github.com/example/service/releases/tag/v1.2.3", html);
        Assert.DoesNotContain("Download Android APK", html);
    }

    private static WebApplication BuildHost(string releaseJson)
    {
        var apiPath = Path.GetFullPath("../../../../../apps/api", AppContext.BaseDirectory);
        return Program.Build([
            "--contentRoot", apiPath,
            "--applicationName", typeof(Program).Assembly.GetName().Name!,
            "--environment", "Development",
            "--hostBuilder:reloadConfigOnChange=false",
            "--Jwt:Key=test-only-local-signing-key-never-use-outside-tests",
            "--ConnectionStrings:DefaultConnection=Host=localhost;Database=unused",
            "--Release:Repository=example/service",
            "--Site:PublicUrl=https://service.example.invalid"
        ], builder =>
        {
            builder.WebHost.UseTestServer();
            builder.Services.Configure<HttpClientFactoryOptions>("GitHubRelease", options =>
                options.HttpMessageHandlerBuilderActions.Add(client => client.PrimaryHandler = new StubHandler(releaseJson)));
        });
    }

    private sealed class StubHandler(string body) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body) });
    }
}
