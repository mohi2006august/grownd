using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace Grownd.Web.Features.Notifications;

/// <summary>The "Email" section of the settings. The password belongs on the server, never in the code.</summary>
public class EmailOptions
{
    public string Host { get; set; } = "";
    public int Port { get; set; } = 2525;
    public string User { get; set; } = "";
    public string Password { get; set; } = "";

    /// <summary>StartTls refuses to send anything unless the connection is encrypted. "None" is only for a test mailbox on your own computer.</summary>
    public SecureSocketOptions Security { get; set; } = SecureSocketOptions.StartTls;

    public string From { get; set; } = "";
    public string FromName { get; set; } = "GROWND website";

    /// <summary>Optional: a shared inbox that also gets every enquiry alert, besides the admins who have alerts switched on.</summary>
    public string AlertInbox { get; set; } = "";
}

/// <summary>Sends one plain text email over ordinary SMTP, so changing email provider only means changing the settings.</summary>
public class EmailSender(IOptions<EmailOptions> options)
{
    public async Task SendAsync(string to, string subject, string text, CancellationToken stop = default)
    {
        var settings = options.Value;
        if (settings.Host == "" || settings.From == "")
            throw new InvalidOperationException("Email has not been set up yet.");

        using var message = new MimeMessage();
        message.From.Add(new MailboxAddress(settings.FromName, settings.From));
        message.To.Add(new MailboxAddress("", to));
        message.Subject = subject;
        message.Body = new TextPart("plain") { Text = text };

        using var client = new SmtpClient { Timeout = 20_000 };
        await client.ConnectAsync(settings.Host, settings.Port, settings.Security, stop);
        if (settings.User != "")
            await client.AuthenticateAsync(settings.User, settings.Password, stop);
        await client.SendAsync(message, stop);

        // The email has been accepted. A problem while saying goodbye must not look like a failed email, or it would be sent twice.
        try { await client.DisconnectAsync(quit: true, stop); } catch (Exception) { }
    }
}
