using System.Text.RegularExpressions;
using Grownd.Web.Data;
using Grownd.Web.Features.Enquiries;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Notifications;

/// <summary>Decides who hears about an enquiry, and sends the emails that are due.</summary>
public partial class AlertService(AppDbContext db, EmailSender email, TimeProvider clock, IOptions<EmailOptions> settings, IOptions<SiteOptions> site, ILogger<AlertService> log)
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    /// <summary>Admins count once they have chosen a password. That proves the address is really theirs, so a typing mistake never sends a visitor's name to a stranger.</summary>
    public async Task<List<string>> RecipientsAsync()
    {
        var to = await db.Users.Where(a => a.IsActive && a.GetsAlerts && a.EmailConfirmed).Select(a => a.Email!).ToListAsync();
        if (settings.Value.AlertInbox is { Length: > 0 } inbox)
            to.Add(inbox);
        return to.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }

    /// <summary>Beyond the limit for a day, an enquiry is saved without an alert, and the last alert says so. Otherwise robots could use up every email that the website may send.</summary>
    public async Task AddToAsync(Enquiry enquiry)
    {
        var recipients = await RecipientsAsync();
        if (await HasRoomAsync(enquiry, recipients.Count))
            foreach (var to in recipients)
                enquiry.Alerts.Add(new EmailAlert { To = to, NextTryAt = Now });
    }

    /// <summary>Whether that many more alerts would stay within the limit, counting the 24 hours up to this enquiry.</summary>
    private async Task<bool> HasRoomAsync(Enquiry enquiry, int more)
    {
        var (from, to) = (enquiry.ReceivedAt.AddDays(-1), enquiry.ReceivedAt);
        return await db.EmailAlerts.CountAsync(a => a.Enquiry!.ReceivedAt > from && a.Enquiry.ReceivedAt <= to) + more <= settings.Value.AlertsPerDay;
    }

    /// <summary>The "send again" button: tries at once for everyone who has not had this alert. If they all have, it goes to all of them again.</summary>
    public async Task SendAgainAsync(Enquiry enquiry)
    {
        var recipients = await RecipientsAsync();
        var alerts = enquiry.Alerts.Where(a => recipients.Contains(a.To, StringComparer.OrdinalIgnoreCase)).ToList();
        foreach (var to in recipients.Where(r => !alerts.Any(a => string.Equals(a.To, r, StringComparison.OrdinalIgnoreCase))))
        {
            var alert = new EmailAlert { To = to };
            enquiry.Alerts.Add(alert);
            alerts.Add(alert);
        }

        var allSent = alerts.All(a => a.State == AlertState.Sent);
        foreach (var alert in alerts.Where(a => allSent || a.State != AlertState.Sent))
            alert.Restart(Now);
        await db.SaveChangesAsync();
    }

    /// <summary>For someone who should no longer hear about enquiries: whatever is still waiting for them is dropped.</summary>
    public Task DropWaitingAsync(string to) => db.EmailAlerts.Where(a => a.To == to && a.State != AlertState.Sent).ExecuteDeleteAsync();

    public async Task SendDueAsync(CancellationToken stop = default)
    {
        var now = Now;
        var due = await db.EmailAlerts.Include(a => a.Enquiry!.Service)
            .Where(a => a.State == AlertState.Pending && a.NextTryAt <= now)
            .OrderBy(a => a.NextTryAt).Take(20).ToListAsync(stop);

        foreach (var alert in due)
        {
            var isLast = !await HasRoomAsync(alert.Enquiry!, (await RecipientsAsync()).Count);
            try
            {
                await email.SendAsync(alert.To, Subject(alert.Enquiry!), Text(alert.Enquiry!, isLast), stop);
                alert.Succeeded(Now);
            }
            catch (Exception e) when (!stop.IsCancellationRequested)
            {
                log.LogWarning(e, "An alert about {Reference} was not sent (try {Try}).", alert.Enquiry!.Reference, alert.Tries + 1);
                alert.DidNotSend(e.Message, Now);
            }
            await db.SaveChangesAsync(CancellationToken.None); // one at a time, so nothing that has been sent is ever sent twice
        }
    }

    private static string Subject(Enquiry e) => $"New enquiry: {e.Service!.Name} ({e.Reference})";

    /// <summary>
    /// The words of a stranger, for an email that comes from GROWND's own address. With a web address in them they stay out:
    /// nobody should trust a link only because this email has it.
    /// </summary>
    internal static string WithoutLinks(string words) => LooksLikeALink().IsMatch(words) ? "(look in the dashboard)" : words;

    /// <summary>What a mail program turns into a link: https:…, www.…, somewhere.example, name@somewhere.example and 192.0.2.1. And characters that nobody can see, which can hide one.</summary>
    [GeneratedRegex(@"https?:|www\.|[\p{L}\p{N}_-][.\u3002\uFF0E\uFF61]\p{L}{2,}|\d+\.\d+\.\d+\.\d+|[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]", RegexOptions.IgnoreCase)]
    private static partial Regex LooksLikeALink();

    /// <summary>A summary only. Contact details and the message stay behind the sign-in.</summary>
    private string Text(Enquiry e, bool isLast)
    {
        var note = isLast ? "\n\nVery many enquiries have arrived in the last 24 hours, so for now the website sends no emails about the next ones. The dashboard has them all." : "";
        var answers = new (string Question, string? Answer)[]
        {
            ("About", e.Service!.Name), ("From", e.Name), ("School or organisation", e.Organisation),
            ("Age range", e.Ages), ("Group size", e.GroupSize?.ToString()), ("Preferred date", e.When),
        };
        return $"""
            A new enquiry has arrived on the GROWND website.

            {string.Join('\n', answers.Where(a => a.Answer is not null).Select(a => $"{a.Question}: {WithoutLinks(a.Answer!)}"))}

            Sign in to read the rest and reply:
            {site.Value.Link($"/admin/enquiries/{e.Reference}")}{note}
            """;
    }
}

/// <summary>Looks every ten seconds for alerts that are due.</summary>
public class AlertWorker(DatabaseUpdater database, IServiceScopeFactory scopes, ILogger<AlertWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        await database.Ready.WaitAsync(stop);
        while (true)
        {
            var wait = TimeSpan.FromSeconds(10);
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<AlertService>().SendDueAsync(stop);
            }
            catch (Exception e) when (!stop.IsCancellationRequested)
            {
                log.LogError(e, "Could not look for alerts to send. Trying again in a minute.");
                wait = TimeSpan.FromMinutes(1);
            }
            await Task.Delay(wait, stop);
        }
    }
}
