using System.Text;
using Grownd.Web.Data;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Accounts;

/// <summary>Adding admins, switching them off, and the emailed links that let someone choose a password.</summary>
public class AccountService(AppDbContext db, UserManager<AdminUser> users, AlertService alerts, EmailSender email, IOptions<SiteOptions> site, ILogger<AccountService> log)
{
    /// <summary>Creates an account without a password. Its owner chooses one with the link that is emailed to them.</summary>
    public async Task<IdentityResult> AddAsync(AdminUser admin)
    {
        await using var both = await db.Database.BeginTransactionAsync(); // the account and its role, or neither
        var result = await users.CreateAsync(admin);
        if (result.Succeeded)
            result = await users.AddToRoleAsync(admin, AdminUser.Role);
        if (result.Succeeded)
            await both.CommitAsync();
        return result;
    }

    /// <summary>A link that works once, for 24 hours. A newer password also ends it.</summary>
    public async Task<string> PasswordLinkAsync(AdminUser admin)
    {
        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(await users.GeneratePasswordResetTokenAsync(admin)));
        return site.Value.Link($"/admin/choose-password?id={admin.Id}&code={code}");
    }

    public async Task<IdentityResult> ChoosePasswordAsync(AdminUser admin, string code, string password)
    {
        string token;
        try { token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(code)); }
        catch (FormatException) { token = ""; }

        var result = await users.ResetPasswordAsync(admin, token, password);
        if (!result.Succeeded)
            return result;

        // The link reached them, so the address is theirs. It also ends a pause caused by too many wrong passwords.
        admin.EmailConfirmed = true;
        admin.LockoutEnd = null;
        admin.AccessFailedCount = 0;
        return await users.UpdateAsync(admin);
    }

    /// <summary>Returns false when the email could not be sent.</summary>
    public async Task<bool> SendPasswordLinkAsync(AdminUser admin, string link)
    {
        var text = $"""
            Hello {admin.Name},

            Use this link to choose your password for the GROWND dashboard:
            {link}

            It works once, for 24 hours. Then sign in here:
            {site.Value.Link("/admin")}

            If you did not expect this email, you can ignore it. Your account stays as it is.
            """;
        try
        {
            await email.SendAsync(admin.Email!, "Choose your GROWND dashboard password", text);
            return true;
        }
        catch (Exception e)
        {
            log.LogError(e, "A password link could not be emailed.");
            return false;
        }
    }

    /// <summary>Switching someone off signs them out everywhere at once.</summary>
    public async Task SwitchAsync(AdminUser admin, bool on)
    {
        admin.IsActive = on;
        await users.UpdateSecurityStampAsync(admin);
        if (!on)
            await alerts.DropWaitingAsync(admin.Email!);
    }

    /// <summary>For a lost or new phone: the old one stops working, and they are signed out. Next time, their password leads to the page that sets up a phone.</summary>
    public async Task ForgetPhoneAsync(AdminUser admin)
    {
        await users.SetTwoFactorEnabledAsync(admin, false);
        await users.ResetAuthenticatorKeyAsync(admin);
    }

    public async Task SetAlertsAsync(AdminUser admin, bool on)
    {
        admin.GetsAlerts = on;
        await users.UpdateAsync(admin);
        if (!on)
            await alerts.DropWaitingAsync(admin.Email!);
    }
}
