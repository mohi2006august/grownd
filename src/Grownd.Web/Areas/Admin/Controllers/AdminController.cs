using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Grownd.Web.Areas.Admin.Controllers;

/// <summary>What every page behind /admin can do.</summary>
public abstract class AdminPage : Controller
{
    /// <summary>A short confirmation, shown once at the top of the next page.</summary>
    protected void Say(string message) => TempData["Message"] = message;

    /// <summary>After signing in: the page they asked for, such as the enquiry in an alert email, or else the dashboard. Never another website.</summary>
    protected string PageAfterSignIn(string? returnUrl) =>
        Url.IsLocalUrl(returnUrl) && returnUrl.StartsWith("/admin", StringComparison.OrdinalIgnoreCase) ? returnUrl : "/admin";
}

/// <summary>Every dashboard page inherits this, so none of them opens for someone who has not signed in completely (see AccountsSetup.cs).</summary>
[Area("Admin"), Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public abstract class AdminController : AdminPage;
