using Grownd.Web.Data;
using Grownd.Web.Features.Accounts;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Experiences;
using Grownd.Web.Features.Notifications;
using Grownd.Web.Features.Safety;
using Grownd.Web.Features.Team;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;

namespace Grownd.Web;

public class Program
{
    public static async Task<int> Main(string[] args)
    {
        if (args is ["admin", var email, var name, .. var rest])
            return await AddAdminCommand.RunAsync(Build(rest).Services, email, name);
        if (args is ["email", var to, .. var others])
            return await TestEmailCommand.RunAsync(Build(others).Services, to);

        await Build(args).RunAsync();
        return 0;
    }

    /// <summary>Puts the site together. The automatic tests use it too, and change a setting or two on the way.</summary>
    public static WebApplication Build(string[] args, Action<WebApplicationBuilder>? change = null)
    {
        var builder = WebApplication.CreateBuilder(args);
        if (builder.Environment.IsDevelopment())
            builder.Configuration.AddJsonFile("appsettings.Development.local.json", optional: true); // settings for this computer, ignored by Git

        builder.WebHost.ConfigureKestrel(server => server.Limits.MaxRequestBodySize = 100 * 1024); // no form here needs more, and nothing can be uploaded

        var (services, settings) = (builder.Services, builder.Configuration);
        services.AddControllersWithViews(options => options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute()))
            .AddViewOptions(options => options.HtmlHelperOptions.ClientValidationEnabled = false);
        services.AddAntiforgery(options =>
        {
            options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest; // on an HTTPS website, only ever sent over HTTPS
            if (builder.Environment.IsProduction())
                options.Cookie.Name = "__Host-grownd-form"; // with this name the browser itself takes it from nobody but us, and only over HTTPS. Your own computer has none
        });
        services.AddHsts(options => options.MaxAge = TimeSpan.FromDays(365));
        services.AddRouting(options => options.LowercaseUrls = true);
        services.Configure<SiteOptions>(settings.GetSection("Site"));
        services.Configure<EnquiryOptions>(settings.GetSection("Enquiries"));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ConnectionLimiter>();
        services.AddSingleton(ActivityCatalogue.All);
        services.AddSingleton(Crew.All);
        services.AddSingleton(SafetyAnswers.Confirmed);
        services.AddHttpContextAccessor().AddScoped<SearchFacts>();
        services.AddExceptionHandler<ErrorNumbers>();
        services.AddOutputCache(options => options.SizeLimit = 10 * 1024 * 1024); // for the pages without a form, which are the same for everyone
        var health = services.AddHealthChecks();

        // The keys that protect forms and sign-ins. On the server they are kept in a folder that survives updates, so nobody is signed out by one.
        var keys = services.AddDataProtection().SetApplicationName("grownd");
        if (settings["KeysFolder"] is { Length: > 0 } folder)
            keys.PersistKeysToFileSystem(new DirectoryInfo(folder));

        // Without a database this is a preview: every public page works, the form says that it does not send yet, and /admin does not exist.
        var database = settings.GetConnectionString("Grownd");
        var isPreview = string.IsNullOrWhiteSpace(database);
        if (!isPreview)
        {
            if (string.IsNullOrWhiteSpace(settings["Site:Url"]))
                throw new InvalidOperationException("Set Site:Url to the address of the website. The links in emails are made from it.");

            services.AddDbContext<AppDbContext>(options => options.UseMySql(database, AppDbContext.Version));
            services.AddSingleton<DatabaseUpdater>();
            services.AddHostedService(provider => provider.GetRequiredService<DatabaseUpdater>());
            health.AddCheck<DatabaseHealth>("database");

            services.AddScoped<EnquiryService>();
            services.AddHostedService<OldEnquiryCleaner>();

            services.Configure<EmailOptions>(settings.GetSection("Email"));
            services.AddSingleton<EmailSender>();
            services.AddScoped<AlertService>();
            services.AddHostedService<AlertWorker>();

            services.AddAccounts(settings, builder.Environment);
        }

        change?.Invoke(builder);
        var app = builder.Build();

