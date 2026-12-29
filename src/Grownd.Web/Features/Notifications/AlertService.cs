using Grownd.Web.Data;
using Grownd.Web.Features.Enquiries;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Notifications;

/// <summary>Decides who hears about an enquiry, and sends the emails that are due.</summary>
public class AlertService(AppDbContext db, EmailSender email, TimeProvider clock, IOptions<EmailOptions> settings, IOptions<SiteOptions> site, ILogger<AlertService> log)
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

    public async Task AddToAsync(Enquiry enquiry)
    {
        foreach (var to in await RecipientsAsync())
            enquiry.Alerts.Add(new EmailAlert { To = to, NextTryAt = Now });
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
            try
            {
                await email.SendAsync(alert.To, Subject(alert.Enquiry!), Text(alert.Enquiry!), stop);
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

    /// <summary>A summary only. Contact details and the message stay behind the sign-in.</summary>
    private string Text(Enquiry e)
    {
        var answers = new (string Question, string? Answer)[]
        {
            ("About", e.Service!.Name), ("From", e.Name), ("School or organisation", e.Organisation),
            ("Age range", e.Ages), ("Group size", e.GroupSize?.ToString()), ("Preferred date", e.When),
        };
        return $"""
            A new enquiry has arrived on the GROWND website.

            {string.Join('\n', answers.Where(a => a.Answer is not null).Select(a => $"{a.Question}: {a.Answer}"))}

            Sign in to read the rest and reply:
            {site.Value.Link($"/admin/enquiries/{e.Reference}")}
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
