using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace Grownd.Web.Features.Enquiries;

/// <summary>
/// An email address that can exist, without the usual typing mistakes: gmial.com, gmail.co.uk (Google has no such addresses), or .con at the end.
/// The browser checks the same pattern (site.js), so it has to work there too.
/// </summary>
public class EmailAddressThatCanExistAttribute() : RegularExpressionAttribute(
    @"^(?!\.)(?!.*\.[.@])" +
    @"(?!.*@(?:gmial|gmal|gmai|gmil|gamil|gnail|gmaill|gmali|hotmial|hotmal|hotmai|hotmil|hotmaill|hotnail|homail|outlok|outloo|oulook|outllook|yaho|yahooo|yhoo|iclod|icoud|iclould)\.)" +
    @"(?!.*(?:@(?:gmail|hotmail|outlook|icloud|yahoo)\.(?:co|cm|om)|@(?:gmail|icloud)\.co\.uk|\.(?:con|cmo|ocm|comm|coom|vom|xom|cim|cpm|couk))$)" +
    @"[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[\p{L}0-9-]+\.)+\p{L}[\p{L}0-9-]+$")
{
    public override bool IsValid(object? value) => base.IsValid((value as string)?.Trim().ToLowerInvariant());
}

/// <summary>
/// A phone number that can exist: a British one with all its digits, or + and a country code. Spaces, brackets and hyphens do not matter.
/// It refuses expensive numbers (09), and made-up ones: eight equal digits in a row, or 12345678 in either direction. The browser checks the same pattern.
/// </summary>
public partial class PhoneNumberThatCanExistAttribute() : RegularExpressionAttribute(
    @"^(?!.*([0-9])\1{7})(?!.*(?:12345678|87654321))" +
    @"(?:(?:(?:\+|00)?440?|0)(?:1[0-9]{8,9}|[2357][0-9]{9}|8[0-9]{8,9})|(?:\+|00)(?!44|0)[0-9]{8,15})$")
{
    public override bool IsValid(object? value) => value is not string { Length: > 0 } typed || Regex.IsMatch(Plain(typed), Pattern);

    /// <summary>One way of writing it, so that the dashboard shows and dials the right number: 07700 900123, 020 7946 0000 or +33199001234.</summary>
    public static string Tidy(string typed)
    {
        var number = Plain(typed);
        if (British().Match(number) is not { Success: true } british)
            return "+" + number.TrimStart('+', '0');

        number = "0" + british.Groups[1].Value;
        var (first, second) = number.StartsWith("02") ? (3, 7) : FourDigitCode().IsMatch(number) ? (4, 7) : (5, number.Length);
        return $"{number[..first]} {number[first..second]} {number[second..]}".Trim();
    }

    private static string Plain(string typed) => NoPartOfTheNumber().Replace(typed, "");

    /// <summary>Letters stay in, so that "ask for Sam" is refused and not cut out.</summary>
    [GeneratedRegex(@"[^\p{L}\p{N}+]")]
    private static partial Regex NoPartOfTheNumber();

    [GeneratedRegex(@"^(?:(?:\+|00)?440?|0)([1-9].+)$")]
    private static partial Regex British();

    [GeneratedRegex("^0(?:11|1.1|3|8)")]
    private static partial Regex FourDigitCode();
}
