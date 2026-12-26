using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Modules.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>What admins change about their own account.</summary>
public class AccountController(SignInManager<AdminUser> signIn, UserManager<AdminUser> users, AccountService accounts) : AdminController
{
    [HttpGet("/admin/account")]
    public async Task<IActionResult> Index() => View(await MeAsync());

    [HttpPost("/admin/account/alerts")]
    public async Task<IActionResult> Alerts(bool on)
    {
        await accounts.SetAlertsAsync(await MeAsync(), on);
        Say(on ? "You’ll get an email about each new enquiry." : "You won’t get emails about new enquiries.");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost("/admin/account/password")]
    public async Task<IActionResult> Password(ChangePasswordForm form)
    {
        var me = await MeAsync();
        if (ModelState.IsValid)
        {
            var result = await users.ChangePasswordAsync(me, form.CurrentPassword!, form.NewPassword!);
            if (result.Succeeded)
            {
                await signIn.RefreshSignInAsync(me); // every other computer that was signed in is signed out
                Say("Your new password is saved.");
                return RedirectToAction(nameof(Index));
            }
            SignInController.AddPasswordErrors(this, result);
        }
        return View(nameof(Index), me);
    }

    private async Task<AdminUser> MeAsync() => (await users.GetUserAsync(User))!;
}
