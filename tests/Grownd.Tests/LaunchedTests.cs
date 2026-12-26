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
}
