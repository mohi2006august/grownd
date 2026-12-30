namespace Grownd.Web.Features.Experiences;

/// <summary>
/// The experiences, in GROWND's own words. Add one here and it gains a card, a page and a choice on the enquiry forms. Nothing that GROWND
/// is still planning belongs here.
/// Saved enquiries keep the slug, so do not change the slug of something that people have already asked about.
/// </summary>
public static class ExperienceCatalogue
{
    public static IReadOnlyList<Experience> All { get; } =
    [
        new()
        {
            Slug = "stem-workshops", Name = "STEM Workshops", Tone = "navy", Link = "Discover STEM Workshops",
            Summary = "Interactive experiences designed to introduce children to different areas of science, technology, engineering and creativity. Children are encouraged to experiment, investigate and learn through practical activities.",
            Intro = "Explore the fascinating world of STEM through practical activities, creative challenges and exciting discoveries.",
            WhatToExpect = ["Opportunities to investigate scientific ideas", "Practical activities and experiments", "Creative problem-solving challenges", "Teamwork and collaboration"],
            WhatTheyLearn = ["Scientific thinking", "Observation and exploration", "Problem-solving", "Creativity and experimentation"],
            Image = "workshops", ImageAlt = "A toy-like white and teal rocket lifting off from a pile of soft clouds", ImageWidth = 1400,
        },
        new()
        {
            Slug = "science-events", Name = "Special Science Events", Tone = "periwinkle", Page = "Events",
            Summary = "Unique science experiences for community events, family activities and special occasions. We aim to make every event an opportunity to explore, discover and have fun.",
            Image = "events", ImageAlt = "A flask of aqua liquid foaming over between two balloons",
        },
        new()
        {
            Slug = "schools", Name = "School Programmes", Tone = "mint", Link = "Bring GROWND to Your School", ForParents = false, Page = "Schools",
            Summary = "Opportunities for schools and educational organisations to bring engaging STEM experiences into their learning environments.",
            Image = "schools", ImageAlt = "A white microscope on a teal base with a lime specimen on its stage", ImageWidth = 1400,
        },
    ];

    /// <summary>Everything that people can ask about: the experiences, and "Something else".</summary>
    public static IReadOnlyList<(string Slug, string Name, string Category)> Choices { get; } =
        [.. All.Select(e => (e.Slug, e.Name, "STEM")), ("something-else", "Something else", "Other")];

    /// <summary>What one of the two forms offers.</summary>
    public static IEnumerable<(string Slug, string Name)> ChoicesFor(bool schools) =>
        from choice in Choices
        where schools || Find(choice.Slug) is not { ForParents: false }
        select (choice.Slug, choice.Name);

    public static Experience? Find(string? slug) =>
        All.FirstOrDefault(e => string.Equals(e.Slug, slug, StringComparison.OrdinalIgnoreCase));
}
