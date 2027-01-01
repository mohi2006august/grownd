using System.Xml.Linq;
using Grownd.Web.Features.Safety;
using Grownd.Web.Features.Team;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Experiences;

/// <summary>The pages without a form. The server makes each one once and gives the copy to everyone for ten minutes.</summary>
public class HomeController(IOptions<SiteOptions> site, IReadOnlyList<Activity> activities, SafetyAnswers safety) : Controller
{
    public const int TenMinutes = 600;

    [HttpGet("/"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Index() => View();

    [HttpGet("/about"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult About([FromServices] IReadOnlyList<TeamMember> crew) => View(crew);

    /// <summary>The About page is about the team. That may change again, so browsers should not remember this for good.</summary>
    [HttpGet("/team")]
    public IActionResult Team() => Redirect("/about");

    [HttpGet("/about/our-story"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Story() => View();

    /// <summary>Until GROWND has given its answers, this address leads to the questions.</summary>
    [HttpGet("/safety"), OutputCache(Duration = TenMinutes, VaryByQueryKeys = [])]
    public IActionResult Safety() => safety.AreReady ? View(safety) : Redirect(safety.Address);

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
        string[] pages = ["/", "/experiences", .. ExperienceCatalogue.All.Select(e => $"/experiences/{e.Slug}"), .. activities.Select(a => $"/activities/{a.Slug}"), "/about", "/about/our-story", .. safety.AreReady ? ["/safety"] : Array.Empty<string>(), "/enquire", "/enquire/schools", "/privacy"];
        var list = new XElement(sitemap + "urlset", pages.Select(page => new XElement(sitemap + "url", new XElement(sitemap + "loc", site.Value.Link(page, Request)))));
        return Content($"<?xml version=\"1.0\" encoding=\"utf-8\"?>\n{list}\n", "application/xml");
    }

    /// <summary>The website in a few lines, for AI assistants (see https://llmstxt.org). Google makes no use of it, others may.</summary>
    [HttpGet("/llms.txt")]
    public IActionResult Llms()
    {
        string Line(string page, string name, string text) => $"- [{name}]({site.Value.Link(page, Request)}): {text}";
        string[] lines =
        [
            "# GROWND", "", $"> {SearchFacts.Summary}", "",
            "## Services", "",
            .. ExperienceCatalogue.All.Select(e => Line($"/experiences/{e.Slug}", e.Name, e.Summary)), "",
            "## More about GROWND", "",
            Line("/about", "About GROWND", "The three people who lead GROWND."),
            Line("/about/our-story", "Our Story", "Why GROWND exists: its story, mission, vision and values."),
            Line("/experiences#questions", "Questions and answers", "Ages, activities, clubs and workshops, schools and how to enquire."),
            Line(safety.Address, "Safety", safety.AreReady ? "How GROWND keeps children safe." : "What parents and schools should ask before they say yes."),
            Line("/enquire", "Contact for parents", "The enquiry form. Nothing is booked or paid for on the website."),
            Line("/enquire/schools", "Contact for schools", "The enquiry form for schools and organisations."),
        ];
        return Content(string.Join('\n', lines) + "\n");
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
