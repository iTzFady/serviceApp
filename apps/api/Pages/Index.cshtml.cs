using System.Reflection;
using Microsoft.AspNetCore.Mvc.RazorPages;
using ServiceApp.Services;

namespace ServiceApp.Pages;

public class IndexModel(GitHubReleases releases, IConfiguration configuration) : PageModel
{
    public GitHubReleases.ReleaseInfo? Release { get; private set; }
    public string RepositoryUrl => releases.Repository is { } repo
        ? $"https://github.com/{repo}"
        : "https://github.com/iTzFady/serviceApp";

    public string AppVersion => typeof(IndexModel).Assembly
        .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "1.0.0";

    public Uri? PublicUrl => Uri.TryCreate(configuration["Site:PublicUrl"], UriKind.Absolute, out var uri) &&
        uri.Scheme == Uri.UriSchemeHttps ? uri : null;

    public async Task OnGetAsync(CancellationToken cancellationToken)
    {
        Release = await releases.GetLatestAsync(cancellationToken);
        Response.Headers["Content-Security-Policy"] =
            "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
    }
}
