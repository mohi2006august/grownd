using System.Security.Cryptography;
using Grownd.Web.Data;
using Grownd.Web.Modules.Notifications;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Modules.Enquiries;

/// <summary>The "Enquiries" section of appsettings.json.</summary>
public class EnquiryOptions
{
    public int KeepCompletedForMonths { get; set; } = 12;
}

/// <summary>Everything that changes an enquiry happens here: saving it, moving its status, and deleting it when its time is up.</summary>
public class EnquiryService(AppDbContext db, AlertService alerts, TimeProvider clock, IOptions<EnquiryOptions> options)
{
    /// <summary>Saves the enquiry and its alert emails in one step, so there is never one without the other. Returns the reference number.</summary>
    public async Task<string> SaveAsync(EnquiryForm form)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var enquiry = new Enquiry
        {
            Reference = "",
            ReceivedAt = now,
            Experience = form.Experience!,
            Name = Clean(form.Name)!,
            Email = Clean(form.Email)!,
            Phone = Clean(form.Phone),
            Organisation = Clean(form.Organisation),
            Ages = Clean(form.Ages),
            GroupSize = form.GroupSize is null ? null : int.Parse(form.GroupSize),
            Area = Clean(form.Area),
            When = Clean(form.When),
            Message = form.Message!.Trim(),
        };

        // Exactly the same answers again within ten minutes are a double click or a refreshed page, not a second enquiry.
        var recently = now.AddMinutes(-10);
        var alreadySaved = await db.Enquiries
            .Where(e => e.ReceivedAt > recently && e.Experience == enquiry.Experience && e.Name == enquiry.Name && e.Email == enquiry.Email
                && e.Phone == enquiry.Phone && e.Organisation == enquiry.Organisation && e.Ages == enquiry.Ages && e.GroupSize == enquiry.GroupSize
                && e.Area == enquiry.Area && e.When == enquiry.When && e.Message == enquiry.Message)
            .Select(e => e.Reference).FirstOrDefaultAsync();
        if (alreadySaved is not null)
            return alreadySaved;

        do enquiry.Reference = NewReference();
        while (await db.Enquiries.AnyAsync(e => e.Reference == enquiry.Reference));

        await alerts.AddToAsync(enquiry);
        db.Enquiries.Add(enquiry);
        await db.SaveChangesAsync();
        return enquiry.Reference;
    }

    /// <summary>Moves the status, adds a note, or both, and records who did it.</summary>
    public async Task UpdateAsync(Enquiry enquiry, EnquiryStatus status, string? note, string adminId)
    {
        note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (status == enquiry.Status && note is null)
            return;

        var now = clock.GetUtcNow().UtcDateTime;
        enquiry.History.Add(new StatusChange { From = enquiry.Status, To = status, Note = note, ChangedAt = now, ChangedById = adminId });
        if (status != enquiry.Status)
        {
            enquiry.Status = status;
            enquiry.DeleteOn = status == EnquiryStatus.Completed ? LondonTime.DateOf(now).AddMonths(options.Value.KeepCompletedForMonths) : null;
        }
        await db.SaveChangesAsync();
    }

    public Task DeleteAsync(Enquiry enquiry) => db.Enquiries.Where(e => e.Id == enquiry.Id).ExecuteDeleteAsync();

    /// <summary>Deletes every enquiry whose day has come, with its history and its alerts.</summary>
    public Task<int> DeleteOldAsync(CancellationToken stop = default)
    {
        var today = LondonTime.DateOf(clock.GetUtcNow().UtcDateTime);
        return db.Enquiries.Where(e => e.DeleteOn <= today).ExecuteDeleteAsync(stop);
    }

    /// <summary>No vowels, so it cannot spell a word, and nothing that is easily misread, such as 0 and O.</summary>
    private static string NewReference() => "GR-" + RandomNumberGenerator.GetString("BCDFGHJKMNPQRSTVWXYZ23456789", 6);

    /// <summary>One line with single spaces, or null when there is nothing in it.</summary>
    private static string? Clean(string? text) =>
        string.Join(' ', (text ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)) is { Length: > 0 } clean ? clean : null;
}

/// <summary>Once an hour, deletes the enquiries that have been kept for long enough.</summary>
public class OldEnquiryCleaner(DatabaseUpdater database, IServiceScopeFactory scopes, ILogger<OldEnquiryCleaner> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        await database.Ready.WaitAsync(stop);
        using var hourly = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var deleted = await scope.ServiceProvider.GetRequiredService<EnquiryService>().DeleteOldAsync(stop);
                if (deleted > 0)
                    log.LogInformation("Deleted {Count} old enquiries.", deleted);
            }
            catch (Exception e) when (!stop.IsCancellationRequested)
            {
                log.LogError(e, "Old enquiries could not be deleted. Trying again in an hour.");
            }
        }
        while (await hourly.WaitForNextTickAsync(stop));
    }
}
