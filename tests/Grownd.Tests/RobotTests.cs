using System.Net;
using Microsoft.AspNetCore.Http;
using Grownd.Web;
using Xunit;

namespace Grownd.Tests;

/// <summary>The website with room for very few enquiries, so that a flood takes only a handful.</summary>
public class SmallSite : TestSite
{
    protected override string[] Limits => ["--Enquiries:BusyHour=2", "--Enquiries:MostPerConnection=3", "--Enquiries:MostPerDay=5", "--Email:AlertsPerDay=4"];
}

/// <summary>What happens when many robots at once find the form. Every test starts on a new day.</summary>
public class RobotTests(SmallSite site) : IClassFixture<SmallSite>
{
    private const string Question = "what is two plus three?";

    [Fact]
    public async Task Asks_everyone_the_question_in_a_busy_hour()
    {
        site.Clock.MoveOn(TimeSpan.FromDays(2));
        await site.SendEnquiryAsync(("Message", "One"));
        await site.SendEnquiryAsync(("Message", "Two"));

        using var visitor = site.NewVisitor();
        var asked = await visitor.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", "Three")));
        Assert.Contains(Question, asked.Text);
        Assert.Contains("Three", asked.Text);
        Assert.NotNull((await visitor.PostAsync("/enquire", asked.FillIn(TestSite.Answers(("Message", "Three"), ("Sum", "5"))))).Reference);

        site.Clock.MoveOn(TimeSpan.FromHours(1));
        await site.SendEnquiryAsync(("Message", "An hour later nobody is asked"));
    }

    [Fact]
    public async Task Takes_only_so_many_in_a_day_and_says_so()
    {
        site.Clock.MoveOn(TimeSpan.FromDays(2));
        for (var i = 1; i <= 5; i++)
            await site.SendEnquiryAsync(("Message", $"Number {i}"), ("Sum", "5"));
        var before = await site.CountEnquiriesAsync();

        foreach (var form in new[] { "/enquire", "/enquire/schools" })
        {
            using var visitor = site.NewVisitor();
            var page = await visitor.SendAsync(form, form, form == "/enquire" ? TestSite.Answers(("Message", "One too many"), ("Sum", "5")) : TestSite.SchoolAnswers(("Message", "One too many"), ("Sum", "5")));
            Assert.Equal(HttpStatusCode.ServiceUnavailable, page.Status);
            Assert.Contains("far more enquiries than usual today, so this one has not been sent. Please try again tomorrow. You can also reach us on 020 7946 0000 or hello@grownd.test", page.Text);
            Assert.Contains("One too many", page.Text);
        }

        Assert.Equal(before, await site.CountEnquiriesAsync());
        Assert.Single(site.Log.Text.Split('\n'), line => line.Contains("The website has taken 5 enquiries in 24 hours"));
        site.Clock.MoveOn(TimeSpan.FromDays(1));
        await site.SendEnquiryAsync(("Message", "The next day it is open again"));
    }

    [Fact]
    public async Task Goes_on_taking_enquiries_when_there_have_been_enough_emails_for_a_day()
    {
        site.Clock.MoveOn(TimeSpan.FromDays(2));
        var (first, second) = (await site.AddAdminAsync(), await site.AddAdminAsync());
        var references = new List<string>();
        for (var i = 1; i <= 3; i++, site.Clock.MoveOn(TimeSpan.FromMinutes(1)))
            references.Add(await site.SendEnquiryAsync(("Message", $"Number {i}"), ("Sum", "5")));
        await site.SendDueAlertsAsync();

        var emails = references.Select(reference => site.Mailbox.Received.Where(e => e.Subject.Contains(reference)).ToList()).ToList();
        Assert.Equal([2, 2, 0], emails.Select(e => e.Count)); // four in a day are allowed here
        Assert.All(emails[0], email => Assert.DoesNotContain("sends no emails about the next ones", email.Text));
        Assert.All(emails[1], email => Assert.Contains("for now the website sends no emails about the next ones. The dashboard has them all.", email.Text));

        site.Clock.MoveOn(TimeSpan.FromDays(1));
        var nextDay = await site.SendEnquiryAsync(("Message", "The next day there are emails again"));
        await site.SendDueAlertsAsync();
        Assert.Equal(new HashSet<string> { first.Email!, second.Email! }, site.Mailbox.Received.Where(e => e.Subject.Contains(nextDay)).Select(e => e.To).ToHashSet());
    }

    [Fact]
    public async Task Slows_down_a_connection_that_comes_back_all_day()
    {
        site.Clock.MoveOn(TimeSpan.FromDays(2));
        using var robot = site.NewVisitor();
        for (var i = 1; i <= 3; i++)
            Assert.NotNull((await robot.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", $"Number {i}"), ("Sum", "5")))).Reference);

        var page = await robot.SendAsync("/enquire", "/enquire", TestSite.Answers(("Message", "Number four"), ("Sum", "5")));

        Assert.Equal(HttpStatusCode.TooManyRequests, page.Status);
        Assert.Contains("a lot of enquiries from your connection today", page.Text);
        await site.SendEnquiryAsync(("Message", "Someone else can still write"), ("Sum", "5"));
    }

    [Theory]
    [InlineData("192.0.2.1", "192.0.2.1", false)]
    [InlineData("192.0.2.1", "::ffff:192.0.2.1", false)]
    [InlineData("192.0.2.1", "192.0.2.2", true)]
    [InlineData("2001:db8:1:1::1", "2001:db8:1:1:ffff::2", false)] // one home has very many of these
    [InlineData("2001:db8:1:1::1", "2001:db8:1:ffff::1", false)]   // and many homes have a whole range of them
    [InlineData("2001:db8:1:1::1", "2001:db8:2:1::1", true)]
    public void Counts_a_home_as_one_connection(string first, string second, bool separate)
    {
        using var limiter = new ConnectionLimiter();
        HttpContext From(string address) => new DefaultHttpContext { Connection = { RemoteIpAddress = IPAddress.Parse(address) } };

        Assert.True(limiter.Allows(From(first), "test", limit: 1));
        Assert.Equal(separate, limiter.Allows(From(second), "test", limit: 1));
    }
}
