using System.Text;
using Grownd.Web.Data;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Adding admins, switching them off, and the emailed links that let someone choose a password.
/// "By" is the admin who does it. It is missing only when the command on the server does it.
/// </summary>
public class AccountService(AppDbContext db, UserManager<AdminUser> users, AlertService alerts, EmailSender email, DashboardLog record, IOptions<SiteOptions> site, ILogger<AccountService> log)
{
    private static readonly SemaphoreSlim OneSwitchAtATime = new(1, 1);

    /// <summary>Creates an account without a password. Its owner chooses one with the link that is emailed to them.</summary>
    public async Task<IdentityResult> AddAsync(AdminUser admin, AdminUser? by = null)
    {
        await using var everything = await db.Database.BeginTransactionAsync(); // or nothing
        var result = await users.CreateAsync(admin);
        if (result.Succeeded)
            result = await users.AddToRoleAsync(admin, AdminUser.Role);
        if (result.Succeeded)
            result = await users.ResetAuthenticatorKeyAsync(admin); // the key for their phone. If the page that shows it had to make one, a double click would make two
        if (!result.Succeeded)
            return result;

        await everything.CommitAsync();
        await TellEveryoneAsync(by, "added", admin, "Once they have chosen a password, they can read every enquiry.");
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

        // The link reached them, so the address is theirs. It also ends a pause caused by too many wrong codes.
        admin.EmailConfirmed = true;
        admin.LockoutEnd = null;
        admin.AccessFailedCount = 0;
        record.Write($"{admin.Email} chose a password with the link that we emailed");
        return await users.UpdateAsync(admin);
    }

    private const string PasswordLinkSubject = "Choose your GROWND dashboard password";

    private string PasswordLinkText(AdminUser admin, string link) =>
        $"""
        Hello {admin.Name},

        Use this link to choose your password for the GROWND dashboard:
        {link}

        It works once, for 24 hours. Then sign in here:
        {site.Value.Link("/admin")}

        If you did not expect this email, you can ignore it. Your account stays as it is.
        """;

    /// <summary>For the page that a stranger can use too. It never waits for the email, so its time gives nothing away.</summary>
    public void SendPasswordLinkInBackground(AdminUser admin, string link) => email.SendInBackground(admin.Email!, PasswordLinkSubject, PasswordLinkText(admin, link));

    /// <summary>Returns false when the email could not be sent.</summary>
    public async Task<bool> SendPasswordLinkAsync(AdminUser admin, string link)
    {
        try
        {
            await email.SendAsync(admin.Email!, PasswordLinkSubject, PasswordLinkText(admin, link));
            return true;
        }
        catch (Exception e)
        {
            log.LogError(e, "A password link could not be emailed.");
            return false;
        }
    }

    /// <summary>
    /// Switching someone off signs them out everywhere at once. Returns false when that is not possible, because whoever asks was switched off a moment ago
    /// or the account has just changed. One switch at a time: otherwise two admins could switch each other off in the same moment, and nobody would be left.
    /// </summary>
    public async Task<bool> SwitchAsync(AdminUser admin, bool on, AdminUser? by = null)
    {
        await OneSwitchAtATime.WaitAsync();
        try
        {
            if (by is not null && !await db.Users.AnyAsync(a => a.Id == by.Id && a.IsActive))
                return false;
            admin.IsActive = on;
            if (!(await users.UpdateSecurityStampAsync(admin)).Succeeded)
                return false;
        }
        finally
        {
            OneSwitchAtATime.Release();
        }

        if (!on)
            await alerts.DropWaitingAsync(admin.Email!);
        await TellEveryoneAsync(by, on ? "switched on" : "switched off", admin, on ? "They can sign in and read every enquiry." : "They can’t sign in any more.");
        return true;
    }

    /// <summary>For a lost or new phone: the old one stops working, and they are signed out. Next time, their password leads to the page that sets up a phone.</summary>
    public async Task ForgetPhoneAsync(AdminUser admin, AdminUser? by = null)
    {
        await users.SetTwoFactorEnabledAsync(admin, false);
        await users.ResetAuthenticatorKeyAsync(admin);
        await TellEveryoneAsync(by, "removed the phone of", admin, "Their old phone and spare codes no longer work. Until they set up another phone, their password alone is enough to do that.");
    }

    /// <summary>
    /// Every admin hears about a change to the team, and so does the one it is about. Someone who gets hold of one account can't add another in secret.
    /// It isn't needed for the command on the server, because whoever can use that can do anything.
    /// </summary>
    private async Task TellEveryoneAsync(AdminUser? by, string did, AdminUser admin, string meaning)
    {
        if (by is null)
            return;

        record.Write($"{by.Email} {did} {admin.Email}");
        var whom = by.Id == admin.Id ? "their own account" : $"{AlertService.WithoutLinks(admin.Name)} ({admin.Email})";
        var text = $"""
            {AlertService.WithoutLinks(by.Name)} ({by.Email}) {did} {whom}.
            {meaning}

            If that is right, there is nothing to do. If not, open Team, switch off whoever should not be there, and change your password:
            {site.Value.Link("/admin/team")}
            """;
        foreach (var to in await db.Users.Where(a => a.EmailConfirmed && (a.IsActive || a.Id == admin.Id)).Select(a => a.Email!).ToListAsync())
            email.SendInBackground(to, "A change to the GROWND team", text);
    }

    public async Task SetAlertsAsync(AdminUser admin, bool on)
    {
        admin.GetsAlerts = on;
        await users.UpdateAsync(admin);
        if (!on)
            await alerts.DropWaitingAsync(admin.Email!);
    }
}
