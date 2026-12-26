using System.Xml.Linq;
using Grownd.Web.Modules.Experiences;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Controllers;

public class HomeController(IOptions<SiteOptions> site) : Controller
{
    [HttpGet("/")]
    public IActionResult Index() => View();

    [HttpGet("/about")]
    public IActionResult About() => View();

    [HttpGet("/privacy")]
    public IActionResult Privacy() => View();

    /// <summary>Tells search engines where the list of pages is. The dashboard is not mentioned: it asks not to be listed by itself (see Program.cs).</summary>
    [HttpGet("/robots.txt")]
    public IActionResult Robots() => Content($"User-agent: *\nAllow: /\n\nSitemap: {site.Value.Link("/sitemap.xml", Request)}\n");

    /// <summary>The list of pages for search engines.</summary>
    [HttpGet("/sitemap.xml")]
    public IActionResult Sitemap()
    {
        XNamespace sitemap = "http://www.sitemaps.org/schemas/sitemap/0.9";
        var pages = new[] { "/", "/about", "/enquire", "/privacy" }.Concat(ExperienceCatalogue.All.Select(e => $"/experiences/{e.Slug}"));
        var list = new XElement(sitemap + "urlset", pages.Select(page => new XElement(sitemap + "url", new XElement(sitemap + "loc", site.Value.Link(page, Request)))));
        return Content($"<?xml version=\"1.0\" encoding=\"utf-8\"?>\n{list}\n", "application/xml");
    }

    [Route("/error/{code:int}")]
    [IgnoreAntiforgeryToken] // a form that went wrong ends up here as well
    public IActionResult Error(int code)
    {
        Response.StatusCode = code;
        return View(code);
    }
}
