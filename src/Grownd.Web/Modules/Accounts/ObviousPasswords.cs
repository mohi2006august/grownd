using Microsoft.AspNetCore.Identity;

namespace Grownd.Web.Modules.Accounts;

/// <summary>Refuses the passwords that someone would guess first.</summary>
public class ObviousPasswords : IPasswordValidator<AdminUser>
{
    private static readonly string[] GuessedFirst = ["password", "grownd", "qwerty", "123456", "letmein", "welcome", "london"];

    public Task<IdentityResult> ValidateAsync(UserManager<AdminUser> manager, AdminUser admin, string? password)
    {
        var words = GuessedFirst.Concat(admin.Name.Split(' ')).Append(admin.Email!.Split('@')[0]).Where(word => word.Length > 2);
        return Task.FromResult(words.Any(word => password!.Contains(word, StringComparison.OrdinalIgnoreCase))
            ? IdentityResult.Failed(new IdentityError { Code = "PasswordObvious", Description = "That one is easy to guess. Leave out your name, GROWND, London, and words like “password” or “123456”" })
            : IdentityResult.Success);
    }
}
