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
            Slug = "stem-workshops", Name = "STEM Workshops", Tone = "navy", Link = "Discover STEM Workshops", Title = "STEM workshops for children in London",
            Summary = "Interactive experiences designed to introduce children to different areas of science, technology, engineering and creativity. Children are encouraged to experiment, investigate and learn through practical activities.",
            Intro = "Explore the fascinating world of STEM through practical activities, creative challenges and exciting discoveries.",
            WhatToExpect =
            [
                new("dome", 682, 578, "A small observatory with its telescope out", "Opportunities to investigate scientific ideas"),
                new("trial", 643, 518, "Test tubes in a rack beside a flask that foams over", "Practical activities and experiments"),
                new("wheels", 667, 781, "Three gears that turn each other", "Creative problem-solving challenges"),
                new("together", 598, 460, "Two small astronauts beside the tower of blocks they have built", "Teamwork and collaboration"),
            ],
            WhatTheyLearn = ["Scientific thinking", "Observation and exploration", "Problem-solving", "Creativity and experimentation"],
            Image = "workshops", ImageAlt = "A toy-like white and teal rocket lifting off from a pile of soft clouds", ImageWidth = 1400,
            World = "lab", WorldAlt = "A little lab on a floating island: an observatory with its telescope out, a plant in a flask with an atom for a flower, gears, a robot arm and small astronauts at a workbench",
        },
        new()
        {
            Slug = "science-events", Name = "Special Science Events", Tone = "periwinkle", Page = "Events", Title = "Special science events for children in London",
            Summary = "Unique science experiences for community events, family activities and special occasions. We aim to make every event an opportunity to explore, discover and have fun.",
            Image = "events", ImageAlt = "A flask of aqua liquid foaming over between two balloons",
            World = "fair", WorldAlt = "A little science fair on a floating island: a striped tent, strings of flags, a rocket, a stall with test tubes and three small astronauts",
        },
        new()
        {
            Slug = "schools", Name = "School Programmes", Tone = "mint", Link = "Bring GROWND to Your School", ForParents = false, Page = "Schools", Title = "STEM programmes for schools in London",
            Summary = "Opportunities for schools and educational organisations to bring engaging STEM experiences into their learning environments.",
            Image = "schools", ImageAlt = "A white microscope on a teal base with a lime specimen on its stage", ImageWidth = 1400,
            World = "school", WorldAlt = "A little school on a floating island: a microscope as tall as its roof, a bus, a hopscotch and three small astronauts",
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
