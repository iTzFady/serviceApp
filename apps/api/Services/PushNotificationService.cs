using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using ServiceApp.Data;
using ServiceApp.Models;
using ServiceApp.Models.Enums;

namespace ServiceApp.Services;

public sealed class PushNotificationService(HttpClient client, AppDbContext db, ILogger<PushNotificationService> logger)
{
    public async Task SendPushAsync(Guid recipientId, string token, string title, string body,
        NotificationType type, object? data = null)
    {
        try
        {
            using var response = await client.PostAsJsonAsync("https://exp.host/--/api/v2/push/send", new
            {
                to = token,
                title,
                body,
                sound = "default",
                data = data ?? new { },
                priority = "high"
            });
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("Push provider replied with HTTP {StatusCode}", (int)response.StatusCode);
                return;
            }

            var ticket = await response.Content.ReadFromJsonAsync<ExpoTicket>();
            if (ticket?.Data?.Status != "ok")
            {
                logger.LogWarning("Push provider rejected a notification.");
                return;
            }

            if (!await db.Users.AnyAsync(user => user.Id == recipientId && user.ExpoPushToken == token))
                return;

            db.Notifications.Add(new Notification
            {
                Id = Guid.NewGuid(),
                UserId = recipientId,
                Title = title,
                body = body,
                Data = data is null ? null : JsonSerializer.Serialize(data),
                ReceivedAt = DateTime.Now,
                Type = type
            });
            await db.SaveChangesAsync();
        }
        catch (Exception exception) when (exception is HttpRequestException or JsonException or
            OperationCanceledException or DbUpdateException)
        {
            logger.LogWarning("Push notification could not be delivered or stored. Failure type {FailureType}",
                exception.GetType().Name);
        }
    }

    private sealed record ExpoTicket([property: JsonPropertyName("data")] TicketData? Data);
    private sealed record TicketData([property: JsonPropertyName("status")] string? Status);
}
