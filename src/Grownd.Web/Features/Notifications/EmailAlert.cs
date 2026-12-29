using System.ComponentModel.DataAnnotations;
using Grownd.Web.Features.Enquiries;

namespace Grownd.Web.Features.Notifications;

public enum AlertState { Pending, Sent, Failed }

/// <summary>
/// One email to one person about one enquiry, in the outbox. It is saved together with the enquiry, before anything is sent,
/// so a broken email service can only make it late.
/// </summary>
public class EmailAlert
{
    /// <summary>After each failed try, how long to wait before the next one. After the last of these come tries every four hours, for three days.</summary>
    private static readonly TimeSpan[] FirstWaits = [TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(5), TimeSpan.FromMinutes(30)];
    private static readonly TimeSpan LaterWait = TimeSpan.FromHours(4);
    private const int LaterTries = 3 * 24 / 4;

    public int Id { get; set; }
    public int EnquiryId { get; set; }
    public Enquiry? Enquiry { get; set; }

    [MaxLength(254)] public required string To { get; set; }
    public AlertState State { get; set; }
    public int Tries { get; set; }
    [MaxLength(300)] public string? LastError { get; set; }
    public DateTime NextTryAt { get; set; }
    public DateTime? SentAt { get; set; }

    public void Succeeded(DateTime now)
    {
        Tries++;
        (State, SentAt, LastError) = (AlertState.Sent, now, null);
    }

    public void DidNotSend(string error, DateTime now)
    {
        Tries++;
        LastError = error.Length > 300 ? error[..300] : error;

        if (Tries > FirstWaits.Length + LaterTries)
            State = AlertState.Failed;
        else
            NextTryAt = now + (Tries <= FirstWaits.Length ? FirstWaits[Tries - 1] : LaterWait);
    }

    /// <summary>Starts again from the first try. Used by the "send again" button.</summary>
    public void Restart(DateTime now) => (State, Tries, NextTryAt, SentAt) = (AlertState.Pending, 0, now, null);
}
