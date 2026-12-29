namespace Grownd.Web.Features.Notifications;

/// <summary>
/// dotnet Grownd.Web.dll email someone@example.com
/// Sends one email now, and shows what the email service answers. Without it, the reason why emails don't arrive is only in the log.
/// </summary>
public static class TestEmailCommand
{
    public static async Task<int> RunAsync(IServiceProvider services, string to)
    {
        if (services.GetService<EmailSender>() is not { } email)
        {
            Console.Error.WriteLine("There is no database connection. Set ConnectionStrings:Grownd first (see README.md).");
            return 1;
        }

        try
        {
            await email.SendAsync(to, "A test from the GROWND website", "This is a test. Emails from the GROWND website arrive here.");
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"The email was not sent. The reason: {e.Message}");
            return 1;
        }

        Console.WriteLine($"The email service has taken a test for {to}. If it isn't there in a few minutes, look in the junk folder.");
        return 0;
    }
}
