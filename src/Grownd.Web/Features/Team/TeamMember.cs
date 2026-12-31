namespace Grownd.Web.Features.Team;

/// <summary>One person under Our Team, on the About page.</summary>
public record TeamMember
{
    /// <summary>What this person is to the team, such as "The Explorer".</summary>
    public required string Title { get; init; }

    /// <summary>One or two sentences, or a biography of up to about 100 words. The three cards look best when all are of a similar length.</summary>
    public required string Text { get; init; }

    /// <summary>The person's own name. Without one, the title is the headline.</summary>
    public string? Name { get; init; }

    /// <summary>Such as "Founder".</summary>
    public string? Role { get; init; }

    /// <summary>
    /// A real photo, used with permission. Without one, a little astronaut stands in for them.
    /// Square, about 1000 pixels wide, with the face in the middle.
    /// </summary>
    public string? Photo { get; init; }
}

/// <summary>
/// The three people under Our Team, from left to right.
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
