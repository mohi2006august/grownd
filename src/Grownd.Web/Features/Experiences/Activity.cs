namespace Grownd.Web.Features.Experiences;

/// <summary>One activity that people can explore, such as a workshop on one theme.</summary>
public record Activity
{
    public required string Slug { get; init; }
    public required string Name { get; init; }

    /// <summary>The slug of the experience that it is part of.</summary>
    public required string Experience { get; init; }

    /// <summary>Biology, Chemistry, Physics, Space, Technology or Engineering.</summary>
    public required string Category { get; init; }
    public required int FromAge { get; init; }
    public required int ToAge { get; init; }

    /// <summary>Such as "45 minutes".</summary>
    public required string Duration { get; init; }

    /// <summary>Where GROWND offers it.</summary>
    public required string Location { get; init; }

    public required string Summary { get; init; }
    public required string Text { get; init; }

    /// <summary>A real photograph, used with permission, and what it shows. Such as "/img/activities/volcano.webp".</summary>
    public required string Photo { get; init; }
    public required string PhotoAlt { get; init; }
}

/// <summary>What someone picked under "Find an Experience". Null means any.</summary>
public record ActivityFilter(string? Type, string? Category, int? Age, string? Location)
{
    public bool Fits(Activity a) =>
        (Type is null || Type == a.Experience) && (Category is null || Category == a.Category) &&
        (Age is null || (a.FromAge <= Age && Age <= a.ToAge)) && (Location is null || Location == a.Location);
}

/// <summary>
/// The activities that GROWND has confirmed. "Find an Experience" on the experiences page appears together with the first one.
/// Nothing that is still being planned belongs here.
/// </summary>
public static class ActivityCatalogue
{
    public static IReadOnlyList<Activity> All { get; } = [];
}
