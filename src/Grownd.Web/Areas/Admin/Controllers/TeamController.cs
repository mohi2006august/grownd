using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>Who can sign in. Every admin can do the same things, apart from switching themselves off: that way there is always one left.</summary>
public class TeamController(UserManager<AdminUser> users, AccountService accounts) : AdminController
{
    [HttpGet("/admin/team")]
    public Task<IActionResult> Index() => PageAsync(new AddAdminForm());

    [HttpPost("/admin/team")]
    public async Task<IActionResult> Index(AddAdminForm form)
    {
        if (!ModelState.IsValid)
            return await PageAsync(form);

        var email = form.Email!.Trim();
        var admin = new AdminUser { Name = form.Name!.Trim(), UserName = email, Email = email, GetsAlerts = form.GetsAlerts };
        var result = await accounts.AddAsync(admin);
        if (!result.Succeeded)
        {
            ModelState.AddModelError(nameof(form.Email), result.Errors.Any(e => e.Code.StartsWith("Duplicate")) ? "This address already has an account" : result.Errors.First().Description);
            return await PageAsync(form);
        }

        await SendLinkAsync(admin);
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/team/{id}/send-link")]
    public async Task<IActionResult> SendLink(string id)
    {
        if (await FindAnotherAsync(id) is not { IsActive: true } admin)
            return NotFound();
        await SendLinkAsync(admin);
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/team/{id}/new-phone")]
    public async Task<IActionResult> NewPhone(string id)
    {
        if (await FindAnotherAsync(id) is not { } admin)
            return NotFound();
        await accounts.ForgetPhoneAsync(admin);
        Say($"{admin.Name} can now sign in with their password and set up another phone.");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/team/{id}/switch")]
    public async Task<IActionResult> Switch(string id, bool on)
    {
        if (await FindAnotherAsync(id) is not { } admin)
            return NotFound();
        await accounts.SwitchAsync(admin, on);
        Say(on ? $"{admin.Name} can sign in again." : $"{admin.Name} is switched off and signed out.");
        return RedirectToAction(nameof(Index));
    }

    private async Task SendLinkAsync(AdminUser admin) =>
        Say(await accounts.SendPasswordLinkAsync(admin, await accounts.PasswordLinkAsync(admin))
            ? $"We’ve emailed {admin.Email} a link to choose a password. It works once, for 24 hours."
            : $"{admin.Name} has an account, but the email to {admin.Email} could not be sent. Try “Send a link” in a few minutes.");

    private async Task<AdminUser?> FindAnotherAsync(string id) => id == users.GetUserId(User) ? null : await users.FindByIdAsync(id);

    private async Task<IActionResult> PageAsync(AddAdminForm form)
    {
        ViewData["Admins"] = await users.Users.AsNoTracking().OrderByDescending(a => a.IsActive).ThenBy(a => a.Name).ToListAsync();
        return View(nameof(Index), form);
    }
}
