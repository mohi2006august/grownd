using System.Globalization;

namespace Grownd.Web;

/// <summary>Times are saved in UTC and shown in London time, so summer time is always right.</summary>
public static class LondonTime
{
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("Europe/London");

    public static DateTime From(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Zone);
    public static DateOnly DateOf(DateTime utc) => DateOnly.FromDateTime(From(utc));

    public static string Show(DateTime utc) => From(utc).ToString("d MMMM yyyy, HH:mm", CultureInfo.InvariantCulture);
    public static string Show(DateOnly date) => date.ToString("d MMMM yyyy", CultureInfo.InvariantCulture);
}
