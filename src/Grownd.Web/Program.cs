using Grownd.Web.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();
builder.Services.AddRouting(options => options.LowercaseUrls = true);
builder.Services.Configure<SiteOptions>(builder.Configuration.GetSection("Site"));

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/error/500");
    app.UseHsts();
    app.UseHttpsRedirection();

    // Lets Vercel keep a copy of every page and file close to the visitor, instead of asking this server each time. It refreshes the copies
    // daily and drops them when a new version goes live. Pages with a form are personal: they arrive marked "no-store" and are left alone.
    app.Use((context, next) =>
    {
        context.Response.OnStarting(() =>
        {
            var (request, response) = (context.Request, context.Response);
            if (response.StatusCode is 200 or 304 && HttpMethods.IsGet(request.Method) && response.Headers.SetCookie.Count == 0 && !response.Headers.CacheControl.ToString().Contains("no-store"))
                response.Headers.CacheControl = $"public, max-age={(Path.HasExtension(request.Path) ? 3600 : 0)}, s-maxage=86400, stale-while-revalidate=31536000";
            return Task.CompletedTask;
        });
        return next();
    });
}

// The free vercel.app address is for reviewing the site, so keep it out of search results. A real domain is unaffected.
app.Use((context, next) =>
{
    if (context.Request.Host.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase))
        context.Response.Headers["X-Robots-Tag"] = "noindex";
    return next();
});

app.UseStatusCodePagesWithReExecute("/error/{0}");
app.UseRouting();
app.MapStaticAssets();
app.MapControllers();

app.Run();
