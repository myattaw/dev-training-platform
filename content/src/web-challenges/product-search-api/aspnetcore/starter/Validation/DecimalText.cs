using System.Globalization;
using System.Text.RegularExpressions;

namespace ProductCatalog.Validation;

/// <summary>
/// The number format of this API's price parameters, provided by PracStack (you do
/// not write it). A decimal number is an optional minus sign, one or more digits,
/// and optionally a dot followed by one or more digits: <c>20</c>, <c>19.99</c>,
/// <c>-5</c>. Nothing else (no spaces, exponents, commas or <c>+</c>). Parsing uses
/// the invariant culture, so <c>.</c> is always the decimal point.
/// </summary>
public static class DecimalText
{
    private static readonly Regex Format = new(@"^-?[0-9]+(\.[0-9]+)?$");

    /// <summary>Parses <paramref name="text"/>; false when it is not in that format.</summary>
    public static bool TryParse(string? text, out decimal value)
    {
        value = 0;
        return text is not null && Format.IsMatch(text) &&
            decimal.TryParse(text, NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint,
                CultureInfo.InvariantCulture, out value);
    }
}
