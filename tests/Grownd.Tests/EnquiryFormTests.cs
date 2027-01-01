using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Enquiries;
using Xunit;

namespace Grownd.Tests;

/// <summary>The two forms that every visitor can use: one for parents, one for schools.</summary>
public class EnquiryFormTests(TestSite site) : IClassFixture<TestSite>
{
    [Fact]
    public async Task Saves_every_answer_once_even_when_it_is_sent_twice()
    {
        using var visitor = site.NewVisitor();
        var answers = TestSite.Answers(("Name", "  Zoë   O’Neil "), ("Phone", "+44 (0)20 79460123"), ("Message", "First line\r\nSecond line 🎈"));
        var before = await site.CountEnquiriesAsync();

        var first = await visitor.SendAsync("/enquire", "/enquire", answers);
        var second = await visitor.SendAsync("/enquire", "/enquire", answers);

        Assert.Contains($"Your reference is {first.Reference}", first.Text);
        Assert.Equal(first.Reference, second.Reference);
        Assert.Equal(before + 1, await site.CountEnquiriesAsync());

        var saved = await site.FindAsync(first.Reference!);
        Assert.NotNull(saved);
        Assert.Equal(("Zoë O’Neil", "robin@visitor.example", "020 7946 0123"), (saved.Name, saved.Email, saved.Phone));
        Assert.Equal(("stem-workshops", "6 to 8", 15, "March", "SE15"), (saved.Experience, saved.Ages, saved.GroupSize!.Value, saved.When, saved.Area));
        Assert.Equal("First line\nSecond line 🎈", saved.Message);
        Assert.Equal(EnquiryStatus.New, saved.Status);
        Assert.Null(saved.DeleteOn);
    }

    [Fact]
    public async Task Saves_an_enquiry_from_a_school_and_tells_the_team_which_one()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();

        var page = await visitor.SendAsync("/enquire/schools", "/enquire/schools", TestSite.SchoolAnswers());

