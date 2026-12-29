using System.Security.Cryptography;
using Microsoft.AspNetCore.Diagnostics;

namespace Grownd.Web;

/// <summary>
/// Gives every unexpected error a number, such as E-7K4M2QXB. The visitor sees only that number, and the log has it next to what went wrong.
/// The log gets the page's path but not what follows the "?", which can be a name someone searched for.
/// </summary>
public class ErrorNumbers(ILogger<ErrorNumbers> log) : IExceptionHandler
{
    public const string Key = "ErrorNumber";

    public ValueTask<bool> TryHandleAsync(HttpContext context, Exception error, CancellationToken stop)
    {
        var number = "E-" + RandomNumberGenerator.GetString("BCDFGHJKMNPQRSTVWXYZ23456789", 8);
        context.Items[Key] = number;
        var path = context.Features.Get<IExceptionHandlerPathFeature>()?.Path; // the page that broke, because the request itself already points to the error page
        log.LogError(error, "{Number}: {Method} {Path} failed.", number, context.Request.Method, path);
        return ValueTask.FromResult(false); // false: go on and show the error page
    }
}
