namespace Grownd.Web.Modules.Experiences;

/// <summary>
/// The experiences GROWND offers. Add one here and it gains a page, a navigation link,
/// a home page panel and an option on the enquiry form. Saved enquiries keep the slug, so
/// do not change the slug of an experience that people have already asked about.
/// </summary>
public static class ExperienceCatalogue
{
    public static IReadOnlyList<Experience> All { get; } =
    [
        new()
        {
            Slug = "workshops-and-events", Name = "Workshops and events", NavName = "Workshops", Category = "STEM", Tone = "navy",
            Headline = "A science event worth talking about at dinner",
            Summary = "Hands-on STEM sessions for community days, festivals, holiday programmes and family events.",
            Intro = "Children build, test, launch and mix for themselves. You tell us about your event and the people coming. We plan a session around both.",
            Image = "workshops", ImageAlt = "A toy-like white and teal rocket lifting off from a pile of soft clouds",
            DetailsProp = "plane", IdeasProp = "gears",
            DetailsHeading = "How a workshop fits your event",
            Details =
            [
                new("Built around your space", "A hall, a classroom, a library corner or a garden. Tell us what you have and we will suggest what works in it."),
                new("Matched to the ages coming", "A session for five-year-olds is a different session from one for teenagers. We plan for the group you expect."),
                new("Everyone gets a turn", "The point is doing, not watching. Activities are chosen so children have something in their own hands."),
            ],
            IdeasHeading = "Themes to start from",
            Ideas =
            [
                new("Forces and flight", "Paper rockets, gliders and the question of why one goes further than another."),
                new("Colour and chemistry", "Mixing, fizzing and separating, using everyday kitchen science."),
                new("Build it, break it", "Bridges and towers made from simple materials, then loaded until they give."),
            ],
            HelpfulToKnow = ["Your venue or area", "The date, or a rough month", "How many children, and their ages", "Whether you want one session or several through the day"],
            Questions =
            [
                new("Can you run something outdoors?", "Often, yes, though some activities need shelter from wind and rain. Tell us about the space and we will talk through what suits it."),
                new("We have a very mixed age group. Is that a problem?", "No. Tell us the spread when you enquire, so the session can be planned with younger and older children in mind."),
            ],
            AsksForOrganisation = true,
        },
        new()
        {
            Slug = "after-school-clubs", Name = "After-school clubs", NavName = "Clubs", Category = "STEM", Tone = "sage",
            Headline = "The club they ask to stay late for",
            Summary = "Regular STEM clubs where ideas carry over from one week to the next.",
            Intro = "A one-off experiment is fun. A club gives children time to get something wrong, change it and try again the following week.",
            Image = "clubs", ImageAlt = "A glowing light bulb wired to a teal battery", ImageWidth = 1540, ImageHeight = 1260,
            DetailsProp = "sprout", IdeasProp = "arm",
            DetailsHeading = "What makes a good club",
            Details =
            [
                new("A thread through the term", "Sessions connect, so what children find out one week is useful the next."),
                new("Room to try again", "Projects have more than one right answer. Children test, adjust and compare."),
                new("Something to tell you about", "They come home with a question, a model or a story about what went wrong."),
            ],
            IdeasHeading = "Projects to start from",
            Ideas =
            [
                new("Make a circuit", "Light a bulb, add a switch, then design something that needs both."),
                new("Grow and measure", "Seeds, soil and light, with a record of what changed and why."),
                new("Machines that move", "Levers, wheels and pulleys, joined up into one contraption."),
            ],
            HelpfulToKnow = ["The school, or your nearest one", "The ages or year groups", "Which days could work", "Whether you are asking as a parent or as a school"],
            Questions =
            [
                new("I'm a parent. Can I ask for a club at my child's school?", "Yes. Send an enquiry with the school's name. A club needs the school's agreement, so we will talk you through the next step."),
                new("Can I book a place online?", "Not at the moment. Send an enquiry and the team will contact you directly to talk about what is available."),
            ],
            AsksForOrganisation = true,
        },
        new()
        {
            Slug = "birthday-parties", Name = "Science birthday parties", NavName = "Parties", Category = "STEM", Tone = "periwinkle",
            Headline = "A birthday party with real experiments in it",
            Summary = "Fizzing, floating, glowing science parties, planned around the birthday child.",
            Intro = "Tell us what they are into at the moment: space, slime, volcanoes or all three. We will plan a party where the guests do the science.",
            Image = "parties", ImageAlt = "A flask of aqua liquid foaming over between two balloons", ImageWidth = 1540, ImageHeight = 1400,
            DetailsProp = "planet", IdeasProp = "tubes",
            DetailsHeading = "Planned with you",
            Details =
            [
                new("Starts with their favourite thing", "The birthday child's interests set the theme, so it feels like their party."),
                new("Something for every guest to do", "Hands-on activities, not a show they have to sit still for."),
                new("Clear before the day", "We agree the timings, the space and what each of us brings when we speak, so there are no surprises."),
            ],
            IdeasHeading = "Party themes to start from",
            Ideas =
            [
                new("Potion lab", "Colour changes, bubbles and a foaming finale."),
                new("Mission to space", "Rockets, craters and a launch countdown."),
                new("Slime and goo", "Stretchy, bouncy, peculiar materials, and what makes them behave that way."),
            ],
            HelpfulToKnow = ["The age they are turning", "Roughly how many guests", "Your venue or postcode area", "Preferred dates"],
            Questions =
            [
                new("Can the party be at our home?", "Tell us about the space when you enquire. Some activities need more room, or a floor that can be wiped, and we will suggest ones that fit."),
                new("What if a guest has an allergy or needs extra support?", "Please mention that it matters when you enquire, without naming the child. We will go through the details with you when we speak."),
                new("How much does a party cost?", "It depends on the group, the place and the plan. We will give you a price when we talk, before you commit to anything."),
            ],
        },
        new()
        {
            Slug = "schools", Name = "School partnerships", NavName = "Schools", Category = "STEM", Tone = "mint",
            Headline = "Practical science, planned with your teachers",
            Summary = "Workshops, science days and clubs that support what your pupils are already learning.",
            Intro = "Tell us the year group and what they are studying. We will suggest hands-on sessions that fit your timetable, your space and your topic.",
            Image = "schools", ImageAlt = "A white microscope on a teal base with a lime specimen on its stage",
            DetailsProp = "magnifier", IdeasProp = "clipboard",
            DetailsHeading = "Ways to work together",
            Details =
            [
                new("A single workshop", "One class or year group, one topic, one practical session."),
                new("A science day or week", "A run of sessions so that several classes, or the whole school, can take part."),
                new("A regular club", "An after-school STEM club, planned around your site and your term dates."),
            ],
            IdeasHeading = "What we can plan together",
            Ideas =
            [
                new("Curriculum links", "Tell us the topic or objective, and we will talk through activities that support it."),
                new("Practical arrangements", "Space, set-up time, staffing and materials, agreed before the day."),
                new("Your visitor checks", "Send us your school's requirements for visiting providers and we will go through them with you before any visit is confirmed."),
            ],
            HelpfulToKnow = ["Your school's name and area", "Year groups and number of pupils", "The topic, if you have one", "Dates to aim for or avoid"],
            Questions =
            [
                new("Can you work with secondary pupils?", "Yes. GROWND works with ages 4 to 16, and sessions are planned for the year group you have in mind."),
                new("Do we have to decide everything before getting in touch?", "No. A year group and a rough idea is plenty to start a conversation."),
            ],
            AsksForOrganisation = true,
        },
    ];

    public static Experience? Find(string? slug) =>
        All.FirstOrDefault(e => string.Equals(e.Slug, slug, StringComparison.OrdinalIgnoreCase));

    /// <summary>The name to show for a saved enquiry: "Something else" too, and the slug itself if the experience is no longer offered.</summary>
    public static string NameOf(string slug) => slug == "something-else" ? "Something else" : Find(slug)?.Name ?? slug;
}
