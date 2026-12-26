using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>Every dashboard page inherits this, so none of them opens for someone who is signed out (see AccountsSetup.cs).</summary>
[Area("Admin"), Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public abstract class AdminController : Controller
{
    /// <summary>A short confirmation, shown once at the top of the next page.</summary>
    protected void Say(string message) => TempData["Message"] = message;
}
