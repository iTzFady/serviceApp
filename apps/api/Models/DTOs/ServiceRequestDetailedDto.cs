using ServiceApp.Models.Enums;

namespace ServiceApp.Models.DTOs
{
    public class ServiceRequestDetailedDto
    {
        public Guid Id { get; set; }
        public required string title { get; set; }
        public required string Description { get; set; }
        public required string location { get; set; }
        public DateTime dateTime { get; set; }
        public required string notes { get; set; }
        public DateTime RequestedTime { get; set; }
        public DateTime? CompletedTime { get; set; }
        public RequestStatus Status { get; set; }
        public List<string>? ImageUrls { get; set; }

        public required UserDto RequestedBy { get; set; }
        public required UserDto RequestedFor { get; set; }
        public bool HasRated { get; set; }
        public bool HasReported { get; set; }
    }
}
