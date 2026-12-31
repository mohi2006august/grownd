namespace Grownd.Web.Features.Experiences;

/// <summary>One thing that GROWND offers. Its card, its page and its choice on the enquiry forms are made from this.</summary>
public record Experience
{
    public required string Slug { get; init; }
    public required string Name { get; init; }

    /// <summary>The title of its page in Google's results and on the browser's tab, in the words that people search for.</summary>
    public required string Title { get; init; }

    /// <summary>The words on its card, and at the top of its page unless <see cref="Intro"/> says more.</summary>
    public required string Summary { get; init; }
    public string Intro { get => field ?? Summary; init; }

    public IReadOnlyList<Scene> WhatToExpect { get; init; } = [];
    public IReadOnlyList<string> WhatTheyLearn { get; init; } = [];

    /// <summary>The link on its card.</summary>
    public string Link { get; init; } = "Explore This Experience";

    /// <summary>A picture in wwwroot/img, without ".webp", and what it shows.</summary>
    public required string Image { get; init; }
    public required string ImageAlt { get; init; }
    public int ImageWidth { get; init; } = 1540;
    public int ImageHeight { get; init; } = 1400;

    /// <summary>
    /// Its island in wwwroot/img/worlds: NAME.webp and NAME-phone.webp are at the top of its page, NAME-far.webp and NAME-near.webp on the Services page.
    /// Then what the island is, a colon, and what there is to see on it. From afar only the first half counts.
    /// </summary>
    public required string World { get; init; }
    public required string WorldAlt { get; init; }

    /// <summary>CSS colour theme: navy, sage, periwinkle, mint or sky.</summary>
    public required string Tone { get; init; }

    /// <summary>Whether the form for parents offers it. The form for schools offers everything.</summary>
    public bool ForParents { get; init; } = true;

    /// <summary>Its page in Views/Experiences. "Details" fits any experience; another name is a page made for this one alone.</summary>
    public string Page { get; init; } = "Details";
}

/// <summary>Something that children can expect: a picture in wwwroot/img/worlds, what it shows, and the words beside it.</summary>
public record Scene(string Picture, int Width, int Height, string Alt, string Text);

/// <summary>A heading with a line below it, for the lists on the pages.</summary>
public record Detail(string Title, string Text);
