using System.ComponentModel.DataAnnotations;
using Grownd.Web.Features.Enquiries;

namespace Grownd.Web.Areas.Admin.Models;

// What each form in the dashboard sends, with the message for every mistake.

public class SignInForm
{
    [Required(ErrorMessage = "Enter your email address")] public string? Email { get; set; }
    [Required(ErrorMessage = "Enter your password")] public string? Password { get; set; }
}

public class CodeForm
{
    [Required(ErrorMessage = "Enter the code")] public string? Code { get; set; }
}

public class NewPhoneForm
{
    [Required(ErrorMessage = "Enter your password")] public string? Password { get; set; }
}

public class ForgotPasswordForm
{
    [Required(ErrorMessage = "Enter your email address")] public string? Email { get; set; }
}

public class NewPasswordForm
{
    [Required(ErrorMessage = "Choose a password")]
    [StringLength(100, MinimumLength = 12, ErrorMessage = "Your password needs 12 to 100 characters")]
    public string? NewPassword { get; set; }

    [Compare(nameof(NewPassword), ErrorMessage = "The two passwords are not the same")]
    public string? NewPasswordAgain { get; set; }
}

public class ChangePasswordForm : NewPasswordForm
{
    [Required(ErrorMessage = "Enter the password you use now")] public string? CurrentPassword { get; set; }
}

public class AddAdminForm
{
    [Required(ErrorMessage = "Enter their name")]
    [StringLength(100, ErrorMessage = "Their name must be 100 characters or fewer")]
    public string? Name { get; set; }

    [Required(ErrorMessage = "Enter their email address")]
    [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", ErrorMessage = "Enter an email address in the correct format, like name@example.com")]
    [StringLength(254, ErrorMessage = "Their email address must be 254 characters or fewer")]
    public string? Email { get; set; }

    public bool GetsAlerts { get; set; } = true;

    /// <summary>The password of whoever adds them.</summary>
    [Required(ErrorMessage = "Enter your own password")] public string? Password { get; set; }
}

public class UpdateEnquiryForm
{
    [Required(ErrorMessage = "Choose a status")] public EnquiryStatus? Status { get; set; }
    [StringLength(500, ErrorMessage = "The note must be 500 characters or fewer")] public string? Note { get; set; }

    /// <summary>Which version of the enquiry the admin was looking at.</summary>
    public int Version { get; set; }
}
