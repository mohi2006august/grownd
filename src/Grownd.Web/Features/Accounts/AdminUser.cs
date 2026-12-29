using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Accounts;

/// <summary>Someone who can sign in to the dashboard. ASP.NET Core Identity adds the email, the scrambled password and the second step.</summary>
public class AdminUser : IdentityUser
{
    /// <summary>The one role there is. Accounts of another kind can join later: without this role they never get into the dashboard.</summary>
    public const string Role = "Administrator";

    [MaxLength(100)] public required string Name { get; set; }

    /// <summary>Accounts are switched off, never deleted, so the history of an enquiry keeps their name.</summary>
    public bool IsActive { get; set; } = true;
    public bool GetsAlerts { get; set; } = true;
}

/// <summary>Lets in only admins who are switched on and have the role. This is asked again on every request, so it also ends the visit of someone who is signed in.</summary>
public class AdminSignIn(UserManager<AdminUser> users, IHttpContextAccessor context, IUserClaimsPrincipalFactory<AdminUser> claims, IOptions<IdentityOptions> options,
    ILogger<SignInManager<AdminUser>> log, IAuthenticationSchemeProvider schemes, IUserConfirmation<AdminUser> confirmation)
    : SignInManager<AdminUser>(users, context, claims, options, log, schemes, confirmation)
{
    public override async Task<bool> CanSignInAsync(AdminUser user) =>
        user.IsActive && await UserManager.IsInRoleAsync(user, AdminUser.Role) && await base.CanSignInAsync(user);

    public override async Task<AdminUser?> ValidateSecurityStampAsync(ClaimsPrincipal? principal) =>
        await base.ValidateSecurityStampAsync(principal) is { } user && await CanSignInAsync(user) ? user : null;
}

/// <summary>What the sign-in cookie says about an admin: who they are, their role, and whether they have set up the second step.</summary>
public class AdminClaims(UserManager<AdminUser> users, RoleManager<IdentityRole> roles, IOptions<IdentityOptions> options)
    : UserClaimsPrincipalFactory<AdminUser, IdentityRole>(users, roles, options)
{
    public const string TwoStep = "two-step";

    protected override async Task<ClaimsIdentity> GenerateClaimsAsync(AdminUser user)
    {
        var identity = await base.GenerateClaimsAsync(user);
        if (user.TwoFactorEnabled)
            identity.AddClaim(new Claim(TwoStep, "on"));
        return identity;
    }
}
