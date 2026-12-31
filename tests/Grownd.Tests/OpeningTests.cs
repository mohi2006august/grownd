using System.Net;
using System.Net.Http.Headers;
using Xunit;

namespace Grownd.Tests;

/// <summary>The film at the top of the home page.</summary>
public class OpeningTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    [Fact]
    public async Task Keeps_its_words_as_text_and_the_film_waiting_and_silent()
    {
        using var visitor = site.NewVisitor();
        var home = await visitor.OpenAsync("/");
        Assert.Contains("Ages 4 to 16, London Where curiosity comes to life.", home.Text);
        Assert.Contains("<video muted loop playsinline preload=\"none\"", home.Html);
        Assert.Matches("<button[^>]+aria-label=\"Pause motion\"", home.Html);
    }

    // The server sends 6 megabits a second once many people come at the same time (limit_traffic in deploy/grownd). A heavier film would make everybody wait.
    [Theory]
    [InlineData("/video/city.webp", "image/webp", 150_000)]
    [InlineData("/video/city-tall.webp", "image/webp", 120_000)]
    [InlineData("/video/city.mp4", "video/mp4", 2_300_000)]
    [InlineData("/video/city-tall.mp4", "video/mp4", 1_500_000)]
    public async Task Is_light_enough_and_comes_in_the_pieces_that_a_phone_asks_for(string file, string type, int most)
    {
        using var visitor = site.NewVisitor();
        Assert.Contains($"\"{file}\"", (await visitor.OpenAsync("/")).Html);

        // An iPhone first asks for two bytes of a film, and plays it only if it gets exactly those.
        using var phone = new HttpClient { BaseAddress = site.Address };
        using var request = new HttpRequestMessage(HttpMethod.Get, file) { Headers = { Range = new RangeHeaderValue(0, 1) } };
        using var answer = await phone.SendAsync(request, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.PartialContent, answer.StatusCode);
        Assert.Equal(type, answer.Content.Headers.ContentType?.MediaType);
        Assert.Equal(2, (await answer.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken)).Length);
        Assert.InRange(answer.Content.Headers.ContentRange?.Length ?? 0, 10_000, most);
    }
}
