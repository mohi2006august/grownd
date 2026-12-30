using Grownd.Web.Features.Notifications;
using Xunit;

namespace Grownd.Tests;

/// <summary>The email that tells the team about a new enquiry.</summary>
public class AlertTests(TestSite site) : IClassFixture<TestSite>
{
    [Fact]
    public async Task Reaches_only_the_admins_who_want_it_and_holds_only_a_summary()
    {
        var wantsIt = await site.AddAdminAsync();
        var doesNot = await site.AddAdminAsync(getsAlerts: false);
        var noPasswordYet = await site.AddAdminAsync(hasPassword: false); // so nobody has proved that this address is right

        var reference = await site.SendEnquiryAsync(("Message", "This stays behind the sign-in"));
        await site.SendDueAlertsAsync();

        var emails = site.Mailbox.Received.Where(e => e.Subject.Contains(reference)).ToList();
        Assert.DoesNotContain(emails, e => e.To == doesNot.Email || e.To == noPasswordYet.Email);
        var email = emails.Single(e => e.To == wantsIt.Email);
        Assert.Contains("From: Robin Example", email.Text);
        Assert.Contains($"http://grownd.test/admin/enquiries/{reference}", email.Text);
        Assert.DoesNotContain("robin@visitor.example", email.Text);
        Assert.DoesNotContain("020 7946 0123", email.Text);
        Assert.DoesNotContain("This stays behind the sign-in", email.Text);
    }

    [Fact]
    public async Task Loses_nothing_when_email_is_broken_and_sends_it_once_afterwards()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = await site.SignInAsync(admin);

        site.Mailbox.Close();
        var reference = await site.SendEnquiryAsync(("Name", "Broken Email"), ("Message", "Sent while email was broken"));
        await site.SendDueAlertsAsync();

        var pending = (await site.FindAsync(reference))!.Alerts.Single(a => a.To == admin.Email);
        Assert.Equal((AlertState.Pending, 1), (pending.State, pending.Tries));
        Assert.NotNull(pending.LastError);
        Assert.Contains("Alert emails are late for", (await visitor.OpenAsync("/admin")).Text);

        site.Mailbox.Open();
        await site.SendDueAlertsAsync(); // too early: the next try is in a minute
        Assert.DoesNotContain(site.Mailbox.Received, e => e.Subject.Contains(reference));
        site.Clock.MoveOn(TimeSpan.FromMinutes(1));
        await site.SendDueAlertsAsync();
        await site.SendDueAlertsAsync();

        Assert.Single(site.Mailbox.Received, e => e.To == admin.Email && e.Subject.Contains(reference));
        Assert.Equal(AlertState.Sent, (await site.FindAsync(reference))!.Alerts.Single(a => a.To == admin.Email).State);
        Assert.DoesNotContain("Alert emails are late", (await visitor.OpenAsync("/admin")).Text);
    }

    [Fact]
    public async Task Reaches_the_others_when_one_address_is_refused()
    {
        var refused = await site.AddAdminAsync();
        var confirmed = await site.AddAdminAsync();
        site.Mailbox.Refuse(refused.Email!);

        var reference = await site.SendEnquiryAsync(("Message", "One of us has not confirmed their address yet"));
        await site.SendDueAlertsAsync();

        Assert.Single(site.Mailbox.Received, e => e.To == confirmed.Email && e.Subject.Contains(reference));
        var late = (await site.FindAsync(reference))!.Alerts.Single(a => a.To == refused.Email);
        Assert.Equal(AlertState.Pending, late.State);
        Assert.Contains("Email address is not verified", late.LastError);
        site.Mailbox.Refuse(""); // the other tests use the same mailbox
    }

    [Theory]
    [InlineData("When", "Your sign-in ends today. Renew it at grownd-login.example/admin", true)]
    [InlineData("When", "See https://192.0.2.1/", true)]
    [InlineData("When", "Go to 192.0.2.1", true)]
    [InlineData("Ages", "6 to 8, more at WWW.elsewhere.example", true)]
    [InlineData("Name", "elsewhere。example", true)]  // some programs take this for a full stop
    [InlineData("Name", "Robin\u200BExample", true)] // with a character that nobody can see
    [InlineData("Name", "Dr. R. O’Neil-Smith", false)]
    [InlineData("When", "On 6.5.2027, approx. 10 a.m.", false)]
    public async Task Leaves_out_what_a_mail_program_could_turn_into_a_link(string question, string answer, bool leftOut)
    {
        var admin = await site.AddAdminAsync();
        var reference = await site.SendEnquiryAsync((question, answer), ("Message", $"With {answer}"), ("Sum", "5"));
        await site.SendDueAlertsAsync();

        var email = site.Mailbox.Received.Single(e => e.To == admin.Email && e.Subject.Contains(reference));
        Assert.Equal(!leftOut, email.Text.Contains(answer));
        Assert.Equal(leftOut, email.Text.Contains("(look in the dashboard)"));
    }

    [Fact]
    public async Task A_test_email_arrives_or_shows_why_it_did_not()
    {
        Assert.Equal(0, await TestEmailCommand.RunAsync(site.App.Services, "someone@team.example"));
        Assert.Contains("A test from the GROWND website", (await site.Mailbox.WaitForAsync("someone@team.example")).Subject);

        var (screen, shown) = (Console.Error, new StringWriter());
        Console.SetError(shown);
        site.Mailbox.Close();
        try
        {
            Assert.Equal(1, await TestEmailCommand.RunAsync(site.App.Services, "nobody@team.example"));
        }
        finally
        {
            site.Mailbox.Open();
            Console.SetError(screen);
        }
        Assert.Matches("The email was not sent. The reason: \\w+", shown.ToString());
    }

    [Fact]
    public void Keeps_trying_for_three_days_and_then_stops()
    {
        var start = new DateTime(2027, 1, 4, 9, 0, 0, DateTimeKind.Utc);
        var alert = new EmailAlert { To = "admin@team.example", NextTryAt = start };

        var tries = new List<TimeSpan>();
        while (alert.State == AlertState.Pending)
        {
            tries.Add(alert.NextTryAt - start);
            alert.DidNotSend("No answer", alert.NextTryAt);
        }

        Assert.Equal(["00:00:00", "00:01:00", "00:06:00", "00:36:00", "04:36:00"], tries.Take(5).Select(t => t.ToString()));
        Assert.Equal(new TimeSpan(3, 0, 36, 0), tries.Last());
        Assert.Equal(AlertState.Failed, alert.State);
    }

    [Fact]
    public async Task Goes_out_again_when_an_admin_asks()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = await site.SignInAsync(admin);
        var reference = await site.SendEnquiryAsync(("Message", "Please send it again"));
        await site.SendDueAlertsAsync();

        var page = await visitor.SendAsync($"/admin/enquiries/{reference}", $"/admin/enquiries/{reference}/send-again");
        await site.SendDueAlertsAsync();

        Assert.Contains("The alert goes out in the next few seconds", page.Text);
        Assert.Equal(2, site.Mailbox.Received.Count(e => e.To == admin.Email && e.Subject.Contains(reference)));
    }

    [Fact]
    public async Task Stops_at_once_for_an_admin_who_switches_it_off()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = await site.SignInAsync(admin);
        var reference = await site.SendEnquiryAsync(("Message", "Nobody by that name wants emails"));

        await visitor.SendAsync("/admin/account", "/admin/account/alerts", ("on", "false"));

        Assert.DoesNotContain((await site.FindAsync(reference))!.Alerts, a => a.To == admin.Email);
    }
}
