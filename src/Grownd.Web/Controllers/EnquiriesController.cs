using System.Text.RegularExpressions;
using Grownd.Web.Modules.Enquiries;
using Grownd.Web.Modules.Experiences;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Grownd.Web.Controllers;

/// <summary>The public enquiry form. On the preview website there is no database, so <paramref name="enquiries"/> is null.</summary>
public partial class EnquiriesController(IAntiforgery antiforgery, ConnectionLimiter limiter, IOptions<SiteOptions> site, ILogger<EnquiriesController> log, EnquiryService? enquiries = null) : Controller
{
    [HttpGet("/enquire")]
    public IActionResult Create(string? about) =>
        Form(new EnquiryForm { Experience = about == EnquiryForm.SomethingElse ? about : ExperienceCatalogue.Find(about)?.Slug });

    [HttpPost("/enquire")]
    [IgnoreAntiforgeryToken] // checked below instead, so someone whose page was open for a long time gets their words back
    public async Task<IActionResult> Create(EnquiryForm form)
    {
        if (!string.IsNullOrEmpty(form.Website))
            return RedirectToAction(nameof(ThankYou)); // spam trap: pretend it worked

        if (form.Experience is not null and not EnquiryForm.SomethingElse && ExperienceCatalogue.Find(form.Experience) is null)
            ModelState.AddModelError(nameof(form.Experience), "Choose what you would like to ask about");

        if (!ModelState.IsValid)
            return Form(form);

        if (enquiries is null)
            return NotSent(form, StatusCodes.Status503ServiceUnavailable, "We can’t take enquiries through the website just yet. Your message has not been sent.");
        if (!await antiforgery.IsRequestValidAsync(HttpContext))
            return NotSent(form, StatusCodes.Status400BadRequest, "This page had been open for a while, so your message has not been sent yet. Please press “Send enquiry” once more.");
        if (!limiter.Allows(HttpContext, "enquiry", limit: 10))
            return NotSent(form, StatusCodes.Status429TooManyRequests, "We’ve had several enquiries from your connection in the last few minutes, so this one has not been sent. Please try again in ten minutes.");

        try
        {
            return RedirectToAction(nameof(ThankYou), new { reference = await enquiries.SaveAsync(form) });
        }
        catch (Exception e)
        {
            log.LogError(e, "An enquiry could not be saved.");
            return NotSent(form, StatusCodes.Status503ServiceUnavailable, "Something went wrong on our side, and your message has not been sent. Please try again in a few minutes.");
        }
    }

    [HttpGet("/enquire/thank-you")]
    public IActionResult ThankYou(string? reference) => View(model: ReferenceNumber().IsMatch(reference ?? "") ? reference : null);

    private ViewResult Form(EnquiryForm form)
    {
        ViewData["IsPreview"] = enquiries is null;
        return View(nameof(Create), form);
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
