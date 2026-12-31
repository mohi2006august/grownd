using System.Text.Json;
using Grownd.Web.Features.Experiences;
using Grownd.Web.Features.Team;
using Microsoft.AspNetCore.Html;
using Microsoft.Extensions.Options;

namespace Grownd.Web;

/// <summary>
/// What the pages tell search engines and AI assistants about themselves, in the words of https://schema.org. Nobody sees it in a browser,
/// so it only repeats what the same page says to everyone. Anything that GROWND has not told us yet is left out.
/// </summary>
public class SearchFacts(IOptions<SiteOptions> site, IHttpContextAccessor visit)
{
    /// <summary>GROWND in one sentence. It is at the foot of every page, and it is how Google describes the home page.</summary>
    public const string Summary = "GROWND is a STEM experiences and learning company in London, making science, technology and creativity exciting for children and young people aged 4 to 16.";

    /// <summary>For the home page: whose website this is, and how to reach them.</summary>
    public IHtmlContent Website() => Write(
        Thing("WebSite", ("name", "GROWND"), ("url", Link("/")), ("inLanguage", "en-GB"), ("publisher", Company)),
        Thing("Organization", ("@id", Link("/#company")), ("name", "GROWND"), ("url", Link("/")), ("logo", Link("/img/apple-touch-icon.png")), ("description", Summary),
            ("slogan", "Growing curiosity. Creating experiences."), ("areaServed", London), ("email", site.Value.ContactEmail), ("telephone", site.Value.ContactPhone),
            ("sameAs", site.Value.Instagram)));

    /// <summary>For the page of an experience.</summary>
    public IHtmlContent Service(Experience e) => Write(
        Thing("Service", ("name", e.Name), ("description", e.Intro), ("url", Link($"/experiences/{e.Slug}")), ("image", Link($"/img/worlds/{e.World}.webp")), ("areaServed", London), ("provider", Company)));

    /// <summary>The way from the home page to this one.</summary>
    public IHtmlContent Trail(IEnumerable<(string Url, string Name)> steps)
    {
        (string Url, string Name)[] way = [("/", "Home"), .. steps];
        return Write(Thing("BreadcrumbList", ("itemListElement", way.Select((step, i) => Thing("ListItem", ("position", i + 1), ("name", step.Name), ("item", Link(step.Url)))))));
    }

    /// <summary>Questions that the page answers.</summary>
    public IHtmlContent Questions(IEnumerable<(string Question, string? Answer)> questions) => Write(
        Thing("FAQPage", ("mainEntity", questions.Select(q => Thing("Question", ("name", q.Question), ("acceptedAnswer", Thing("Answer", ("text", q.Answer))))))));

    /// <summary>The team: only those who are there with their own name.</summary>
    public IHtmlContent Team(IEnumerable<TeamMember> crew) => Write(
        [.. crew.Where(person => person.Name is not null).Select(person => Thing("Person", ("name", person.Name), ("jobTitle", person.Role), ("description", person.Text), ("image", person.Photo is { } photo ? Link(photo) : null), ("worksFor", Company)))]);

    private object Company => Thing("Organization", ("@id", Link("/#company")), ("name", "GROWND"), ("url", Link("/")));
    private static object London => Thing("City", ("name", "London"));

    private string Link(string path) => site.Value.Link(path, visit.HttpContext!.Request);

    private static object Thing(string type, params (string Name, object? Value)[] facts)
    {
        var thing = new Dictionary<string, object> { ["@type"] = type };
        foreach (var (name, value) in facts)
            if (value is not (null or ""))
                thing[name] = value;
        return thing;
    }

    /// <summary>The browser runs none of this: it is a note, not a script. JsonSerializer writes every sign that means something in HTML as a number, so nothing can break out of it.</summary>
    private static IHtmlContent Write(params object[] things) => things.Length == 0 ? HtmlString.Empty
        : new HtmlString($"<script type=\"application/ld+json\">{JsonSerializer.Serialize(new Dictionary<string, object> { ["@context"] = "https://schema.org", ["@graph"] = things })}</script>");
}
