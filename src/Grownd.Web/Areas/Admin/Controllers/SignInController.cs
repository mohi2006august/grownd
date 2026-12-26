using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Modules.Accounts;
using Grownd.Web.Modules.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>The only dashboard pages that open for someone who is signed out: signing in, and the way back from a forgotten password.</summary>
[AllowAnonymous]
public class SignInController(SignInManager<AdminUser> signIn, UserManager<AdminUser> users, AccountService accounts, FirstAdmin firstAdmin, ConnectionLimiter limiter) : AdminController
{
    // The same words for a wrong password, an unknown address and a paused account, so the page never tells a stranger which addresses are real.
    private const string WrongPassword = "That email address and password don’t match an account, or the account is paused. After five wrong tries it pauses for 15 minutes.";

    [HttpGet("/admin/sign-in")]
    public async Task<IActionResult> Index()
    {
        if (User.Identity!.IsAuthenticated)
            return RedirectToAction("Index", "Dashboard");
        await firstAdmin.InviteAsync();
        return View(new SignInForm());
    }

    [HttpPost("/admin/sign-in")]
    public async Task<IActionResult> Index(SignInForm form, [FromQuery] string? returnUrl)
    {
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        var email = form.Email!.Trim();
        if (await users.FindByEmailAsync(email) is null)
            users.PasswordHasher.HashPassword(new AdminUser { Name = "" }, form.Password!); // as slow as a real check, so the time gives nothing away either

        var result = await signIn.PasswordSignInAsync(email, form.Password!, isPersistent: false, lockoutOnFailure: true);
        if (result.Succeeded) // back to the page they asked for, such as the enquiry in an alert email
            return Url.IsLocalUrl(returnUrl) && returnUrl.StartsWith("/admin", StringComparison.OrdinalIgnoreCase) ? LocalRedirect(returnUrl) : RedirectToAction("Index", "Dashboard");

        ModelState.AddModelError("", WrongPassword);
        return View(form);
    }

    [HttpPost("/admin/sign-out")]
    public async Task<IActionResult> SignOutNow()
    {
        await signIn.SignOutAsync();
        Say("You are signed out.");
        return RedirectToAction(nameof(Index));
    }

    [HttpGet("/admin/forgot-password")]
    public IActionResult ForgotPassword() => View(new ForgotPasswordForm());

    [HttpPost("/admin/forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordForm form)
    {
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        // Sent in the background, so the page takes the same time whether or not the address belongs to someone.
        if (await users.FindByEmailAsync(form.Email!.Trim()) is { IsActive: true } admin)
        {
            var link = await accounts.PasswordLinkAsync(admin);
            _ = Task.Run(() => accounts.SendPasswordLinkAsync(admin, link));
        }

        Say("If that address belongs to an admin, a link is on its way. Nothing after five minutes? Look in your junk folder, or ask another admin to send you a new link.");
        return RedirectToAction(nameof(Index));
    }

    [HttpGet("/admin/choose-password")]
    public IActionResult ChoosePassword() => View(new NewPasswordForm());

    [HttpPost("/admin/choose-password")]
    public async Task<IActionResult> ChoosePassword(NewPasswordForm form, [FromQuery] string? id, [FromQuery] string? code)
    {
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        var admin = await users.FindByIdAsync(id ?? "");
        if (admin is not { IsActive: true })
        {
            ModelState.AddModelError("", OldLink);
            return View(form);
        }

        var result = await accounts.ChoosePasswordAsync(admin, code ?? "", form.NewPassword!);
        if (!result.Succeeded)
        {
            AddPasswordErrors(this, result);
            return View(form);
        }

        await signIn.SignOutAsync();
        Say("Your password is saved. Sign in with it now.");
        return RedirectToAction(nameof(Index));
    }

    private const string OldLink = "This link has already been used, or it is more than 24 hours old. Go to the sign-in page and choose “Forgotten your password?” to get a new one.";

    /// <summary>Puts Identity's reasons for refusing a password into our own words.</summary>
    internal static void AddPasswordErrors(Controller page, IdentityResult result)
    {
        foreach (var error in result.Errors)
            page.ModelState.AddModelError(error.Code is "PasswordMismatch" ? nameof(ChangePasswordForm.CurrentPassword) : error.Code is "InvalidToken" ? "" : nameof(NewPasswordForm.NewPassword), error.Code switch
            {
                "InvalidToken" => OldLink,
                "PasswordMismatch" => "That is not the password you use now",
                "PasswordRequiresUniqueChars" => "Use at least five different characters",
                "PasswordTooShort" => "Your password needs at least 12 characters",
                _ => error.Description,
            });
    }

    /// <summary>Thirty tries in ten minutes is plenty for a person and useless for a program that guesses.</summary>
    private bool MayTry()
    {
        if (limiter.Allows(HttpContext, "sign-in", limit: 30))
            return true;

        ModelState.Clear();
        ModelState.AddModelError("", "There have been too many tries from your connection. Please wait ten minutes, then try again.");
        Response.StatusCode = StatusCodes.Status429TooManyRequests;
        return false;
    }
}
