using System.Text.RegularExpressions;
using Grownd.Web.Features.Experiences;
using Grownd.Web.Features.Safety;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Grownd.Tests;

/// <summary>The menu, and the Safety page that waits for GROWND's answers.</summary>
public class MenuTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    internal static IEnumerable<string> Entries(Page page) =>
        Regex.Matches(Regex.Match(page.Html, "<nav id=\"site-nav\".*?</nav>", RegexOptions.Singleline).Value, "href=\"([^\"]+)\"[^>]*>([^<]+)<").Select(entry => $"{entry.Groups[2].Value} {entry.Groups[1].Value}");

    [Fact]
    public async Task Is_the_same_on_every_page()
    {
        using var visitor = site.NewVisitor();
        foreach (var path in PublicPages.In(site).Where(path => !path.EndsWith(".txt") && !path.EndsWith(".xml") && path != "/health").Append("/no-such-page"))
            Assert.Equal([path, "Services /experiences", "Clubs /experiences/after-school-clubs", "Schools /experiences/schools", "About /about", "Contact /enquire"], [path, .. Entries(await visitor.OpenAsync(path))]);
    }

    [Fact]
    public async Task Leads_to_the_safety_questions_while_there_are_no_answers()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/safety");
        Assert.Equal("/about/our-story", page.Path);
        Assert.Contains("id=\"safety\"", page.Html);
        Assert.DoesNotContain("/safety", (await visitor.OpenAsync("/sitemap.xml")).Html);
    }
}

/// <summary>A website that has answers about safety. All of them are made up for these tests.</summary>
public class SiteWithSafetyAnswers : PreviewSite
{
    protected override void Change(IServiceCollection services) => services.AddSingleton(new SafetyAnswers
    {
        Answers = [new Detail("What about first aid?", "A made-up answer about first aid."), new Detail("Are you insured?", "A made-up answer about insurance.")],
        Lead = new SafeguardingLead("Alex Example", "alex@grownd.test", "020 7946 0000"),
        Policies = [new Policy("A made-up policy", "/img/share.jpg")],
    });
}

public class SafetyTests(SiteWithSafetyAnswers site) : IClassFixture<SiteWithSafetyAnswers>
{
    [Fact]
    public async Task Has_a_page_as_soon_as_there_are_answers()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/safety");
        Assert.Equal("/safety", page.Path);
        Assert.Contains("What about first aid? A made-up answer about first aid. Are you insured? A made-up answer about insurance.", page.Text);
        Assert.Contains("Tell Alex Example, who is responsible for safeguarding at GROWND. Write to alex@grownd.test or call 020 7946 0000 .", page.Text);
        Assert.Contains("<a href=\"/img/share.jpg\">A made-up policy</a>", page.Html);

        Assert.Equal("Safety /safety", MenuTests.Entries(page).ElementAt(4));
        Assert.Contains("aria-current=\"page\">Safety</a>", page.Html);
        Assert.Contains("/safety</loc>", (await visitor.OpenAsync("/sitemap.xml")).Html);
        Assert.DoesNotContain("id=\"safety\"", (await visitor.OpenAsync("/about/our-story")).Html); // the questions without answers are gone
    }
}
