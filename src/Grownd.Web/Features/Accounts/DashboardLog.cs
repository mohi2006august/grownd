using Microsoft.AspNetCore.Http;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Writes down who did what in the dashboard, and from which connection. Without it nobody could say afterwards what someone who broke in has done.
/// On the server, "sudo grownd who" shows it, and "sudo grownd log" shows the warnings. Say who someone is with their email address, never with
/// anything a stranger typed, and never write down a password or what is in an enquiry.
/// </summary>
public class DashboardLog(ILogger<DashboardLog> log, IHttpContextAccessor visit)
{
    public void Write(string what) => log.LogInformation("{What} (from {Connection})", what, Connection);

    /// <summary>For what may be an attack.</summary>
    public void Warn(string what) => log.LogWarning("{What} (from {Connection})", what, Connection);

    private string Connection => visit.HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "the server";
}
