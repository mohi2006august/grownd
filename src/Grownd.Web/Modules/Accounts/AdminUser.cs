using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Modules.Accounts;

/// <summary>Someone who can sign in to the dashboard. ASP.NET Core Identity adds the email and the scrambled password.</summary>
public class AdminUser : IdentityUser
{
    [MaxLength(100)] public required string Name { get; set; }

    /// <summary>Accounts are switched off, never deleted, so the history of an enquiry keeps their name.</summary>
    public bool IsActive { get; set; } = true;
    public bool GetsAlerts { get; set; } = true;
}

/// <summary>Keeps switched-off admins out.</summary>
public class AdminSignIn(UserManager<AdminUser> users, IHttpContextAccessor context, IUserClaimsPrincipalFactory<AdminUser> claims, IOptions<IdentityOptions> options,
    ILogger<SignInManager<AdminUser>> log, IAuthenticationSchemeProvider schemes, IUserConfirmation<AdminUser> confirmation)
    : SignInManager<AdminUser>(users, context, claims, options, log, schemes, confirmation)
{
    public override async Task<bool> CanSignInAsync(AdminUser user) => user.IsActive && await base.CanSignInAsync(user);
}
