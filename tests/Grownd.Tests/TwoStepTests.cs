using System.Buffers.Binary;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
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
        var done = await visitor.PostAsync(setUp.Path, setUp.FillIn(("Code", CodeFrom(KeyOn(setUp)))));

        Assert.Equal(8, SpareCodesOn(done).Count);
        Assert.Contains($"href=\"/admin/enquiries/{reference}\"", done.Html); // on to the page they asked for
        Assert.Contains("Robin Example", (await visitor.OpenAsync($"/admin/enquiries/{reference}")).Text);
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
        Assert.Equal("/admin/team", (await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", CodeFrom(key).Insert(3, " "))))).Path);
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

    [Fact]
    public async Task Pauses_an_account_after_five_wrong_codes()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        var codePage = await PasswordAsync(visitor, admin);
        for (var i = 0; i < 5; i++)
            await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", "000000")));

        Assert.Contains("or the account is paused", (await visitor.PostAsync(codePage.Path, codePage.FillIn(("Code", CodeFrom(key))))).Text);
    }

    [Fact]
    public async Task Gets_someone_with_a_lost_phone_back_in()
    {
        var (admin, key, _) = await AddAdminWithPhoneAsync();
        using var lostPhone = site.NewVisitor();
        Assert.Equal("/admin", (await CodeAsync(lostPhone, admin, CodeFrom(key))).Path);
        var (helper, helpersKey, _) = await AddAdminWithPhoneAsync();
        using var visitor = site.NewVisitor();
        await CodeAsync(visitor, helper, CodeFrom(helpersKey));

        // Another admin can do it. Whoever has the phone is signed out at once.
        await visitor.SendAsync("/admin/team", $"/admin/team/{admin.Id}/new-phone");
        Assert.StartsWith("/admin/sign-in", (await lostPhone.OpenAsync("/admin")).Path);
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
        await CodeAsync(visitor, admin, CodeFrom(key));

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
        var done = await visitor.PostAsync(setUp.Path, setUp.FillIn(("Code", CodeFrom(KeyOn(setUp)))));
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

    /// <summary>What an authenticator app shows for this key at this moment (RFC 6238).</summary>
    private static string CodeFrom(string key)
    {
        var bits = string.Concat(key.Select(letter => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(letter).ToString("b5")));
        var secret = Enumerable.Range(0, bits.Length / 8).Select(i => Convert.ToByte(bits.Substring(i * 8, 8), 2)).ToArray();
        var hash = HMACSHA1.HashData(secret, BitConverter.GetBytes(IPAddress.HostToNetworkOrder(DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30)));
        return ((BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(hash[^1] & 15)) & int.MaxValue) % 1_000_000).ToString("D6");
    }
}
