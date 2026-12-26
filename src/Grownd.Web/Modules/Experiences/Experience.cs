namespace Grownd.Web.Modules.Experiences;

/// <summary>One thing GROWND offers. Every experience page, the navigation and the enquiry form are built from these.</summary>
public record Experience
{
    public required string Slug { get; init; }
    public required string Name { get; init; }
    public required string NavName { get; init; }
    public required string Category { get; init; }
    public required string Headline { get; init; }
    public required string Summary { get; init; }
    public required string Intro { get; init; }
    public required string Image { get; init; }
    public required string ImageAlt { get; init; }
    public int ImageWidth { get; init; } = 1400;
    public int ImageHeight { get; init; } = 1400;

    /// <summary>CSS colour theme: navy, sage, periwinkle or mint.</summary>
    public required string Tone { get; init; }

    /// <summary>Floating objects beside "details" and "ideas". Any picture in wwwroot/img/props.</summary>
    public string DetailsProp { get; init; } = "atom";
    public string IdeasProp { get; init; } = "tubes";

    public required string DetailsHeading { get; init; }
    public required IReadOnlyList<Detail> Details { get; init; }
    public required string IdeasHeading { get; init; }
    public required IReadOnlyList<Detail> Ideas { get; init; }
    public required IReadOnlyList<string> HelpfulToKnow { get; init; }
    public required IReadOnlyList<Detail> Questions { get; init; }

    /// <summary>True when the enquirer is likely to be writing for a school or organisation.</summary>
    public bool AsksForOrganisation { get; init; }
}

public record Detail(string Title, string Text);
