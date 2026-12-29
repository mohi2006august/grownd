using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Grownd.Web.Features.Experiences;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Features.Enquiries;

/// <summary>The two public enquiry forms. On the preview website there is no database, so <paramref name="enquiries"/> is null.</summary>
public partial class EnquiriesController(IAntiforgery antiforgery, ConnectionLimiter limiter, IOptions<EnquiryOptions> options, IOptions<SiteOptions> site, ILogger<EnquiriesController> log, EnquiryService? enquiries = null) : Controller
{
    [HttpGet("/enquire")]
    public IActionResult ForParents(string? about) => Form(new ParentEnquiryForm { Experience = about });

    [HttpGet("/enquire/schools")]
    public IActionResult ForSchools(string? about) => Form(new SchoolEnquiryForm { Experience = about });

    /// <summary>What people type when they look for this page.</summary>
    [HttpGet("/contact"), HttpGet("/contact-us")]
    public IActionResult Contact() => RedirectPermanent("/enquire");

    [HttpPost("/enquire")]
    [IgnoreAntiforgeryToken] // checked in ReceiveAsync instead, so someone whose page was open for a long time gets their words back
    public Task<IActionResult> ForParents(ParentEnquiryForm form) => ReceiveAsync(form);

    [HttpPost("/enquire/schools")]
    [IgnoreAntiforgeryToken]
    public Task<IActionResult> ForSchools(SchoolEnquiryForm form) => ReceiveAsync(form);

    private async Task<IActionResult> ReceiveAsync(EnquiryForm? form)
    {
        if (form is null)
            return BadRequest(); // far too big or broken. No browser sends that

        var thankYou = $"{form.Address}/thank-you";
        if (!string.IsNullOrEmpty(form.Website))
            return Redirect(thankYou); // spam trap: pretend it worked

        if (form.Experience is not null && ExperienceCatalogue.ChoicesFor(form is SchoolEnquiryForm).All(c => c.Slug != form.Experience))
            ModelState.AddModelError(nameof(form.Experience), form.Rule<RequiredAttribute>(nameof(form.Experience))!.ErrorMessage!);

        if (!ModelState.IsValid)
            return Form(form);

        if (enquiries is null)
            return NotSent(form, StatusCodes.Status503ServiceUnavailable, "We can’t take enquiries through the website just yet. Your message has not been sent.");
        if (!await antiforgery.IsRequestValidAsync(HttpContext))
            return NotSent(form, StatusCodes.Status400BadRequest, "This page had been open for a while, so your message has not been sent yet. Please send it once more.");

        try
        {
            if (!form.KnowsTheSum && (form.LooksAutomated || await enquiries.IsBusyAsync()))
            {
                ModelState.AddModelError(nameof(form.Sum), form.Rule<RequiredAttribute>(nameof(form.Sum))!.ErrorMessage!);
                return Form(form);
            }
            if (!limiter.Allows(HttpContext, "enquiry", limit: 10))
                return NotSent(form, StatusCodes.Status429TooManyRequests, "We’ve had several enquiries from your connection in the last few minutes, so this one has not been sent. Please try again in ten minutes.");
            if (!limiter.Allows(HttpContext, "enquiries in a day", options.Value.MostPerConnection, TimeSpan.FromDays(1)))
                return NotSent(form, StatusCodes.Status429TooManyRequests, "We’ve had a lot of enquiries from your connection today, so this one has not been sent. Please try again tomorrow.");
            if (await enquiries.IsFullAsync())
            {
                if (limiter.Allows("everyone", "a full day", limit: 1, TimeSpan.FromHours(1))) // one line an hour in the log is enough
                    log.LogWarning("The website has taken {Limit} enquiries in 24 hours, so it takes no more for now. If they are real, raise Enquiries:MostPerDay.", options.Value.MostPerDay);
                return NotSent(form, StatusCodes.Status503ServiceUnavailable, "We’ve had far more enquiries than usual today, so this one has not been sent. Please try again tomorrow.");
            }

            return Redirect($"{thankYou}?reference={await enquiries.SaveAsync(form)}");
        }
        catch (Exception e)
        {
            log.LogError(e, "An enquiry could not be saved.");
            return NotSent(form, StatusCodes.Status503ServiceUnavailable, "We could not send your enquiry. Please try again in a few minutes.");
        }
    }

    [HttpGet("/enquire/thank-you"), HttpGet("/enquire/schools/thank-you")]
    public IActionResult ThankYou(string? reference) =>
        View((Request.Path.StartsWithSegments("/enquire/schools"), ReferenceNumber().IsMatch(reference ?? "") ? reference : null));

    private ViewResult Form(EnquiryForm form)
    {
        ViewData["IsPreview"] = enquiries is null;
        return View("Create", form);
    }

    /// <summary>Shows the form again with everything still in it, says why, and offers another way to get in touch.</summary>
    private ViewResult NotSent(EnquiryForm form, int status, string why)
    {
        var contact = string.Join(" or ", new[] { site.Value.ContactPhone, site.Value.ContactEmail }.Where(c => c != ""));
        ModelState.AddModelError("", contact == "" ? why : $"{why} You can also reach us on {contact}.");
        Response.StatusCode = status;
        return Form(form);
    }

    [GeneratedRegex("^GR-[B-Z2-9]{6}$")]
    private static partial Regex ReferenceNumber();
}
