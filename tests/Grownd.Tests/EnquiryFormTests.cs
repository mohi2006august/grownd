using System.Net;
using Grownd.Web.Modules.Enquiries;
using Xunit;

namespace Grownd.Tests;

/// <summary>The form that every visitor can use.</summary>
public class EnquiryFormTests(TestSite site) : IClassFixture<TestSite>
{
    [Fact]
    public async Task Saves_every_answer_once_even_when_it_is_sent_twice()
    {
        using var visitor = site.NewVisitor();
        var answers = TestSite.Answers(("Name", "  Zoë   O’Neil "), ("Message", "First line\r\nSecond line 🎈"));
        var before = await site.CountEnquiriesAsync();

        var first = await visitor.SendAsync("/enquire", "/enquire", answers);
        var second = await visitor.SendAsync("/enquire", "/enquire", answers);

        Assert.Contains($"Your reference is {first.Reference}", first.Text);
        Assert.Equal(first.Reference, second.Reference);
        Assert.Equal(before + 1, await site.CountEnquiriesAsync());

        var saved = await site.FindAsync(first.Reference!);
        Assert.NotNull(saved);
        Assert.Equal(("Zoë O’Neil", "robin@visitor.example", "020 7946 0123"), (saved.Name, saved.Email, saved.Phone));
        Assert.Equal(("birthday-parties", "6 to 8", 15, "March", "SE15"), (saved.Experience, saved.Ages, saved.GroupSize!.Value, saved.When, saved.Area));
        Assert.Equal("First line\nSecond line 🎈", saved.Message);
        Assert.Equal(EnquiryStatus.New, saved.Status);
        Assert.Null(saved.DeleteOn);
    }

    [Fact]
    public async Task Says_what_is_missing_and_keeps_the_rest()
    {
        using var visitor = site.NewVisitor();
        var before = await site.CountEnquiriesAsync();

        var page = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Name", ""), ("Email", "robin"), ("Message", "Keep these words")));

        Assert.Equal("/enquire", page.Path);
        Assert.Contains("Enter your name", page.Text);
        Assert.Contains("Enter an email address in the correct format", page.Text);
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
        Assert.Contains("press “Send enquiry” once more", page.Text);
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
