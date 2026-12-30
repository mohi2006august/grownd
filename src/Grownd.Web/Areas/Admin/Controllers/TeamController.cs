using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>Who can sign in. Every admin can do the same things, apart from switching themselves off: that way there is always one left.</summary>
public class TeamController(UserManager<AdminUser> users, AccountService accounts, ConnectionLimiter limiter, DashboardLog record) : PasswordController(users, limiter, record)
{
    [HttpGet("/admin/team")]
    public Task<IActionResult> Index() => PageAsync(new AddAdminForm());

    [HttpPost("/admin/team")]
    public async Task<IActionResult> Index(AddAdminForm form)
    {
        var me = await MeAsync();
        if (!ModelState.IsValid || !await IsMyPasswordAsync(me, form.Password!, nameof(form.Password)))
            return await PageAsync(form);

        var email = form.Email!.Trim();
        var admin = new AdminUser { Name = form.Name!.Trim(), UserName = email, Email = email, GetsAlerts = form.GetsAlerts };
        var result = await accounts.AddAsync(admin, by: me);
        if (!result.Succeeded)
        {
            ModelState.AddModelError(nameof(form.Email), result.Errors.Any(e => e.Code.StartsWith("Duplicate")) ? "This address already has an account" : result.Errors.First().Description);
            return await PageAsync(form);
        }

        await SendLinkAsync(admin);
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/team/{id}/send-link")]
    public async Task<IActionResult> SendLink([FromRoute] string id)
    {
        if (await FindAnotherAsync(id) is not { IsActive: true } admin)
            return NotFound();
        await SendLinkAsync(admin);
        return RedirectToAction(nameof(Index));
    }

    [HttpGet("/admin/team/{id}/new-phone")]
    public async Task<IActionResult> NewPhone([FromRoute] string id) => await FindAnotherAsync(id) is { } admin ? View(admin) : NotFound();

    [HttpPost("/admin/team/{id}/new-phone")]
    public async Task<IActionResult> NewPhone([FromRoute] string id, NewPhoneForm form)
    {
        if (await FindAnotherAsync(id) is not { } admin)
            return NotFound();
        var me = await MeAsync();
        if (!ModelState.IsValid || !await IsMyPasswordAsync(me, form.Password!, nameof(form.Password)))
            return View(admin);

        await accounts.ForgetPhoneAsync(admin, by: me);
        Say($"{admin.Name} can now sign in with their password and set up another phone.");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/team/{id}/switch")]
    public async Task<IActionResult> Switch([FromRoute] string id, bool on)
    {
        if (await FindAnotherAsync(id) is not { } admin)
            return NotFound();
        Say(!await accounts.SwitchAsync(admin, on, by: await MeAsync()) ? "That didn’t work, because the team changed in the same moment. Please look at the list and try again."
            : on ? $"{admin.Name} can sign in again." : $"{admin.Name} is switched off and signed out.");
        return RedirectToAction(nameof(Index));
    }

    private async Task SendLinkAsync(AdminUser admin) =>
        Say(await accounts.SendPasswordLinkAsync(admin, await accounts.PasswordLinkAsync(admin))
            ? $"We’ve emailed {admin.Email} a link to choose a password. It works once, for 24 hours."
            : $"{admin.Name} has an account, but the email to {admin.Email} could not be sent. Try “Send a link” in a few minutes.");

    private async Task<AdminUser?> FindAnotherAsync(string id) => id == Users.GetUserId(User) ? null : await Users.FindByIdAsync(id);

    private async Task<IActionResult> PageAsync(AddAdminForm form)
    {
        ViewData["Admins"] = await Users.Users.AsNoTracking().OrderByDescending(a => a.IsActive).ThenBy(a => a.Name).ToListAsync();
        return View(nameof(Index), form);
    }
}
