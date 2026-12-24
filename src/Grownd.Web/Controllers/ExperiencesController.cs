using Grownd.Web.Content;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Controllers;

public class ExperiencesController : Controller
{
    [HttpGet("/experiences/{slug}")]
    public IActionResult Details(string slug)
    {
        var experience = ExperienceCatalogue.Find(slug);
        return experience is null ? NotFound() : View(experience);
    }
}
