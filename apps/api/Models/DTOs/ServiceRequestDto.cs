using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ServiceApp.Models.DTOs
{
    public class ServiceRequestDto
    {
        public Guid RequestedByUserId { get; set; }
        public Guid RequestedForUserId { get; set; }
        [Required, StringLength(180)]
        public string title { get; set; } = string.Empty;
        [Required, StringLength(4000)]
        public string Description { get; set; } = string.Empty;
        [Required, StringLength(500)]
        public string location { get; set; } = string.Empty;
        [Column(TypeName = "timestamp without time zone")]
        public DateTime dateTime { get; set; }
        [StringLength(4000)]
        public string? notes { get; set; }

    }
}

