using System.ComponentModel.DataAnnotations;

namespace ServiceApp.Models.DTOs
{
    public class NotificationTokenDto
    {
        [Required, StringLength(256)]
        public string Token { get; set; } = string.Empty;
    }
}