        if (!app.Environment.IsDevelopment())
        {
            app.UseExceptionHandler(new ExceptionHandlerOptions { ExceptionHandlingPath = "/error/500", SuppressDiagnosticsCallback = _ => true }); // ErrorNumbers has already written it to the log
            app.UseHsts();
            app.UseHttpsRedirection();

            // Lets Vercel keep a copy of every page and file close to the visitor, instead of asking this server each time. It refreshes the copies
            // daily and drops them when a new version goes live. Pages with a form are personal: they arrive marked "no-store" and are left alone.
            app.Use((context, next) =>
            {
                context.Response.OnStarting(() =>
                {
                    var (request, response) = (context.Request, context.Response);
                    if (response.StatusCode is 200 or 304 && HttpMethods.IsGet(request.Method) && !IsAdmin(request) && response.Headers.SetCookie.Count == 0 && !response.Headers.CacheControl.ToString().Contains("no-store"))
                        response.Headers.CacheControl = $"public, max-age={(Path.HasExtension(request.Path) ? 3600 : 0)}, s-maxage=86400, stale-while-revalidate=31536000";
                    return Task.CompletedTask;
                });
                return next();
            });
        }

        var hideFromSearch = settings.GetValue<bool>("Site:HideFromSearch");
        app.Use((context, next) =>
        {
            var headers = context.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers.XFrameOptions = "SAMEORIGIN";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            // The browser runs our own scripts and nothing else, even if one ever slipped into a page.
            headers.ContentSecurityPolicy = $"default-src 'self'; script-src 'self' {PageScripts.Fingerprint}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; form-action 'self'; base-uri 'none'; object-src 'none'";
            if (IsAdmin(context.Request))
            {
                // The dashboard shows what strangers typed, so it has no scripts at all.
                headers.ContentSecurityPolicy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'";
                headers["Referrer-Policy"] = "same-origin";
            }

            // The dashboard, the thank-you pages and the free vercel.app address for reviewing the site stay out of search results. So does everything until launch day.
            if (hideFromSearch || IsAdmin(context.Request) || context.Request.Path.Value!.EndsWith("/thank-you", StringComparison.OrdinalIgnoreCase) || context.Request.Host.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase))
                headers["X-Robots-Tag"] = "noindex, nofollow";
            return next();
        });

        // Browsers send every form in UTF-8. On some of the other alphabets ASP.NET Core fails, and each time that fills a page of the log.
        app.Use((context, next) =>
        {
            if (!MediaTypeHeaderValue.TryParse(context.Request.ContentType, out var type) || !type.Charset.HasValue || HeaderUtilities.RemoveQuotes(type.Charset).Equals("utf-8", StringComparison.OrdinalIgnoreCase))
                return next();
            context.Response.StatusCode = StatusCodes.Status415UnsupportedMediaType;
            return Task.CompletedTask;
        });
        app.UseStatusCodePagesWithReExecute("/error/{0}");
        if (isPreview)
            app.Map("/admin", admin => admin.Run(context => { context.Response.StatusCode = StatusCodes.Status404NotFound; return Task.CompletedTask; }));
        // Uptime monitors and link checkers ask for the headers of a page only. They get the same answer as a visitor, and Kestrel leaves out the page itself.
        app.Use((context, next) =>
        {
            if (HttpMethods.IsHead(context.Request.Method))
                context.Request.Method = HttpMethods.Get;
            return next();
        });
        app.UseRouting();
        if (!isPreview)
        {
            // Just after a start the database may still be getting an update. The dashboard waits for that instead of failing.
            var update = app.Services.GetRequiredService<DatabaseUpdater>().Ready;
            app.Use(async (context, next) =>
            {
                if (IsAdmin(context.Request) && !update.IsCompleted)
                    await Task.WhenAny(update, Task.Delay(TimeSpan.FromSeconds(25), context.RequestAborted));
                await next();
            });
            app.UseAuthentication();
            app.UseAuthorization();
        }
        app.UseOutputCache();
        app.MapHealthChecks("/health"); // 200 when all is well, 503 when not. "grownd update" on the server asks before it keeps a new version
        app.MapStaticAssets();
        app.MapControllers();
        // Addresses that people guess lead to the page they mean.
        foreach (var (guess, page) in new[]
        {
            ("/home", "/"), ("/index.html", "/"), ("/services", "/experiences"), ("/workshops", "/experiences/stem-workshops"), ("/clubs", "/experiences/after-school-clubs"), ("/after-school-clubs", "/experiences/after-school-clubs"), ("/events", "/experiences/science-events"), ("/schools", "/experiences/schools"),
            ("/faq", "/experiences#questions"), ("/about-us", "/about"), ("/contact", "/enquire"), ("/contact-us", "/enquire"), ("/privacy-policy", "/privacy"),
        })
            app.MapGet(guess, () => Results.Redirect(page, permanent: true));
        return app;
    }

    private static bool IsAdmin(HttpRequest request) => request.Path.StartsWithSegments("/admin");
}
