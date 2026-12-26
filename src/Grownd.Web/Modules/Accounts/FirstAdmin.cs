using System.Net.Mail;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Modules.Accounts;

/// <summary>
/// For a host where nobody can type the "admin" command, such as Vercel. The setting "FirstAdmin" holds a name and an address, written as
/// Their Name &lt;someone@example.com&gt;. Until someone has a password, opening the sign-in page makes that account and writes a link to choose
/// a password in the website's log. Only the owner of the host can read the log.
/// </summary>
public class FirstAdmin(UserManager<AdminUser> users, AccountService accounts, IConfiguration settings, ILogger<FirstAdmin> log)
{
    public async Task InviteAsync()
    {
        if (!MailAddress.TryCreate(settings["FirstAdmin"], out var who) || await users.Users.AnyAsync(admin => admin.EmailConfirmed))
            return;

        var admin = await users.FindByEmailAsync(who.Address);
        if (admin is null)
            await accounts.AddAsync(admin = new AdminUser { Name = who.DisplayName == "" ? who.User : who.DisplayName, UserName = who.Address, Email = who.Address });

        log.LogWarning("Nobody can sign in yet. Open this link to choose a password for {Email}. It works once, for 24 hours: {Link}", admin.Email, await accounts.PasswordLinkAsync(admin));
    }
}
