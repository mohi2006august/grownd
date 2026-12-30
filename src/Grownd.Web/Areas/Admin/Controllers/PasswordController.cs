using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>Pages that ask for the password again, so that nobody can make such a change on a computer that was left signed in.</summary>
public abstract class PasswordController(UserManager<AdminUser> users, ConnectionLimiter limiter, DashboardLog record) : AdminController
{
    protected UserManager<AdminUser> Users { get; } = users;
    protected DashboardLog Record { get; } = record;

    protected async Task<AdminUser> MeAsync() => (await Users.GetUserAsync(User))!;

    protected async Task<bool> IsMyPasswordAsync(AdminUser me, string password, string field)
    {
        if (!MayTry(me, field))
            return false;
        if (await Users.CheckPasswordAsync(me, password))
            return true;
        ModelState.AddModelError(field, "That is not your password");
        return false;
    }

    /// <summary>Ten tries in ten minutes. Without a limit, a program could go on guessing.</summary>
    protected bool MayTry(AdminUser me, string field)
    {
        if (limiter.Allows(me.Id, "own password", limit: 10))
            return true;

        if (limiter.Allows(me.Id, "own password warning", limit: 1))
            Record.Warn($"Someone who is signed in as {me.Email} has typed a password more than ten times");
        ModelState.AddModelError(field, "There have been too many tries. Please wait ten minutes, then try again");
        Response.StatusCode = StatusCodes.Status429TooManyRequests;
        return false;
    }
}
