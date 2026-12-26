using System.ComponentModel.DataAnnotations;
using Grownd.Web.Modules.Accounts;
using Grownd.Web.Modules.Notifications;

namespace Grownd.Web.Modules.Enquiries;

public enum EnquiryStatus { New, Contacted, Completed }

/// <summary>One saved enquiry. Every time is kept in UTC, and the pages show it in London time.</summary>
public class Enquiry
{
    public int Id { get; set; }

    /// <summary>What the visitor sees, such as GR-7K4M2Q. It is random, so it gives nothing away about how many enquiries there are.</summary>
    [MaxLength(12)] public required string Reference { get; set; }
    public DateTime ReceivedAt { get; set; }

    /// <summary>The slug of an experience, or <see cref="EnquiryForm.SomethingElse"/>.</summary>
    [MaxLength(60)] public required string Experience { get; set; }

    [MaxLength(100)] public required string Name { get; set; }
    [MaxLength(254)] public required string Email { get; set; }
    [MaxLength(25)] public string? Phone { get; set; }
    [MaxLength(150)] public string? Organisation { get; set; }
    [MaxLength(60)] public string? Ages { get; set; }
    public int? GroupSize { get; set; }
    [MaxLength(60)] public string? Area { get; set; }
    [MaxLength(100)] public string? When { get; set; }
    [MaxLength(2000)] public required string Message { get; set; }

    public EnquiryStatus Status { get; set; }

    /// <summary>Set when the enquiry is completed, and cleared if it is opened again. <see cref="OldEnquiryCleaner"/> does the deleting.</summary>
    public DateOnly? DeleteOn { get; set; }

    public List<StatusChange> History { get; } = [];
    public List<EmailAlert> Alerts { get; } = [];
}

/// <summary>A line in an enquiry's history: a new status, a note, or both. A note by itself has the same status twice.</summary>
public class StatusChange
{
    public int Id { get; set; }
    public int EnquiryId { get; set; }
    public EnquiryStatus From { get; set; }
    public EnquiryStatus To { get; set; }
    [MaxLength(500)] public string? Note { get; set; }
    public DateTime ChangedAt { get; set; }
    public required string ChangedById { get; set; }
    public AdminUser? ChangedBy { get; set; }
}
