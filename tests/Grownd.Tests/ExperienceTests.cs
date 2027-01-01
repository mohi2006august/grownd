using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Experiences;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Grownd.Tests;

/// <summary>What GROWND offers. The founders' rule: nothing that is still being planned is on the website.</summary>
public class ExperienceTests(PreviewSite site) : IClassFixture<PreviewSite>
{
    public static TheoryData<string> Slugs => [.. ExperienceCatalogue.All.Select(e => e.Slug)];

    [Theory, MemberData(nameof(Slugs))]
    public async Task Has_a_card_on_two_pages_and_a_page_of_its_own(string slug)
    {
        var experience = ExperienceCatalogue.Find(slug)!;
        using var visitor = site.NewVisitor();
        var (home, overview, own) = (await visitor.OpenAsync("/"), await visitor.OpenAsync("/experiences"), await visitor.OpenAsync($"/experiences/{slug}"));

        Assert.All([home, overview], page => Assert.Contains($"{experience.Name} {experience.Summary} {experience.Link}", page.Text));
        Assert.Contains($"<h1>{experience.Name}</h1>", own.Html);
        Assert.Contains("href=\"#enquire\"", own.Html);
    }

    [Theory]
    [InlineData("stem-workshops", "Not your usual science lesson!", "Services", "true")]
    [InlineData("after-school-clubs", "Big ideas. Little scientists. Endless possibilities.", "Services", "true")]
    [InlineData("science-events", "What are you planning?", "Services", "true")]
    [InlineData("schools", "Science your students can take part in", "Schools", "page")]
    public async Task Has_words_of_its_own_and_one_mark_in_the_menu(string slug, string words, string entry, string mark)
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync($"/experiences/{slug}");
        Assert.Contains(words, page.Text);
        var menu = Regex.Match(page.Html, "<nav.*?</nav>", RegexOptions.Singleline).Value;
        Assert.Equal([(entry, mark)], Regex.Matches(menu, "aria-current=\"(\\w+)\">([^<]+)<").Select(match => (match.Groups[2].Value, match.Groups[1].Value)));
    }

    [Fact]
    public async Task Says_nothing_about_plans()
    {
        using var visitor = site.NewVisitor();
        foreach (var path in PublicPages.In(site))
            Assert.DoesNotMatch("(?i)coming soon|to be confirmed|will be confirmed|for the future|\\(planned\\)|we’re planning|not available yet|can’t be booked", (await visitor.OpenAsync(path)).Text);
    }

    [Theory, MemberData(nameof(Slugs))]
    public async Task Ends_with_a_form_that_already_knows_what_it_is_about(string slug)
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync($"/experiences/{slug}");
        Assert.Contains($"action=\"{(slug is "schools" or "after-school-clubs" ? "/enquire/schools" : "/enquire")}\"", page.Html);
        Assert.Equal(slug, Chosen(page));
    }

    /// <summary>What the form on a page is about before anyone has chosen something.</summary>
    private static string Chosen(Page page) => Regex.Match(page.Html, "name=\"Experience\" value=\"([a-z-]+)\"[^>]* checked").Groups[1].Value;

    /// <summary>The headings in a list whose entries each have a picture.</summary>
    private static List<string> InPictures(Page page, string list) => [.. Regex.Matches(Regex.Match(page.Html, $"<[ou]l class=\"{list}\">(.*?)</[ou]l>", RegexOptions.Singleline).Value,
        "<li[^>]*><img [^>]*alt=\"[^\"]+\"[^>]*><div><h3>([^<]+)</h3><p>[^<]+</p></div></li>").Select(entry => WebUtility.HtmlDecode(entry.Groups[1].Value))];

    [Fact]
    public async Task Shows_the_eight_workshop_adventures()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/experiences/stem-workshops");
        Assert.Equal(["Operation: Human Body", "Mad Chemists", "Mission: Space", "Jurassic Explorers", "The Great Science Mystery", "Earth Explorers", "Inventors’ Workshop", "The Science of Ice"],
            InPictures(page, "adventures"));
        Assert.Matches("How our workshops work Each workshop focuses on a particular theme\\..* Let’s make it happen!", page.Text);
    }

    [Fact]
    public async Task Says_how_the_clubs_work_in_four_steps()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/experiences/after-school-clubs");
        Assert.Equal(["School Partnerships", "Termly Enrolment", "Weekly Adventures", "Learn, Create & Discover"], InPictures(page, "plates"));
        Assert.Contains("What children get to experience", page.Text);
    }

    [Theory]
    [InlineData("after-school-clubs", "How often Every week, for a whole term Where At a partner primary school What it’s about Different STEM topics How to join Parents enrol term by term")]
    [InlineData("stem-workshops", "How often Once, as a single adventure Where At your school, community group or event What it’s about One exciting theme How to join Pick a theme and get in touch")]
    public async Task Explains_the_difference_between_a_club_and_a_workshop_on_the_pages_of_both(string slug, string facts)
    {
        using var visitor = site.NewVisitor();
        Assert.All([await visitor.OpenAsync("/experiences/after-school-clubs"), await visitor.OpenAsync("/experiences/stem-workshops")],
            page => Assert.Contains($"{ExperienceCatalogue.Find(slug)!.Name} {facts}", page.Text));
    }

    [Fact]
    public async Task Tells_headteachers_who_does_what_in_a_partnership()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/experiences/schools");
        Assert.Matches("Partner with GROWND For headteachers and school administrators.* Your school Provides the venue.* GROWND Delivers and manages the programme.* Parents Enrol their children", page.Text);
    }

    [Theory]
    [InlineData("/experiences/schools", "Partner with us", "/enquire/schools?about=after-school-clubs")]
    [InlineData("/experiences/after-school-clubs", "Enquire as a parent", "/enquire?about=after-school-clubs")]
    public async Task Leads_to_a_form_that_has_the_clubs_already_chosen(string from, string button, string form)
    {
        using var visitor = site.NewVisitor();
        Assert.Contains($"href=\"{form}\">{button}</a>", (await visitor.OpenAsync(from)).Html);
        Assert.Equal("after-school-clubs", Chosen(await visitor.OpenAsync(form)));
    }

    [Fact]
    public async Task Names_no_price_and_no_hire_fee()
    {
        using var visitor = site.NewVisitor();
        foreach (var path in PublicPages.In(site))
            Assert.DoesNotMatch("(?i)[£$€]|\\bGBP\\b|\\bper (child|pupil|session|term|person)\\b|\\bhire\\b", (await visitor.OpenAsync(path)).Text);
    }

    [Fact]
    public async Task Offers_no_search_while_there_are_no_activities()
    {
        using var visitor = site.NewVisitor();
        Assert.DoesNotContain("Find an Experience", (await visitor.OpenAsync("/experiences")).Text);
    }
}

