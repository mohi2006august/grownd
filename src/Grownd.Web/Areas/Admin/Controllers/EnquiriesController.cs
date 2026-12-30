using System.Security.Cryptography;
using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Data;
using Grownd.Web.Features.Accounts;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Experiences;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>The enquiries that match, one page of them at a time. <paramref name="Find"/> is what they looked for, locked for a web address.</summary>
public record EnquiryList(List<Enquiry> Enquiries, int Total, int Page, int Pages, string? Search, string? Find, EnquiryStatus? Status, string? About, List<Service> Services);

/// <summary>Finding enquiries, reading one, and moving it along.</summary>
public class EnquiriesController(AppDbContext db, EnquiryService enquiries, AlertService alerts, UserManager<AdminUser> users, DashboardLog record, IDataProtectionProvider protection) : AdminController
{
    private const int PageSize = 25;
    private readonly IDataProtector _words = protection.CreateProtector("search words");

    /// <summary>What someone looks for is often a name. It goes on to the list locked, so that no name stays in the web address or in the browser's history.</summary>
    [HttpPost("/admin/enquiries/search")]
    public IActionResult Search(string? search, EnquiryStatus? status, string? about)
    {
        var words = search?.Trim();
        return RedirectToAction(nameof(Index), new { find = string.IsNullOrEmpty(words) ? null : _words.Protect(words[..Math.Min(words.Length, 200)]), status, about });
    }

    [HttpGet("/admin/enquiries")]
    public async Task<IActionResult> Index(string? find, EnquiryStatus? status, string? about, int page = 1)
    {
        var words = Unlock(find);
        var found = db.Enquiries.AsNoTracking();
        if (status is not null)
            found = found.Where(e => e.Status == status);
        if (!string.IsNullOrEmpty(about))
            found = found.Where(e => e.Experience == about);
        if (words is not null)
            found = found.Where(e => e.Name.Contains(words) || e.Email.Contains(words) || e.Reference.Contains(words) || e.Organisation!.Contains(words) || e.Phone!.Contains(words) || e.Message.Contains(words));

        var total = await found.CountAsync();
        var pages = Math.Max(1, (total + PageSize - 1) / PageSize);
        page = Math.Clamp(page, 1, pages);
        var list = await found.Include(e => e.Service).OrderByDescending(e => e.ReceivedAt).ThenByDescending(e => e.Id).Skip((page - 1) * PageSize).Take(PageSize).ToListAsync();

        // To choose from: what GROWND offers now, and whatever else people have asked about before.
        var offered = ExperienceCatalogue.Choices.Select(choice => choice.Slug).ToList();
        var services = await db.Services.AsNoTracking().Where(s => offered.Contains(s.Slug) || db.Enquiries.Any(e => e.Experience == s.Slug)).OrderBy(s => s.Name).ToListAsync();
        return View(new EnquiryList(list, total, page, pages, words, words is null ? null : find, status, about, services));
    }

    [HttpGet("/admin/enquiries/{reference}")]
    public async Task<IActionResult> Details(string reference) => await FindAsync(reference) is { } enquiry ? View(enquiry) : NotFound();

    [HttpPost("/admin/enquiries/{reference}")]
    public async Task<IActionResult> Details([FromRoute] string reference, UpdateEnquiryForm form)
    {
        if (await FindAsync(reference) is not { } enquiry)
            return NotFound();
        if (!ModelState.IsValid)
        {
            ViewData["Note"] = form.Note;
            return View(enquiry);
        }

        if (await enquiries.UpdateAsync(enquiry, form.Version, form.Status!.Value, form.Note, users.GetUserId(User)!))
        {
            Say("Saved.");
            return RedirectToAction(nameof(Details), new { reference });
        }

        // Another admin was faster. The page shows the enquiry as it is now, and this admin's note is still in its box.
        db.ChangeTracker.Clear();
        if (await FindAsync(reference) is not { } newest)
            return NotFound();
        var who = newest.History.MaxBy(h => h.Id)?.ChangedBy?.Name ?? "Another admin";
        ModelState.AddModelError("", $"{who} changed this enquiry while you had it open, so your change is not saved. This page now shows the newest version. Please check it, then save again.");
        ViewData["Note"] = form.Note;
        Response.StatusCode = StatusCodes.Status409Conflict;
        return View(newest);
    }

    [HttpPost("/admin/enquiries/{reference}/send-again")]
    public async Task<IActionResult> SendAgain([FromRoute] string reference)
    {
        if (await FindAsync(reference) is not { } enquiry)
            return NotFound();

        await alerts.SendAgainAsync(enquiry);
        Say(enquiry.Alerts.Count == 0 ? "Nobody is set to receive alerts. Switch them on under Team or My account." : "The alert goes out in the next few seconds.");
        return RedirectToAction(nameof(Details), new { reference });
    }

    [HttpGet("/admin/enquiries/{reference}/delete")]
    public async Task<IActionResult> Delete(string reference) => await FindAsync(reference) is { } enquiry ? View(enquiry) : NotFound();

    [HttpPost("/admin/enquiries/{reference}/delete")]
    public async Task<IActionResult> DeleteNow([FromRoute] string reference)
    {
        if (await FindAsync(reference) is not { } enquiry)
            return NotFound();

        await enquiries.DeleteAsync(enquiry);
        record.Write($"{User.Identity!.Name} deleted the enquiry {enquiry.Reference}");
        Say($"The enquiry from {enquiry.Name} has been deleted.");
        return RedirectToAction(nameof(Index));
    }

    private string? Unlock(string? find)
    {
        try { return string.IsNullOrEmpty(find) ? null : _words.Unprotect(find); }
        catch (CryptographicException) { return null; }
    }

    private Task<Enquiry?> FindAsync(string reference) =>
        db.Enquiries.Include(e => e.Service).Include(e => e.Alerts).Include(e => e.History).ThenInclude(h => h.ChangedBy).AsSplitQuery().FirstOrDefaultAsync(e => e.Reference == reference);
}
