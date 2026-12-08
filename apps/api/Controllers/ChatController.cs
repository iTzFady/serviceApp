using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ServiceApp.Data;
using ServiceApp.Models;
using ServiceApp.Services;

namespace ServiceApp.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class ChatController(AppDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    [HttpGet("{userId:guid}/{otherUserId:guid}")]
    public async Task<IActionResult> GetChatHistory(Guid userId, Guid otherUserId, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var caller) || caller != userId)
            return Forbid();

        var messages = await db.ChatMessages.AsNoTracking()
            .Where(m => (m.SenderId == userId && m.ReceiverId == otherUserId) ||
                        (m.SenderId == otherUserId && m.ReceiverId == userId))
            .OrderBy(m => m.Timestamp)
            .ThenBy(m => m.Id)
            .ToListAsync(cancellationToken);
        return Ok(messages);
    }

    [HttpPost]
    public async Task<IActionResult> SaveMessage(SaveChatMessage input, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var caller) || caller != input.SenderId)
            return Forbid();

        if (input.IsImage && !ChatContent.IsLocalImage(input.Message))
            return BadRequest("Invalid attachment URL.");

        if (!await db.Users.AnyAsync(user => user.Id == input.ReceiverId, cancellationToken))
            return NotFound();

        var message = new ChatMessage
        {
            SenderId = caller,
            ReceiverId = input.ReceiverId,
            Message = input.Message,
            isImage = input.IsImage
        };
        db.ChatMessages.Add(message);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(message);
    }

    [HttpPost("upload")]
    [RequestSizeLimit(ImageUploads.MaxFileSize + 65536)]
    public async Task<IActionResult> UploadImage([FromForm] List<IFormFile>? file, CancellationToken cancellationToken)
    {
        if (file is not { Count: 1 })
            return BadRequest("Choose one image.");

        var extension = await ImageUploads.DetectExtensionAsync(file[0], cancellationToken);
        if (extension is null)
            return BadRequest("Choose a JPEG, PNG or WebP image up to 5 MB.");

        var url = await ImageUploads.SaveAsync(file[0], extension, environment.WebRootPath, "chat", cancellationToken);
        return Ok(new { url });
    }

    public sealed record SaveChatMessage(
        Guid SenderId, Guid ReceiverId, [Required, StringLength(4000)] string Message, bool IsImage);
}
