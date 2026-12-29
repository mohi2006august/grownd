using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Team;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Grownd.Tests;

/// <summary>The team page as visitors see it now.</summary>
public class TeamTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    [Fact]
    public async Task Introduces_three_people_with_a_few_words_each()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/team");
        Assert.Equal(3, Crew.All.Count);
        Assert.Equal(3, Regex.Count(page.Html, "<article class=\"member "));
        Assert.All(Crew.All, person =>
        {
            Assert.Contains($" {person.Name ?? person.Title} ", page.Text);
            Assert.Contains(person.Text, page.Text);
            Assert.InRange(person.Text.Length, 1, 160); // more does not fit beside the photo on a phone
        });
        foreach (var photo in Crew.All.Select(person => person.Photo).OfType<string>())
        {
            var picture = await visitor.OpenAsync(photo);
            Assert.Equal(HttpStatusCode.OK, picture.Status);
            Assert.InRange(picture.Response.Content.Headers.ContentLength ?? 0, 1, 400_000); // straight from a phone, it would make the page slow
        }
    }

    [Fact]
    public async Task Is_one_click_away_from_every_page()
    {
        using var visitor = site.NewVisitor();
        Assert.Equal(2, Regex.Count((await visitor.OpenAsync("/about")).Html, "<a href=\"/team\"[^>]*>Our Team</a>")); // in the menu and at the foot
    }
}

/// <summary>A website where some of the three have a name, a role and a photo. All of it is made up for these tests.</summary>
public class SiteWithPhotos : PreviewSite
{
    protected override void Change(IServiceCollection services) => services.AddSingleton<IReadOnlyList<TeamMember>>(
    [
        new() { Title = "The Explorer", Name = "Alex Example", Role = "Tester", Photo = "/img/events.webp", Text = "A few words about Alex." },
        new() { Title = "The Maker", Name = "Sam Sample", Text = "A few words about Sam." },
        new() { Title = "The Dreamer", Text = "A few words about nobody yet." },
    ]);
}

/// <summary>What changes on the team page once GROWND has filled in someone's line.</summary>
public class TeamPhotoTests(SiteWithPhotos site) : IClassFixture<SiteWithPhotos>
{
    [Fact]
    public async Task Puts_the_photo_in_the_window_and_the_name_in_the_headline()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/team");
        var (explorer, maker, dreamer) = (Row(page, "explorer"), Row(page, "maker"), Row(page, "dreamer"));

        Assert.Contains("with-photo", explorer.Html);
        Assert.Contains("src=\"/img/events.webp\" alt=\"Alex Example\"", explorer.Html);
        Assert.Contains(" Alex Example The Explorer · Tester A few words about Alex. ", explorer.Text);

        // Without a photo or a role, nothing stands in for them: no empty frame, no loose dot.
        Assert.DoesNotContain("class=\"photo\"", maker.Html);
        Assert.Contains(" Sam Sample The Maker A few words about Sam. ", maker.Text);
        Assert.Contains(" near the space station The Dreamer A few words about nobody yet. ", dreamer.Text);

        Assert.Equal(["Alex", "Sam", "Dreamer"], Regex.Matches(page.Html, "data-stop>([^<]+)</a>").Select(match => match.Groups[1].Value));
    }

    private static Page Row(Page page, string suit) => page with { Html = Regex.Match(page.Html, $"<article class=\"member {suit}.*?</article>", RegexOptions.Singleline).Value };
}
