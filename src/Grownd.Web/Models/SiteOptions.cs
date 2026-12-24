namespace Grownd.Web.Models;

/// <summary>Contact details from the "Site" section of appsettings.json. Blank values are simply not shown.</summary>
public class SiteOptions
{
    public string ContactEmail { get; set; } = "";
    public string ContactPhone { get; set; } = "";
}
