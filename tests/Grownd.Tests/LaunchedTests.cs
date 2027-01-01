using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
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
        foreach (var address in new[] { "/", "/experiences", "/about", "/enquire", "/privacy" })
        {
            var html = (await visitor.OpenAsync(address)).Html;
            var foot = html[html.IndexOf("<footer", StringComparison.Ordinal)..];
            Assert.Contains("<span>Sam Example</span>", foot);
            Assert.Contains("<a href=\"tel:02079460000\">020 7946 0000</a>", foot);
            Assert.Contains("<a href=\"mailto:hello@grownd.test\">hello@grownd.test</a>", foot);
            Assert.Contains(" Example Ltd. Registered in England and Wales, number 01234567. Registered office: 1 Example Street, London SE1 1AA.", foot);
        }

        var privacy = (await visitor.OpenAsync("/privacy")).Text;
        Assert.DoesNotContain("Draft.", privacy);
        Assert.Contains("Example Ltd is responsible for the information you send us through this website. Registered in England and Wales, number 01234567.", privacy);
        Assert.Contains("write to hello@grownd.test or call 020 7946 0000", privacy);
        Assert.Contains("12 months after we have finished dealing with it. If we lose touch before that, we delete it 24 months after we last worked on it.", privacy);

        var enquire = (await visitor.OpenAsync("/enquire")).Text;
        Assert.Contains("share ideas, usually within two working days.", enquire);
        Assert.Contains("Call us on 020 7946 0000 or write to hello@grownd.test", enquire);
        Assert.Contains("will be in touch using the contact details you’ve provided, usually within two working days.", (await visitor.OpenAsync("/enquire/thank-you")).Text);
        Assert.Contains("look forward to discussing potential opportunities. We usually reply within two working days.", (await visitor.OpenAsync("/enquire/schools/thank-you")).Text);
    }

    [Fact]
    public async Task Lets_the_browser_run_our_own_scripts_and_nothing_else()
    {
        using var visitor = site.NewVisitor();
        foreach (var path in PublicPages.In(site).Append("/no-such-page"))
        {
            var page = await visitor.OpenAsync(path);
            var rules = page.Response.Headers.GetValues("Content-Security-Policy").Single();
            Assert.Contains("object-src 'none'", rules);
            Assert.DoesNotContain("'unsafe-", Regex.Match(rules, "script-src[^;]+").Value);

            // Every script that is written into the page has its fingerprint in the rules, and there is none in an attribute.
            foreach (Match script in Regex.Matches(page.Html, "<script>(.*?)</script>", RegexOptions.Singleline))
                Assert.Contains($"'sha256-{Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(script.Groups[1].Value)))}'", rules);
            Assert.DoesNotMatch("<[^>]+\\son[a-z]+=", page.Html);
        }
        Assert.Equal(TimeSpan.FromDays(365), site.App.Services.GetRequiredService<IOptions<HstsOptions>>().Value.MaxAge);
    }

    [Fact]
    public async Task Refuses_a_form_in_another_alphabet_without_an_error()
    {
        using var robot = new HttpClient { BaseAddress = site.Address };
        var form = new StringContent("Name=Robin") { Headers = { ContentType = new("application/x-www-form-urlencoded", "utf-7") } };
        Assert.Equal(HttpStatusCode.UnsupportedMediaType, (await robot.PostAsync("/enquire", form)).StatusCode);
        Assert.DoesNotContain("utf-7", site.Log.Text);
    }

    [Theory]
    [InlineData("/contact", "/enquire")]
    [InlineData("/contact-us", "/enquire")]
    [InlineData("/services", "/experiences")]
    [InlineData("/workshops", "/experiences/stem-workshops")]
    [InlineData("/clubs", "/experiences/after-school-clubs")]
    [InlineData("/after-school-clubs", "/experiences/after-school-clubs")]
    [InlineData("/events", "/experiences/science-events")]
    [InlineData("/schools", "/experiences/schools")]
    [InlineData("/faq", "/experiences")]
    [InlineData("/about-us", "/about")]
    [InlineData("/privacy-policy", "/privacy")]
    [InlineData("/index.html", "/")]
    public async Task Leads_the_addresses_that_people_guess_to_the_right_page(string guess, string expected)
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(expected, (await visitor.OpenAsync(guess)).Path);
    }

    [Theory]
    [InlineData("/error/0")]
    [InlineData("/error/204")]
    [InlineData("/error/1000")]
    public async Task Has_error_pages_for_real_errors_only(string path)
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync(path);
        Assert.Equal(HttpStatusCode.NotFound, page.Status);
        Assert.Contains("</html>", page.Html);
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

/// <summary>The website with the settings of a real server, which only ever uses HTTPS.</summary>
public class RealServerSite : TestSite
{
    protected override string[] Limits => ["--environment=Production", "--Enquiries:BusyHour=1000"];
}

public class RealServerTests(RealServerSite site) : IClassFixture<RealServerSite>
{
    [Fact]
    public async Task Gives_every_cookie_a_name_that_browsers_only_take_over_https()
    {
        var admin = await site.AddAdminAsync();
        using var browser = new HttpClient(new HttpClientHandler { UseCookies = false, AllowAutoRedirect = false }) { BaseAddress = site.Address, DefaultRequestHeaders = { { "X-Forwarded-Proto", "https" } } };

        var page = await browser.GetAsync("/admin/sign-in");
        var form = page.Headers.GetValues("Set-Cookie").Single(cookie => cookie.StartsWith("__Host-grownd-form="));
        Assert.EndsWith("; path=/; secure; samesite=strict; httponly", form);

        var token = Regex.Match(await page.Content.ReadAsStringAsync(), "name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value;
        var request = new HttpRequestMessage(HttpMethod.Post, "/admin/sign-in") { Headers = { { "Cookie", form.Split(';')[0] } } };
        request.Content = new FormUrlEncodedContent(new Dictionary<string, string> { ["__RequestVerificationToken"] = token, ["Email"] = admin.Email!, ["Password"] = TestSite.Password });
        var signedIn = (await browser.SendAsync(request)).Headers.GetValues("Set-Cookie").Single(cookie => cookie.StartsWith("__Secure-.AspNetCore.Identity.Application="));
        Assert.EndsWith("; path=/admin; secure; samesite=lax; httponly", signedIn);
    }
}
