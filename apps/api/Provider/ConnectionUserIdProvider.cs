using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace ServiceApp.Provider;

public sealed class ConnectionUserIdProvider : IUserIdProvider
{
    public string? GetUserId(HubConnectionContext connection) =>
        Guid.TryParse(connection.User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id.ToString()
            : null;
}
