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
