using Grownd.Web.Data;
using Microsoft.AspNetCore.Authentication;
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

    /// <summary>However often someone comes back, after this time they sign in again.</summary>
    private static readonly TimeSpan LongestVisit = TimeSpan.FromDays(7);
    private const string SignedInAt = "signed-in-at";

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

                options.Lockout.MaxFailedAccessAttempts = 5; // of the codes after the password. SignInController counts the passwords
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddUserStore<AccountStore>()
            .AddSignInManager<AdminSignIn>()
            .AddClaimsPrincipalFactory<AdminClaims>()
            .AddPasswordValidator<ObviousPasswords>()
            .AddDefaultTokenProviders()
            .AddTokenProvider<PhoneCodes>(TokenOptions.DefaultAuthenticatorProvider);

        // How often a password is scrambled before it is saved, which makes guessing slow for someone with a stolen database. This is OWASP's number for
        // Identity's way of doing it (PBKDF2 with SHA-512). An older password gets the new number the next time its owner signs in.
        services.Configure<PasswordHasherOptions>(options => options.IterationCount = 220_000);

        services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies(cookies =>
        {
            cookies.ApplicationCookie!.Configure(options =>
            {
                options.LoginPath = "/admin/sign-in";
                options.AccessDeniedPath = "/admin/two-step"; // the only thing a signed-in admin can be missing
                options.ReturnUrlParameter = "returnUrl";
                options.ExpireTimeSpan = TimeSpan.FromHours(8); // without being used
                options.Events.OnSigningIn = visit =>
                {
                    visit.Properties.Items.TryAdd(SignedInAt, Now(visit.HttpContext).ToString("O"));
                    return Task.CompletedTask;
                };
                options.Events.OnValidatePrincipal = visit =>
                {
                    if (visit.Properties.Items.TryGetValue(SignedInAt, out var time) && DateTimeOffset.TryParse(time, out var since) && Now(visit.HttpContext) - since < LongestVisit)
                        return SecurityStampValidator.ValidatePrincipalAsync(visit); // is the account still switched on, and has nothing changed?
                    visit.RejectPrincipal();
                    return visit.HttpContext.SignOutAsync(visit.Scheme.Name);
                };
            });
        });
        services.ConfigureAll<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>(options =>
        {
            options.Cookie.Path = "/admin"; // visitors to the public pages never receive one
            options.Cookie.SecurePolicy = environment.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
        });
        services.Configure<CookieTempDataProviderOptions>(options => (options.Cookie.Path, options.Cookie.SecurePolicy) = ("/admin", CookieSecurePolicy.SameAsRequest));
        if (environment.IsProduction())
        {
            // With this in front of the name, the browser itself insists on HTTPS. The stricter "__Host-" would send these cookies to the public pages as well.
            services.PostConfigureAll<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>(options => options.Cookie.Name = "__Secure-" + options.Cookie.Name);
            services.PostConfigure<CookieTempDataProviderOptions>(options => options.Cookie.Name = "__Secure-" + options.Cookie.Name);
        }

        // Check the account on every request, so switching someone off or changing a password takes effect at once.
        services.Configure<SecurityStampValidatorOptions>(options => options.ValidationInterval = TimeSpan.Zero);

        var twoStep = (settings.GetSection("Admins").Get<AdminOptions>() ?? new()).TwoStepRequired;
        var admin = new AuthorizationPolicyBuilder().RequireRole(AdminUser.Role).Build();
        services.AddAuthorizationBuilder()
            .AddPolicy(BeforeTwoStep, admin)
            .SetDefaultPolicy(twoStep ? new AuthorizationPolicyBuilder(admin).RequireClaim(AdminClaims.TwoStep, "on").Build() : admin);

        services.AddScoped<DashboardLog>();
        services.AddScoped<AccountService>();
    }

    private static DateTimeOffset Now(HttpContext visit) => visit.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow();
}
