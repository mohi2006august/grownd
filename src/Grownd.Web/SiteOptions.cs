namespace Grownd.Web;

/// <summary>The "Site" section of appsettings.json. Blank contact details are simply not shown.</summary>
public class SiteOptions
{
    /// <summary>The public address, such as https://www.example.co.uk. Links in emails start with it.</summary>
    public string Url { get; set; } = "";
    public string ContactEmail { get; set; } = "";
    public string ContactPhone { get; set; } = "";

    /// <summary>GROWND's own page on Instagram, linked at the foot of every page. It also tells Google that the two belong together.</summary>
    public string Instagram { get; set; } = "";

    /// <summary>How quickly GROWND usually replies, worded to follow "usually", such as "within two working days".</summary>
    public string ReplyTime { get; set; } = "";

    /// <summary>What the law wants on a company's website: its registered name and number, where it is registered, and its registered office. In the footer and on the privacy page.</summary>
    public string CompanyDetails { get; set; } = "";

    /// <summary>True until launch day: asks Google and the others not to list the website yet.</summary>
    public bool HideFromSearch { get; set; }

    /// <summary>The full address of a page. The preview has no address of its own yet, so its pages use the one the visitor came to.</summary>
    public string Link(string path, HttpRequest? request = null) => (Url == "" && request is not null ? $"{request.Scheme}://{request.Host}" : Url.TrimEnd('/')) + path;
}
