using System.Buffers.Binary;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Grownd.Web.Data;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Grownd.Tests;

/// <summary>The website as GROWND's own server runs it: a password alone does not open the dashboard.</summary>
public class TwoStepSite : TestSite
{
    protected override bool TwoStepRequired => true;
}

/// <summary>The second step of signing in: a code from an app on the admin's phone.</summary>
public class TwoStepTests(TwoStepSite site) : IClassFixture<TwoStepSite>
{
    [Fact]
    public async Task Opens_nothing_until_a_phone_is_set_up()
    {
        var reference = await site.SendEnquiryAsync(("Message", "Behind both steps"));
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        Assert.StartsWith("/admin/two-step", (await PasswordAsync(visitor, admin)).Path);

        foreach (var page in site.Pages(inDashboard: true).Where(page => page.Metadata.GetMetadata<IHttpMethodMetadata>()!.HttpMethods.Contains("GET")))
        {
            var path = "/" + page.RoutePattern.RawText!.TrimStart('/').Replace("{reference}", reference).Replace("{id}", admin.Id);
            Assert.DoesNotContain("Robin Example", (await visitor.OpenAsync(path)).Html);
        }

        var setUp = await visitor.OpenAsync($"/admin/enquiries/{reference}");
        Assert.StartsWith("/admin/two-step", setUp.Path);
        Assert.Contains("That code isn’t right", (await visitor.PostAsync(setUp.Path, setUp.FillIn(("Code", "000000")))).Text);
        var done = await visitor.PostAsync(setUp.Path, setUp.FillIn(("Code", NextCode(KeyOn(setUp)))));

        Assert.Equal(8, SpareCodesOn(done).Count);
        Assert.Contains($"href=\"/admin/enquiries/{reference}\"", done.Html); // on to the page they asked for
        Assert.Contains("Robin Example", (await visitor.OpenAsync($"/admin/enquiries/{reference}")).Text);
    }

    [Fact]
    public async Task Shows_a_new_admin_one_key_even_when_the_page_opens_several_times_at_once()
    {
        var email = $"{Guid.NewGuid():N}@team.example";
        var admin = new AdminUser { Name = "New Admin", UserName = email, Email = email };
        var link = await site.With<AccountService, string>(async accounts =>
        {
            Assert.True((await accounts.AddAsync(admin)).Succeeded);
            return new Uri(await accounts.PasswordLinkAsync(admin)).PathAndQuery;
        });
        using (var visitor = site.NewVisitor())
            Assert.Equal("/admin/sign-in", (await visitor.SendAsync(link, link, ("NewPassword", TestSite.Password), ("NewPasswordAgain", TestSite.Password))).Path);

        var pages = await Task.WhenAll(Enumerable.Range(0, 5).Select(async _ =>
        {
            using var visitor = site.NewVisitor();
            return await PasswordAsync(visitor, admin); // leads to the page that sets up a phone
        }));
        Assert.Equal(32, Assert.Single(pages.Select(KeyOn).Distinct()).Length);
    }

    [Fact]
    public async Task Asks_for_a_code_at_every_sign_in()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();

        var codePage = await PasswordAsync(visitor, admin, "?returnUrl=/admin/team");
        Assert.StartsWith("/admin/sign-in/code", codePage.Path);
        Assert.StartsWith("/admin/sign-in?", (await visitor.OpenAsync("/admin")).Path); // the password alone opens nothing

