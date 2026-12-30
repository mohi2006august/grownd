using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace Grownd.Web;

/// <summary>
/// Counts how often one internet connection does something, to slow down spam and password guessing.
/// The counts are kept in memory only, for as long as the limit needs them: nobody's address is saved.
/// </summary>
public sealed class ConnectionLimiter : IDisposable
{
    private static readonly TimeSpan TenMinutes = TimeSpan.FromMinutes(10);

    private readonly PartitionedRateLimiter<(string What, string Who, int Limit, TimeSpan Time)> _counts =
        PartitionedRateLimiter.Create<(string What, string Who, int Limit, TimeSpan Time), (string, string)>(key =>
            RateLimitPartition.GetFixedWindowLimiter((key.What, key.Who), _ =>
                new FixedWindowRateLimiterOptions { PermitLimit = key.Limit, Window = key.Time }));

    /// <summary>False when this connection has done it often enough. Without a time, that is within ten minutes.</summary>
    public bool Allows(HttpContext context, string what, int limit, TimeSpan? time = null) => Allows(Connection(context), what, limit, time);

    /// <summary>The same for something else than a connection, such as one admin's account.</summary>
    public bool Allows(string who, string what, int limit, TimeSpan? time = null)
    {
        using var lease = _counts.AttemptAcquire((what, who, limit, time ?? TenMinutes));
        return lease.IsAcquired;
    }

    /// <summary>True when that was the last time for now, so that the log can say it once and not at every further try.</summary>
    public bool IsUsedUp(string who, string what, int limit, TimeSpan? time = null) => _counts.GetStatistics((what, who, limit, time ?? TenMinutes)) is { CurrentAvailablePermits: 0 };

    public static string Connection(HttpContext context) => Connection(context.Connection.RemoteIpAddress);

    /// <summary>One home or office shares an IPv4 address, or the first 48 bits of an IPv6 address. Many homes get a whole range of those, and would otherwise count as hundreds.</summary>
    private static string Connection(IPAddress? address) => address switch
    {
        null => "unknown",
        { IsIPv4MappedToIPv6: true } => address.MapToIPv4().ToString(),
        { AddressFamily: AddressFamily.InterNetworkV6 } => Convert.ToHexString(address.GetAddressBytes(), 0, 6),
        _ => address.ToString(),
    };

    public void Dispose() => _counts.Dispose();
}
