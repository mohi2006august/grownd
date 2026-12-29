using System.Net;
using System.Text.RegularExpressions;
using Xunit;

namespace Grownd.Tests;

/// <summary>The website after launch day, as the server and the search engines see it.</summary>
public class LaunchedTests(TestSite site) : IClassFixture<TestSite>
{
    [Fact]
    public async Task Is_well_and_lets_search_engines_list_everything_but_the_dashboard()
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(HttpStatusCode.OK, (await visitor.OpenAsync("/health")).Status);
        Assert.Null((await visitor.OpenAsync("/")).SearchRule);
        Assert.Equal("noindex, nofollow", (await visitor.OpenAsync("/admin/sign-in")).SearchRule);
    }

    [Fact]
    public async Task Says_who_runs_it_and_how_to_reach_them()
    {
        using var visitor = site.NewVisitor();
        Assert.Contains("Example Ltd, registered in England and Wales, number 01234567", (await visitor.OpenAsync("/")).Text);

        var privacy = (await visitor.OpenAsync("/privacy")).Text;
        Assert.DoesNotContain("Draft.", privacy);
        Assert.Contains("write to hello@grownd.test or call 020 7946 0000", privacy);
        Assert.Contains("12 months after we have finished dealing with it", privacy);

        var enquire = (await visitor.OpenAsync("/enquire")).Text;
        Assert.Contains("share ideas, usually within two working days.", enquire);
        Assert.Contains("Call us on 020 7946 0000 or write to hello@grownd.test", enquire);
        Assert.Contains("will be in touch using the contact details you’ve provided, usually within two working days.", (await visitor.OpenAsync("/enquire/thank-you")).Text);
        Assert.Contains("look forward to discussing potential opportunities. We usually reply within two working days.", (await visitor.OpenAsync("/enquire/schools/thank-you")).Text);
    }

    [Theory]
    [InlineData("/contact", "/enquire")]
    [InlineData("/contact-us", "/enquire")]
    public async Task Leads_the_addresses_that_people_guess_to_the_right_page(string guess, string expected)
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(expected, (await visitor.OpenAsync(guess)).Path);
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/experiences")]
    [InlineData("/about")]
    [InlineData("/privacy")]
    public async Task Makes_a_page_without_a_form_once_for_everyone(string path)
    {
        using var visitor = site.NewVisitor();
        var first = await visitor.OpenAsync(path);
        var copy = await visitor.OpenAsync(path + "?from=somewhere");
        Assert.NotNull(copy.Response.Headers.Age); // only a stored copy has an age
        Assert.Equal(first.Html, copy.Html);
    }

    [Fact]
    public async Task Keeps_a_whole_page_even_when_a_monitor_asks_for_its_headers_first()
    {
        // The website keeps a copy for each address that leads to it. On this one, nobody has asked for anything yet.
        using var monitor = new HttpClient { BaseAddress = site.Address, DefaultRequestHeaders = { Host = "new.grownd.test" } };
        await monitor.SendAsync(new HttpRequestMessage(HttpMethod.Head, "/about"));
        var page = await monitor.GetAsync("/about");
        Assert.NotNull(page.Headers.Age);
        Assert.Contains("</html>", await page.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("/enquire")]
    [InlineData("/experiences/schools")]
    public async Task Gives_every_visitor_a_form_of_their_own(string path)
    {
        using var visitor = site.NewVisitor();
        var numbers = new[] { await visitor.OpenAsync(path), await visitor.OpenAsync(path) }.Select(page => page.FillIn().Single(field => field.Name == "SubmissionId").Value);
        Assert.Equal(2, numbers.Distinct().Count());
    }

    [Fact]
    public async Task Shows_a_number_and_no_technical_details_when_something_breaks()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/breaks?search=Robin");

        Assert.Equal(HttpStatusCode.InternalServerError, page.Status);
        Assert.Contains("Something went wrong on our side", page.Text);
        Assert.DoesNotContain("technical detail", page.Text);
        var number = Regex.Match(page.Text, "tell us this number: (E-[B-Z2-9]{8})").Groups[1].Value;
        Assert.Contains($"Error: {number}: GET /breaks failed. System.InvalidOperationException: A technical detail", site.Log.Text);
        Assert.Single(Regex.Matches(site.Log.Text, "A technical detail"));
        Assert.DoesNotContain("Robin", site.Log.Text);
    }
}
