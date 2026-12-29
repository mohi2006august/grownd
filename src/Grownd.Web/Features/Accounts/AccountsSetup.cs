using Grownd.Web.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Features.Accounts;

/// <summary>The "Admins" section of the settings.</summary>
public class AdminOptions
{
    /// <summary>True: a password alone never opens the dashboard, and every admin also needs a code from their phone. False: each admin can choose that.</summary>
    public bool TwoStepRequired { get; set; } = true;
}

/// <summary>The rules for signing in, all in one place.</summary>
public static class AccountsSetup
{
    /// <summary>Opens for an admin who has not set up the second step yet. Only the page for setting it up uses this.</summary>
    public const string BeforeTwoStep = "before-two-step";

    public static void AddAccounts(this IServiceCollection services, IConfiguration settings, IWebHostEnvironment environment)
    {
        services.Configure<AdminOptions>(settings.GetSection("Admins"));
        services.AddIdentityCore<AdminUser>(options =>
            {
                options.User.RequireUniqueEmail = true;
                options.User.AllowedUserNameCharacters = ""; // any address is fine, including o'neil@example.com

                // Long beats complicated: three random words are easy to remember and hard to guess.
                options.Password.RequiredLength = 12;
                options.Password.RequiredUniqueChars = 5;
                options.Password.RequireDigit = options.Password.RequireLowercase = options.Password.RequireUppercase = options.Password.RequireNonAlphanumeric = false;

                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddSignInManager<AdminSignIn>()
            .AddClaimsPrincipalFactory<AdminClaims>()
            .AddPasswordValidator<ObviousPasswords>()
            .AddDefaultTokenProviders();

        services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies(cookies =>
        {
            cookies.ApplicationCookie!.Configure(options =>
            {
                options.LoginPath = "/admin/sign-in";
                options.AccessDeniedPath = "/admin/two-step"; // the only thing a signed-in admin can be missing
                options.ReturnUrlParameter = "returnUrl";
                options.ExpireTimeSpan = TimeSpan.FromHours(8);
            });
        });
        services.ConfigureAll<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>(options =>
        {
            options.Cookie.Path = "/admin"; // visitors to the public pages never receive one
            options.Cookie.SecurePolicy = environment.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
        });
        services.Configure<CookieTempDataProviderOptions>(options => (options.Cookie.Path, options.Cookie.SecurePolicy) = ("/admin", CookieSecurePolicy.SameAsRequest));

        // Check the account on every request, so switching someone off or changing a password takes effect at once.
        services.Configure<SecurityStampValidatorOptions>(options => options.ValidationInterval = TimeSpan.Zero);

        var twoStep = (settings.GetSection("Admins").Get<AdminOptions>() ?? new()).TwoStepRequired;
        var admin = new AuthorizationPolicyBuilder().RequireRole(AdminUser.Role).Build();
        services.AddAuthorizationBuilder()
            .AddPolicy(BeforeTwoStep, admin)
            .SetDefaultPolicy(twoStep ? new AuthorizationPolicyBuilder(admin).RequireClaim(AdminClaims.TwoStep, "on").Build() : admin);

        services.AddScoped<AccountService>();
    }
}
