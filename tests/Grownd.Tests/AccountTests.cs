using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Xunit;

namespace Grownd.Tests;

/// <summary>Signing in, passwords, and who is on the team.</summary>
public class AccountTests(TestSite site) : IClassFixture<TestSite>
{
    private const string NewPassword = "violet-harbour-tunnel";

    [Fact]
    public async Task Pauses_an_account_after_five_wrong_passwords()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        for (var i = 0; i < 5; i++)
            await TryToSignInAsync(visitor, admin.Email!, "not-the-right-one");

        var paused = await TryToSignInAsync(visitor, admin.Email!, TestSite.Password);
        Assert.Equal("/admin/sign-in", paused.Path);
        Assert.Contains("or the account is paused", paused.Text);

        // Fifteen minutes later. Identity uses the computer's own clock for this, so the end of the pause is moved instead.
        await site.With<UserManager<AdminUser>>(async users =>
        {
            var saved = (await users.FindByIdAsync(admin.Id))!;
            Assert.InRange(saved.LockoutEnd!.Value - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(14), TimeSpan.FromMinutes(15));
            await users.SetLockoutEndDateAsync(saved, DateTimeOffset.UtcNow.AddSeconds(-1));
        });
        Assert.Equal("/admin", (await TryToSignInAsync(visitor, admin.Email!, TestSite.Password)).Path);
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
    public async Task Slows_down_a_connection_that_guesses()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        for (var i = 0; i < 30; i++)
            await visitor.SendAsync("/admin/sign-in", "/admin/sign-in");

        Assert.Equal(HttpStatusCode.TooManyRequests, (await TryToSignInAsync(visitor, admin.Email!, TestSite.Password)).Status);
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

        var page = await visitor.SendAsync("/admin/team", "/admin/team", ("Name", "New Person"), ("Email", email), ("GetsAlerts", "true"));
        Assert.Contains($"We’ve emailed {email} a link", page.Text);
        Assert.Contains("already has an account", (await visitor.SendAsync("/admin/team", "/admin/team", ("Name", "Again"), ("Email", email.ToUpperInvariant()))).Text);

        using var newPerson = site.NewVisitor();
        await ChooseAsync(newPerson, LinkIn(await site.Mailbox.WaitForAsync(email)), NewPassword);
        Assert.Equal("/admin", (await TryToSignInAsync(newPerson, email, NewPassword)).Path);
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
    public async Task Ends_after_signing_out_or_after_eight_hours()
    {
        var admin = await site.AddAdminAsync();
        using var leaves = await site.SignInAsync(admin);
        using var forgets = await site.SignInAsync(admin);

        await leaves.SendAsync("/admin", "/admin/sign-out");
        Assert.StartsWith("/admin/sign-in", (await leaves.OpenAsync("/admin")).Path);

        Assert.Equal("/admin", (await forgets.OpenAsync("/admin")).Path);
        site.Clock.MoveOn(TimeSpan.FromHours(8.1));
        Assert.StartsWith("/admin/sign-in", (await forgets.OpenAsync("/admin")).Path);
    }

    private static Task<Page> TryToSignInAsync(Visitor visitor, string email, string password) =>
        visitor.SendAsync("/admin/sign-in", "/admin/sign-in", ("Email", email), ("Password", password));

    private static Task<Page> ChooseAsync(Visitor visitor, string link, string password) =>
        visitor.SendAsync(link, link, ("NewPassword", password), ("NewPasswordAgain", password));

    private static string LinkIn(ReceivedEmail email) => Regex.Match(email.Text, @"http://grownd\.test(/admin/choose-password\S+)").Groups[1].Value;
}