        Assert.StartsWith("/enquire/schools/thank-you", page.Path);
        var saved = await site.FindAsync(page.Reference!);
        Assert.Equal(("schools", "Pat Teacher", "Riverside School", 60, "Spring term"), (saved!.Experience, saved.Name, saved.Organisation, saved.GroupSize!.Value, saved.When));
        await site.SendDueAlertsAsync();
        Assert.Contains("School or organisation: Riverside School", site.Mailbox.Received.Single(e => e.To == admin.Email && e.Subject.Contains(page.Reference!)).Text);
    }

    [Fact]
    public async Task Takes_questions_about_a_club_from_parents_and_from_schools()
    {
        using var admin = await site.SignInAsync(await site.AddAdminAsync());
        foreach (var reference in new[] { await site.SendEnquiryAsync(("Experience", "after-school-clubs")), await site.SendSchoolEnquiryAsync(("Experience", "after-school-clubs")) })
        {
            Assert.Equal("after-school-clubs", (await site.FindAsync(reference))!.Experience);
            Assert.Contains("After-School STEM Clubs", (await admin.OpenAsync($"/admin/enquiries/{reference}")).Text);
        }
    }

    [Theory]
    [InlineData("/enquire", "Enter your name", "Enter your email address", "Enter a contact number", "Choose a type of experience", "Enter an age range, like 6 to 8", "Enter a location or a postcode")]
    [InlineData("/enquire/schools", "Enter your name", "Enter the name of your school or organisation", "Enter your email address", "Enter a contact number", "Choose a type of partnership")]
    public async Task Asks_for_what_the_team_needs_and_leaves_the_rest_open(string form, params string[] needed)
    {
        using var visitor = site.NewVisitor();
        var page = await visitor.SendAsync(form, form);
        Assert.Equal(needed, Regex.Matches(page.Html, "<li>\\s*<a href=\"#\\w+\">(.+?)</a>").Select(match => WebUtility.HtmlDecode(match.Groups[1].Value)));
    }

    [Fact]
    public async Task Takes_an_enquiry_without_the_optional_answers()
    {
        var reference = await site.SendEnquiryAsync(("GroupSize", ""), ("When", ""), ("Message", ""));

        var saved = await site.FindAsync(reference);
        Assert.Equal((null, null, ""), (saved!.GroupSize, saved.When, saved.Message));
        using var admin = await site.SignInAsync(await site.AddAdminAsync());
        Assert.Contains("They left the message empty.", (await admin.OpenAsync($"/admin/enquiries/{reference}")).Text);
    }

    [Fact]
    public async Task Takes_no_answer_to_a_question_that_the_form_does_not_ask()
    {
        var parent = await site.FindAsync(await site.SendEnquiryAsync(("Organisation", "Riverside School"), ("Status", "Completed"), ("DeleteOn", "2027-01-01"), ("Message", "From a parent")));
        Assert.Equal((null, EnquiryStatus.New, null), (parent!.Organisation, parent.Status, parent.DeleteOn));

        var school = await site.FindAsync(await site.SendSchoolEnquiryAsync(("Ages", "6 to 8"), ("Area", "SE15"), ("Message", "From a school")));
        Assert.Equal((null, null), (school!.Ages, school.Area));
    }

    [Fact]
    public async Task Refuses_a_choice_that_the_form_does_not_offer()
    {
        using var visitor = site.NewVisitor();
        Assert.Contains("Choose a type of experience", (await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Experience", "schools")))).Text);
        Assert.Contains("Choose a type of partnership", (await visitor.SendAsync("/enquire/schools", "/enquire/schools", TestSite.SchoolAnswers(("Experience", "moon-trip")))).Text);
    }

    [Fact]
    public async Task Saves_a_form_once_however_often_it_arrives()
    {
        await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        var form = (await visitor.OpenAsync("/enquire")).FillIn(TestSite.Answers(("Message", "Pressed many times")));
        var before = await site.CountEnquiriesAsync();

        var atOnce = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => visitor.PostAsync("/enquire", form)));
        site.Clock.MoveOn(TimeSpan.FromHours(2));
        var muchLater = await visitor.PostAsync("/enquire", form);

        Assert.NotNull(muchLater.Reference);
        Assert.All(atOnce, page => Assert.Equal(muchLater.Reference, page.Reference));
        Assert.Equal(before + 1, await site.CountEnquiriesAsync());
        Assert.DoesNotContain("Pressed many times", site.Log.Text); // the database refused some of them, and the log says so without the words
    }

    [Fact]
    public async Task Saves_a_second_enquiry_when_someone_goes_back_and_changes_an_answer()
    {
        using var visitor = site.NewVisitor();
        var form = (await visitor.OpenAsync("/enquire")).FillIn(TestSite.Answers(("Message", "For Saturday")));
        var changed = form.Select(answer => answer.Value == "For Saturday" ? (answer.Name, "For Sunday") : answer).ToArray();

        var first = await visitor.PostAsync("/enquire", form);
        var second = await visitor.PostAsync("/enquire", changed);
        var secondAgain = await visitor.PostAsync("/enquire", changed);

        Assert.Equal("For Saturday", (await site.FindAsync(first.Reference!))!.Message);
        Assert.Equal("For Sunday", (await site.FindAsync(second.Reference!))!.Message);
        Assert.Equal(second.Reference, secondAgain.Reference);
    }

    [Fact]
    public async Task Says_what_is_missing_and_keeps_the_rest()
    {
        using var visitor = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();

        var page = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Name", ""), ("Email", "robin"), ("Message", "Keep these words")));

        Assert.Equal("/enquire", page.Path);
        Assert.Contains("Enter your name", page.Text);
        Assert.Contains("Check your email address for typing mistakes", page.Text);
        Assert.Contains("Keep these words", page.Text);
        Assert.Equal(before, await site.CountEnquiriesAsync());
    }

    [Fact]
    public async Task Accepts_every_character_that_fits_in_the_message_box()
    {
        // Browsers count a line break as one character but send two.
        var message = string.Join("\r\n", Enumerable.Repeat(new string('a', 99), 20));

        var saved = await site.FindAsync(await site.SendEnquiryAsync(("Message", message)));

        Assert.Equal(message.Replace("\r\n", "\n"), saved!.Message);
    }

    [Fact]
    public async Task Gives_the_words_back_when_the_page_was_open_for_too_long()
    {
        using var visitor = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();

        var page = await visitor.PostAsync("/enquire", TestSite.Answers(("Message", "Written yesterday")));

        Assert.Equal(HttpStatusCode.BadRequest, page.Status);
        Assert.Contains("Please send it once more", page.Text);
        Assert.Contains("Written yesterday", page.Text);
        Assert.Equal(before, await site.CountEnquiriesAsync());
    }

    [Fact]
    public async Task Drops_automated_spam_without_saying_so()
    {
        using var program = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();

        var page = await program.SendAsync("/enquire", "/enquire", TestSite.Answers(("Website", "https://spam.example")));

        Assert.Equal("/enquire/thank-you", page.Path);
        Assert.Equal(before, await site.CountEnquiriesAsync());
    }

    [Theory]
    [InlineData("/enquire", "Name", "12345", "Enter your name, without numbers or an email address")]
    [InlineData("/enquire", "Name", "robin@visitor.example", "Enter your name, without numbers or an email address")]
    [InlineData("/enquire", "Phone", "07700 90012", "Enter a phone number that we can call")]
    [InlineData("/enquire/schools", "Phone", "01234 567890", "Enter a phone number that we can call")]
    [InlineData("/enquire", "Email", "robin@gmial.com", "Check your email address for typing mistakes")]
    [InlineData("/enquire/schools", "Email", "pat@school.con", "Check your email address for typing mistakes")]
    [InlineData("/enquire", "Area", "12345", "Enter a location or a postcode, like Hackney or SE15")]
    [InlineData("/enquire/schools", "Organisation", "???", "Enter the name of your school or organisation")]
    [InlineData("/enquire", "GroupSize", "0", "Enter a number in digits, like 15")]
    public async Task Refuses_an_answer_that_cannot_be_right(string form, string question, string answer, string why)
    {
        using var visitor = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();

        var page = await visitor.SendAsync(form, form, form == "/enquire" ? TestSite.Answers((question, answer)) : TestSite.SchoolAnswers((question, answer)));

        Assert.Contains($"<a href=\"#{question}\">", page.Html);
        Assert.Contains(why, page.Text);
        Assert.Contains($"value=\"{answer}\"", page.Html); // to put right, not to type again
        Assert.Equal(before, await site.CountEnquiriesAsync());
    }

    [Theory]
    [InlineData("Seconds", "")]  // no script
    [InlineData("Seconds", "1")] // too fast for a person
    [InlineData("Message", "Cheap visitors for your website: https://spam.example")]
    [InlineData("When", "WWW.spam.example")]
    public async Task Asks_a_question_when_something_looks_automated(string field, string value)
    {
        using var visitor = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();
        (string, string)[] Answers(params (string, string)[] more) => TestSite.Answers([("Ages", $"Asked about {field} {value.Length}"), (field, value), .. more]);

        var asked = await visitor.SendAsync("/enquire", "/enquire", Answers());
        Assert.Contains("please answer: what is two plus three?", asked.Text);
        Assert.Contains("Robin Example", asked.Html);
        Assert.DoesNotContain("<noscript>", asked.Html.Split("data-enquiry")[1]); // the question is there once
        var wrong = await visitor.PostAsync("/enquire", asked.FillIn(Answers(("Sum", "6"))));
        Assert.Contains("please answer: what is two plus three?", wrong.Text);
        Assert.Equal(before, await site.CountEnquiriesAsync());

        var sent = await visitor.PostAsync("/enquire", wrong.FillIn(Answers(("Sum", " Five "))));
        Assert.NotNull(sent.Reference);
        Assert.Equal(before + 1, await site.CountEnquiriesAsync());
    }

    [Fact]
    public async Task Shows_the_question_at_once_to_people_without_scripts_and_to_nobody_else()
    {
        using var visitor = site.NewVisitor();
        foreach (var path in new[] { "/enquire", "/enquire/schools", "/experiences/stem-workshops" })
        {
            var form = (await visitor.OpenAsync(path)).Html.Split("data-enquiry")[1];
            Assert.Matches("(?s)<noscript>.*What is two plus three\\?.*</noscript>", form);
            Assert.DoesNotContain("What is two plus three", Regex.Replace(form, "(?s)<noscript>.*?</noscript>", ""));
        }
    }

    [Fact]
    public async Task Turns_away_a_form_that_is_far_too_big_or_broken()
    {
        using var program = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();
        var problems = site.Log.Text.Split("failed.").Length;

        var tooBig = await program.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", new string('a', 200_000))));
        var tooMany = await program.SendAsync("/enquire/schools", "/enquire/schools", [.. Enumerable.Range(0, 5000).Select(i => ($"f{i}", ""))]);

        Assert.All([tooBig, tooMany], page =>
        {
            Assert.Equal(HttpStatusCode.BadRequest, page.Status);
            Assert.Contains("</html>", page.Html);
        });
        Assert.Equal(before, await site.CountEnquiriesAsync());
        Assert.Equal(problems, site.Log.Text.Split("failed.").Length); // so nobody can fill the log this way
    }

    [Fact]
    public async Task Slows_down_a_connection_that_sends_a_lot()
    {
        using var visitor = site.NewVisitor();
        for (var i = 1; i <= 10; i++)
            Assert.NotNull((await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", $"Enquiry {i}")))).Reference);

        var page = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", "Number eleven")));

        Assert.Equal(HttpStatusCode.TooManyRequests, page.Status);
        Assert.Contains("You can also reach us on 020 7946 0000 or hello@grownd.test", page.Text);
        Assert.Contains("Number eleven", page.Text);
        await site.SendEnquiryAsync(("Message", "Someone else can still write"));
    }
}
