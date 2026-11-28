using System.Globalization;

namespace OrderHistory.Services;

/// <summary>
/// Reading raw query-string values, provided by PracStack (you do not write it).
/// Deciding defaults, ranges and error messages is your part.
/// </summary>
public static class QueryValues
{
    /// <summary>
    /// The value without surrounding spaces, or null when it is missing or blank
    /// ("", "  "): a blank parameter counts as missing.
    /// </summary>
    public static string? Clean(string? raw) => string.IsNullOrWhiteSpace(raw) ? null : raw.Trim();

    /// <summary>
    /// The whole number written in <paramref name="text"/> ("12", "-1"), or null when it is
    /// not one ("abc", "1.5", "1e3", null) or does not fit in an int. Call it on a cleaned value.
    /// </summary>
    public static int? WholeNumber(string? text)
    {
        if (text is null || text.Length == 0) return null;
        var digits = text[0] == '-' ? text[1..] : text;
        if (digits.Length == 0 || !digits.All(char.IsAsciiDigit)) return null;
        return int.TryParse(text, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var value)
            ? value
            : null;
    }
}
