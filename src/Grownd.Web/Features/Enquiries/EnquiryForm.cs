using System.ComponentModel.DataAnnotations;
using System.Reflection;

namespace Grownd.Web.Features.Enquiries;

/// <summary>
/// What a visitor sends us. Parents and schools each have a form of their own, and this is what the two share. The labels, hints and
/// messages on the page come from these attributes. Neither form asks for anything that identifies a child.
/// </summary>
public abstract class EnquiryForm
{
    /// <summary>Its page. The thank-you page is right below it.</summary>
    public abstract string Address { get; }

    [Display(Name = "Your name")]
    [Required(ErrorMessage = "Enter your name")]
    [StringLength(100, ErrorMessage = "Your name must be 100 characters or fewer")]
    public virtual string? Name { get; set; }

    [Display(Name = "Email address")]
    [Required(ErrorMessage = "Enter your email address")]
    [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", ErrorMessage = "Enter an email address in the correct format, like name@example.com")]
    [StringLength(254, ErrorMessage = "Your email address must be 254 characters or fewer")]
    public virtual string? Email { get; set; }

    [Display(Name = "Contact number")]
    [Required(ErrorMessage = "Enter a contact number")]
    [RegularExpression(@"^[0-9+()\s\-]{7,25}$", ErrorMessage = "Enter a contact number using digits, like 020 7946 0000")]
    public string? Phone { get; set; }

    [StringLength(60)]
    public virtual string? Experience { get; set; }

    [StringLength(150, ErrorMessage = "The name of the school or organisation must be 150 characters or fewer")]
    public virtual string? Organisation { get; set; }

    [StringLength(60, ErrorMessage = "The age range must be 60 characters or fewer")]
    public virtual string? Ages { get; set; }

    [StringLength(60, ErrorMessage = "The location must be 60 characters or fewer")]
    public virtual string? Area { get; set; }

    [RegularExpression(@"^[0-9]{1,4}$", ErrorMessage = "Enter a number in digits, like 15")]
    public virtual string? GroupSize { get; set; }

    [StringLength(100, ErrorMessage = "The date must be 100 characters or fewer")]
    public virtual string? When { get; set; }

    [Display(Name = "Additional message", Description = "Please leave out children’s names, and any medical details. We can talk those through later.")]
    [StringLength(2000, ErrorMessage = "Your message must be 2,000 characters or fewer")]
    public string? Message { get; set => field = value?.ReplaceLineEndings("\n"); } // a line break counts as one character here, as it does in the browser

    /// <summary>Hidden from people. Only automated spam fills it in.</summary>
    public string? Website { get; set; }

    /// <summary>Hidden too: a number that every opened form gets once. However often that form arrives, it is saved once.</summary>
    public Guid SubmissionId { get; set; } = Guid.NewGuid();

    /// <summary>One of the attributes of a field. An attribute here counts for both forms, unless the form has one of its own.</summary>
    public T? Rule<T>(string field) where T : Attribute => GetType().GetProperty(field)!.GetCustomAttribute<T>();
}

/// <summary>"Let’s Explore Something Exciting!"</summary>
public class ParentEnquiryForm : EnquiryForm
{
    public override string Address => "/enquire";

    [Display(Name = "Parent/guardian name")]
    public override string? Name { get; set; }

    [Display(Name = "Type of experience")]
    [Required(ErrorMessage = "Choose a type of experience")]
    public override string? Experience { get; set; }

    [Display(Name = "Child’s age range", Description = "For example, 6 to 8")]
    [Required(ErrorMessage = "Enter an age range, like 6 to 8")]
    public override string? Ages { get; set; }

    [Display(Name = "Location/postcode", Description = "For example, SE15 or Hackney")]
    [Required(ErrorMessage = "Enter a location or a postcode")]
    public override string? Area { get; set; }

    [Display(Name = "Preferred date", Description = "A date, a month or “not sure yet”")]
    public override string? When { get; set; }

    [Display(Name = "Approximate number of children", Description = "A guess is fine")]
    public override string? GroupSize { get; set; }
}

/// <summary>"Bring GROWND to Your School"</summary>
public class SchoolEnquiryForm : EnquiryForm
{
    public override string Address => "/enquire/schools";

    [Display(Name = "Contact person’s name")]
    public override string? Name { get; set; }

    [Display(Name = "School or organisation name")]
    [Required(ErrorMessage = "Enter the name of your school or organisation")]
    public override string? Organisation { get; set; }

    [Display(Name = "Business email")]
    public override string? Email { get; set; }

    [Display(Name = "Type of partnership")]
    [Required(ErrorMessage = "Choose a type of partnership")]
    public override string? Experience { get; set; }

    [Display(Name = "Approximate number of students", Description = "A guess is fine")]
    public override string? GroupSize { get; set; }

    [Display(Name = "Preferred date or timeframe", Description = "A date, a term or “not sure yet”")]
    public override string? When { get; set; }
}
