using System.Net;
using System.Text.RegularExpressions;
using Grownd.Web.Data;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Grownd.Tests;

/// <summary>The website on a host like Vercel: no folder lasts there, and nobody can type a command.</summary>
public class VercelSite : TestSite
{
    protected override string[] MoreSettings => ["--KeysInDatabase=true", "--FirstAdmin=Robin First <first@team.example>"];
}

/// <summary>The same website after an update: a new copy that starts with nothing but the database.</summary>
public class UpdatedVercelSite(VercelSite before) : VercelSite
{
    public override string? ConnectionString => before.ConnectionString;
    protected override bool DeletesDatabase => false;
}

public class VercelTests(VercelSite site) : IClassFixture<VercelSite>
{
    [Fact]
    public async Task Invites_the_first_admin_in_its_log_and_remembers_them_after_an_update()
    {
        var cookies = new CookieContainer();
        using var admin = new Visitor(site, cookies);
        await admin.OpenAsync("/admin/sign-in");
        await admin.OpenAsync("/admin/sign-in"); // looking twice is fine: both links work until one is used
        var links = LinksIn(site);
        Assert.Equal(2, links.Count);

        var saved = await admin.SendAsync(links[0], links[0], ("NewPassword", TestSite.Password), ("NewPasswordAgain", TestSite.Password));
        Assert.Contains("Your password is saved", saved.Text);
        Assert.Contains("This link has already been used", (await admin.SendAsync(links[1], links[1], ("NewPassword", "another-good-password-1"), ("NewPasswordAgain", "another-good-password-1"))).Text);
        await admin.SendAsync("/admin/sign-in", "/admin/sign-in", ("Email", "first@team.example"), ("Password", TestSite.Password));
        Assert.Contains("Robin First", (await admin.OpenAsync("/admin/account")).Text);

        await using var updated = new UpdatedVercelSite(site);
        await updated.InitializeAsync();
        using var sameAdmin = new Visitor(updated, cookies);
        Assert.Equal("/admin", (await sameAdmin.OpenAsync("/admin")).Path);
        Assert.NotEqual(0, await updated.With<AppDbContext, int>(db => db.ProtectionKeys.CountAsync()));

        // Somebody can sign in now, so a stranger who finds the page no longer makes it write links.
        using var stranger = updated.NewVisitor();
        await stranger.OpenAsync("/admin/sign-in");
        Assert.Empty(LinksIn(updated));
    }

    private static List<string> LinksIn(TestSite site) => site.Log.Select(line => Regex.Match(line, @"http://grownd\.test(/admin/choose-password\S+)")).Where(link => link.Success).Select(link => link.Groups[1].Value).ToList();
}
