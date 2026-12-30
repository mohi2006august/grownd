using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Features.Accounts;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>The only dashboard pages that open for someone who is signed out: password, then code, and the way back from a forgotten password.</summary>
[AllowAnonymous]
public class SignInController(SignInManager<AdminUser> signIn, UserManager<AdminUser> users, AccountService accounts, ConnectionLimiter limiter, DashboardLog record) : AdminController
{
    private static readonly TimeSpan Pause = TimeSpan.FromMinutes(15);

    // The same words for a wrong password, an unknown address and too many tries, so the page never tells a stranger which addresses are real.
    private const string WrongPassword = "That email address and password don’t match an account, or you have tried too often. After five tries, please wait 15 minutes or choose “Forgotten your password?”.";
    private const string WrongCode = "That code isn’t right, it has been used before, or the account is paused. After five wrong codes it pauses for 15 minutes.";

    [HttpGet("/admin/sign-in")]
    public IActionResult Index() => User.Identity!.IsAuthenticated ? RedirectToAction("Index", "Dashboard") : View(new SignInForm());

    [HttpPost("/admin/sign-in")]
    public async Task<IActionResult> Index(SignInForm form, [FromQuery] string? returnUrl)
    {
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        // Five tries for each account from each connection. Only that connection has to wait, never the account: otherwise a stranger could keep an admin
        // out on purpose. A new password changes the stamp, and so does signing out. After that the count starts again.
        var email = form.Email!.Trim();
        var admin = await users.FindByEmailAsync(email);
        var who = $"{ConnectionLimiter.Connection(HttpContext)} {(admin is null ? email[..Math.Min(email.Length, 254)] : admin.Id + admin.SecurityStamp)}";
        var mayTry = limiter.Allows(who, "password", limit: 5, Pause);

        var result = Microsoft.AspNetCore.Identity.SignInResult.Failed;
        if (mayTry && admin is { IsActive: true, PasswordHash: not null } && !await users.IsLockedOutAsync(admin))
            result = await signIn.PasswordSignInAsync(admin, form.Password!, isPersistent: false, lockoutOnFailure: false);
        else
            users.PasswordHasher.HashPassword(new AdminUser { Name = "" }, form.Password!); // as slow as a real check, so the time gives nothing away either

        if (result.RequiresTwoFactor)
            return RedirectToAction(nameof(Code), new { returnUrl });
        if (result.Succeeded)
        {
            record.Write($"{admin!.Email} signed in with a password");
            return LocalRedirect(PageAfterSignIn(returnUrl)); // if they still have to set up a phone, that page comes first (see AccountsSetup.cs)
        }

        if (mayTry && limiter.IsUsedUp(who, "password", limit: 5, Pause))
            record.Warn($"Five tries to sign in with a wrong password, for {admin?.Email ?? "an address without an account"}");
        ModelState.AddModelError("", WrongPassword);
        return View(form);
    }

    [HttpGet("/admin/sign-in/code")]
    public async Task<IActionResult> Code() =>
        await signIn.GetTwoFactorAuthenticationUserAsync() is null ? RedirectToAction(nameof(Index)) : View(new CodeForm());

    [HttpPost("/admin/sign-in/code")]
    public async Task<IActionResult> Code(CodeForm form, [FromQuery] string? returnUrl)
    {
        if (await signIn.GetTwoFactorAuthenticationUserAsync() is not { } admin)
        {
            Say("That took more than five minutes. Please start again with your password.");
            return RedirectToAction(nameof(Index), new { returnUrl });
        }
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        // Six digits come from the app on the phone, and ten letters and digits are one of the spare codes. Five wrong ones of either kind pause the account.
        // A stranger can't do that to an admin, because the codes only come after the right password.
        var code = string.Concat(form.Code!.Where(char.IsLetterOrDigit)).ToUpperInvariant();
        var isSpareCode = code.Length == 10;
        var wasPaused = await users.IsLockedOutAsync(admin);
        var result = !isSpareCode ? await signIn.TwoFactorAuthenticatorSignInAsync(code, isPersistent: false, rememberClient: false)
            : wasPaused ? Microsoft.AspNetCore.Identity.SignInResult.LockedOut
            : await signIn.TwoFactorRecoveryCodeSignInAsync($"{code[..5]}-{code[5..]}");
        if (result.Succeeded)
        {
            record.Write($"{admin.Email} signed in with a password and a {(isSpareCode ? "spare code" : "phone code")}");
            return LocalRedirect(PageAfterSignIn(returnUrl));
        }

        if (isSpareCode && !wasPaused)
            await users.AccessFailedAsync(admin); // Identity counts the wrong phone codes by itself, but not these
        if (!wasPaused && await users.IsLockedOutAsync(admin))
            record.Warn($"Five wrong codes for {admin.Email}, so the account is paused for 15 minutes. Whoever typed them knew the password");
        ModelState.AddModelError("", WrongCode);
        return View(form);
    }

    /// <summary>On every device: the new stamp makes all their cookies worthless, and with them any copy that someone else has.</summary>
    [HttpPost("/admin/sign-out")]
    public async Task<IActionResult> SignOutNow()
    {
        if (await users.GetUserAsync(User) is { } me)
        {
            await users.UpdateSecurityStampAsync(me);
            record.Write($"{me.Email} signed out");
        }
        await signIn.SignOutAsync();
        Say("You are signed out, on all your devices.");
        return RedirectToAction(nameof(Index));
    }

    [HttpGet("/admin/forgot-password")]
    public IActionResult ForgotPassword() => View(new ForgotPasswordForm());

    [HttpPost("/admin/forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordForm form)
    {
        if (!MayTry() || !ModelState.IsValid)
            return View(form);

        // Three an hour for each admin: otherwise a stranger could fill their inbox, and use up all the emails that the website can send in a day.
        if (await users.FindByEmailAsync(form.Email!.Trim()) is { IsActive: true } admin && limiter.Allows(admin.Id, "password link", limit: 3, TimeSpan.FromHours(1)))
        {
            accounts.SendPasswordLinkInBackground(admin, await accounts.PasswordLinkAsync(admin));
            record.Write($"Someone asked for a password link for {admin.Email}");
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

        if (limiter.Allows(HttpContext, "sign-in warning", limit: 1)) // once is enough in the log
            record.Warn("More than 30 tries to sign in within ten minutes");
        ModelState.Clear();
        ModelState.AddModelError("", "There have been too many tries from your connection. Please wait ten minutes, then try again.");
        Response.StatusCode = StatusCodes.Status429TooManyRequests;
        return false;
    }
}
