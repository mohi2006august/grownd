using System.Net;
using Grownd.Web;
using Grownd.Web.Data;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Experiences;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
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
    public async Task Tells_an_admin_when_another_one_was_faster()
    {
        using var ayesha = await site.SignInAsync(await site.AddAdminAsync("Ayesha Admin"));
        using var ben = await site.SignInAsync(await site.AddAdminAsync("Ben Admin"));
        var reference = await site.SendEnquiryAsync(("Message", "Two admins have this open"));
        var page = $"/admin/enquiries/{reference}";

        var bens = (await ben.OpenAsync(page)).FillIn(("Status", "Completed"), ("Note", "From Ben"));
        await ayesha.SendAsync(page, page, ("Status", "Contacted"), ("Note", "From Ayesha"));
        var refused = await ben.PostAsync(page, bens);

        Assert.Equal(HttpStatusCode.Conflict, refused.Status);
        Assert.Contains("Ayesha Admin changed this enquiry while you had it open, so your change is not saved.", refused.Text);
        Assert.Contains("New to Contacted From Ayesha", refused.Text);
        Assert.Contains("From Ben</textarea>", refused.Html);
        Assert.Equal(EnquiryStatus.Contacted, (await site.FindAsync(reference))!.Status);

        var saved = await ben.PostAsync(page, refused.FillIn(("Status", "Completed"), ("Note", "From Ben")));
        Assert.Contains("Contacted to Completed From Ben", saved.Text);
    }

    [Fact]
    public async Task Lets_only_one_of_two_changes_through_in_the_same_moment()
    {
        var admin = await site.AddAdminAsync();
        var reference = await site.SendEnquiryAsync(("Message", "Two clicks in the same moment"));
        await using var one = site.App.Services.CreateAsyncScope();
        await using var two = site.App.Services.CreateAsyncScope();
        Task<Enquiry> ReadAsync(AsyncServiceScope visit) => visit.ServiceProvider.GetRequiredService<AppDbContext>().Enquiries.SingleAsync(e => e.Reference == reference);
        Task<bool> ChangeAsync(AsyncServiceScope visit, Enquiry enquiry) => visit.ServiceProvider.GetRequiredService<EnquiryService>().UpdateAsync(enquiry, version: 0, EnquiryStatus.Contacted, "Called", admin.Id);

        var (first, second) = (await ReadAsync(one), await ReadAsync(two)); // both have checked the version before either saves
        Assert.True(await ChangeAsync(one, first));
        Assert.False(await ChangeAsync(two, second));

        Assert.Single((await site.FindAsync(reference))!.History);
    }

    [Fact]
    public async Task Keeps_the_name_of_something_that_is_no_longer_offered()
    {
        var reference = await site.SendEnquiryAsync(("Message", "About the robots"));
        await site.With<AppDbContext>(async db =>
        {
            db.Services.Add(new Service { Slug = "robot-week", Name = "Robot week", Category = "STEM" });
            db.Services.Add(new Service { Slug = "slime-day", Name = "Slime day", Category = "STEM" }); // nobody ever asked about it
            (await db.Services.SingleAsync(s => s.Slug == "schools")).Name = "An older name";
            (await db.Enquiries.SingleAsync(e => e.Reference == reference)).Experience = "robot-week";
            await db.SaveChangesAsync();
            await Service.CopyFromCatalogueAsync(db); // what happens at every start
        });

        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var page = await visitor.OpenAsync("/admin/enquiries?about=robot-week");
        Assert.Contains("Robin Example Robot week", page.Text);
        Assert.Contains("School Programmes", page.Text);
        Assert.DoesNotContain("An older name", page.Text);
        Assert.DoesNotContain("Slime day", page.Text);
    }

    [Fact]
    public async Task Shows_what_visitors_type_as_plain_text()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var reference = await site.SendEnquiryAsync(("Name", "<script>alert('name')</script>"), ("Message", "<img src=x onerror=alert(2)>"), ("Ages", "\"><script>alert(3)</script>"));

        var found = await visitor.SendAsync("/admin/enquiries", "/admin/enquiries/search", ("search", "<script>"));
        foreach (var page in new[] { found, await visitor.OpenAsync("/admin"), await visitor.OpenAsync($"/admin/enquiries/{reference}"), await visitor.OpenAsync($"/admin/enquiries/{reference}/delete") })
        {
            Assert.Contains("<script>alert('name')</script>", page.Text);
            Assert.DoesNotContain("<script", page.Html);
            Assert.DoesNotContain("<img src=x", page.Html);
        }
    }

    [Theory]
    [InlineData("findable")]
    [InlineData("pat@findme.example")]
    [InlineData("7946 0999")]
    [InlineData("Riverside")]
    [InlineData("volcano")]
    [InlineData("Riverside", "New", "schools")]
    public async Task Finds_an_enquiry_and_keeps_the_words_out_of_the_web_address(string words, string status = "", string about = "")
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var reference = await site.SendSchoolEnquiryAsync(("Name", "Pat Findable"), ("Email", "pat@findme.example"), ("Message", "About volcanoes"));
        await site.SendEnquiryAsync(("Name", "Someone Else"), ("Message", "Rockets, please"));

        Task<Page> SearchAsync(string search) => visitor.SendAsync("/admin/enquiries", "/admin/enquiries/search", ("search", search), ("status", status), ("about", about));
        var found = await SearchAsync(words);
        Assert.All([found, await visitor.OpenAsync(found.Path), await SearchAsync(reference)], page =>
        {
            Assert.Contains("Pat Findable", page.Text);
            Assert.DoesNotContain("Someone Else", page.Text);
        });
        Assert.StartsWith("/admin/enquiries?find=", found.Path);
        Assert.DoesNotContain(words.Split(' ')[0], Uri.UnescapeDataString(found.Path), StringComparison.OrdinalIgnoreCase);
        Assert.Contains($"value=\"{words}\"", found.Html); // still in the box
        Assert.Contains("Nothing matches that search", (await SearchAsync(words + "zzz")).Text);
        Assert.Contains("Someone Else", (await visitor.OpenAsync("/admin/enquiries?find=not-from-us")).Text); // like no search at all
    }

    [Fact]
    public async Task Changes_only_the_enquiry_in_the_web_address()
    {
        using var visitor = await site.SignInAsync(await site.AddAdminAsync());
        var (here, other) = (await site.SendEnquiryAsync(("Message", "In the address")), await site.SendEnquiryAsync(("Message", "Only in the form")));

        await visitor.SendAsync($"/admin/enquiries/{here}", $"/admin/enquiries/{here}", ("Status", "Contacted"), ("reference", other));
        await visitor.SendAsync($"/admin/enquiries/{here}/delete", $"/admin/enquiries/{here}/delete", ("reference", other));

        Assert.Null(await site.FindAsync(here));
        Assert.Equal(EnquiryStatus.New, (await site.FindAsync(other))!.Status);
    }

    [Fact]
    public async Task Deletes_a_completed_enquiry_on_the_right_day_and_an_open_one_after_two_quiet_years()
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

        // Someone writes a note about one of them. Two years after they arrived, only the other one goes.
        using var later = await site.SignInAsync(await site.AddAdminAsync());
        await later.SendAsync($"/admin/enquiries/{reopened}", $"/admin/enquiries/{reopened}", ("Status", "Contacted"), ("Note", "They will call back"));
        site.Clock.MoveTo(new(2029, 7, 10, 23, 29, 0, TimeSpan.Zero));
        await site.With<EnquiryService>(enquiries => enquiries.DeleteOldAsync());
        Assert.NotNull(await site.FindAsync(open));

        site.Clock.MoveOn(TimeSpan.FromMinutes(2));
        await site.With<EnquiryService>(enquiries => enquiries.DeleteOldAsync());
        Assert.Null(await site.FindAsync(open));
        Assert.NotNull(await site.FindAsync(reopened));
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
