using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;

namespace Grownd.Web.Features.Experiences;

public class ExperiencesController(IReadOnlyList<Activity> activities) : Controller
{
    /// <summary>All experiences, and the activities that fit what someone is looking for.</summary>
    [HttpGet("/experiences"), OutputCache(Duration = HomeController.TenMinutes, VaryByQueryKeys = ["type", "category", "age", "location"])]
    public IActionResult Index(ActivityFilter filter) => View((activities, filter));

    [HttpGet("/experiences/{slug}")]
    public IActionResult Details(string slug) => ExperienceCatalogue.Find(slug) is { } experience ? View(experience.Page, experience) : NotFound();

    [HttpGet("/activities/{slug}")]
    public IActionResult ShowActivity(string slug) => activities.FirstOrDefault(a => a.Slug == slug.ToLowerInvariant()) is { } activity ? View("Activity", activity) : NotFound();
}
