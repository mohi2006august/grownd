using System.Buffers.Binary;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Grownd.Web;
using Grownd.Web.Features.Experiences;
using Xunit;

namespace Grownd.Tests;

/// <summary>What search engines and AI assistants find on the website after launch day.</summary>
public class SearchTests(TestSite site) : IClassFixture<TestSite>
{
    private const string Address = "http://grownd.test";

    /// <summary>Every page in the sitemap.</summary>
    private static async Task<List<Page>> ListedAsync(Visitor visitor)
    {
        var pages = new List<Page>();
        foreach (Match listed in Regex.Matches((await visitor.OpenAsync("/sitemap.xml")).Html, $"<loc>{Address}(.+?)</loc>"))
            pages.Add(await visitor.OpenAsync(listed.Groups[1].Value));
        Assert.True(pages.Count >= 9, $"Only {pages.Count} pages are in the sitemap.");
        return pages;
    }

    /// <summary>What a page says about itself in the words of schema.org, by kind.</summary>
    internal static ILookup<string, JsonElement> Facts(Page page) => Regex.Matches(page.Html, "<script type=\"application/ld\\+json\">(.+?)</script>")
        .SelectMany(match => JsonDocument.Parse(match.Groups[1].Value).RootElement.GetProperty("@graph").EnumerateArray()).ToLookup(thing => Say(thing, "@type"));

    internal static string Say(JsonElement thing, string name) => thing.GetProperty(name).GetString()!;

    /// <summary>A link leads straight to its page, and to a part of it that is there.</summary>
    private static async Task FollowAsync(Visitor visitor, string link)
    {
        var parts = link.Split('#');
        var page = await visitor.OpenAsync(parts[0]);
        Assert.Equal((link, HttpStatusCode.OK, parts[0]), (link, page.Status, page.Path));
        if (parts.Length > 1)
            Assert.True(page.Html.Contains($" id=\"{parts[1]}\""), $"{link} leads to a part that is not there.");
    }

    [Fact]
    public async Task Every_page_introduces_itself()
    {
        using var visitor = site.NewVisitor();
        foreach (var page in await ListedAsync(visitor))
        {
            var title = WebUtility.HtmlDecode(Regex.Match(page.Html, "<title>(.*?)</title>").Groups[1].Value);
            var description = WebUtility.HtmlDecode(Regex.Match(page.Html, "<meta name=\"description\" content=\"([^\"]*)\"").Groups[1].Value);
            Assert.True(title.Length is >= 20 and <= 65, $"The title of {page.Path} has {title.Length} letters. Google shows about 60.");
            Assert.True(description.Length is >= 100 and <= 160, $"The description of {page.Path} has {description.Length} letters. Google shows about 160.");
            Assert.True(Regex.Count(page.Html, "<h1[ >]") == 1, $"{page.Path} needs one main headline.");
            Assert.Null(page.SearchRule);
            Assert.DoesNotContain("noindex", page.Html);

            // A picture says what it shows, and keeps its place free until it is there. The parts of the city share one description, and site.css knows their places.
            foreach (Match picture in Regex.Matches(Regex.Replace(page.Html, "<figure class=\"city\" role=\"img\" aria-label=\"[^\"]{20,}\">.+?</figure>", "", RegexOptions.Singleline), "<img [^>]+>"))
                Assert.Matches("^(?=.* alt=\"[^\"]{6,}\")(?=.* width=\"\\d+\")(?=.* height=\"\\d+\")", picture.Value);
        }
    }

