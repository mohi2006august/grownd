using System.ComponentModel.DataAnnotations;

namespace Grownd.Web.Modules.Enquiries;

/// <summary>What a visitor sends us. Deliberately asks for nothing that identifies a child.</summary>
public class EnquiryForm
{
    public const string SomethingElse = "something-else";

    [Display(Name = "What would you like to ask about?")]
    [Required(ErrorMessage = "Choose what you would like to ask about")]
    [StringLength(60)]
    public string? Experience { get; set; }

    [Display(Name = "Your name")]
    [Required(ErrorMessage = "Enter your name")]
    [StringLength(100, ErrorMessage = "Your name must be 100 characters or fewer")]
    public string? Name { get; set; }

    [Display(Name = "Email address")]
    [Required(ErrorMessage = "Enter your email address")]
    [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", ErrorMessage = "Enter an email address in the correct format, like name@example.com")]
    [StringLength(254, ErrorMessage = "Your email address must be 254 characters or fewer")]
    public string? Email { get; set; }

    [Display(Name = "Phone number")]
    [RegularExpression(@"^[0-9+()\s\-]{7,25}$", ErrorMessage = "Enter a phone number using digits, like 020 7946 0000")]
    public string? Phone { get; set; }

    [Display(Name = "School or organisation")]
    [StringLength(150, ErrorMessage = "The school or organisation name must be 150 characters or fewer")]
    public string? Organisation { get; set; }

    [Display(Name = "Ages of the children")]
    [StringLength(60, ErrorMessage = "Ages must be 60 characters or fewer")]
    public string? Ages { get; set; }

    [Display(Name = "Roughly how many children?")]
    [RegularExpression(@"^[0-9]{1,4}$", ErrorMessage = "Enter the number of children in digits, like 15")]
    public string? GroupSize { get; set; }

    [Display(Name = "Postcode or area")]
    [StringLength(60, ErrorMessage = "The area must be 60 characters or fewer")]
    public string? Area { get; set; }

    [Display(Name = "When are you thinking of?")]
    [StringLength(100, ErrorMessage = "The date must be 100 characters or fewer")]
    public string? When { get; set; }

    [Display(Name = "What do you have in mind?")]
    [Required(ErrorMessage = "Tell us a little about what you have in mind")]
    [StringLength(2000, ErrorMessage = "Your message must be 2,000 characters or fewer")]
    public string? Message { get; set => field = value?.ReplaceLineEndings("\n"); } // a line break counts as one character here, as it does in the browser

    /// <summary>Hidden from people. Only automated spam fills it in.</summary>
    public string? Website { get; set; }
}
