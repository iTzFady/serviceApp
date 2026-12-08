using System.ComponentModel.DataAnnotations;
using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ServiceApp.Controllers;

[ApiController]
[Authorize]
[EnableRateLimiting("help")]
[Route("api/help")]
public class HelpController(IHttpClientFactory clients, IConfiguration configuration, ILogger<HelpController> logger) : ControllerBase
{
    [HttpPost]
    [RequestSizeLimit(16384)]
    public async Task<IActionResult> GetHelp(HelpRequest input, CancellationToken cancellationToken)
    {
        var key = configuration["Help:ApiKey"];
        if (string.IsNullOrWhiteSpace(key))
            return Problem(statusCode: 503, title: "The help assistant is unavailable.");

        using var client = clients.CreateClient("Help");
        using var request = new HttpRequestMessage(HttpMethod.Post, "v1/chat/completions");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        request.Content = JsonContent.Create(new
        {
            model = configuration["Help:Model"] ?? "openai/gpt-oss-20b",
            max_tokens = 512,
            messages = new[]
            {
                new { role = "system", content = """
                    You explain Service, an Arabic app connecting customers and skilled workers.
                    Explain registration, search by district and specialty, bookings, chat, phone contact,
                    ratings and reports. The app has no map or tracking service. Reply in the user's
                    language, defaulting to Arabic. Do not request personal or payment information.
                    """ },
                new { role = "user", content = input.Message }
            }
        });
        try
        {
            using var response = await client.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                var result = await response.Content.ReadFromJsonAsync<Completion>(cancellationToken);
                var answer = result?.Choices?.FirstOrDefault()?.Message?.Content;
                if (!string.IsNullOrWhiteSpace(answer))
                    return Ok(new { answer });
            }
            logger.LogWarning("Help provider did not return an answer. HTTP status {StatusCode}", (int)response.StatusCode);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested &&
            exception is HttpRequestException or JsonException or OperationCanceledException)
        {
            logger.LogWarning("Help provider failed with {FailureType}", exception.GetType().Name);
        }

        return Problem(statusCode: 502, title: "The help provider could not answer.");
    }

    public sealed record HelpRequest([Required, StringLength(2000)] string Message);
    private sealed record Completion(Choice[]? Choices);
    private sealed record Choice(CompletionMessage? Message);
    private sealed record CompletionMessage(string? Content);
}
