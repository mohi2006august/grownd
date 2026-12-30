using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Data;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Grownd.Tests;

/// <summary>Signing in, passwords, and who is on the team.</summary>
public class AccountTests(TestSite site) : IClassFixture<TestSite>
{
    private const string NewPassword = "violet-harbour-tunnel";

    [Fact]
    public async Task Makes_whoever_guesses_wait_and_never_the_admin()
    {
        var admin = await site.AddAdminAsync();
        using var stranger = site.NewVisitor();
        for (var i = 0; i < 5; i++)
            await TryToSignInAsync(stranger, admin.Email!, $"wrong-guess-{i}");

        var stopped = await TryToSignInAsync(stranger, admin.Email!, TestSite.Password);
        Assert.Equal("/admin/sign-in", stopped.Path);
        Assert.Contains("or you have tried too often", stopped.Text);
        Assert.Single(site.Log.Text.Split('\n'), line => line.StartsWith($"Warning: Five tries to sign in with a wrong password, for {admin.Email} (from 198.51."));
        Assert.DoesNotContain("wrong-guess", site.Log.Text);

        using var theirOwnComputer = site.NewVisitor();
        Assert.Equal("/admin", (await TryToSignInAsync(theirOwnComputer, admin.Email!, TestSite.Password)).Path);
    }

    [Fact]
    public async Task Lets_someone_who_mistyped_five_times_back_in_with_a_new_password()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        for (var i = 0; i < 6; i++)
            await TryToSignInAsync(visitor, admin.Email!, "not-the-right-one");

