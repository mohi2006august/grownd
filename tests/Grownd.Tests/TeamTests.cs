using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Team;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Grownd.Tests;

/// <summary>The About page, as visitors see it now.</summary>
public class TeamTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    [Fact]
    public async Task Is_about_the_three_who_lead_GROWND_and_nobody_else()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/about");
        Assert.Equal(["Founder & Director", "Co-Founder & Tech Lead", "Social Media & Content Strategy Lead"], Crew.All.Select(person => person.Role));
        Assert.Equal(["Meet the people behind GROWND", "Hello, I’m Shirin", "A message from our founder", "Hello, I’m Akshithi", "Hello, I’m Sneha"],
            Regex.Matches(Regex.Match(page.Html, "<main.+</main>", RegexOptions.Singleline).Value, "<h[1-6][^>]*>(.+?)</h[1-6]>").Select(headline => WebUtility.HtmlDecode(headline.Groups[1].Value)));
        Assert.All(Crew.All, person =>
        {
            Assert.Contains($"{person.Role} at GROWND", page.Text);
            Assert.Contains($" {person.Name} {person.Role} ", page.Text); // on the card
            Assert.Contains($" {string.Join(' ', person.Words)} ", page.Text);
            Assert.InRange(person.Words.Sum(words => words.Length), 0, person.Letter is null ? 900 : 1600); // more is too long to read here
            Assert.InRange(person.Facts.Count, 0, 4); // more does not fit on the back of it
        });
        Assert.Equal(Crew.All.Select(person => (person.Name, person.Role)), SearchTests.Facts(page)["Person"].Select(person => (SearchTests.Say(person, "name"), SearchTests.Say(person, "jobTitle"))));
        foreach (var (name, photo) in Crew.All.Where(person => person.Photo is not null).Select(person => (person.Name, person.Photo!)))
        {
            Assert.Matches($"<img [^>]*src=\"{photo}\"[^>]* alt=\"{name}\"", page.Html);
            Assert.Contains(SearchTests.Facts(page)["Person"], person => SearchTests.Say(person, "name") == name && SearchTests.Say(person, "image").EndsWith(photo));
            var picture = await visitor.OpenAsync(photo);
            Assert.Equal(HttpStatusCode.OK, picture.Status);
            Assert.InRange(picture.Response.Content.Headers.ContentLength ?? 0, 1, 400_000); // straight from a phone, it would make the page slow
        }
    }

    [Fact]
    public async Task Leaves_the_story_to_a_page_of_its_own()
    {
        using var visitor = site.NewVisitor();
        var home = await visitor.OpenAsync("/");
        Assert.Contains("<a class=\"button quiet\" href=\"/about/our-story\">Our Story</a>", home.Html);
        Assert.Contains("<a href=\"/about\">Our Team</a>", home.Html);
        var story = await visitor.OpenAsync("/about/our-story");
        Assert.All(["Our Story", "Our mission", "Our vision", "Our values", "What makes GROWND different?"], headline => Assert.Contains($">{headline}</h2>", story.Html));

        // The old address of the team.
        Assert.Equal("/about", (await visitor.OpenAsync("/team")).Path);
        Assert.DoesNotContain("/team", (await visitor.OpenAsync("/sitemap.xml")).Html);
    }
}

/// <summary>A website that knows more about one of its people than about the other. All of it is made up for these tests.</summary>
public class SiteWithPhotos : PreviewSite
{
    protected override void Change(IServiceCollection services) => services.AddSingleton<IReadOnlyList<TeamMember>>(
    [
        new() { Name = "Alex Example", Role = "Tester", Photo = "/img/events.webp", Words = ["A few words about me.", "And a few more."], Facts = [("Favourite experiment", "A made-up volcano")] },
        new() { Name = "Sam", Role = "Taster" },
    ]);
}

/// <summary>What changes once GROWND has filled in someone's line.</summary>
public class TeamPhotoTests(SiteWithPhotos site) : IClassFixture<SiteWithPhotos>
{
    [Fact]
    public async Task Shows_a_photo_words_and_facts_as_soon_as_there_are_some()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/about");
        var people = Regex.Matches(page.Html, "<div class=\"hello\">.+?(?=<div class=\"hello\">|</main>)", RegexOptions.Singleline).Select(person => page with { Html = person.Value }).ToList();
        Assert.Equal(2, people.Count);

        Assert.Matches("<img [^>]*src=\"/img/events.webp\"[^>]* alt=\"Alex Example\"", people[0].Html);
        Assert.Contains("Hello, I’m Alex Alex Example, Tester at GROWND A few words about me. And a few more. ", people[0].Text);
        Assert.Contains(" Favourite experiment A made-up volcano ", people[0].Text);
        Assert.DoesNotContain("Where curiosity grows.", people[0].Text);

        // Until then a little astronaut stands in for the photo, and the logo's line for the facts.
        Assert.Matches("<img [^>]*src=\"/img/team/maker.webp\"[^>]* alt=\"A small astronaut ", people[1].Html);
        Assert.Contains("Hello, I’m Sam Taster at GROWND ", people[1].Text);
        Assert.Contains(" Where curiosity grows. ", people[1].Text);

        Assert.Equal([("Alex Example", "A few words about me. And a few more."), ("Sam", null)],
            SearchTests.Facts(page)["Person"].Select(person => (SearchTests.Say(person, "name"), person.TryGetProperty("description", out var words) ? words.GetString() : null)));
    }
}
