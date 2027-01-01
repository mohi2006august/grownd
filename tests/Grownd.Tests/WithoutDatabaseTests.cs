using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Experiences;
using Microsoft.AspNetCore.Routing;
using Xunit;

namespace Grownd.Tests;

/// <summary>The website before launch day: without a database, an address of its own or GROWND's details, and hidden from search engines.</summary>
public class PreviewSite : TestSite
{
    protected override string? ConnectionString => null;
    protected override string Url => "";
    protected override bool HideFromSearch => true;
    protected override string[] Details => [];
}

/// <summary>The website when GROWND has given its email address and its name, but not the company's number and address yet.</summary>
public class HalfFilledInSite : PreviewSite
{
    protected override string[] Details => ["--Site:ContactEmail=hello@grownd.test", "--Site:CompanyName=Example Ltd"];
}

/// <summary>The website on a day when its database does not answer.</summary>
public class BrokenDatabaseSite : TestSite
{
    protected override string? ConnectionString => "Server=127.0.0.1;Port=1;Database=grownd;User=nobody;Password=none";
    protected override bool WaitForDatabase => false;
}

public class PreviewTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    [Fact]
    public Task Opens_every_public_page() => PublicPages.OpenAllAsync(site);

    [Fact]
    public async Task Asks_only_for_files_that_exist()
    {
        using var visitor = site.NewVisitor();
        var files = new HashSet<string>();
        foreach (var path in PublicPages.In(site).Append("/css/site.css"))
            files.UnionWith(Regex.Matches((await visitor.OpenAsync(path)).Html, "[\"( ](?:\\.\\.)?(/(?:img|video|css|js|fonts)/[^\"?) ]+)").Select(match => match.Groups[1].Value));
        Assert.True(files.Count >= 40, $"Only {files.Count} files were found.");
        foreach (var file in files)
            Assert.Equal((file, HttpStatusCode.OK), (file, (await visitor.AskForHeadersAsync(file)).Status));
    }

    [Fact]
    public async Task Lists_pages_that_exist_for_search_engines_and_a_picture_for_shared_links()
    {
        using var visitor = site.NewVisitor();
        var address = site.Address.ToString().TrimEnd('/');
        Assert.Contains($"Sitemap: {address}/sitemap.xml", (await visitor.OpenAsync("/robots.txt")).Html);

        var pages = Regex.Matches((await visitor.OpenAsync("/sitemap.xml")).Html, "<loc>(.+?)</loc>").Select(match => match.Groups[1].Value).ToList();
        Assert.Contains($"{address}/experiences/schools", pages);
        Assert.DoesNotContain(pages, page => page.Contains("admin"));
        var titles = new HashSet<string>();
        var descriptions = new HashSet<string>();
        foreach (var page in pages)
        {
            var html = (await visitor.OpenAsync(page)).Html;
            Assert.True(titles.Add(Regex.Match(html, "<title>(.+?)</title>").Groups[1].Value), $"{page} has the title of another page.");
            Assert.True(descriptions.Add(Regex.Match(html, "<meta name=\"description\" content=\"(.+?)\"").Groups[1].Value), $"{page} has the search description of another page.");
            Assert.Contains($"<link rel=\"canonical\" href=\"{page}\">", html);
            Assert.Contains($"<meta property=\"og:image\" content=\"{address}/img/share.jpg\">", html);
        }
        Assert.Equal(HttpStatusCode.OK, (await visitor.OpenAsync("/img/share.jpg")).Status);
        Assert.Equal(HttpStatusCode.OK, (await visitor.OpenAsync("/favicon.ico")).Status);
    }

    [Fact]
    public async Task Asks_search_engines_to_wait_for_launch_day()
    {
        using var visitor = site.NewVisitor();
        Assert.Equal("noindex, nofollow", (await visitor.OpenAsync("/")).SearchRule);
        Assert.Equal(HttpStatusCode.OK, (await visitor.OpenAsync("/health")).Status);
    }

    [Fact]
    public async Task Answers_monitors_that_ask_for_the_headers_only()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.AskForHeadersAsync("/about");
        Assert.Equal((HttpStatusCode.OK, ""), (page.Status, page.Html));
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.AskForHeadersAsync("/no-such-page")).Status);
    }

    [Fact]
    public async Task Says_that_the_form_does_not_send_yet()
    {
        using var visitor = site.NewVisitor();
        Assert.Contains("it doesn’t send enquiries yet", (await visitor.OpenAsync("/enquire")).Text);

        var page = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", "Keep these words")));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, page.Status);
        Assert.Contains("Your message has not been sent", page.Text);
        Assert.Contains("Keep these words", page.Text);
    }

    [Fact]
    public async Task Calls_the_privacy_page_a_draft_until_the_company_details_are_known()
    {
        using var visitor = site.NewVisitor();
        Assert.Contains("Draft. This page still needs GROWND’s company details and email address.", (await visitor.OpenAsync("/privacy")).Text);
        Assert.Contains("We get in touch to ask questions and share ideas. ", (await visitor.OpenAsync("/enquire")).Text);
    }

    [Theory]
    [InlineData("/admin")]
    [InlineData("/admin/sign-in")]
    public async Task Has_no_dashboard(string path)
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.OpenAsync(path)).Status);
    }
}

