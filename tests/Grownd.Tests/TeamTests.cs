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
        Assert.Equal(3, Regex.Count(page.Html, "<li class=\"member\">"));
        Assert.All(Crew.All, person =>
        {
            Assert.Contains($" {person.Name ?? person.Title} ", page.Text);
            Assert.Contains(person.Text, page.Text);
            Assert.InRange(person.Text.Length, 1, 900); // more is too long to read beside a photo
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
    public async Task Shows_the_photo_and_the_name_as_soon_as_there_is_one()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/team");
        var cards = Regex.Matches(page.Html, "<li class=\"member\">.*?</li>", RegexOptions.Singleline).Select(card => page with { Html = card.Value }).ToList();
        Assert.Equal(3, cards.Count);

        Assert.Matches("<img [^>]*src=\"/img/events.webp\"[^>]* alt=\"Alex Example\"", cards[0].Html);
        Assert.Equal("Alex Example Tester · The Explorer A few words about Alex.", cards[0].Text.Trim());

        // Without a photo an astronaut stands in, which a screen reader passes over. Without a role there is no loose dot.
        Assert.Matches("<img [^>]*src=\"/img/team/maker.webp\"[^>]* alt=\"\"", cards[1].Html);
        Assert.Equal("Sam Sample The Maker A few words about Sam.", cards[1].Text.Trim());
        Assert.Matches("<img [^>]*src=\"/img/team/dreamer.webp\"[^>]* alt=\"\"", cards[2].Html);
        Assert.Equal("The Dreamer A few words about nobody yet.", cards[2].Text.Trim());
    }
}