    [Fact]
    public async Task Every_page_but_the_first_shows_the_way_to_it()
    {
        using var visitor = site.NewVisitor();
        foreach (var page in (await ListedAsync(visitor)).Where(page => page.Path != "/"))
        {
            var trail = Regex.Match(page.Html, "<nav class=\"trail\".*?</ol>", RegexOptions.Singleline).Value;
            var seen = Regex.Matches(trail, "<li[^>]*>(?:<a href=\"([^\"]+)\">)?([^<]+)<").Select(step => (step.Groups[2].Value, Address + (step.Groups[1].Success ? step.Groups[1].Value : page.Path))).ToList();
            Assert.Equal(("Home", $"{Address}/"), seen[0]);
            Assert.True(seen.Count >= 2, $"{page.Path} does not say its own name.");
            Assert.Equal(seen, Facts(page)["BreadcrumbList"].Single().GetProperty("itemListElement").EnumerateArray().Select(step => (Say(step, "name"), Say(step, "item"))));
        }
    }

    [Fact]
    public async Task No_link_is_broken_and_no_page_is_left_alone()
    {
        using var visitor = site.NewVisitor();
        var pages = await ListedAsync(visitor);
        var links = pages.Append(await visitor.OpenAsync("/no-such-page")).SelectMany(page => Regex.Matches(page.Html, "<a [^>]*href=\"(/[^\"]*)\"").Select(link => (From: page.Path, To: link.Groups[1].Value))).Distinct().ToList();
        foreach (var link in links.Select(link => link.To).Distinct())
            await FollowAsync(visitor, link);
        foreach (var page in pages)
        {
            Assert.True(links.Any(link => link.To == page.Path && link.From != page.Path), $"No other page leads to {page.Path}.");
            Assert.All(Regex.Matches(page.Html, "<a [^>]*href=\"#([^\"]+)\""), link => Assert.Contains($" id=\"{link.Groups[1].Value}\"", page.Html));
        }
    }

    [Fact]
    public async Task No_picture_is_missing()
    {
        using var visitor = site.NewVisitor();
        var pictures = (await ListedAsync(visitor)).SelectMany(page => Regex.Matches(page.Html, "<(?:img|source) [^>]+>"))
            .SelectMany(tag => Regex.Matches(tag.Value, "(?<=(?:src|srcset)=\"|, )/[^\" ,]+")).Select(address => address.Value).Distinct().ToList();
        Assert.True(pictures.Count >= 60, $"Only {pictures.Count} pictures were found.");
        foreach (var picture in pictures)
            Assert.Equal((picture, HttpStatusCode.OK), (picture, (await visitor.AskForHeadersAsync(picture)).Status));
    }

    [Fact]
    public async Task Says_who_GROWND_is_and_what_it_offers()
    {
        using var visitor = site.NewVisitor();
        var home = await visitor.OpenAsync("/");
        var company = Facts(home)["Organization"].Single();
        Assert.Equal(("GROWND", $"{Address}/", "hello@grownd.test", "020 7946 0000"), (Say(company, "name"), Say(company, "url"), Say(company, "email"), Say(company, "telephone")));
        Assert.Contains(Say(company, "description"), home.Text);
        Assert.Contains($"alt=\"GROWND. {Say(company, "slogan")}\"", home.Html); // the line belongs to the logo in the footer
        Assert.Contains($"<a href=\"{Say(company, "sameAs")}\">GROWND on Instagram</a>", home.Html);
        await FollowAsync(visitor, Say(company, "logo").Replace(Address, ""));
        Assert.Equal(("GROWND", "grownd.test", $"{Address}/"), Facts(home)["WebSite"].Select(website => (Say(website, "name"), Say(website, "alternateName"), Say(website, "url"))).Single());

        foreach (var experience in ExperienceCatalogue.All)
        {
            var page = await visitor.OpenAsync($"/experiences/{experience.Slug}");
            var service = Facts(page)["Service"].Single();
            Assert.Equal((experience.Name, $"{Address}{page.Path}", Say(company, "@id")), (Say(service, "name"), Say(service, "url"), Say(service.GetProperty("provider"), "@id")));
            Assert.All(Say(service, "description").TrimEnd('.').Split(". "), sentence => Assert.Contains(sentence, page.Text)); // nothing that a visitor can't read
            await FollowAsync(visitor, Say(service, "image").Replace(Address, ""));
        }
    }

