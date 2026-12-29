using Microsoft.AspNetCore.Identity;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Refuses the passwords that someone would guess first. Words like GROWND are welcome in a password,
/// but they don't count: without them it still needs 8 letters or numbers, 5 of them different.
/// </summary>
public class ObviousPasswords : IPasswordValidator<AdminUser>
{
    private static readonly string[] GuessedFirst = ["password", "grownd", "qwerty", "123456", "letmein", "welcome", "london"];

    public Task<IdentityResult> ValidateAsync(UserManager<AdminUser> manager, AdminUser admin, string? password)
    {
        var words = GuessedFirst.Concat(admin.Name.Split(' ')).Concat(admin.Email!.Split('@')).Where(word => word.Length > 2);
        var rest = words.OrderByDescending(word => word.Length).Aggregate(password!, (left, word) => left.Replace(word, "", StringComparison.OrdinalIgnoreCase));
        var counted = rest.Where(char.IsLetterOrDigit).ToList();

        return Task.FromResult(rest == password || (counted.Count >= 8 && counted.Distinct().Count() >= 5)
            ? IdentityResult.Success
            : IdentityResult.Failed(new IdentityError { Code = "PasswordObvious", Description = "That one is easy to guess. Add another word or two. Your name, GROWND, London and words like “password” don’t count" }));
    }
}
