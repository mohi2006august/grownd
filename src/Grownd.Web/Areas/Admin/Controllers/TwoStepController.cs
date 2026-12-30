using System.Text;
using Grownd.Web.Areas.Admin.Models;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using QRCoder;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>What the set-up page shows: a picture of a square code to scan, and the same key in letters for typing.</summary>
public record TwoStepSetUp(string Picture, string Key);

/// <summary>Links an admin's phone to their account. Unlike the rest of the dashboard it opens after a password alone, because it comes before the first code.</summary>
[Area("Admin"), Authorize(AccountsSetup.BeforeTwoStep), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class TwoStepController(SignInManager<AdminUser> signIn, UserManager<AdminUser> users, DashboardLog record) : AdminPage
{
    [HttpGet("/admin/two-step")]
    public async Task<IActionResult> Index()
    {
        var admin = (await users.GetUserAsync(User))!;
        if (admin.TwoFactorEnabled)
            return RedirectToAction("Index", "Dashboard");

        if (await users.GetAuthenticatorKeyAsync(admin) is null)
        {
            await users.ResetAuthenticatorKeyAsync(admin);
            await signIn.RefreshSignInAsync(admin); // a new key ends older sign-ins, so this one is renewed
        }
        return await SetUpPageAsync(admin);
    }

    [HttpPost("/admin/two-step")]
    public async Task<IActionResult> Index(CodeForm form, [FromQuery] string? returnUrl)
    {
        var admin = (await users.GetUserAsync(User))!;
        if (admin.TwoFactorEnabled)
            return RedirectToAction("Index", "Dashboard");

        var code = string.Concat((form.Code ?? "").Where(char.IsAsciiDigit));
        if (ModelState.IsValid && !await users.VerifyTwoFactorTokenAsync(admin, TokenOptions.DefaultAuthenticatorProvider, code))
            ModelState.AddModelError(nameof(form.Code), "That code isn’t right. Codes change every 30 seconds, so try the one that shows now");
        if (!ModelState.IsValid)
            return await SetUpPageAsync(admin);

        await users.SetTwoFactorEnabledAsync(admin, true);
        var spareCodes = await users.GenerateNewTwoFactorRecoveryCodesAsync(admin, 8);
        record.Write($"{admin.Email} set up a phone");
        await signIn.RefreshSignInAsync(admin);
        ViewData["Next"] = PageAfterSignIn(returnUrl);
        return View("SpareCodes", spareCodes!.ToList());
    }

    private async Task<IActionResult> SetUpPageAsync(AdminUser admin)
    {
        var key = (await users.GetAuthenticatorKeyAsync(admin))!;
        var address = $"otpauth://totp/GROWND:{Uri.EscapeDataString(admin.Email!)}?secret={key}&issuer=GROWND&digits=6";
        using var data = QRCodeGenerator.GenerateQrCode(address, QRCodeGenerator.ECCLevel.M);
        using var drawing = new SvgQRCode(data);
        var square = drawing.GetGraphic(4, "#102F46", "#FFFFFF", drawQuietZones: true, SvgQRCode.SizingMode.ViewBoxAttribute);
        var picture = "data:image/svg+xml;base64," + Convert.ToBase64String(Encoding.UTF8.GetBytes(square));
        return View("Index", new TwoStepSetUp(picture, string.Join(' ', key.Chunk(4).Select(letters => new string(letters)))));
    }
}