        Assert.Contains("That code isn’t right", (await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", "000000")))).Text);
        Assert.Equal("/admin/team", (await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", NextCode(key).Insert(3, " "))))).Path);
    }

    [Fact]
    public async Task Takes_each_spare_code_once()
    {
        var (admin, _, spareCodes) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();

        Assert.Equal("/admin", (await CodeAsync(visitor, admin, spareCodes[0])).Path);
        await visitor.SendAsync("/admin", "/admin/sign-out");
        Assert.Contains("That code isn’t right", (await CodeAsync(visitor, admin, spareCodes[0])).Text);
        Assert.Equal("/admin", (await CodeAsync(visitor, admin, spareCodes[1].Replace("-", "").ToLowerInvariant())).Path);
    }

    [Theory]
    [InlineData("000000")]
    [InlineData("BCDFG-HJKMN")] // not one of their spare codes
    public async Task Pauses_an_account_after_five_wrong_codes_of_either_kind(string wrong)
    {
        var (admin, key, spareCodes) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        var codePage = await PasswordAsync(visitor, admin);
        for (var i = 0; i < 5; i++)
            await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", wrong)));

        foreach (var right in new[] { NextCode(key), spareCodes[0] })
            Assert.Contains("or the account is paused", (await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", right)))).Text);
        Assert.Single(site.Log.Text.Split('\n'), line => line.StartsWith($"Warning: Five wrong codes for {admin.Email}, so the account is paused"));

        // The link for a new password ends the pause: it only reaches the owner of the address.
        var link = await site.With<AccountService, string>(async accounts => new Uri(await accounts.PasswordLinkAsync((await site.With<UserManager<AdminUser>, AdminUser?>(users => users.FindByIdAsync(admin.Id)))!)).PathAndQuery);
        await visitor.SendAsync(link, link, ("NewPassword", TestSite.Password), ("NewPasswordAgain", TestSite.Password));
        Assert.Equal("/admin", (await CodeAsync(visitor, admin, NextCode(key))).Path);
    }

    [Fact]
    public async Task Takes_each_phone_code_once()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        var code = NextCode(key);
        Assert.Equal("/admin", (await CodeAsync(visitor, admin, code)).Path);

        using var someoneWhoSawIt = site.NewVisitor();
        Assert.Contains("it has been used before", (await CodeAsync(someoneWhoSawIt, admin, code)).Text);
        Assert.Equal("/admin", (await CodeAsync(someoneWhoSawIt, admin, NextCode(key))).Path);
    }

    [Theory]
    [InlineData(-60, false)]
    [InlineData(-30, true)]
    [InlineData(0, true)]
    [InlineData(30, true)]
    [InlineData(60, false)]
    public async Task Allows_a_phone_whose_clock_is_half_a_minute_wrong(int seconds, bool allowed)
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        site.Clock.MoveOn(TimeSpan.FromMinutes(5));
        using var visitor = site.NewVisitor();
        Assert.Equal(allowed, (await CodeAsync(visitor, admin, CodeAt(site.Clock.GetUtcNow().AddSeconds(seconds), key))).Path == "/admin");
    }

    [Fact]
    public async Task Keeps_phone_keys_and_spare_codes_locked_in_the_database()
    {
        var (admin, key, spareCodes) = await AddAdminWithPhoneAsync();
        var saved = await site.With<AppDbContext, List<string?>>(db => db.UserTokens.Where(t => t.UserId == admin.Id).Select(t => t.Value).ToListAsync());

        Assert.Equal(3, saved.Count); // the key, the spare codes and the last code that was used
        Assert.All(saved, value => Assert.StartsWith("CfDJ8", value)); // how everything begins that ASP.NET Core has locked
        Assert.DoesNotContain(saved, value => value!.Contains(key) || spareCodes.Any(value.Contains));
    }

    [Fact]
    public async Task Gets_someone_with_a_lost_phone_back_in()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var lostPhone = site.NewVisitor();
        Assert.Equal("/admin", (await CodeAsync(lostPhone, admin, NextCode(key))).Path);
        var (helper, helpersKey, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        await CodeAsync(visitor, helper, NextCode(helpersKey));

        // Another admin can do it, with their own password. Whoever has the phone is signed out at once.
        var newPhone = $"/admin/team/{admin.Id}/new-phone";
        Assert.Contains("That is not your password", (await visitor.SendAsync(newPhone, newPhone, ("Password", "not-the-right-one"))).Text);
        Assert.Equal("/admin", (await lostPhone.OpenAsync("/admin")).Path);
        Assert.Contains("can now sign in with their password and set up another phone", (await visitor.SendAsync(newPhone, newPhone, ("Password", TestSite.Password))).Text);
        Assert.StartsWith("/admin/sign-in", (await lostPhone.OpenAsync("/admin")).Path);
        Assert.Contains("removed the phone of", (await site.Mailbox.WaitForAsync(admin.Email!)).Text);
        var setUp = await PasswordAsync(lostPhone, admin);
        Assert.StartsWith("/admin/two-step", setUp.Path);
        Assert.NotEqual(key, KeyOn(setUp));

        // So can the command on the server, for the last admin.
        var (screen, shown) = (Console.Out, new StringWriter());
        Console.SetOut(shown);
        try { Assert.Equal(0, await AddAdminCommand.RunAsync(site.App.Services, helper.Email!, helper.Name)); }
        finally { Console.SetOut(screen); }
        Assert.Contains("http://grownd.test/admin/choose-password", shown.ToString());
        Assert.StartsWith("/admin/two-step", (await PasswordAsync(visitor, helper)).Path);
    }

    [Fact]
    public async Task Changes_to_another_phone_only_with_the_password()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        await CodeAsync(visitor, admin, NextCode(key));

        Assert.Contains("That is not your password", (await visitor.SendAsync("/admin/account", "/admin/account/new-phone", ("Password", "not-the-right-one"))).Text);
        var setUp = await visitor.SendAsync("/admin/account", "/admin/account/new-phone", ("Password", TestSite.Password));
        Assert.StartsWith("/admin/two-step", setUp.Path);
        Assert.NotEqual(key, KeyOn(setUp));
    }

    [Fact]
    public async Task Gives_a_new_admin_the_role_that_opens_the_dashboard()
    {
        var email = $"first.{Guid.NewGuid():N}@team.example";
        var screen = Console.Out;
        Console.SetOut(TextWriter.Null);
        try { Assert.Equal(0, await AddAdminCommand.RunAsync(site.App.Services, email, "First Admin")); }
        finally { Console.SetOut(screen); }

        await site.With<UserManager<AdminUser>>(async users => Assert.True(await users.IsInRoleAsync((await users.FindByEmailAsync(email))!, AdminUser.Role)));
    }

    private async Task<(AdminUser Admin, string Key, List<string> SpareCodes)> AddAdminWithPhoneAsync()
    {
        var admin = await site.AddAdminAsync();
        using var visitor = site.NewVisitor();
        var setUp = await PasswordAsync(visitor, admin);
        var done = await visitor.PostAsync(setUp.Path, setUp.FillIn(("Code", NextCode(KeyOn(setUp)))));
        return (admin, KeyOn(setUp), SpareCodesOn(done));
    }

    private static Task<Page> PasswordAsync(Visitor visitor, AdminUser admin, string query = "") =>
        visitor.SendAsync("/admin/sign-in" + query, "/admin/sign-in" + query, ("Email", admin.Email!), ("Password", TestSite.Password));

    private static async Task<Page> CodeAsync(Visitor visitor, AdminUser admin, string code)
    {
        var page = await PasswordAsync(visitor, admin);
        return await visitor.PostAsync(page.Path, page.FillIn(("Code", code)));
    }

    private static string KeyOn(Page page) => Regex.Match(page.Html, "<code>([A-Z2-7 ]+)</code>").Groups[1].Value.Replace(" ", "");
    private static List<string> SpareCodesOn(Page page) => Regex.Matches(page.Html, "<li><code>([^<]+)</code></li>").Select(match => match.Groups[1].Value).ToList();

    /// <summary>Waits until the phone shows a new code. Each one works only once.</summary>
    private string NextCode(string key)
    {
        site.Clock.MoveOn(TimeSpan.FromSeconds(30));
        return CodeAt(site.Clock.GetUtcNow(), key);
    }

    /// <summary>What an authenticator app shows for this key at that moment (RFC 6238).</summary>
    private static string CodeAt(DateTimeOffset moment, string key)
    {
        var bits = string.Concat(key.Select(letter => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(letter).ToString("b5")));
        var secret = Enumerable.Range(0, bits.Length / 8).Select(i => Convert.ToByte(bits.Substring(i * 8, 8), 2)).ToArray();
        var hash = HMACSHA1.HashData(secret, BitConverter.GetBytes(IPAddress.HostToNetworkOrder(moment.ToUnixTimeSeconds() / 30)));
        return ((BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(hash[^1] & 15)) & int.MaxValue) % 1_000_000).ToString("D6");
    }
}
