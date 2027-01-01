using System.Net;
using System.Text.RegularExpressions;
using Xunit;

namespace Grownd.Tests;

/// <summary>The miniature city at the top of the home page.</summary>
public class OpeningTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    [Fact]
    public async Task Keeps_its_words_as_text_and_says_what_the_city_shows()
    {
        using var visitor = site.NewVisitor();
        var home = await visitor.OpenAsync("/");
        Assert.Contains("Ages 4 to 16, London Where curiosity comes to life.", home.Text);
        Assert.Matches("<figure class=\"city\" role=\"img\" aria-label=\"[^\"]{20,}\">", home.Html);
        Assert.Matches("<button[^>]+aria-label=\"Pause motion\"", home.Html);
    }

    // The server sends 6 megabits a second once many people come at the same time (limit_traffic in deploy/grownd). A heavier city would make everybody wait.
    [Theory]
    [InlineData("src", 750_000, 1_100_000)] // a wide window
    [InlineData("srcset", 420_000, 620_000)] // an upright one, like a phone's
    public async Task Has_all_its_pictures_by_day_and_by_night_and_is_light_enough(string attribute, int mostByDay, int mostByNight)
    {
        using var visitor = site.NewVisitor();
        async Task<long> WeighAsync(string file)
        {
            var picture = await visitor.AskForHeadersAsync(file);
            Assert.Equal((file, HttpStatusCode.OK), (file, picture.Status));
            return picture.Response.Content.Headers.ContentLength ?? throw new InvalidOperationException($"{file} does not say how large it is.");
        }

        var city = Regex.Match((await visitor.OpenAsync("/")).Html, "<figure class=\"city\".+?</figure>", RegexOptions.Singleline).Value;
        var pictures = Regex.Matches(city, "<picture>.+?</picture>").Select(picture => picture.Value).Distinct().ToList();
        Assert.True(pictures.Count >= 15, $"Only {pictures.Count} pictures were found.");
        long day = 0, night = 0;
        foreach (var picture in pictures)
        {
            var name = Regex.Match(picture, $" {attribute}=\"(/img/city/[a-z-]+)\\.webp\"").Groups[1].Value;
            day += await WeighAsync($"{name}.webp");
            foreach (var look in Regex.Match(picture, " data-night=\"([^\"]+)\"").Groups[1].Value.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                night += await WeighAsync($"{name}-{look}.webp"); // home.js puts these names together in the same way
        }
        foreach (Match drawn in Regex.Matches((await visitor.OpenAsync("/css/site.css")).Html, "url\\(\"\\.\\.(/img/city/[^\"]+)\""))
            night += await WeighAsync(drawn.Groups[1].Value);
        Assert.InRange(day, 200_000, mostByDay);
        Assert.InRange(night, 200_000, mostByNight);
    }
}
