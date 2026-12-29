using Grownd.Web.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// dotnet Grownd.Web.dll admin someone@example.com "Their Name"
/// Makes the first account, because there is no public sign-up page. It is also the way back in when email is not working or a phone is lost:
/// for an account that exists, it switches the account on and forgets its phone. Both times it prints a link to choose a password.
/// </summary>
public static class AddAdminCommand
{
    public static async Task<int> RunAsync(IServiceProvider services, string email, string name)
    {
        await using var scope = services.CreateAsyncScope();
        if (scope.ServiceProvider.GetService<AppDbContext>() is not { } db)
        {
            Console.Error.WriteLine("There is no database connection. Set ConnectionStrings:Grownd first (see README.md).");
            return 1;
        }

        await db.Database.MigrateAsync();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AdminUser>>();
        var accounts = scope.ServiceProvider.GetRequiredService<AccountService>();

        var admin = await users.FindByEmailAsync(email);
        if (admin is null)
        {
            admin = new AdminUser { Name = name, UserName = email, Email = email };
            var result = await accounts.AddAsync(admin);
            if (!result.Succeeded)
            {
                Console.Error.WriteLine(string.Join(Environment.NewLine, result.Errors.Select(e => e.Description)));
                return 1;
            }
        }
        else
        {
            await accounts.ForgetPhoneAsync(admin);
            await accounts.SwitchAsync(admin, on: true);
        }

        Console.WriteLine($"Open this link to choose a password for {admin.Email}. It works once, for 24 hours:");
        Console.WriteLine(await accounts.PasswordLinkAsync(admin));
        return 0;
    }
}
