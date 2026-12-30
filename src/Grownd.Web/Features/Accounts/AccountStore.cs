using System.Security.Cryptography;
using Grownd.Web.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Keeps the accounts in the database, with the phone keys and spare codes locked. The key to them is the website's own (KeysFolder) and not in the database,
/// so a stolen copy of the database holds nobody's second step.
/// </summary>
public class AccountStore(AppDbContext db, IDataProtectionProvider protection, IdentityErrorDescriber? describer = null) : UserStore<AdminUser, IdentityRole, AppDbContext>(db, describer)
{
    private readonly IDataProtector _lock = protection.CreateProtector("phone keys and spare codes");

    public override Task SetTokenAsync(AdminUser admin, string provider, string name, string? value, CancellationToken stop) =>
        base.SetTokenAsync(admin, provider, name, value is null ? null : _lock.Protect(value), stop);

    /// <summary>Without the website's key nothing opens any more, for example on a new server. Then an admin sets up their phone again ("New phone", or the command on the server).</summary>
    public override async Task<string?> GetTokenAsync(AdminUser admin, string provider, string name, CancellationToken stop)
    {
        var saved = await base.GetTokenAsync(admin, provider, name, stop);
        try { return saved is null ? null : _lock.Unprotect(saved); }
        catch (CryptographicException) { return null; }
    }
}
