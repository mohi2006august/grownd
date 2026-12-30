using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Html;

namespace Grownd.Web;

/// <summary>
/// The line of script that is written into the pages themselves, because it decides how a page looks before it is first drawn.
/// The browser runs exactly this one and the files in wwwroot/js. It refuses everything else (see Program.cs), also attributes such as onclick.
/// </summary>
public static class PageScripts
{
    /// <summary>Folds the menu on a small screen. If site.js, which opens it, never arrives, the menu stays open. The home page's own script is a module, and the menu does without that one.</summary>
    public const string Start = "document.documentElement.classList.add('js');addEventListener('error',({target:file})=>{if(file.localName==='script'&&file.type!=='module'&&file.src.startsWith(location.origin+'/js/'))document.documentElement.classList.remove('js')},true)";

    /// <summary>The fingerprint by which the browser knows it.</summary>
    public static readonly string Fingerprint = $"'sha256-{Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(Start)))}'";

    public static IHtmlContent Tag(string script) => new HtmlString($"<script>{script}</script>");
}
