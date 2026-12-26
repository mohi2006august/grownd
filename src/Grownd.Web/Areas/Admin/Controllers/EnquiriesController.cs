using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Data;
using Grownd.Web.Modules.Accounts;
using Grownd.Web.Modules.Enquiries;
using Grownd.Web.Modules.Notifications;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Areas.Admin.Controllers;

public record EnquiryList(List<Enquiry> Enquiries, int Total, int Page, int Pages, string? Search, EnquiryStatus? Status, string? About);

/// <summary>Finding enquiries, reading one, and moving it along.</summary>
public class EnquiriesController(AppDbContext db, EnquiryService enquiries, AlertService alerts, UserManager<AdminUser> users) : AdminController
{
    private const int PageSize = 25;

    [HttpGet("/admin/enquiries")]
    public async Task<IActionResult> Index(string? search, EnquiryStatus? status, string? about, int page = 1)
    {
        var found = db.Enquiries.AsNoTracking();
        if (status is not null)
            found = found.Where(e => e.Status == status);
        if (!string.IsNullOrEmpty(about))
            found = found.Where(e => e.Experience == about);
        if (search?.Trim().ToLower() is { Length: > 0 } words) // MySQL ignores capitals by itself, but TiDB does not
            found = found.Where(e => e.Name.ToLower().Contains(words) || e.Email.ToLower().Contains(words) || e.Reference.ToLower().Contains(words)
                || e.Organisation!.ToLower().Contains(words) || e.Phone!.Contains(words) || e.Message.ToLower().Contains(words));

        var total = await found.CountAsync();
        var pages = Math.Max(1, (total + PageSize - 1) / PageSize);
        page = Math.Clamp(page, 1, pages);
        var list = await found.OrderByDescending(e => e.ReceivedAt).ThenByDescending(e => e.Id).Skip((page - 1) * PageSize).Take(PageSize).ToListAsync();
        return View(new EnquiryList(list, total, page, pages, search?.Trim(), status, about));
    }

    [HttpGet("/admin/enquiries/{reference}")]
    public async Task<IActionResult> Details(string reference) => await FindAsync(reference) is { } enquiry ? View(enquiry) : NotFound();

    [HttpPost("/admin/enquiries/{reference}")]
    public async Task<IActionResult> Details(string reference, UpdateEnquiryForm form)
    {
        if (await FindAsync(reference) is not { } enquiry)
            return NotFound();
        if (!ModelState.IsValid)
        {
            ViewData["Note"] = form.Note;
            return View(enquiry);
        }

        await enquiries.UpdateAsync(enquiry, form.Status!.Value, form.Note, users.GetUserId(User)!);
        Say("Saved.");
        return RedirectToAction(nameof(Details), new { reference });
    }

    [HttpPost("/admin/enquiries/{reference}/send-again")]
    public async Task<IActionResult> SendAgain(string reference)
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
    public async Task<IActionResult> DeleteNow(string reference)
    {
        if (await FindAsync(reference) is not { } enquiry)
            return NotFound();

        await enquiries.DeleteAsync(enquiry);
        Say($"The enquiry from {enquiry.Name} has been deleted.");
        return RedirectToAction(nameof(Index));
    }

    private Task<Enquiry?> FindAsync(string reference) =>
        db.Enquiries.Include(e => e.Alerts).Include(e => e.History).ThenInclude(h => h.ChangedBy).AsSplitQuery().FirstOrDefaultAsync(e => e.Reference == reference);
}
