using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace Grownd.Web;

/// <summary>
/// Counts how often one internet connection does something in ten minutes, to slow down spam and password guessing.
/// The counts are kept in memory only: nobody's address is saved.
/// </summary>
public sealed class ConnectionLimiter : IDisposable
{
    private readonly PartitionedRateLimiter<(string What, string Who, int Limit)> _counts =
        PartitionedRateLimiter.Create<(string What, string Who, int Limit), (string, string)>(key =>
            RateLimitPartition.GetFixedWindowLimiter((key.What, key.Who), _ =>
                new FixedWindowRateLimiterOptions { PermitLimit = key.Limit, Window = TimeSpan.FromMinutes(10) }));

    public bool Allows(HttpContext context, string what, int limit)
    {
        using var lease = _counts.AttemptAcquire((what, Connection(context.Connection.RemoteIpAddress), limit));
        return lease.IsAcquired;
    }

    /// <summary>One home or office shares an IPv4 address, or the first half of an IPv6 address.</summary>
    private static string Connection(IPAddress? address) => address switch
    {
        null => "unknown",
        { IsIPv4MappedToIPv6: true } => address.MapToIPv4().ToString(),
        { AddressFamily: AddressFamily.InterNetworkV6 } => Convert.ToHexString(address.GetAddressBytes(), 0, 8),
        _ => address.ToString(),
    };

    public void Dispose() => _counts.Dispose();
}