/// <summary>A website with two activities, both made up for these tests.</summary>
public class SiteWithActivities : PreviewSite
{
    protected override void Change(IServiceCollection services) => services.AddSingleton<IReadOnlyList<Activity>>(
    [
        new()
        {
            Slug = "volcano-lab", Name = "Volcano lab", Experience = "stem-workshops", Category = "Chemistry", FromAge = 5, ToAge = 8, Duration = "45 minutes", Location = "Northtown",
            Summary = "Build a volcano and set it off.", Text = "A longer description.", Photo = "/img/events.webp", PhotoAlt = "A foaming flask",
        },
        new()
        {
            Slug = "satellite-day", Name = "Satellite day", Experience = "schools", Category = "Space", FromAge = 8, ToAge = 11, Duration = "One day", Location = "Southtown",
            Summary = "Design a satellite as a class.", Text = "A longer description.", Photo = "/img/drift.webp", PhotoAlt = "A planet",
        },
    ]);
}

/// <summary>"Find an Experience", which waits for the first activity that GROWND confirms.</summary>
public class ActivityTests(SiteWithActivities site) : IClassFixture<SiteWithActivities>
{
    [Theory]
    [InlineData("", "Volcano lab", "Satellite day")]
    [InlineData("?type=&category=&age=&location=", "Volcano lab", "Satellite day")]
    [InlineData("?age=8", "Volcano lab", "Satellite day")]
    [InlineData("?age=5", "Volcano lab")]
    [InlineData("?type=schools", "Satellite day")]
    [InlineData("?category=Space&location=Southtown", "Satellite day")]
    [InlineData("?category=Space&location=Northtown")]
    public async Task Shows_the_activities_that_fit(string filter, params string[] fitting)
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync($"/experiences{filter}");
        Assert.Equal(fitting, new[] { "Volcano lab", "Satellite day" }.Where(page.Text.Contains));
        Assert.Contains(fitting.Length switch { 0 => "Nothing fits all of that yet", 1 => " 1 experience ", _ => " 2 experiences " }, page.Text);
    }

    [Fact]
    public async Task Gives_each_activity_a_page_with_its_facts_and_a_form()
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.OpenAsync("/activities/satellite-day");
        Assert.Contains("Ages 8 to 11 Space One day Southtown", page.Text);
        Assert.Contains("action=\"/enquire/schools\"", page.Html);
        Assert.Contains("I’d like to ask about “Satellite day”.", page.Text);
        Assert.Contains("/activities/satellite-day</loc>", (await visitor.OpenAsync("/sitemap.xml")).Html);
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.OpenAsync("/activities/moon-trip")).Status);
    }
}
