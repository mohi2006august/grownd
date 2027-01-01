namespace Grownd.Web.Features.Team;

/// <summary>One of the people who lead GROWND. Each says hello on the About page, beside an ID card.</summary>
public record TeamMember
{
    /// <summary>The whole name, as it should stand on the card. The first part of it says hello.</summary>
    public required string Name { get; init; }

    /// <summary>Such as "Tech Lead".</summary>
    public required string Role { get; init; }

    /// <summary>
    /// A real photo, used with permission. Without one, a little astronaut stands in for them.
    /// Square, about 1000 pixels wide, with the face in the middle.
    /// </summary>
    public string? Photo { get; init; }

    /// <summary>Who they are in their own words, such as "I'm a …": one or two paragraphs, up to about 150 words. They stand beside the card.</summary>
    public IReadOnlyList<string> Words { get; init; } = [];

    /// <summary>Puts the words on a sheet of paper, signed with the name and the role. For a longer message, up to about 250 words.</summary>
    public Letter? Letter { get; init; }

    /// <summary>For the back of the card: up to four short facts, each with a name, such as "Favourite experiment".</summary>
    public IReadOnlyList<(string Name, string Value)> Facts { get; init; } = [];
}

/// <summary>What a letter has besides its words. The first line stands in large letters.</summary>
public record Letter(string Heading, string FirstLine, string Goodbye);

/// <summary>
/// The people on the About page, from the top. To tell more about someone, put the photo in wwwroot/img/team and add to their line:
/// new() { Name = "First Last", Role = "Tech Lead", Photo = "/img/team/first.webp", Words = ["I'm a …", "I love …"], Facts = [("Favourite experiment", "…")] },
/// </summary>
public static class Crew
{
    public static IReadOnlyList<TeamMember> All { get; } =
    [
        new()
        {
            Name = "Shirin Shaikh", Role = "Founder & Director", Photo = "/img/team/shirin.webp",
            Letter = new("A message from our founder", "A little curiosity can change the way we see the world.", "Let’s grow curious together."),
            Words =
            [
                "As someone with a background in Microbiology and Molecular Cell Biology, I have always been fascinated by science and the incredible things happening all around us. Throughout my journey, I realised that some of the most exciting moments in learning happen when we get to explore, experiment and discover things for ourselves.",
                "That is what inspired me to start GROWND.",
                "I wanted to create something that makes science exciting and accessible to children – a place where learning goes beyond textbooks, where questions are encouraged, creativity is celebrated and curiosity has room to grow.",
                "Through our science-themed parties, after-school clubs and interactive workshops, we hope to give children the opportunity to discover the joy of STEM in a fun, hands-on way. Whether they are creating their first experiment, solving a mystery or building something from scratch, every experience should leave them wanting to learn more.",
                "My vision for GROWND is to grow beyond activities and become a community that inspires the next generation of curious thinkers, creators and problem-solvers.",
                "Because every great discovery begins with a question.",
            ],
        },
        new()
        {
            Name = "Akshithi", Role = "Co-Founder & Tech Lead", Photo = "/img/team/akshithi.webp",
            Words =
            [
                "As Co-Founder and Tech Lead, I play a key role in shaping GROWND’s vision. I lead the creative and digital direction of GROWND, from shaping the website’s structure and aesthetics to turning ideas into thoughtful digital experiences. I enjoy exploring new possibilities, challenging the usual and finding ways to make good ideas even better. With an eye for detail and a love for innovation, I’m always thinking about what we can create next. After all, building something from the ground up should be just as exciting as the vision itself.",
                "Big ideas, bold creativity and a little obsession with perfection. ✨",
            ],
        },
        new()
        {
            Name = "Sneha Prakash Kamate", Role = "Social Media & Content Strategy Lead", Photo = "/img/team/sneha.webp",
            Words =
            [
                "I lead social media and content at GROWND. From planning what we post to making sure it feels consistent and engaging across every platform, I handle how GROWND shows up online. I also work on ideating new themes for our science clubs and science-themed events – always looking for ways to keep our offerings fresh, relevant, and distinctive.",
                "With a focus on creativity and audience engagement, I love translating scientific concepts into accessible experiences and compelling content. For me, it’s about making science feel interactive, inspiring, and approachable for the communities we serve.",
            ],
        },
    ];
}
