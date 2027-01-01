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
            Slug = "stem-workshops", Name = "STEM Workshops", Tone = "navy", Page = "Workshops", Link = "Discover STEM Workshops", Title = "STEM and science workshops for children in London",
            Summary = "Our workshops turn fascinating scientific ideas into unforgettable hands-on experiences. Each workshop is built around an exciting theme where children get to experiment, create, investigate and discover science for themselves.",
            Intro = "Our workshops turn fascinating scientific ideas into unforgettable hands-on experiences.",
            Image = "workshops", ImageAlt = "A toy-like white and teal rocket lifting off from a pile of soft clouds", ImageWidth = 1400,
            World = "lab", WorldAlt = "A little lab on a floating island: an observatory with its telescope out, a plant in a flask with an atom for a flower, gears, a robot arm and small astronauts at a workbench",
        },
        new()
        {
            Slug = "after-school-clubs", Name = "After-School STEM Clubs", Tone = "sage", Page = "Clubs", Link = "Discover STEM Clubs", Title = "After-school science and STEM clubs in London",
            Summary = "Weekly sessions at partner primary schools, delivered across the school term. Children get to experiment, build, investigate and discover something new.",
            Intro = "GROWND partners with primary schools to bring exciting, hands-on STEM experiences directly to their school communities.",
            Image = "clubs", ImageAlt = "A light bulb wired to a teal battery", ImageHeight = 1260,
            World = "club", WorldAlt = "A little school with its front open, on a floating island: a room each for experiments, building, plants and coding, a telescope on the roof, school bags on a bench and three small astronauts with a giant jigsaw",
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
            Slug = "schools", Name = "School Programmes", Tone = "mint", Link = "Bring GROWND to Your School", ForParents = false, Page = "Schools", Title = "STEM and science programmes for schools in London",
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
