using Grownd.Web;
using Grownd.Web.Modules.Enquiries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Xunit;

namespace Grownd.Tests;

/// <summary>Reading enquiries and moving them along.</summary>
public class DashboardTests(TestSite site) : IClassFixture<TestSite>
{
    [Fact]
    public async Task Sends_a_stranger_to_sign_in_from_every_page()
    {
        var reference = await site.SendEnquiryAsync(("Message", "Not for strangers"));
        var admin = await site.AddAdminAsync();
        using var stranger = site.NewVisitor();

        var pages = site.Pages(inDashboard: true).Where(page => page.Metadata.GetMetadata<IAllowAnonymous>() is null).ToList();
        Assert.True(pages.Count >= 13, $"Only {pages.Count} dashboard pages were found.");

        foreach (var page in pages)
        {
            var path = "/" + page.RoutePattern.RawText!.TrimStart('/').Replace("{reference}", reference).Replace("{id}", admin.Id);
            var answer = page.Metadata.GetMetadata<IHttpMethodMetadata>()!.HttpMethods.Contains("GET")
                ? await stranger.OpenAsync(path)
                : await stranger.PostAsync(path, ("Status", "Completed"), ("on", "false"));
            Assert.StartsWith("/admin/sign-in", answer.Path);
            Assert.DoesNotContain("Robin Example", answer.Html);
        }

        Assert.Equal(EnquiryStatus.New, (await site.FindAsync(reference))!.Status);
        (await site.SignInAsync(admin)).Dispose(); // still switched on
    }

    [Fact]
    public async Task Is_never_stored_or_listed_by_search_engines()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());

        var headers = (await visitor.OpenAsync("/admin")).Response.Headers;

        Assert.True(headers.CacheControl!.NoStore);
        Assert.Contains("noindex, nofollow", headers.GetValues("X-Robots-Tag"));
        Assert.Contains("default-src 'self'", headers.GetValues("Content-Security-Policy").Single());
    }

    [Fact]
    public async Task Records_who_changed_a_status_and_when()
    {
        site.Clock.MoveTo(new(2027, 1, 5, 14, 30, 0, TimeSpan.Zero));
        var admin = await site.AddAdminAsync("Ayesha Admin");
        using var visitor = await site.SignInAsync(admin);
        var reference = await site.SendEnquiryAsync(("Message", "Please call me"));

        var page = await visitor.SendAsync($"/admin/enquiries/{reference}", $"/admin/enquiries/{reference}", ("Status", "Contacted"), ("Note", "Called, no answer"));

        Assert.Contains("New to Contacted Called, no answer Ayesha Admin, 5 January 2027, 14:30", page.Text);
        var saved = await site.FindAsync(reference);
        Assert.Equal(EnquiryStatus.Contacted, saved!.Status);
        Assert.Equal(admin.Id, Assert.Single(saved.History).ChangedById);
    }

    [Fact]
    public async Task Shows_what_visitors_type_as_plain_text()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var reference = await site.SendEnquiryAsync(("Name", "<script>alert(1)</script>"), ("Message", "<img src=x onerror=alert(2)>"), ("Ages", "\"><script>alert(3)</script>"));

        foreach (var path in new[] { "/admin", "/admin/enquiries?search=script", $"/admin/enquiries/{reference}", $"/admin/enquiries/{reference}/delete" })
        {
            var page = await visitor.OpenAsync(path);
            Assert.Contains("<script>alert(1)</script>", page.Text);
            Assert.DoesNotContain("<script", page.Html);
            Assert.DoesNotContain("<img src=x", page.Html);
        }
    }

    [Theory]
    [InlineData("search=findable")]
    [InlineData("search=pat%40findme.example")]
    [InlineData("search=7946 0999")]
    [InlineData("search=Riverside")]
    [InlineData("search=volcano")]
    [InlineData("search=Riverside&status=New&about=schools")]
    public async Task Finds_an_enquiry(string search)
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var reference = await site.SendEnquiryAsync(("Experience", "schools"), ("Name", "Pat Findable"), ("Email", "pat@findme.example"), ("Phone", "020 7946 0999"), ("Organisation", "Riverside School"));
        await site.SendEnquiryAsync(("Name", "Someone Else"), ("Message", "Rockets, please"));

        Assert.All([await visitor.OpenAsync($"/admin/enquiries?{search}"), await visitor.OpenAsync($"/admin/enquiries?search={reference}")], page =>
        {
            Assert.Contains("Pat Findable", page.Text);
            Assert.DoesNotContain("Someone Else", page.Text);
        });
        Assert.Contains("Nothing matches that search", (await visitor.OpenAsync($"/admin/enquiries?{search}zzz")).Text);
    }

    [Fact]
    public async Task Deletes_a_completed_enquiry_on_the_right_day_and_never_an_open_one()
    {
        site.Clock.MoveTo(new(2027, 7, 10, 23, 30, 0, TimeSpan.Zero)); // half past midnight on 11 July in London
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var completed = await site.SendEnquiryAsync(("Message", "Completed"));
        var reopened = await site.SendEnquiryAsync(("Message", "Completed by mistake"));
        var open = await site.SendEnquiryAsync(("Message", "Open"));
        await visitor.SendAsync($"/admin/enquiries/{reopened}", $"/admin/enquiries/{reopened}", ("Status", "Completed"));
        await visitor.SendAsync($"/admin/enquiries/{reopened}", $"/admin/enquiries/{reopened}", ("Status", "Contacted"));

        var page = await visitor.SendAsync($"/admin/enquiries/{completed}", $"/admin/enquiries/{completed}", ("Status", "Completed"));
        Assert.Contains("deleted by itself on 11 July 2028", page.Text);

        site.Clock.MoveTo(new(2028, 7, 10, 22, 59, 0, TimeSpan.Zero)); // a minute to midnight in London
        await site.With<EnquiryService>(enquiries => enquiries.DeleteOldAsync());
        Assert.NotNull(await site.FindAsync(completed));

        site.Clock.MoveOn(TimeSpan.FromMinutes(1));
        await site.With<EnquiryService>(enquiries => enquiries.DeleteOldAsync());
        Assert.Null(await site.FindAsync(completed));
        Assert.NotNull(await site.FindAsync(reopened));
        Assert.NotNull(await site.FindAsync(open));
    }

    [Fact]
    public async Task Deletes_an_enquiry_by_hand_only_after_asking()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var reference = await site.SendEnquiryAsync(("Message", "Please delete my details"));
        var page = $"/admin/enquiries/{reference}/delete";

        Assert.Contains("It cannot be undone", (await visitor.OpenAsync(page)).Text);
        Assert.NotNull(await site.FindAsync(reference));

        await visitor.SendAsync(page, page);
        Assert.Null(await site.FindAsync(reference));
    }

    [Fact]
    public void Shows_london_time_in_summer_and_in_winter()
    {
        Assert.Equal("1 July 2027, 13:00", LondonTime.Show(new DateTime(2027, 7, 1, 12, 0, 0)));
        Assert.Equal("1 January 2027, 12:00", LondonTime.Show(new DateTime(2027, 1, 1, 12, 0, 0)));
    }
}
