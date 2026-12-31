using Grownd.Web.Data;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>What the first page shows. <paramref name="Late"/> lists enquiries whose alert has not reached everyone.</summary>
public record DashboardPage(Dictionary<EnquiryStatus, int> Counts, List<Enquiry> Newest, List<Enquiry> Late, bool NobodyIsAlerted);

public class DashboardController(AppDbContext db, AlertService alerts) : AdminController
{
    [HttpGet("/admin")]
    public async Task<IActionResult> Index()
    {
        var enquiries = db.Enquiries.AsNoTracking().Include(e => e.Service);
        return View(new DashboardPage(
            Counts: await enquiries.GroupBy(e => e.Status).Select(g => new { Status = g.Key, Count = g.Count() }).ToDictionaryAsync(g => g.Status, g => g.Count),
            Newest: await enquiries.OrderByDescending(e => e.ReceivedAt).ThenByDescending(e => e.Id).Take(8).ToListAsync(),
            Late: await enquiries.Where(e => e.Alerts.Any(a => a.State == AlertState.Failed || (a.State == AlertState.Pending && a.Tries > 0)))
                .OrderByDescending(e => e.ReceivedAt).ThenByDescending(e => e.Id).Take(20).ToListAsync(),
            NobodyIsAlerted: (await alerts.RecipientsAsync()).Count == 0));
    }
}
