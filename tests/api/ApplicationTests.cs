using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.IdentityModel.Tokens;
using ServiceApp.Services;
using Xunit;

public sealed class ApplicationTests : IAsyncLifetime
{
    private const string Key = "test-only-local-signing-key-never-use-outside-tests";
    private readonly Guid _caller = Guid.NewGuid();
    private WebApplication _app = null!;
    private HttpClient _http = null!;

    public async Task InitializeAsync()
    {
        var apiPath = Path.GetFullPath("../../../../../apps/api", AppContext.BaseDirectory);
        _app = Program.Build([
            "--contentRoot", apiPath,
            "--applicationName", typeof(Program).Assembly.GetName().Name!,
            "--environment", "Development",
            "--hostBuilder:reloadConfigOnChange=false",
            $"--Jwt:Key={Key}",
            "--ConnectionStrings:DefaultConnection=Host=localhost;Database=unused"
        ], builder => builder.WebHost.UseTestServer());
        await _app.StartAsync();
        _http = _app.GetTestClient();
    }

    [Theory]
    [InlineData("/api/chat/a805ad5e-ef86-4d09-8b7f-d04f62a0ddfe/60d77b7e-4c30-4999-8fa7-bd4262dcb38e")]
    [InlineData("/api/user/me")]
    public async Task ProtectedEndpointsRejectAnonymousRequests(string path)
    {
        using var response = await _http.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task ChatHistoryRequiresCallerToMatchTheRequestedParticipant()
    {
        Authenticate();
        using var response = await _http.GetAsync($"/api/chat/{Guid.NewGuid()}/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task RestChatSenderCannotBeSpoofed()
    {
        Authenticate();
        using var response = await _http.PostAsJsonAsync("/api/chat",
            new { senderId = Guid.NewGuid(), receiverId = Guid.NewGuid(), message = "hello" });
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task RequestCreatorCannotBeSpoofed()
    {
        Authenticate();
        using var form = new MultipartFormDataContent
        {
            { new StringContent(Guid.NewGuid().ToString()), "requestedByUserId" },
            { new StringContent(Guid.NewGuid().ToString()), "requestedForUserId" },
            { new StringContent("Kitchen repair"), "title" },
            { new StringContent("Leaking tap"), "description" },
            { new StringContent("Demo district"), "location" },
            { new StringContent("2030-03-02T09:00:00"), "dateTime" },
            { new StringContent("Bring a wrench"), "notes" },
        };
        using var response = await _http.PostAsync("/api/requests", form);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("Admin")]
    [InlineData("SuperAdmin")]
    [InlineData("999")]
    public async Task RegistrationRejectsPrivilegedAndUndefinedRoles(string role)
    {
        using var form = new MultipartFormDataContent
        {
            { new StringContent("Demo User"), "name" },
            { new StringContent("demo@example.invalid"), "email" },
            { new StringContent("test-only-password"), "password" },
            { new StringContent("01000000000"), "phoneNumber" },
            { new StringContent(role), "role" },
        };
        using var response = await _http.PostAsync("/api/user/register", form);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ChatUploadRejectsNonImageData()
    {
        Authenticate();
        using var form = new MultipartFormDataContent
        {
            { new StringContent("This is not an image."), "file", "photo.jpg" }
        };
        using var response = await _http.PostAsync("/api/chat/upload", form);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task LandingPageAndLivenessHaveIndependentRoutes()
    {
        using var landing = await _http.GetAsync("/");
        Assert.Equal(HttpStatusCode.OK, landing.StatusCode);
        Assert.Contains("default-src", Assert.Single(landing.Headers.GetValues("Content-Security-Policy")));
        var html = await landing.Content.ReadAsStringAsync();
        Assert.Contains("Find the right person for the job", html);
        Assert.Contains("An Android download is currently unavailable", html);
        using var stylesheet = await _http.GetAsync("/landing/site.css");
        Assert.Equal("text/css", stylesheet.Content.Headers.ContentType?.MediaType);
        using var health = await _http.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, health.StatusCode);
    }

    [Fact]
    public void PresenceTracksMultipleConnectionsAndSeparatesHubs()
    {
        var presence = new PresenceService();

        Assert.True(presence.AddConnection("chat", "demo", "first"));
        Assert.False(presence.AddConnection("chat", "demo", "second"));
        Assert.True(presence.AddConnection("requests", "demo", "third"));
        Assert.False(presence.RemoveConnection("chat", "demo", "first"));
        Assert.True(presence.IsUserConnected("chat", "demo"));
        Assert.True(presence.RemoveConnection("chat", "demo", "second"));
        Assert.False(presence.IsUserConnected("chat", "demo"));
        Assert.True(presence.IsUserConnected("requests", "demo"));
    }

    public async Task DisposeAsync()
    {
        _http?.Dispose();
        if (_app is not null) await _app.DisposeAsync();
    }

    private void Authenticate()
    {
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Key)), SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken("ServiceApp", "ServiceAppUsers",
            [new Claim(ClaimTypes.NameIdentifier, _caller.ToString()), new Claim(ClaimTypes.Role, "Client")],
            expires: DateTime.UtcNow.AddMinutes(5), signingCredentials: credentials);
        _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
            new JwtSecurityTokenHandler().WriteToken(jwt));
    }
}
