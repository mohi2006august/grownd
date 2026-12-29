namespace Grownd.Web.Features.Team;

/// <summary>One person on the team page.</summary>
public record TeamMember
{
    /// <summary>What this person is to the crew, such as "The Explorer".</summary>
    public required string Title { get; init; }

    /// <summary>One or two short sentences.</summary>
    public required string Text { get; init; }

    /// <summary>The person's own name. Without one, the title is the headline.</summary>
    public string? Name { get; init; }

    /// <summary>Such as "Founder".</summary>
    public string? Role { get; init; }

    /// <summary>
    /// A real photo, used with permission. Without one, their little astronaut stands in the window.
    /// Square, about 1000 pixels wide, with the face in the middle. If its background is transparent, the head leans out over the rim.
    /// </summary>
    public string? Photo { get; init; }
}

/// <summary>
/// The three people on the team page, in the order in which the flight meets them. Each has a suit and a way to fly (Views/Home/Team.cshtml).
/// To add a real person, put the photo in wwwroot/img/team and fill in their line:
/// new() { Title = "The Explorer", Name = "First Last", Role = "Founder", Photo = "/img/team/first.jpg", Text = "…" },
/// </summary>
public static class Crew
{
    public static IReadOnlyList<TeamMember> All { get; } =
    [
        new() { Title = "The Explorer", Text = "Asks the first question. And then ten more." },
        new() { Title = "The Maker", Text = "Builds it, breaks it and builds it better." },
        new() { Title = "The Dreamer", Text = "Looks up and wonders what else is out there." },
    ];
}
