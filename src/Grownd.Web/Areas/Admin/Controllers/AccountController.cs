using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>What admins change about their own account.</summary>
public class AccountController(SignInManager<AdminUser> signIn, UserManager<AdminUser> users, AccountService accounts, ConnectionLimiter limiter, DashboardLog record) : PasswordController(users, limiter, record)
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
        if (ModelState.IsValid && MayTry(me, nameof(form.CurrentPassword)))
        {
            var result = await Users.ChangePasswordAsync(me, form.CurrentPassword!, form.NewPassword!);
            if (result.Succeeded)
            {
                Record.Write($"{me.Email} changed their password");
                await signIn.RefreshSignInAsync(me); // every other computer that was signed in is signed out
                Say("Your new password is saved.");
                return RedirectToAction(nameof(Index));
            }
            SignInController.AddPasswordErrors(this, result);
        }
        return View(nameof(Index), me);
    }

    [HttpPost("/admin/account/new-phone")]
    public async Task<IActionResult> NewPhone(NewPhoneForm form)
    {
        var me = await MeAsync();
        if (!ModelState.IsValid || !await IsMyPasswordAsync(me, form.Password!, nameof(form.Password)))
            return View(nameof(Index), me);

        await accounts.ForgetPhoneAsync(me, by: me);
        await signIn.RefreshSignInAsync(me);
        return RedirectToAction("Index", "TwoStep");
    }
}
