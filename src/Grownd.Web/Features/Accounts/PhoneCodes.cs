using System.Buffers.Binary;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;

namespace Grownd.Web.Features.Accounts;

/// <summary>
/// Checks the codes from the app on an admin's phone (RFC 6238). ASP.NET Core Identity would take each code for two and a half minutes, as often as someone
/// types it. Here a code works once, and only while the phone shows it or half a minute before and after that.
/// </summary>
public class PhoneCodes(TimeProvider clock) : AuthenticatorTokenProvider<AdminUser>
{
    private const string Ours = "GROWND", LastUsed = "LastPhoneCode";

    public override async Task<bool> ValidateAsync(string purpose, string token, UserManager<AdminUser> users, AdminUser admin)
    {
        if (await users.GetAuthenticatorKeyAsync(admin) is not { Length: > 0 } key)
            return false;

        var now = clock.GetUtcNow().ToUnixTimeSeconds() / 30; // the number of half minutes since 1970, which the phone knows too
        for (var time = now - 1; time <= now + 1; time++)
        {
            if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(CodeAt(time, key)), Encoding.UTF8.GetBytes(token)))
                continue;
            if (long.TryParse(await users.GetAuthenticationTokenAsync(admin, Ours, LastUsed), CultureInfo.InvariantCulture, out var used) && time <= used)
                return false;
            // If the same code arrives twice in the same moment, only one of the two can save this.
            return (await users.SetAuthenticationTokenAsync(admin, Ours, LastUsed, time.ToString(CultureInfo.InvariantCulture))).Succeeded;
        }
        return false;
    }

    private static string CodeAt(long time, string key)
    {
        var bits = string.Concat(key.Select(letter => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(letter).ToString("b5")));
        byte[] secret = [.. Enumerable.Range(0, bits.Length / 8).Select(i => Convert.ToByte(bits.Substring(i * 8, 8), 2))];
        var moment = new byte[8];
        BinaryPrimitives.WriteInt64BigEndian(moment, time);
        var hash = HMACSHA1.HashData(secret, moment);
        return ((BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(hash[^1] & 15)) & int.MaxValue) % 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
    }
}
