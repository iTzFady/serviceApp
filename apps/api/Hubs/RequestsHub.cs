using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Authorization;
using ServiceApp.Services;

namespace ServiceApp.Hubs;

[Authorize]
public class RequestsHub(PresenceService presence) : Hub
{
    public override async Task OnConnectedAsync()
    {
        if (Context.UserIdentifier is { } userId &&
            presence.AddConnection(nameof(RequestsHub), userId, Context.ConnectionId))
            await Clients.All.SendAsync("UserOnline", userId);

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (Context.UserIdentifier is { } userId &&
            presence.RemoveConnection(nameof(RequestsHub), userId, Context.ConnectionId))
            await Clients.All.SendAsync("UserOffline", userId);

        await base.OnDisconnectedAsync(exception);
    }
}
