using Microsoft.AspNetCore.SignalR;
using ServiceApp.Data;
using ServiceApp.Models;
using Microsoft.EntityFrameworkCore;
using ServiceApp.Services;
using Microsoft.AspNetCore.Authorization;
using ServiceApp.Models.Enums;
namespace ServiceApp.Hubs
{
    [Authorize]
    public class ChatHub : Hub
    {
        private readonly AppDbContext _db;
        private readonly PushNotificationService _pushService;
        private readonly PresenceService _presenceService;

        public ChatHub(AppDbContext db, PresenceService presenceService, PushNotificationService pushService) {
            _db = db;
            _presenceService = presenceService;
            _pushService = pushService;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = Context.UserIdentifier;
            if (userId is not null && _presenceService.AddConnection(nameof(ChatHub), userId, Context.ConnectionId))
                await Clients.All.SendAsync("UserOnline", userId);
        }
        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var userId = Context.UserIdentifier;
            if (userId is not null && _presenceService.RemoveConnection(nameof(ChatHub), userId, Context.ConnectionId))
                await Clients.All.SendAsync("UserOffline", userId);
        }

        public async Task SendMessage(Guid senderUserId, Guid receiverUserId, string message , bool isImage = false)
        {
            if (!Guid.TryParse(Context.UserIdentifier, out var caller) || caller != senderUserId)
                throw new HubException("Sender must match the authenticated user.");
            if (string.IsNullOrWhiteSpace(message) || message.Length > 4000 ||
                (isImage && !ChatContent.IsLocalImage(message)))
                throw new HubException("Invalid message.");
            if (!await _db.Users.AnyAsync(user => user.Id == receiverUserId, Context.ConnectionAborted))
                throw new HubException("Recipient unavailable.");

            var chatMessage = new ChatMessage
            {
                SenderId = senderUserId,
                ReceiverId = receiverUserId,
                Message = message,
                Timestamp = DateTime.Now,
                IsRead = false,
                isImage = isImage
            };
            _db.ChatMessages.Add(chatMessage);
            await _db.SaveChangesAsync();

            await Clients.Users(senderUserId.ToString(), receiverUserId.ToString())
                .SendAsync("ReceiveMessage", senderUserId, receiverUserId, message, chatMessage.Id, isImage);


            var isReceiverOnline = _presenceService.IsUserConnected(nameof(ChatHub), receiverUserId.ToString());

            if (!isReceiverOnline) {
                var receiver = await _db.Users.FindAsync(receiverUserId);
                var sender = await _db.Users.FindAsync(senderUserId);

                if (!string.IsNullOrEmpty(receiver?.ExpoPushToken) && sender !=null)
                {
                    await _pushService.SendPushAsync(
                            recipientId: receiver.Id,
                            token: receiver.ExpoPushToken,
                            title: $"رسالة جديدة من {sender.Name}",
                            body: isImage ? "أرسل لك صورة" : message,
                            data: new { senderUserId },
                            type: NotificationType.Message
                        );
                }


            }
        }
        public async Task MarkAsRead(string messageId)
        {
            if (!Guid.TryParse(messageId, out var id) || !Guid.TryParse(Context.UserIdentifier, out var caller))
                throw new HubException("Invalid message.");

            var message = await _db.ChatMessages
                .SingleOrDefaultAsync(row => row.Id == id && row.ReceiverId == caller, Context.ConnectionAborted);
            if (message is { IsRead: false })
            {
                message.IsRead = true;
                await _db.SaveChangesAsync();

                await Clients.Users(message.SenderId.ToString() , message.ReceiverId.ToString()).SendAsync("MessageRead", messageId);
            }
        }
        public async Task Typing(string senderId , string receiverId) { 
            if (!Guid.TryParse(Context.UserIdentifier, out var caller) ||
                !Guid.TryParse(senderId, out var sender) || sender != caller ||
                !Guid.TryParse(receiverId, out var receiver))
                throw new HubException("Invalid typing notification.");

            await Clients.User(receiver.ToString()).SendAsync("UserTyping", caller.ToString());
        }
    }
}
