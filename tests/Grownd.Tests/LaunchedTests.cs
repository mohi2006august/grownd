using System.Net;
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

        Assert.Contains("share ideas, usually within two working days.", (await visitor.OpenAsync("/enquire")).Text);
        Assert.Contains("contact you directly, usually within two working days, to talk", (await visitor.OpenAsync("/enquire/thank-you")).Text);
    }
}
