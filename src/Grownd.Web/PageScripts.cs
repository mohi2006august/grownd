using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Html;

namespace Grownd.Web;

/// <summary>
/// The few lines of script that are written into the pages themselves, because they decide how a page looks before it is first drawn.
/// The browser runs exactly these and the files in wwwroot/js. It refuses everything else (see Program.cs), also attributes such as onclick.
/// </summary>
public static class PageScripts
{
    /// <summary>Folds the menu on a small screen. If a script file never arrives, the page looks as it does without it: site.js opens the menu, and the others move the opening scene.</summary>
    public const string Start = "document.documentElement.classList.add('js');addEventListener('error',({target:file})=>{if(file.localName==='script'&&file.src.startsWith(location.origin+'/js/'))file.type==='module'?document.querySelector('.pinned')?.classList.remove('pinned'):document.documentElement.classList.remove('js')},true)";

    /// <summary>Turns the opening of the home page into a scene, unless someone wants less motion or saves data.</summary>
    public const string City = "matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData||document.currentScript.parentElement.classList.add('pinned')";

    /// <summary>The same for the flight on the team page, which also needs a certain height.</summary>
    public const string Flight = "matchMedia('(prefers-reduced-motion: reduce), (max-height: 499px)').matches||navigator.connection?.saveData||!CSS.supports('height: 1svh')||document.currentScript.parentElement.classList.add('pinned')";

    /// <summary>The fingerprints by which the browser knows them.</summary>
    public static readonly string Fingerprints = string.Join(' ', new[] { Start, City, Flight }.Select(script => $"'sha256-{Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(script)))}'"));

    public static IHtmlContent Tag(string script) => new HtmlString($"<script>{script}</script>");
}