        await visitor.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", admin.Email!));
        await ChooseAsync(visitor, LinkIn(await site.Mailbox.WaitForAsync(admin.Email!)), NewPassword);
        Assert.Equal("/admin", (await TryToSignInAsync(visitor, admin.Email!, NewPassword)).Path);
    }

    [Fact]
    public async Task Never_tells_a_stranger_which_addresses_are_real()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();

        var real = await TryToSignInAsync(visitor, admin.Email!, "not-the-right-one");
        var unknown = await TryToSignInAsync(visitor, "nobody@team.example", "not-the-right-one");
        Assert.Equal(real.Text, unknown.Text);

        var link = await visitor.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", admin.Email!));
        var noLink = await visitor.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", "nobody@team.example"));
        Assert.Equal(link.Text, noLink.Text);
    }

    [Fact]
    public async Task Takes_a_stranger_as_long_whatever_the_state_of_an_account()
    {
        var (healthy, paused, switchedOff, noPasswordYet) = (await site.AddAdminAsync(), await site.AddAdminAsync(), await site.AddAdminAsync(), await site.AddAdminAsync(hasPassword: false));
        await site.With<AppDbContext>(async db =>
        {
            await db.Users.Where(a => a.Id == paused.Id).ExecuteUpdateAsync(a => a.SetProperty(x => x.LockoutEnd, DateTimeOffset.UtcNow.AddMinutes(15)));
            await db.Users.Where(a => a.Id == switchedOff.Id).ExecuteUpdateAsync(a => a.SetProperty(x => x.IsActive, false));
        });

        using var stranger = site.NewVisitor();
        foreach (var email in new[] { "nobody@team.example", healthy.Email!, paused.Email!, switchedOff.Email!, noPasswordYet.Email! })
        {
            var before = site.Hasher.Count;
            await TryToSignInAsync(stranger, email, "not-the-right-one");
            Assert.Equal(1, site.Hasher.Count - before); // scrambling the password once is nearly all the time that an answer takes
        }
    }

    [Theory]
    [InlineData("/admin/account/password", "CurrentPassword")]
    [InlineData("/admin/account/new-phone", "Password")]
    [InlineData("/admin/team", "Password")]
    public async Task Stops_someone_who_guesses_on_a_computer_that_was_left_signed_in(string form, string field)
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        Task<Page> TryAsync(string password) => visitor.SendAsync("/admin/account", form, (field, password), ("NewPassword", NewPassword), ("NewPasswordAgain", NewPassword), ("Name", "New Person"), ("Email", $"{Guid.NewGuid():N}@team.example"));
        for (var i = 0; i < 10; i++)
            Assert.Equal(HttpStatusCode.OK, (await TryAsync("not-the-right-one")).Status);

        var stopped = await TryAsync(TestSite.Password);
        Assert.Equal(HttpStatusCode.TooManyRequests, stopped.Status);
        Assert.Contains("There have been too many tries.", stopped.Text);
    }

    [Fact]
    public async Task Emails_a_forgotten_password_link_three_times_an_hour_at_most()
    {
        var admin = await site.AddAdminAsync();
        for (var i = 0; i < 6; i++)
        {
            using var stranger = site.NewVisitor(); // each time from another connection
            Assert.Contains("a link is on its way", (await stranger.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", admin.Email!))).Text);
        }

        int Emails() => site.Mailbox.Received.Count(e => e.To == admin.Email);
        for (var i = 0; i < 100 && Emails() < 3; i++) // they are sent in the background
            await Task.Delay(50, TestContext.Current.CancellationToken);
        await Task.Delay(500, TestContext.Current.CancellationToken); // time for one too many to arrive
        Assert.Equal(3, Emails());
    }

    [Fact]
    public async Task Tries_again_when_the_email_with_the_link_could_not_be_sent()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        bool Failed(int times) => site.Log.Text.Contains($"The email “Choose your GROWND dashboard password” was not sent (try {times} of 5)");
        site.Mailbox.Close();
        try
        {
            await visitor.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", admin.Email!));
            for (var i = 0; i < 100 && !Failed(1); i++)
                await Task.Delay(50, TestContext.Current.CancellationToken);
            Assert.True(Failed(1));
        }
        finally { site.Mailbox.Open(); }
        await Task.Delay(100, TestContext.Current.CancellationToken); // now it waits for its minute
        Assert.DoesNotContain(site.Mailbox.Received, e => e.To == admin.Email);

        site.Clock.MoveOn(TimeSpan.FromMinutes(1));
        await ChooseAsync(visitor, LinkIn(await site.Mailbox.WaitForAsync(admin.Email!)), NewPassword);
        Assert.Equal("/admin", (await TryToSignInAsync(visitor, admin.Email!, NewPassword)).Path);
    }

    [Fact]
    public async Task Slows_down_a_connection_that_guesses()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        for (var i = 0; i < 30; i++)
            await visitor.SendAsync("/admin/sign-in", "/admin/sign-in");

        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.TooManyRequests, (await TryToSignInAsync(visitor, admin.Email!, TestSite.Password)).Status);
        Assert.Single(site.Log.Text.Split('\n'), line => line.StartsWith("Warning: More than 30 tries to sign in within ten minutes")); // once, not at every try
    }

    [Theory]
    [InlineData("/admin/enquiries?status=New", "/admin/enquiries?status=New")]
    [InlineData("https://elsewhere.example/", "/admin")]
    [InlineData("//elsewhere.example/admin", "/admin")]
    [InlineData("/enquire", "/admin")]
    public async Task Goes_on_to_the_page_that_was_asked_for_but_never_to_another_website(string asked, string expected)
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        var page = $"/admin/sign-in?returnUrl={Uri.EscapeDataString(asked)}";

        Assert.Equal(expected, (await visitor.SendAsync(page, page, ("Email", admin.Email!), ("Password", TestSite.Password))).Path);
    }

    [Theory]
    [InlineData("grownd-tiger-lamp", true)]      // GROWND is fine with enough else
    [InlineData("Sam-loves-purple-2027", true)]  // so is a name
    [InlineData("flotsam-and-jetsam", true)]     // and a name that happens to be inside a word
    [InlineData("x7$K!q#9@^&*", true)]           // made by a password manager
    [InlineData("Grownd-London-2027", false)]
    [InlineData("GrowndLondonWelcome", false)]
    [InlineData("grownd-11111111", false)]
    [InlineData("sam@grownd.co.uk", false)]
    [InlineData("hello@grownd.co.uk", false)]
    [InlineData("copper-kettle-lantern", true)]  // three random words
    [InlineData("purple-cookie-dragon", true)]   // also when they are common ones
    [InlineData("!!x7K-q9vZ&&", true)]
    [InlineData("P@ssw0rd2026", false)]          // swapping letters does not help
    [InlineData("l1verp00l123", false)]
    [InlineData("Summer2026!!", false)]
    [InlineData("iloveyou1234", false)]
    [InlineData("harrypotter1", false)]
    [InlineData("1qaz2wsx3edc", false)]          // keys next to each other
    [InlineData("1q2w3e4r5t6y", false)]
    [InlineData("zaq12wsxcde3", false)]
    [InlineData("poiuytrewq321", false)]
    [InlineData("abcdefghijkl", false)]
    [InlineData("kettlekettle", false)]          // the same twice
    [InlineData("abc123abc123", false)]
    [InlineData("correcthorsebatterystaple", false)] // everyone knows this one
    public async Task Allows_words_people_guess_first_only_with_enough_else(string password, bool allowed)
    {
        var admin = new AdminUser { Name = "Sam Patel", Email = "sam@grownd.co.uk" };
        await site.With<UserManager<AdminUser>>(async users =>
        {
            var results = await Task.WhenAll(users.PasswordValidators.Select(rule => rule.ValidateAsync(users, admin, password)));
            Assert.Equal(allowed, results.All(result => result.Succeeded));
        });
    }

    [Fact]
    public async Task Replaces_a_forgotten_password_with_a_link_that_works_once()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        await visitor.SendAsync("/admin/forgot-password", "/admin/forgot-password", ("Email", admin.Email!));
        var link = LinkIn(await site.Mailbox.WaitForAsync(admin.Email!));

        Assert.Contains("easy to guess", (await ChooseAsync(visitor, link, "password1234")).Text);
        var tooShort = (await ChooseAsync(visitor, link, "short")).Text;
        Assert.Contains("needs 12 to 100 characters", tooShort);
        Assert.DoesNotContain("easy to guess", tooShort);
        Assert.Contains("Your password is saved", (await ChooseAsync(visitor, link, NewPassword)).Text);
        Assert.Contains("This link has already been used", (await ChooseAsync(visitor, link, "another-good-password-1")).Text);

        Assert.Equal("/admin/sign-in", (await TryToSignInAsync(visitor, admin.Email!, TestSite.Password)).Path);
        Assert.Equal("/admin", (await TryToSignInAsync(visitor, admin.Email!, NewPassword)).Path);
    }

    [Fact]
    public async Task Lets_a_new_admin_choose_their_own_password()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var email = $"new.{Guid.NewGuid():N}@team.example";

        var page = await visitor.SendAsync("/admin/team", "/admin/team", ("Name", "New Person"), ("Email", email), ("GetsAlerts", "true"), ("Password", TestSite.Password));
        Assert.Contains($"We’ve emailed {email} a link", page.Text);
        Assert.Contains("already has an account", (await visitor.SendAsync("/admin/team", "/admin/team", ("Name", "Again"), ("Email", email.ToUpperInvariant()), ("Password", TestSite.Password))).Text);

        using var newPerson = site.NewVisitor();
        await ChooseAsync(newPerson, LinkIn(await site.Mailbox.WaitForAsync(email)), NewPassword);
        Assert.Equal("/admin", (await TryToSignInAsync(newPerson, email, NewPassword)).Path);
    }

    [Fact]
    public async Task Adds_an_admin_only_with_the_password_and_tells_every_other_one()
    {
        var (me, colleague) = (await site.AddAdminAsync("Sam Admin"), await site.AddAdminAsync("Cas Colleague"));
        using var visitor = await site.SignInAsync(me);
        var email = $"new.{Guid.NewGuid():N}@team.example";
        Task<Page> AddAsync(params (string, string)[] password) => visitor.SendAsync("/admin/team", "/admin/team", [("Name", "See elsewhere.example"), ("Email", email), .. password]);

        Assert.Contains("Enter your own password", (await AddAsync()).Text);
        Assert.Contains("That is not your password", (await AddAsync(("Password", "not-the-right-one"))).Text);
        Assert.DoesNotContain(email, (await visitor.OpenAsync("/admin/team")).Text);

        await AddAsync(("Password", TestSite.Password));
        foreach (var admin in new[] { me, colleague })
        {
            var news = await site.Mailbox.WaitForAsync(admin.Email!);
            Assert.Equal("A change to the GROWND team", news.Subject);
            Assert.Contains($"Sam Admin ({me.Email}) added (look in the dashboard) ({email}).", news.Text); // no link comes in through a name
            Assert.Contains("http://grownd.test/admin/team", news.Text);
        }
        Assert.Contains($"Information: {me.Email} added {email} (from 198.51.", site.Log.Text);
    }

    [Fact]
    public async Task Leaves_one_when_two_admins_switch_each_other_off_in_the_same_moment()
    {
        for (var i = 0; i < 3; i++)
        {
            var (ann, bob) = (await site.AddAdminAsync("Ann Admin"), await site.AddAdminAsync("Bob Admin"));
            using var anns = await site.SignInAsync(ann);
            using var bobs = await site.SignInAsync(bob);
            var (onAnns, onBobs) = (await anns.OpenAsync("/admin/team"), await bobs.OpenAsync("/admin/team"));
            await Task.WhenAll(anns.PostAsync($"/admin/team/{bob.Id}/switch", onAnns.FillIn(("on", "false"))), bobs.PostAsync($"/admin/team/{ann.Id}/switch", onBobs.FillIn(("on", "false"))));
            Assert.Equal(1, await site.With<AppDbContext, int>(db => db.Users.CountAsync(a => a.IsActive && (a.Id == ann.Id || a.Id == bob.Id))));
        }
    }

    [Fact]
    public async Task Writes_down_who_did_what()
    {
        var (me, leaver) = (await site.AddAdminAsync(), await site.AddAdminAsync("Lee Leaver"));
        var reference = await site.SendEnquiryAsync(("Name", "Nobody Knows"), ("Message", "This name is not for the log"));
        using var visitor = await site.SignInAsync(me);
        await visitor.SendAsync($"/admin/enquiries/{reference}/delete", $"/admin/enquiries/{reference}/delete");
        await visitor.SendAsync("/admin/team", $"/admin/team/{leaver.Id}/switch", ("on", "false"));
        await visitor.SendAsync("/admin", "/admin/sign-out");

        var log = site.Log.Text;
        foreach (var line in new[] { "signed in with a password", $"deleted the enquiry {reference}", $"switched off {leaver.Email}", "signed out" })
            Assert.Contains($"Information: {me.Email} {line} (from 198.51.", log);
        Assert.DoesNotContain("Nobody Knows", log);
        Assert.Contains("They can’t sign in any more.", (await site.Mailbox.WaitForAsync(leaver.Email!)).Text);
    }

    [Fact]
    public async Task Signs_someone_out_at_once_when_they_are_switched_off()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var leaver = await site.AddAdminAsync("Lee Leaver");
        using var leaversComputer = await site.SignInAsync(leaver);

        await visitor.SendAsync("/admin/team", $"/admin/team/{leaver.Id}/switch", ("on", "false"));
        Assert.StartsWith("/admin/sign-in", (await leaversComputer.OpenAsync("/admin")).Path);
        Assert.Equal("/admin/sign-in", (await TryToSignInAsync(leaversComputer, leaver.Email!, TestSite.Password)).Path);

        await visitor.SendAsync("/admin/team", $"/admin/team/{leaver.Id}/switch", ("on", "true"));
        Assert.Equal("/admin", (await TryToSignInAsync(leaversComputer, leaver.Email!, TestSite.Password)).Path);
    }

    [Fact]
    public async Task Opens_only_for_the_administrator_role()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = await site.SignInAsync(admin);

        await site.With<UserManager<AdminUser>>(async users => await users.RemoveFromRoleAsync((await users.FindByIdAsync(admin.Id))!, AdminUser.Role));

        Assert.StartsWith("/admin/sign-in", (await visitor.OpenAsync("/admin")).Path);
        Assert.Equal("/admin/sign-in", (await TryToSignInAsync(visitor, admin.Email!, TestSite.Password)).Path);
    }

    [Fact]
    public async Task Never_writes_a_password_in_the_log()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        await TryToSignInAsync(visitor, "nobody@team.example", "a-wrong-password-in-the-log");
        Assert.DoesNotContain("a-wrong-password-in-the-log", site.Log.Text);
        Assert.DoesNotContain(TestSite.Password, site.Log.Text);
    }

    [Fact]
    public async Task Lets_nobody_switch_themselves_off()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = await site.SignInAsync(admin);

        Assert.Equal(HttpStatusCode.NotFound, (await visitor.SendAsync("/admin/team", $"/admin/team/{admin.Id}/switch", ("on", "false"))).Status);
        Assert.Equal("/admin", (await visitor.OpenAsync("/admin")).Path);
    }

    [Fact]
    public async Task Signs_out_other_computers_when_a_password_changes()
    {
        var admin = await site.AddAdminAsync();
        using var thisComputer = await site.SignInAsync(admin);
        using var otherComputer = await site.SignInAsync(admin);

        var wrong = await thisComputer.SendAsync("/admin/account", "/admin/account/password", ("CurrentPassword", "not-the-right-one"), ("NewPassword", NewPassword), ("NewPasswordAgain", NewPassword));
        Assert.Contains("That is not the password you use now", wrong.Text);
        var right = await thisComputer.SendAsync("/admin/account", "/admin/account/password", ("CurrentPassword", TestSite.Password), ("NewPassword", NewPassword), ("NewPasswordAgain", NewPassword));
        Assert.Contains("Your new password is saved", right.Text);

        Assert.Equal("/admin", (await thisComputer.OpenAsync("/admin")).Path);
        Assert.StartsWith("/admin/sign-in", (await otherComputer.OpenAsync("/admin")).Path);
    }

    [Fact]
    public async Task Ends_everywhere_after_signing_out()
    {
        var admin = await site.AddAdminAsync();
        using var computer = await site.SignInAsync(admin);
        using var phone = await site.SignInAsync(admin); // or someone with a copy of the cookie

        Assert.Contains("You are signed out, on all your devices", (await computer.SendAsync("/admin", "/admin/sign-out")).Text);
        Assert.StartsWith("/admin/sign-in", (await computer.OpenAsync("/admin")).Path);
        Assert.StartsWith("/admin/sign-in", (await phone.OpenAsync("/admin")).Path);
    }

    [Fact]
    public async Task Ends_after_eight_hours_without_use_and_after_a_week_in_any_case()
    {
        using var forgets = await site.SignInAsync(await site.AddAdminAsync());
        site.Clock.MoveOn(TimeSpan.FromHours(8.1));
        Assert.StartsWith("/admin/sign-in", (await forgets.OpenAsync("/admin")).Path);

        using var comesBack = await site.SignInAsync(await site.AddAdminAsync());
        for (var hours = 6; hours < 7 * 24; hours += 6, site.Clock.MoveOn(TimeSpan.FromHours(6)))
            Assert.Equal("/admin", (await comesBack.OpenAsync("/admin")).Path);
        site.Clock.MoveOn(TimeSpan.FromHours(6));
        Assert.StartsWith("/admin/sign-in", (await comesBack.OpenAsync("/admin")).Path);
    }

    private static Task<Page> TryToSignInAsync(Visitor visitor, string email, string password) =>
        visitor.SendAsync("/admin/sign-in", "/admin/sign-in", ("Email", email), ("Password", password));

    private static Task<Page> ChooseAsync(Visitor visitor, string link, string password) =>
        visitor.SendAsync(link, link, ("NewPassword", password), ("NewPasswordAgain", password));

    private static string LinkIn(ReceivedEmail email) => Regex.Match(email.Text, @"http://grownd\.test(/admin/choose-password\S+)").Groups[1].Value;
}
