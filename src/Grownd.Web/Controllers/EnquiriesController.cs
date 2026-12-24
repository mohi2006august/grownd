using Grownd.Web.Content;
using Grownd.Web.Models;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Controllers;

public class EnquiriesController(IWebHostEnvironment environment) : Controller
{
    [HttpGet("/enquire")]
    public IActionResult Create(string? about) =>
        View(new EnquiryForm { Experience = ExperienceCatalogue.Find(about)?.Slug });

    [HttpPost("/enquire")]
    [ValidateAntiForgeryToken]
    public IActionResult Create(EnquiryForm form)
    {
        if (!string.IsNullOrEmpty(form.Website))
            return RedirectToAction(nameof(ThankYou)); // spam trap: pretend it worked

        if (form.Experience is not null and not EnquiryForm.SomethingElse && ExperienceCatalogue.Find(form.Experience) is null)
            ModelState.AddModelError(nameof(form.Experience), "Choose what you would like to ask about");

        if (!ModelState.IsValid)
            return View(form);

        // FRONTEND STAGE: there is no database yet, so nothing is saved.
        // Backend stage: save the enquiry here first, then send the email, so a failed email never loses an enquiry.
        // Until then, refuse outside Development rather than thank someone for a message nobody will receive.
        if (!environment.IsDevelopment())
        {
            ModelState.AddModelError("", "We can't take enquiries through the website just yet. Your message has not been sent.");
            Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            return View(form);
        }

        return RedirectToAction(nameof(ThankYou));
    }

    [HttpGet("/enquire/thank-you")]
    public IActionResult ThankYou() => View();
}
