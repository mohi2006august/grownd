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
    /// <summary>
    /// Folds the menu on a small screen. If site.js, which opens it, never arrives, the menu stays open.
    /// "still" leaves the city on the home page as it is by day: for people who save data, and if home.js, which is a module, never arrives.
    /// </summary>
    public const string Start = "{const{classList:page}=document.documentElement;page.add('js');navigator.connection?.saveData&&page.add('still');addEventListener('error',({target:file})=>{if(file.localName==='script'&&file.src.startsWith(location.origin+'/js/'))file.type==='module'?page.add('still'):page.remove('js')},true)}";

    /// <summary>The fingerprint by which the browser knows it.</summary>
    public static readonly string Fingerprint = $"'sha256-{Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(Start)))}'";

    public static IHtmlContent Tag(string script) => new HtmlString($"<script>{script}</script>");
}
