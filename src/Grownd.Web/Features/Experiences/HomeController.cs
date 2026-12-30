using System.Xml.Linq;
using Grownd.Web.Features.Team;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Experiences;

/// <summary>The pages without a form. The server makes each one once and gives the copy to everyone for ten minutes.</summary>
public class HomeController(IOptions<SiteOptions> site, IReadOnlyList<Activity> activities) : Controller
{
    public const int TenMinutes = 600;

    [HttpGet("/"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Index() => View();

    [HttpGet("/about"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult About() => View();

    [HttpGet("/team"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Team([FromServices] IReadOnlyList<TeamMember> crew) => View(crew);

    [HttpGet("/privacy"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Privacy() => View();

    /// <summary>Tells search engines where the list of pages is. The dashboard is not mentioned: it asks not to be listed by itself (see Program.cs).</summary>
    [HttpGet("/robots.txt")]
    public IActionResult Robots() => Content($"User-agent: *\nAllow: /\n\nSitemap: {site.Value.Link("/sitemap.xml", Request)}\n");

    /// <summary>The list of pages for search engines.</summary>
    [HttpGet("/sitemap.xml")]
    public IActionResult Sitemap()
    {
        XNamespace sitemap = "http://www.sitemaps.org/schemas/sitemap/0.9";
        string[] pages = ["/", "/experiences", .. ExperienceCatalogue.All.Select(e => $"/experiences/{e.Slug}"), .. activities.Select(a => $"/activities/{a.Slug}"), "/about", "/team", "/enquire", "/enquire/schools", "/privacy"];
        var list = new XElement(sitemap + "urlset", pages.Select(page => new XElement(sitemap + "url", new XElement(sitemap + "loc", site.Value.Link(page, Request)))));
        return Content($"<?xml version=\"1.0\" encoding=\"utf-8\"?>\n{list}\n", "application/xml");
    }

    /// <summary>Only for real errors. With any other number there is no proper answer, and Caddy would go on asking for one for 30 seconds.</summary>
    [Route("/error/{code:range(400,599)}")]
    [IgnoreAntiforgeryToken] // a form that went wrong ends up here as well
    public IActionResult Error()
    {
        var code = int.Parse((string)RouteData.Values["code"]!); // not a parameter: when a form cannot be read, ASP.NET Core fills in none of those
        Response.StatusCode = code;
        return View(code);
    }
}