    [Fact]
    public async Task Has_an_icon_for_every_place()
    {
        using var visitor = site.NewVisitor();
        var links = Regex.Matches((await visitor.OpenAsync("/")).Html, "<link rel=\"(?:icon|apple-touch-icon|manifest)\" href=\"([^\"]+)\"").Select(link => link.Groups[1].Value).ToList();
        Assert.Equal(["/img/icon-192.png", "/favicon.ico", "/img/favicon.svg", "/img/apple-touch-icon.png", "/site.webmanifest"], links.Select(link => link.Split('?')[0])); // the PNG first, for Google
        Assert.All(links.SkipLast(1), link => Assert.Matches(@"\?v=[\w-]{20,}$", link)); // changes with the picture, so nobody keeps the old one
        foreach (var link in links)
            Assert.Equal(HttpStatusCode.OK, (await visitor.AskForHeadersAsync(link)).Status);

        // What a phone puts on its home screen.
        var phone = JsonDocument.Parse((await visitor.OpenAsync("/site.webmanifest")).Html).RootElement;
        Assert.Equal("GROWND", Say(phone, "name"));
        foreach (var icon in phone.GetProperty("icons").EnumerateArray())
        {
            var picture = await (await visitor.OpenAsync(Say(icon, "src"))).Response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken);
            var side = BinaryPrimitives.ReadInt32BigEndian(picture.AsSpan(16)); // a PNG says its width there
            Assert.Equal(Say(icon, "sizes"), $"{side}x{side}");
        }
    }

    [Fact]
    public async Task Answers_questions_in_the_same_words_for_everyone()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/experiences");
        var seen = Regex.Matches(page.Html, "<details><summary>(.+?)</summary><p>(.+?)</p></details>").Select(match => (WebUtility.HtmlDecode(match.Groups[1].Value), WebUtility.HtmlDecode(match.Groups[2].Value))).ToList();
        Assert.True(seen.Count >= 4, $"Only {seen.Count} questions have an answer.");
        Assert.Equal(seen, Facts(page)["FAQPage"].Single().GetProperty("mainEntity").EnumerateArray().Select(question => (Say(question, "name"), Say(question.GetProperty("acceptedAnswer"), "text"))));
    }

    [Fact]
    public async Task Shuts_nobody_out_and_has_a_short_guide_for_AI_assistants()
    {
        using var visitor = site.NewVisitor();
        Assert.DoesNotContain("Disallow", (await visitor.OpenAsync("/robots.txt")).Html);

        var guide = (await visitor.OpenAsync("/llms.txt")).Html;
        Assert.StartsWith($"# GROWND\n\n> {SearchFacts.Summary}\n", guide);
        Assert.All(ExperienceCatalogue.All, e => Assert.Contains($"- [{e.Name}]({Address}/experiences/{e.Slug}): {e.Summary}\n", guide));
        foreach (Match link in Regex.Matches(guide, $"\\]\\({Address}(.+?)\\)"))
            await FollowAsync(visitor, link.Groups[1].Value);
    }

    [Fact]
    public async Task Counts_each_page_once_and_leaves_out_what_nobody_should_find()
    {
        using var visitor = site.NewVisitor();
        Assert.Contains($"<link rel=\"canonical\" href=\"{Address}/about\">", (await visitor.OpenAsync("/about/")).Html);
        Assert.Contains($"<link rel=\"canonical\" href=\"{Address}/experiences\">", (await visitor.OpenAsync("/Experiences?type=schools")).Html);
        Assert.Contains("noindex", (await visitor.OpenAsync("/enquire/thank-you")).SearchRule);
        Assert.Contains("noindex", (await visitor.OpenAsync("/enquire/schools/thank-you")).SearchRule);
        Assert.DoesNotContain("canonical", (await visitor.OpenAsync("/no-such-page")).Html);
    }
}
