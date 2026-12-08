using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ServiceApp.Data;
using Xunit;

public sealed class PostgresWorkflowTests
{
    [IsolatedPostgresFact]
    public async Task CustomerAndWorkerCompleteARequestAndExchangeAChatMessage()
    {
        var apiPath = Path.GetFullPath("../../../../../apps/api", AppContext.BaseDirectory);
        var connectionString = Environment.GetEnvironmentVariable("SERVICEAPP_TEST_POSTGRES");
        await using var app = Program.Build([
            "--contentRoot", apiPath,
            "--applicationName", typeof(Program).Assembly.GetName().Name!,
            "--environment", "Development",
            "--hostBuilder:reloadConfigOnChange=false",
            "--Jwt:Key=test-only-local-signing-key-never-use-outside-tests",
            $"--ConnectionStrings:DefaultConnection={connectionString}"
        ], builder => builder.WebHost.UseTestServer());

        await using (var scope = app.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.MigrateAsync();
        }
        await app.StartAsync();
        using var customer = app.GetTestClient();
        using var worker = app.GetTestClient();
        var customerId = await RegisterAndLoginAsync(customer, "Client");
        var workerId = await RegisterAndLoginAsync(worker, "Worker");

        using var createRequest = new MultipartFormDataContent
        {
            { new StringContent(customerId.ToString()), "requestedByUserId" },
            { new StringContent(workerId.ToString()), "requestedForUserId" },
            { new StringContent("Kitchen repair"), "title" },
            { new StringContent("Leaking tap"), "description" },
            { new StringContent("Demo district"), "location" },
            { new StringContent("2030-03-02T09:00:00"), "dateTime" }
        };
        using var created = await customer.PostAsync("/api/requests", createRequest);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);

        using var workerRequests = await worker.GetAsync("/api/requests/getWorkerRequests");
        workerRequests.EnsureSuccessStatusCode();
        var requests = await workerRequests.Content.ReadFromJsonAsync<JsonElement>();
        var requestId = Assert.Single(requests.EnumerateArray()).GetProperty("id").GetGuid();

        using var accepted = await worker.PutAsync($"/api/requests/{requestId}/accept", null);
        Assert.Equal(HttpStatusCode.OK, accepted.StatusCode);
        using var completed = await worker.PutAsync($"/api/requests/{requestId}/complete", null);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);

        using var rated = await customer.PostAsJsonAsync("/api/ratings",
            new { serviceRequestId = requestId, ratedUserId = workerId, stars = 5, comment = "Demo rating" });
        Assert.Equal(HttpStatusCode.OK, rated.StatusCode);

        using var sent = await customer.PostAsJsonAsync("/api/chat",
            new { senderId = customerId, receiverId = workerId, message = "The tap is fixed." });
        Assert.Equal(HttpStatusCode.OK, sent.StatusCode);
        using var history = await worker.GetAsync($"/api/chat/{workerId}/{customerId}");
        history.EnsureSuccessStatusCode();
        var messages = await history.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("The tap is fixed.", Assert.Single(messages.EnumerateArray()).GetProperty("message").GetString());
    }

    private static async Task<Guid> RegisterAndLoginAsync(HttpClient client, string role)
    {
        const string password = "test-only-demo-password";
        var email = $"{role}-{Guid.NewGuid():N}@example.invalid";
        var phone = $"010{Random.Shared.Next(100_000_000):D8}";
        using var form = new MultipartFormDataContent
        {
            { new StringContent(role), "name" },
            { new StringContent(email), "email" },
            { new StringContent(password), "password" },
            { new StringContent(phone), "phoneNumber" },
            { new StringContent(role), "role" }
        };
        using var registered = await client.PostAsync("/api/user/register", form);
        registered.EnsureSuccessStatusCode();
        using var loggedIn = await client.PostAsJsonAsync("/api/user/login", new { email, password });
        loggedIn.EnsureSuccessStatusCode();
        var identity = await loggedIn.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", identity.GetProperty("token").GetString());
        return identity.GetProperty("user").GetProperty("id").GetGuid();
    }

    private sealed class IsolatedPostgresFactAttribute : FactAttribute
    {
        public IsolatedPostgresFactAttribute()
        {
            if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("SERVICEAPP_TEST_POSTGRES")))
                Skip = "Set SERVICEAPP_TEST_POSTGRES to a disposable database.";
        }
    }
}
