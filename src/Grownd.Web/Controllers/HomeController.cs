using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Controllers;

public class HomeController : Controller
{
    [HttpGet("/")]
    public IActionResult Index() => View();

    [HttpGet("/about")]
    public IActionResult About() => View();

    [HttpGet("/privacy")]
    public IActionResult Privacy() => View();

    [Route("/error/{code:int}")]
    public IActionResult Error(int code)
    {
        Response.StatusCode = code;
        return View(code);
    }
}
