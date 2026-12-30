using System.Security.Cryptography;
using Grownd.Web.Data;
using Grownd.Web.Features.Notifications;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Enquiries;

/// <summary>The "Enquiries" section of appsettings.json.</summary>
public class EnquiryOptions
{
    public int KeepCompletedForMonths { get; set; } = 12;

    /// <summary>How long an enquiry is kept that nobody marks as completed, after the last change to it.</summary>
    public int KeepOpenForMonths { get; set; } = 24;

    /// <summary>With this many enquiries in an hour, everyone gets the question that keeps robots out.</summary>
    public int BusyHour { get; set; } = 30;

    /// <summary>The most that one internet connection can send in a day. A school shares one, and so do many phones.</summary>
    public int MostPerConnection { get; set; } = 40;

    /// <summary>The most that the website takes in a day, so that robots can't fill the disk. It is far more than GROWND will ever get, because at this number the form closes for everyone.</summary>
    public int MostPerDay { get; set; } = 5000;
}

/// <summary>Everything that changes an enquiry happens here: saving it, moving its status, and deleting it when its time is up.</summary>
public class EnquiryService(AppDbContext db, AlertService alerts, TimeProvider clock, IOptions<EnquiryOptions> options)
{
    public Task<bool> IsBusyAsync() => HaveArrivedAsync(options.Value.BusyHour, TimeSpan.FromHours(1));
    public Task<bool> IsFullAsync() => HaveArrivedAsync(options.Value.MostPerDay, TimeSpan.FromDays(1));

    private async Task<bool> HaveArrivedAsync(int enquiries, TimeSpan time)
    {
        var since = clock.GetUtcNow().UtcDateTime - time;
        return await db.Enquiries.CountAsync(e => e.ReceivedAt > since) >= enquiries;
    }

    /// <summary>Saves the enquiry and its alert emails in one step, so there is never one without the other. Returns the reference number.</summary>
    public async Task<string> SaveAsync(EnquiryForm form)
    {
        var enquiry = new Enquiry
        {
            Reference = "",
            ReceivedAt = clock.GetUtcNow().UtcDateTime,
            Experience = form.Experience!,
            Name = Clean(form.Name)!,
            Email = Clean(form.Email)!,
            Phone = PhoneNumberThatCanExistAttribute.Tidy(form.Phone!),
            Organisation = Clean(form.Organisation),
            Ages = Clean(form.Ages),
            GroupSize = form.GroupSize is null ? null : int.Parse(form.GroupSize),
            Area = Clean(form.Area),
            When = Clean(form.When),
            Message = form.Message?.Trim() ?? "",
        };

        if (await FindSavedAsync(enquiry, form.SubmissionId) is { } saved)
            return saved;

        do enquiry.Reference = NewReference();
        while (await db.Enquiries.AnyAsync(e => e.Reference == enquiry.Reference));

        await alerts.AddToAsync(enquiry);
        db.Enquiries.Add(enquiry);
        try
        {
            await db.SaveChangesAsync();
            return enquiry.Reference;
        }
        catch (DbUpdateException)
        {
            // Both halves of a double click can arrive in the same moment. The database takes only the first, and the second gets its reference.
            db.ChangeTracker.Clear();
            if (await FindSavedAsync(enquiry, form.SubmissionId) is { } savedJustNow)
                return savedJustNow;
            throw;
        }
    }

    /// <summary>
    /// The same answers again, from the same form or within ten minutes, are a double click or a page that was sent twice, not a second enquiry.
    /// Someone who goes back and changes an answer does send a second one. The form's number is used up by then, so that one is saved without.
    /// </summary>
    private async Task<string?> FindSavedAsync(Enquiry enquiry, Guid submissionId)
    {
        var recently = enquiry.ReceivedAt.AddMinutes(-10);
        var earlier = await db.Enquiries.AsNoTracking()
            .Where(e => e.SubmissionId == submissionId || (e.Email == enquiry.Email && e.ReceivedAt > recently)).ToListAsync();

        enquiry.SubmissionId = earlier.Any(e => e.SubmissionId == submissionId) ? null : submissionId;
        return earlier.FirstOrDefault(e => Answers(e).Equals(Answers(enquiry)))?.Reference;
    }

    /// <summary>Moves the status, adds a note, or both, and records who did it. Returns false, and saves nothing, when the enquiry has changed since <paramref name="version"/>.</summary>
    public async Task<bool> UpdateAsync(Enquiry enquiry, int version, EnquiryStatus status, string? note, string adminId)
    {
        if (version != enquiry.Version)
            return false;

        note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (status == enquiry.Status && note is null)
            return true;

        var now = clock.GetUtcNow().UtcDateTime;
        enquiry.History.Add(new StatusChange { From = enquiry.Status, To = status, Note = note, ChangedAt = now, ChangedById = adminId });
        if (status != enquiry.Status)
        {
            enquiry.Status = status;
            enquiry.DeleteOn = status == EnquiryStatus.Completed ? LondonTime.DateOf(now).AddMonths(options.Value.KeepCompletedForMonths) : null;
        }
        enquiry.Version++;

        try
        {
            await db.SaveChangesAsync();
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            return false; // another admin saved in the same moment
        }
    }

    public Task DeleteAsync(Enquiry enquiry) => db.Enquiries.Where(e => e.Id == enquiry.Id).ExecuteDeleteAsync();

    /// <summary>Deletes every enquiry whose day has come, with its history and its alerts. For an open one that is when nobody has touched it for a long time: otherwise a forgotten click would keep it for ever.</summary>
    public Task<int> DeleteOldAsync(CancellationToken stop = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var today = LondonTime.DateOf(now);
        var longAgo = now.AddMonths(-Math.Max(1, options.Value.KeepOpenForMonths)); // at least one, so that a typing mistake in the settings can't delete everything
        return db.Enquiries.Where(e => e.DeleteOn <= today || (e.DeleteOn == null && e.ReceivedAt < longAgo && !e.History.Any(h => h.ChangedAt >= longAgo))).ExecuteDeleteAsync(stop);
    }

    /// <summary>No vowels, so it cannot spell a word, and nothing that is easily misread, such as 0 and O.</summary>
    private static string NewReference() => "GR-" + RandomNumberGenerator.GetString("BCDFGHJKMNPQRSTVWXYZ23456789", 6);

    private static object Answers(Enquiry e) => (e.Experience, e.Name, e.Email, e.Phone, e.Organisation, e.Ages, e.GroupSize, e.Area, e.When, e.Message);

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
