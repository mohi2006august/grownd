using Grownd.Web.Features.Experiences;

namespace Grownd.Web.Features.Safety;

/// <summary>
/// What GROWND does to keep children safe. The Safety page and its place in the menu appear together with the first answer.
/// Until then, /safety leads to the questions on the page Our Story.
/// </summary>
public record SafetyAnswers
{
    /// <summary>A question that parents and schools ask, and GROWND's answer to it.</summary>
    public IReadOnlyList<Detail> Answers { get; init; } = [];

    /// <summary>Whom to tell about a worry.</summary>
    public SafeguardingLead? Lead { get; init; }

    /// <summary>The policies that anyone may read.</summary>
    public IReadOnlyList<Policy> Policies { get; init; } = [];

    public bool AreReady => Answers.Count > 0;

    /// <summary>Where someone finds out about safety today.</summary>
    public string Address => AreReady ? "/safety" : "/about/our-story#safety";

    /// <summary>
    /// Only what is already in place, in GROWND's own words. Nothing that is still being planned belongs here. Fill it in like this:
    /// Answers = [new("Who will be with the children?", "…"), new("What about first aid?", "…")],
    /// Lead = new("First Last", "safeguarding@example.co.uk", "020 …"),
    /// Policies = [new("Safeguarding policy", "/policies/safeguarding.pdf")],
    /// </summary>
    public static SafetyAnswers Confirmed { get; } = new();
}

/// <summary>The person who is responsible for safeguarding, and how to reach them.</summary>
public record SafeguardingLead(string Name, string Email, string? Phone = null);

/// <summary>A document in wwwroot, such as "/policies/safeguarding.pdf".</summary>
public record Policy(string Name, string File);