public class HalfFilledInTests(HalfFilledInSite site) : IClassFixture<HalfFilledInSite>
{
    [Fact]
    public async Task Shows_what_is_known_and_says_what_is_missing()
    {
        using var visitor = site.NewVisitor();
        var privacy = (await visitor.OpenAsync("/privacy")).Text;
        Assert.Contains("Draft. This page still needs GROWND’s company details.", privacy);
        Assert.Contains("Example Ltd is responsible for the information you send us through this website.", privacy);

        var html = (await visitor.OpenAsync("/")).Html;
        var foot = html[html.IndexOf("<footer", StringComparison.Ordinal)..];
        Assert.Contains("mailto:hello@grownd.test", foot);
        Assert.DoesNotContain("tel:", foot);
        Assert.DoesNotContain("<span></span>", foot);
        Assert.Contains(" Example Ltd. </p>", foot);
    }
}

public class BrokenDatabaseTests(BrokenDatabaseSite site) : IClassFixture<BrokenDatabaseSite>
{
    [Fact]
    public Task Opens_every_public_page() => PublicPages.OpenAllAsync(site);

    [Fact]
    public async Task Tells_the_server_that_it_is_not_well()
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await visitor.OpenAsync("/health")).Status);
    }

    [Fact]
    public async Task Never_pretends_that_an_enquiry_was_saved()
    {
        using var visitor = site.NewVisitor();

        var page = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", "Keep these words")));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, page.Status);
        Assert.Contains("We could not send your enquiry. Please try again in a few minutes. You can also reach us on 020 7946 0000 or hello@grownd.test.", page.Text);
        Assert.Contains("Keep these words", page.Text);
        Assert.Contains("An enquiry could not be saved.", site.Log.Text);
        Assert.DoesNotContain("Keep these words", site.Log.Text);
        Assert.DoesNotContain("robin@visitor.example", site.Log.Text);
    }
}

public static class PublicPages
{
    public static List<string> In(TestSite site)
    {
        var pages = site.Pages(inDashboard: false)
            .Where(page => page.RoutePattern.Parameters.Count == 0 && page.Metadata.GetMetadata<IHttpMethodMetadata>()!.HttpMethods.Contains("GET"))
            .Select(page => "/" + page.RoutePattern.RawText!.TrimStart('/'))
            .Concat(ExperienceCatalogue.All.Select(experience => $"/experiences/{experience.Slug}"))
            .ToList();
        Assert.True(pages.Count >= 15, $"Only {pages.Count} public pages were found.");
        return pages;
    }

    public static async Task OpenAllAsync(TestSite site)
    {
        using var visitor = site.NewVisitor();
        foreach (var path in In(site))
            Assert.Equal((path, HttpStatusCode.OK), (path, (await visitor.OpenAsync(path)).Status));
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.OpenAsync("/no-such-page")).Status);
    }
}
