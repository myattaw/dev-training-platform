import type { LessonSource } from '@pracstack/content-model';
import { csharp, doc, fragment } from '../helpers';

export const csharpLessons: readonly LessonSource[] = [
  {
    skillId: 'cs-value-reference-types',
    version: 1,
    versions: '.NET 10 / C# 14 (the semantics are the same in every C# version)',
    summary:
      'Why some C# variables hold their data directly and others hold a reference to shared data, and how that difference shows up in assignment, method calls, equality and boxing.',
    objectives: [
      'Tell value types from reference types and predict what an assignment copies.',
      'Predict whether a method can change the caller’s data, with and without `ref`.',
      'Choose the right equality check for classes, records, strings and boxed values.',
      'Recognize the struct pitfalls: copies from indexers, boxing through interfaces and mutable structs.',
      'Know the default value of fields and why local variables must be assigned.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every C# type is either a value type or a reference type. A variable of a value type contains the data itself. A variable of a reference type contains a reference to an object on the heap, and several variables can refer to the same object.',
      },
      {
        kind: 'list',
        items: [
          'Value types: the numeric types, `bool`, `char`, `decimal`, enums, `DateTime`, tuples, `Nullable<T>` and every `struct` (including `record struct`).',
          'Reference types: every `class` (including `record` classes), arrays, `string`, delegates, interfaces when used as a type, and `object`.',
        ],
      },
      {
        kind: 'code',
        caption:
          'Assignment copies the value of a struct, but only the reference to a class instance.',
        code: csharp(
          `var morning = new Reading(20);
var evening = morning;
evening.Celsius = 25;

var lobby = new Sensor { Name = "lobby" };
var other = lobby;
other.Name = "garage";

Console.WriteLine($"{morning.Celsius} {evening.Celsius}");
Console.WriteLine($"{lobby.Name} {other.Name}");

struct Reading
{
    public int Celsius;
    public Reading(int celsius) => Celsius = celsius;
}

class Sensor
{
    public string Name = "";
}`,
          '20 25\ngarage garage',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The same rule explains method calls. Arguments are passed by value unless the parameter is marked `ref`, `out` or `in`. For a struct the method receives a copy of the data; for a class it receives a copy of the reference, so it can change the object but not make the caller’s variable point somewhere else.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`string` is a reference type that behaves like a value: it is immutable, and `==` compares the text. Every “change” to a string creates a new string.',
      },
    ],
    concepts: [
      {
        term: 'Default values',
        text: "Fields and array elements start at their type’s default: `0`, `false`, `'\\0'`, or `null` for references (an array field is `null`, not an empty array). Local variables have no default; reading one before assigning it is a compile error.",
        code: csharp(
          `var settings = new Settings();
Console.WriteLine($"{settings.Retries} {settings.Verbose} {settings.Label is null} {settings.Hosts is null}");

class Settings
{
    public int Retries;
    public bool Verbose;
    public string? Label;
    public string[]? Hosts;
}`,
          '0 False True True',
        ),
      },
      {
        term: '`ref`, `out` and `in`',
        text: '`ref` passes the caller’s variable itself, so the method can change a struct in place or reassign a reference. `out` is like `ref` but the method must assign it before returning. `in` passes by reference for efficiency but read-only.',
      },
      {
        term: 'Equality',
        text: 'For a class, `==` and `Equals` compare references unless the class overrides them. Records generate value-based equality from their properties, and `string` compares characters. `ReferenceEquals(a, b)` always checks identity, whatever the type.',
      },
      {
        term: 'Boxing',
        text: 'Converting a value type to `object` or to an interface it implements boxes it: a new heap object holds a copy of the value. Changing the original afterwards does not affect the box, and `==` on two `object` variables compares the boxes’ references, not the numbers inside.',
      },
      {
        term: 'Struct copies from indexers',
        text: 'An array element is a variable, so `points[0].X = 1` changes it in place. A `List<T>` indexer is a method that returns a copy, so the compiler rejects changing a field of that copy (CS1612). Read the element, change it, and write it back, or replace it with a new value.',
      },
      {
        term: 'Immutable structs',
        text: 'Mutable structs are the source of most “lost update” bugs, because so many operations copy them silently. Declare small value types as `readonly struct` or `readonly record struct` and produce changed copies with `with` expressions.',
      },
    ],
    syntax: [
      {
        title: 'Passing by reference',
        code: fragment(
          'csharp',
          `static void Bump(ref int counter) => counter++;     // caller's variable
static bool TryParse(string s, out int value) { ... } // must assign value
static double Length(in Vector3 v) => ...;           // by reference, read-only

Bump(ref total);  // the keyword is repeated at the call site`,
        ),
      },
    ],
    examples: [
      {
        title: 'What a method can change',
        goal: 'Compare a value parameter, a `ref` parameter and a reference-type parameter that is reassigned.',
        code: csharp(
          `int score = 10;
AddBonus(score);
Console.WriteLine(score);
AddBonusInPlace(ref score);
Console.WriteLine(score);

var tags = new List<string> { "new" };
Retag(tags);
Console.WriteLine(string.Join(",", tags));

static void AddBonus(int s) => s += 5;
static void AddBonusInPlace(ref int s) => s += 5;

static void Retag(List<string> list)
{
    list.Add("sale");
    list = new List<string> { "ignored" };
    list.Add("lost");
}`,
          '10\n15\nnew,sale',
        ),
        steps: [
          '`AddBonus` changes its own copy of the `int`; the caller still has `10`.',
          'With `ref`, the method works on the caller’s variable, which becomes `15`.',
          '`Retag` receives a copy of the reference, so `Add("sale")` changes the caller’s list.',
          'Reassigning `list` only redirects the method’s copy of the reference; the new list and everything added to it are invisible to the caller.',
        ],
      },
      {
        title: 'Four kinds of equality',
        goal: 'Predict `==`, `Equals` and `ReferenceEquals` for a record, a class and boxed integers.',
        code: csharp(
          `var p1 = new Price(9.99m, "USD");
var p2 = new Price(9.99m, "USD");
Console.WriteLine(p1 == p2);
Console.WriteLine(ReferenceEquals(p1, p2));

var t1 = new Ticket("A7");
var t2 = new Ticket("A7");
Console.WriteLine(t1 == t2);
Console.WriteLine(t1.Equals(t2));

object x = 42;
object y = 42;
Console.WriteLine(x == y);
Console.WriteLine(x.Equals(y));

record Price(decimal Amount, string Currency);

class Ticket(string code)
{
    public string Code { get; } = code;
}`,
          'True\nFalse\nFalse\nFalse\nFalse\nTrue',
        ),
        steps: [
          'The record compares its properties, so two prices with the same amount and currency are equal, though they are different objects.',
          '`Ticket` is a plain class: `==` and `Equals` both fall back to reference identity.',
          'Each `42` is boxed into its own object. `==` on `object` compares references, so it is `false`.',
          '`Equals` is virtual, and `int` overrides it to compare values, so it returns `true`.',
        ],
      },
      {
        title: 'Updating a struct inside a collection',
        goal: 'Change a field of a struct stored in a list and in an array.',
        code: csharp(
          `var stops = new List<Stop> { new Stop("A", 1) };
// stops[0].Minutes = 5;  would not compile (CS1612): it changes a temporary copy
var first = stops[0];
first.Minutes = 5;
Console.WriteLine(stops[0].Minutes);
stops[0] = first;
Console.WriteLine(stops[0].Minutes);

Stop[] route = [new Stop("B", 2)];
route[0].Minutes = 9;
Console.WriteLine(route[0].Minutes);

struct Stop(string name, int minutes)
{
    public string Name = name;
    public int Minutes = minutes;
}`,
          '1\n5\n9',
        ),
        steps: [
          'Reading `stops[0]` copies the struct into `first`; changing the copy leaves the list unchanged.',
          'Writing the changed copy back with the indexer updates the list.',
          'An array element is a storage location, so `route[0].Minutes = 9` changes it directly.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting a reassigned parameter to affect the caller',
        text: 'Inside a method, `param = new Something()` only changes the method’s copy of the reference. Return the new object, or use `ref` when the method really must replace the caller’s variable.',
      },
      {
        title: 'Expecting `==` to compare class contents',
        text: 'Two instances of an ordinary class with identical data are not `==`. Use a `record` for data that should compare by value, or override `Equals`, `GetHashCode` and the operators together.',
      },
      {
        title: 'Changing a copy of a struct',
        text: 'A struct read from a `List<T>`, a property, a `foreach` variable or a dictionary value is a copy. Changes to it are lost unless you write the value back. Making the struct immutable turns these silent bugs into compile errors.',
        wrong: fragment(
          'csharp',
          'var p = points[0]; p.X = 7;   // the list still holds the old X',
        ),
        right: fragment('csharp', 'points[0] = points[0] with { X = 7 };'),
      },
      {
        title: 'Comparing boxed values with `==`',
        text: 'Once values are stored as `object` (for example in a non-generic collection or a `Dictionary<string, object>`), `==` compares references. Use `Equals` or `object.Equals(a, b)`, or keep the values strongly typed with generics.',
      },
      {
        title: 'Mutating a struct through an interface',
        text: 'Assigning a struct to an interface variable boxes it. Calls through the interface change the box, while casting back to the struct type unboxes a separate copy. Avoid mutable structs that implement interfaces.',
      },
    ],
    api: [
      {
        name: 'ReferenceEquals',
        signature: 'object.ReferenceEquals(object? a, object? b)',
        summary: 'True only when both refer to the same object (or both are `null`).',
      },
      {
        name: 'Equals',
        signature: 'object.Equals(object? a, object? b)',
        summary:
          'Null-safe call of the virtual `Equals`; compares values for types that override it.',
      },
      {
        name: 'ref / out / in',
        signature: 'void M(ref T x), bool TryGet(out T x), void N(in T x)',
        summary: 'Pass the caller’s variable by reference: read-write, must-assign, or read-only.',
      },
      {
        name: 'readonly struct',
        signature: 'readonly record struct Point(int X, int Y);',
        summary: 'A value type whose fields cannot change after construction.',
      },
      {
        name: 'default',
        signature: 'default(T)',
        summary: 'The default value of a type: zero, `false`, or `null` for references.',
      },
    ],
    patterns: [
      {
        title: 'Records for data, classes for behavior',
        text: 'DTOs, settings snapshots and domain values such as money are usually records: value equality and `with` copies make them easy to compare and test. Services and entities with identity stay classes.',
      },
      {
        title: 'Small immutable structs',
        text: 'Use structs for small values that are copied often (coordinates, ranges, IDs wrapping a `Guid`) and make them `readonly`. Larger or mutable data belongs in a class.',
      },
    ],
    docs: [
      doc(
        'C# reference: Value types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/value-types',
      ),
      doc(
        'C# reference: Reference types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/reference-types',
      ),
      doc(
        'C# reference: Method parameters',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/method-parameters',
      ),
      doc(
        'C# guide: Equality comparisons',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/statements-expressions-operators/equality-comparisons',
      ),
    ],
  },
  {
    skillId: 'cs-nullable-types',
    version: 1,
    versions:
      '.NET 10 / C# 14 with nullable reference types enabled (the default for new projects)',
    summary:
      'How C# represents “no value” for value types and reference types, and the operators that let you handle `null` concisely without hiding bugs.',
    objectives: [
      'Use `int?` and the members of `Nullable<T>` to model optional values.',
      'Explain what nullable reference types check at compile time and what they do not guarantee at run time.',
      'Combine `?.`, `??` and `??=` to read and default optional data.',
      'Predict the results of arithmetic and comparisons when an operand is `null`.',
      'Use `!` only where you can prove a value is not `null`, and know what `T?` means in generic code.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'C# has two mechanisms that look alike. For value types, `int?` is shorthand for `Nullable<int>`, a real struct with a `HasValue` flag and a `Value`. For reference types, `string?` is an annotation: with nullable reference types enabled, the compiler tracks which variables may be `null` and warns before you dereference one. The runtime type is plain `string` either way.',
      },
      {
        kind: 'code',
        caption: 'A nullable value type and the null operators.',
        code: csharp(
          `int? age = null;
int? quantity = 3;
Console.WriteLine(age.HasValue);
Console.WriteLine(age.GetValueOrDefault(18));
Console.WriteLine(quantity * 2);
Console.WriteLine(age + 1 is null);
Console.WriteLine(age > 10 || age <= 10);`,
          'False\n18\n6\nTrue\nFalse',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Operators on nullable value types are lifted: they work on the underlying values when both are present, and produce `null` when either is missing. Comparisons are the exception: `<`, `>`, `<=` and `>=` return `false` if either side is `null`, which is why the last line prints `False` even though one of the two comparisons “should” be true. `==` treats two `null`s as equal.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Nullable reference type diagnostics are warnings. Code that assigns `null` to a `string` still compiles (unless warnings are treated as errors), and a `string` parameter can still receive `null` from code that ignores the warnings. Validate inputs at public boundaries.',
      },
    ],
    concepts: [
      {
        term: '`Nullable<T>` members',
        text: '`HasValue` tells whether a value is present. `Value` returns it, and throws `InvalidOperationException` when there is none (so does an explicit cast such as `(int)age`). `GetValueOrDefault()` returns the value or `default(T)`, and `GetValueOrDefault(x)` returns the value or `x`. There is no implicit conversion from `int?` to `int`.',
      },
      {
        term: '`??` and `??=`',
        text: '`a ?? b` evaluates to `a` unless `a` is `null`, in which case it evaluates `b` (only then). `a ??= b` assigns `b` to `a` only when `a` is `null`, which is handy for lazy initialization. With an `int?` on the left and an `int` on the right, the result of `??` is a plain `int`.',
      },
      {
        term: '`?.` and `?[]`',
        text: 'The null-conditional operators stop a member access chain at the first `null`: `order?.Customer?.Name` is `null` if `order` or `Customer` is `null`, instead of throwing. The result type becomes nullable (`int?` for `name?.Length`), so it pairs naturally with `??`.',
      },
      {
        term: 'The null-forgiving operator',
        text: 'Postfix `!` tells the compiler “this is not null here” and removes the warning. It generates no check: if the value is `null` at run time, the next dereference still throws `NullReferenceException`. Prefer a real check (`is not null`, `??`, `ArgumentNullException.ThrowIfNull`).',
      },
      {
        term: '`bool?`',
        text: 'A `bool?` has three states. `if (flag)` does not compile; compare explicitly: `flag == true` is true only for `true`, and `flag != false` treats `null` as true. `&` and `|` on `bool?` follow three-valued logic.',
      },
      {
        term: '`T?` in generics',
        text: 'With no constraint, `T?` means “may be `default`”: for a reference type that is `null`, but for `T = int` it is just `int`, so `default` is `0`. Add `where T : struct` to make `T?` a real `Nullable<T>`, or `where T : class` for nullable references.',
      },
    ],
    syntax: [
      {
        title: 'The null operators',
        code: fragment(
          'csharp',
          `int? n = null;                     // Nullable<int>
string? s = Find(id);              // annotated reference
int length = s?.Length ?? 0;       // stop at null, then default
cache ??= new Dictionary<string, int>(); // assign only if null
if (s is not null) Use(s);         // the compiler now knows s is not null
var sure = s!;                      // no check: silences the warning only`,
        ),
      },
    ],
    examples: [
      {
        title: 'Optional data in a chain',
        goal: 'Show a city for each order, where the shipping address may be missing.',
        code: csharp(
          `var orders = new List<Order>
{
    new("A1", new Address("Oslo")),
    new("B2", null),
};
foreach (var order in orders)
{
    string city = order.ShipTo?.City ?? "(pickup)";
    Console.WriteLine($"{order.Id}: {city}");
}

string? note = null;
note ??= "none";
note ??= "ignored";
Console.WriteLine(note);

record Address(string City);
record Order(string Id, Address? ShipTo);`,
          'A1: Oslo\nB2: (pickup)\nnone',
        ),
        steps: [
          'For `A1`, `ShipTo` exists, so `?.City` returns `"Oslo"` and `??` keeps it.',
          'For `B2`, `ShipTo` is `null`; `?.` stops and returns `null` without throwing, and `??` supplies the fallback.',
          'The first `??=` assigns because `note` is `null`; the second sees a value and does nothing.',
          'Annotating `ShipTo` as `Address?` makes the compiler warn if someone writes `order.ShipTo.City` without a check.',
        ],
      },
      {
        title: 'A real check versus `!`',
        goal: 'Handle a lookup that may return `null`, and see what `!` does at run time.',
        code: csharp(
          `string? FindNickname(string user) => user == "kim" ? "K" : null;

string? nick = FindNickname("sam");
if (nick is not null)
    Console.WriteLine(nick.Length);
else
    Console.WriteLine("no nickname");

try
{
    Console.WriteLine(FindNickname("sam")!.Length);
}
catch (NullReferenceException)
{
    Console.WriteLine("! did not prevent the exception");
}`,
          'no nickname\n! did not prevent the exception',
        ),
        steps: [
          'The `is not null` test both handles the missing case and tells the compiler that `nick` is safe inside the branch.',
          'The `!` version compiles without a warning, but the value is still `null` at run time.',
          'Accessing `.Length` on `null` throws `NullReferenceException`; `!` only changed what the compiler believed.',
        ],
      },
      {
        title: 'What `T?` means in a generic method',
        goal: 'Write “last element or nothing” helpers and compare them for `int` and `string`.',
        code: csharp(
          `Console.WriteLine(LastOrDefault(new[] { 4, 8 }));
Console.WriteLine(LastOrDefault(Array.Empty<int>()));
Console.WriteLine(LastOrNull(Array.Empty<int>()) is null);
Console.WriteLine(LastOrDefault(Array.Empty<string>()) is null);

static T? LastOrDefault<T>(T[] items) => items.Length > 0 ? items[^1] : default;
static T? LastOrNull<T>(T[] items) where T : struct => items.Length > 0 ? items[^1] : null;`,
          '8\n0\nTrue\nTrue',
        ),
        steps: [
          '`items[^1]` is the last element, so the first call returns `8`.',
          'Unconstrained, `T?` for `int` is plain `int`, so an empty array gives `default(int)`, which is `0`, indistinguishable from a real `0`.',
          'With `where T : struct`, `T?` is `Nullable<int>` and the empty case is a true `null`.',
          'For `string`, `default` is `null`, so the unconstrained helper already returns `null`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning `int?` to `int`',
        text: 'There is no implicit conversion, because the value may be missing (CS0266). Decide what “missing” means and say so: `count ?? 0`, `GetValueOrDefault()`, or a check of `HasValue` first.',
        wrong: fragment('csharp', 'int stock = reserved;          // reserved is int?'),
        right: fragment('csharp', 'int stock = reserved ?? 0;'),
      },
      {
        title: 'Reading `.Value` without checking',
        text: '`.Value` (and a cast to the underlying type) throws `InvalidOperationException` when there is no value. It is not a `NullReferenceException`, because `Nullable<T>` is a struct, not a null reference.',
      },
      {
        title: 'Using `!` to make warnings go away',
        text: 'The null-forgiving operator silences the analysis but adds no check, so the crash just moves. Use it only where you know more than the compiler (for example right after a validation helper the compiler cannot see through), and fix the annotation or the logic otherwise.',
      },
      {
        title: 'Trusting annotations at run time',
        text: 'A non-nullable `string` parameter can still be `null` when called from code with warnings disabled, from reflection or from deserialized data. Public methods and constructors should still check their arguments.',
      },
      {
        title: 'Assuming one of `<` and `>=` must be true',
        text: 'With a `null` operand both are `false`. Code such as `if (limit < used) ... else ...` silently takes the `else` branch for a missing limit. Handle `null` explicitly before comparing.',
      },
    ],
    api: [
      {
        name: 'HasValue / Value',
        signature: 'int? x; x.HasValue; x.Value',
        summary: 'Whether a value is present, and the value itself (throws when absent).',
      },
      {
        name: 'GetValueOrDefault',
        signature: 'x.GetValueOrDefault(), x.GetValueOrDefault(fallback)',
        summary: 'The value, or `default(T)` or the fallback, without throwing.',
      },
      {
        name: '?? / ??=',
        signature: 'a ?? b, a ??= b',
        summary: 'Use `b` when `a` is `null`; assign `b` only when `a` is `null`.',
      },
      {
        name: '?. / ?[]',
        signature: 'a?.Member, list?[0]',
        summary: 'Member or element access that yields `null` instead of throwing.',
      },
      {
        name: 'ArgumentNullException.ThrowIfNull',
        signature: 'ArgumentNullException.ThrowIfNull(arg)',
        summary: 'Guard clause that throws for a `null` argument and names the parameter.',
      },
    ],
    patterns: [
      {
        title: 'Nullable for genuinely optional data',
        text: 'Model optional fields as `int?`, `DateTime?` or `string?` in DTOs and entities (for example a cancellation date), and keep required data non-nullable. The types then document which values can be missing, and the compiler helps every caller handle them.',
      },
      {
        title: 'Null checks at the edge, non-null inside',
        text: 'Validate and default values where data enters the application (request binding, configuration, deserialization). Inner methods can then take non-nullable parameters and stay free of defensive checks.',
      },
    ],
    docs: [
      doc(
        'C# reference: Nullable value types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/nullable-value-types',
      ),
      doc(
        'C#: Nullable reference types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/nullable-references',
      ),
      doc(
        'C# reference: ?? and ??= operators',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/null-coalescing-operator',
      ),
      doc(
        'C# reference: Member access operators',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/member-access-operators',
      ),
    ],
  },
  {
    skillId: 'cs-pattern-matching',
    version: 1,
    versions: '.NET 10 / C# 14 (list patterns need C# 11 or later)',
    summary:
      'How C# patterns test the shape, type and values of data, and how switch expressions turn a set of rules into one readable expression that the compiler checks for gaps.',
    objectives: [
      'Write switch expressions whose arms are ordered from specific to general.',
      'Combine type, relational, property and logical patterns, and predict how `not`, `and` and `or` group.',
      'Match arrays and lists by length and elements with list patterns and slices.',
      'Explain what the compiler reports for unreachable arms and for switches that are not exhaustive.',
      'Use `when` guards and declaration patterns to get typed variables out of a match.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A pattern is a test you apply to a value: is it a `string`, is it below zero, does its `Status` property equal `"Closed"`, does the array have exactly two elements? Patterns appear after `is`, in `switch` statements and, most usefully, in switch expressions, which map an input to a result in one expression.',
      },
      {
        kind: 'code',
        caption:
          'A switch expression tries its arms from top to bottom and returns the first match.',
        code: csharp(
          `foreach (var reading in new[] { -4.0, 15.0, 30.0 })
{
    Console.WriteLine($"{reading}: {Describe(reading)}");
}

static string Describe(double celsius) => celsius switch
{
    < 0 => "freezing",
    < 15 => "cold",
    < 25 => "mild",
    _ => "hot",
};`,
          '-4: freezing\n15: mild\n30: hot',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Each arm is `pattern => result`, optionally with `when condition` before the arrow. The discard `_` matches anything, so it belongs last. Because arms are tried in order, `15` skips `< 15` and lands on `< 25`: boundary values are where pattern code usually goes wrong, so test them.',
      },
      {
        kind: 'list',
        items: [
          'Constant and relational patterns: `0`, `"admin"`, `null`, `> 100`, `<= 0.5`.',
          'Type and declaration patterns: `string`, `int n` (tests the type and gives you a typed variable).',
          'Property patterns: `{ Length: > 3 }`, nested as `{ Owner.City: "Lima" }`.',
          'Logical patterns: `not`, `and`, `or`, with parentheses for grouping.',
          'List patterns: `[]`, `[var only]`, `[var first, ..]`, `[.., 0]`.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A switch expression must produce a value. If the compiler sees an input that no arm covers, it warns (CS8509); if that input really arrives, the switch throws `SwitchExpressionException` at run time.',
      },
    ],
    concepts: [
      {
        term: 'Type patterns and `null`',
        text: 'A type pattern such as `string s` matches only a non-null value of that run-time type, so `null` never matches it. Handle `null` with its own `null` arm, or check for non-null with `not null` or the empty property pattern `{ }`. The `var x` pattern matches everything, including `null`.',
      },
      {
        term: 'Precedence of `not`, `and`, `or`',
        text: 'In patterns, `not` binds tightest, then `and`, then `or`, just like `!`, `&&` and `||`. So `x is not 1 or 2` means `(not 1) or 2`, which is true for every value except 1. Write `x is not (1 or 2)` when you mean “neither 1 nor 2”.',
        code: csharp(
          `foreach (var code in new[] { 1, 2, 3 })
{
    Console.WriteLine($"{code}: {code is not 1 or 2} {code is not (1 or 2)}");
}`,
          '1: False False\n2: True False\n3: True True',
        ),
      },
      {
        term: 'Exhaustiveness and subsumption',
        text: 'The compiler analyzes the arms. An arm that can never match because earlier arms already cover everything it would match is an error (CS8510), for example any arm after `_`. A switch that leaves some inputs uncovered is only a warning (CS8509), and the gap turns into a `SwitchExpressionException` when such an input arrives.',
      },
      {
        term: 'Property patterns',
        text: 'A property pattern checks members of the input: `{ Total: >= 50m, Express: true }`. Every listed member must match. Nested members can be written with a dot (`{ Customer.Country: "PE" }`), and a member value can be captured with `var`: `{ Count: var n }`.',
      },
      {
        term: 'List patterns and slices',
        text: 'List patterns work on arrays, lists and anything with a length and an indexer. `[]` is empty, `[var a, var b]` has exactly two elements, and `..` stands for any number of elements (at most once per pattern). `[var head, .. var tail]` captures the rest: a new array when the input is an array, a substring when it is a string.',
      },
      {
        term: '`when` guards',
        text: 'A guard adds a condition that patterns cannot express, such as comparing two captured values: `[var a, .., var b] when a == b`. If the guard is false, matching continues with the next arm. The compiler cannot see into guards, so a guarded arm never counts toward exhaustiveness.',
      },
    ],
    syntax: [
      {
        title: 'The forms you will use most',
        code: fragment(
          'csharp',
          `if (input is string { Length: > 0 } text) Use(text);   // type + property + variable

var label = order switch
{
    null => "missing",
    { Status: "Closed" } => "done",
    { Total: >= 100m and < 1000m } => "large",
    { Lines: [] } => "empty",
    _ when order.IsRush => "rush",
    _ => "normal",
};`,
        ),
      },
    ],
    examples: [
      {
        title: 'Classifying mixed input by type',
        goal: 'Describe values of unknown type, including `null`, with type and property patterns.',
        code: csharp(
          `object?[] inputs = [7, -2, "", "hello", 2.5, null, new List<int> { 1, 2 }];
foreach (var input in inputs)
{
    Console.WriteLine(Kind(input));
}

static string Kind(object? value) => value switch
{
    null => "nothing",
    int n when n < 0 => "negative int",
    int n => $"int {n}",
    string { Length: 0 } => "empty string",
    string s => $"text of {s.Length}",
    ICollection<int> { Count: var count } => $"{count} numbers",
    _ => value.GetType().Name,
};`,
          'int 7\nnegative int\nempty string\ntext of 5\nDouble\nnothing\n2 numbers',
        ),
        steps: [
          '`null` gets its own arm: none of the type patterns below it would match `null`.',
          'The guarded `int n when n < 0` comes before the unguarded `int n`; swapped, the guarded arm could never run and the compiler would report it.',
          'The empty-string arm is more specific than `string s`, so it is listed first.',
          '`ICollection<int> { Count: var count }` matches the list through an interface and captures its count.',
          '`2.5` is a `double`, which no arm names, so it reaches the discard.',
        ],
      },
      {
        title: 'Pricing rules with property patterns',
        goal: 'Express ticket prices for a museum as a list of rules, most specific first.',
        code: csharp(
          `Visitor[] visitors = [new(2, false), new(70, false), new(20, true), new(12, false), new(40, false)];
foreach (var v in visitors)
{
    Console.WriteLine($"{v.Age}: {Price(v)}");
}

static decimal Price(Visitor visitor) => visitor switch
{
    { Age: < 4 } => 0m,
    { Age: >= 65 } or { IsStudent: true } => 6m,
    { Age: < 18 } => 5m,
    _ => 9m,
};

record Visitor(int Age, bool IsStudent);`,
          '2: 0\n70: 6\n20: 6\n12: 5\n40: 9',
        ),
        steps: [
          'Each arm reads like one line of the price list, so the rules can be reviewed against the business description.',
          '`or` between two property patterns accepts seniors and students in one arm.',
          'Order encodes priority: a 2-year-old student would still be free, because the first arm wins.',
          'The discard supplies the regular price, which also makes the switch exhaustive.',
        ],
      },
      {
        title: 'Matching arrays with list patterns',
        goal: 'Name a shape from the dimensions given, whatever their number.',
        code: csharp(
          `int[][] inputs = [[], [4], [3, 3], [2, 5], [1, 2, 3]];
foreach (var dims in inputs)
{
    Console.WriteLine(Shape(dims));
}

static string Shape(int[] dims) => dims switch
{
    [] => "no dimensions",
    [var side] => $"square {side}",
    [var w, var h] when w == h => $"square {w}",
    [var w, var h] => $"rectangle {w}x{h}",
    [_, _, ..] => $"{dims.Length}D box",
};`,
          'no dimensions\nsquare 4\nsquare 3\nrectangle 2x5\n3D box',
        ),
        steps: [
          'The arms are split by length: zero, one, two (with and without a guard), and two or more.',
          '`[var w, var h] when w == h` captures both values and compares them in the guard.',
          '`[_, _, ..]` needs at least two elements; only three or more can still reach it.',
          'Every possible length is covered, so the compiler reports no missing case.',
        ],
      },
      {
        title: 'Character classes with logical patterns',
        goal: 'Classify characters using ranges joined with `and` and `or`.',
        code: csharp(
          `foreach (var ch in "a1 _Z")
{
    Console.WriteLine($"'{ch}': {Classify(ch)}");
}

static string Classify(char c) => c switch
{
    >= 'a' and <= 'z' or >= 'A' and <= 'Z' => "letter",
    >= '0' and <= '9' => "digit",
    ' ' or '\\t' => "space",
    _ => "symbol",
};`,
          "'a': letter\n'1': digit\n' ': space\n'_': symbol\n'Z': letter",
        ),
        steps: [
          '`and` groups before `or`, so the first arm reads as “lowercase range or uppercase range” without parentheses.',
          'Relational patterns work on `char` because it has an ordering.',
          "`' ' or '\\t'` lists alternative constants in one arm.",
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting a general arm first',
        text: 'Arms are tried in order, so a broad arm hides everything after it. If the later arm is completely covered, the compiler stops you (CS8510); if it is only partly covered, the code compiles and silently returns the wrong result. List specific cases first and the discard last.',
        wrong: fragment(
          'csharp',
          `var size = bytes switch { < 1_000_000 => "small", < 1_000 => "tiny", _ => "large" };`,
        ),
        right: fragment(
          'csharp',
          `var size = bytes switch { < 1_000 => "tiny", < 1_000_000 => "small", _ => "large" };`,
        ),
      },
      {
        title: 'Ignoring the “not exhaustive” warning',
        text: 'CS8509 is only a warning, so the code runs until an unhandled input appears and then throws `SwitchExpressionException`. Cover every case explicitly, or add a final arm that throws a meaningful exception such as `ArgumentOutOfRangeException`.',
      },
      {
        title: 'Misreading `not` with `or`',
        text: '`status is not "Open" or "Pending"` is `(not "Open") or "Pending"`, which is true for almost everything. Use parentheses: `status is not ("Open" or "Pending")`.',
      },
      {
        title: 'Expecting a type pattern to catch `null`',
        text: '`value is string s` is false for a `null` string variable, and `case string s` will not run for it. If `null` is possible, give it an arm of its own so it does not fall into the discard by accident.',
      },
      {
        title: 'Off-by-one boundaries',
        text: 'Mixing `<` and `<=` across arms leaves gaps or overlaps at exactly the limit. Decide for every limit which side owns it, and write tests for the limit values themselves.',
      },
    ],
    api: [
      {
        name: 'switch expression',
        signature: 'input switch { pattern => value, pattern when cond => value, _ => value }',
        summary:
          'Returns the value of the first matching arm; throws `SwitchExpressionException` if none match.',
      },
      {
        name: 'is pattern',
        signature: 'if (x is Type { Prop: pattern } name) ...',
        summary: 'Tests a pattern and, on success, declares typed variables in scope.',
      },
      {
        name: 'Logical patterns',
        signature: 'not p, p1 and p2, p1 or p2, (p)',
        summary: 'Combine patterns; `not` binds tightest, then `and`, then `or`.',
      },
      {
        name: 'List patterns',
        signature: '[], [p], [p1, .., p2], [p, .. var rest]',
        summary: 'Match a sequence by length and elements; `..` is a slice of any length.',
      },
      {
        name: 'Positional pattern',
        signature: 'point is (0, var y)',
        summary:
          'Matches the values a `Deconstruct` method returns, such as a positional record’s parameters.',
      },
    ],
    patterns: [
      {
        title: 'Rules as data-shaped code',
        text: 'Discounts, routing decisions, status labels and validation messages are often a list of “if the input looks like this, then that”. A switch expression keeps the whole table in one place, in priority order, and the compiler points out unreachable or missing cases.',
      },
      {
        title: 'Handling message or event types',
        text: 'When a handler receives one of several record types (for example events read from a queue), a switch on the type with property patterns replaces chains of `is` checks and casts, and each arm gets a correctly typed variable.',
      },
    ],
    docs: [
      doc(
        'C# reference: Patterns',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/patterns',
      ),
      doc(
        'C# reference: switch expression',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/switch-expression',
      ),
      doc(
        'C# fundamentals: Pattern matching overview',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/functional/pattern-matching',
      ),
    ],
  },
  {
    skillId: 'cs-collections',
    version: 1,
    versions: '.NET 10 / C# 14 (collection expressions need C# 12 or later)',
    summary:
      'Which built-in collection to use for which job, how their common operations behave at the edges, and how to change a collection without corrupting a loop or slowing an algorithm down.',
    objectives: [
      'Choose between arrays, `List<T>`, `Dictionary<TKey, TValue>`, `HashSet<T>`, `Queue<T>` and `Stack<T>` from the access pattern you need.',
      'Read and write dictionaries safely with the indexer, `Add`, `TryGetValue`, `TryAdd` and `GetValueOrDefault`.',
      'Remove items from a collection without breaking an enumeration or skipping elements.',
      'Pick parameter types (`IEnumerable<T>`, `IReadOnlyList<T>`, `ICollection<T>`) that say what a method needs.',
      'Sort with `OrderBy`/`ThenBy` or `List<T>.Sort` and know which one changes the source.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every collection is a trade-off between how you add, find and remove items. Arrays have a fixed length. `List<T>` grows and keeps order. `Dictionary<TKey, TValue>` finds a value by key in constant time on average. `HashSet<T>` answers “have I seen this?” quickly and ignores duplicates. `Queue<T>` hands items out first in, first out; `Stack<T>` last in, first out.',
      },
      {
        kind: 'code',
        caption: 'The everyday operations of a list, a dictionary and a set.',
        code: csharp(
          `List<string> playlist = ["intro", "verse"];
playlist.Add("chorus");
playlist.Insert(0, "count-in");
Console.WriteLine($"{playlist.Count} songs, first {playlist[0]}");

var lengths = new Dictionary<string, int>();
foreach (var song in playlist) lengths[song] = song.Length;
Console.WriteLine(lengths["verse"]);

var genres = new HashSet<string> { "jazz", "folk" };
Console.WriteLine(genres.Add("jazz"));
Console.WriteLine(genres.Count);`,
          '4 songs, first count-in\n5\nFalse\n2',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Collection expressions (`[a, b, .. other]`) create arrays, lists, sets and spans with one syntax; `..` copies the elements of another collection in place. The resulting collection is new, so later changes to the source do not affect it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Think in costs. `List<T>.Contains`, `IndexOf` and `Remove(item)` scan the list (O(n)). `HashSet<T>.Contains` and dictionary lookups hash the key (O(1) on average). Inside a loop, that difference is the gap between instant and minutes.',
      },
    ],
    concepts: [
      {
        term: 'Count, Length and Capacity',
        text: 'An array has a `Length` fixed at creation, and every slot holds a value (the default until you assign one). A `List<T>` has a `Count` of items actually added; the number passed to `new List<T>(n)` is only its initial `Capacity`, the room reserved before it must grow.',
      },
      {
        term: 'Queues and stacks',
        text: '`Enqueue`/`Dequeue` take from opposite ends; `Push`/`Pop` from the same end. `Peek` reads the next item without removing it, and every one of these throws `InvalidOperationException` on an empty collection (the `TryDequeue`, `TryPop` and `TryPeek` versions return `false` instead).',
        code: csharp(
          `var printJobs = new Queue<int>(new[] { 101, 102, 103 });
var undo = new Stack<string>(new[] { "type", "bold", "delete" });
Console.WriteLine(printJobs.Dequeue());
Console.WriteLine(undo.Pop());
Console.WriteLine($"{printJobs.Count} {undo.Peek()}");`,
          '101\ndelete\n2 bold',
        ),
      },
      {
        term: 'Dictionary reads and writes',
        text: 'Reading a missing key through the indexer throws `KeyNotFoundException`; writing through the indexer adds or overwrites. `Add` throws `ArgumentException` for an existing key. `TryGetValue`, `TryAdd` and `GetValueOrDefault` never throw for these cases and tell you what happened.',
      },
      {
        term: 'Changing a collection while enumerating it',
        text: 'A `List<T>` enumerator detects any change made after it started and throws `InvalidOperationException` on its next step. On modern .NET, `Dictionary` allows `Remove` (and overwriting an existing key) during enumeration, but adding a new key still invalidates the enumerator. Most other collections allow no changes at all.',
      },
      {
        term: 'Interfaces for parameters',
        text: 'Ask for the least you need. `IEnumerable<T>` can be streamed once and may be lazy; `IReadOnlyCollection<T>` adds a `Count`; `IReadOnlyList<T>` adds an indexer. `ICollection<T>` and `IList<T>` include `Add` and `Remove`, but arrays implement them too and throw `NotSupportedException` when you try to change their size.',
      },
      {
        term: 'Hash-based collections',
        text: '`HashSet<T>` and dictionary keys rely on `GetHashCode` and `Equals`. Pass a comparer such as `StringComparer.OrdinalIgnoreCase` to change what counts as equal. Their enumeration order is not something to rely on: sort before printing or comparing.',
      },
    ],
    examples: [
      {
        title: 'Counting with a dictionary',
        goal: 'Tally votes and read the results without risking exceptions for missing keys.',
        code: csharp(
          `string[] votes = ["tea", "coffee", "tea", "juice", "tea"];
var tally = new Dictionary<string, int>();
foreach (var vote in votes)
{
    tally[vote] = tally.GetValueOrDefault(vote) + 1;
}

Console.WriteLine(tally["tea"]);
Console.WriteLine(tally.TryGetValue("water", out var water) ? water : -1);
Console.WriteLine(tally.ContainsKey("juice"));
Console.WriteLine(tally.TryAdd("coffee", 10));
Console.WriteLine(tally["coffee"]);`,
          '3\n-1\nTrue\nFalse\n1',
        ),
        steps: [
          '`GetValueOrDefault` returns `0` for a new key, so one line handles both the first and later votes, and the indexer write creates or updates the entry.',
          '`TryGetValue` returns `false` for `"water"`; using its result avoids a `KeyNotFoundException`.',
          '`TryAdd` refuses to overwrite an existing key and reports it by returning `false`; the old count stays.',
        ],
      },
      {
        title: 'Removing items safely',
        goal: 'Drop readings above a limit from one list, and odd numbers from another, without a “collection was modified” error.',
        code: csharp(
          `var temps = new List<int> { 18, 35, 22, 40, 37, 15 };
int removed = temps.RemoveAll(t => t > 30);
Console.WriteLine($"{removed} removed: {string.Join(" ", temps)}");

var slots = new List<int> { 5, 6, 7, 8 };
for (int i = slots.Count - 1; i >= 0; i--)
{
    if (slots[i] % 2 == 1) slots.RemoveAt(i);
}
Console.WriteLine(string.Join(" ", slots));`,
          '3 removed: 18 22 15\n6 8',
        ),
        steps: [
          '`RemoveAll` filters in place in one pass and returns how many items it removed.',
          'When you need an index loop, go backwards: removing index `i` only shifts elements you have already visited.',
          'A forward loop would skip the element that slides into position `i` after each removal, and a `foreach` with `Remove` would throw.',
        ],
      },
      {
        title: 'Sorting without surprises',
        goal: 'Get books in publication order, then sort the list itself newest first.',
        code: csharp(
          `var books = new List<(string Title, int Year)>
{
    ("Dune", 1965), ("Emma", 1815), ("Ulysses", 1922), ("Beloved", 1987), ("Ivanhoe", 1820),
};
var byYear = books.OrderBy(b => b.Year).Select(b => b.Title);
Console.WriteLine(string.Join(", ", byYear));
Console.WriteLine(books[0].Title);

books.Sort((a, b) => b.Year.CompareTo(a.Year));
Console.WriteLine(books[0].Title);`,
          'Emma, Ivanhoe, Ulysses, Dune, Beloved\nDune\nBeloved',
        ),
        steps: [
          '`OrderBy` returns a new sorted sequence; the list itself still starts with Dune.',
          '`List<T>.Sort` reorders the list in place using the comparison you pass.',
          '`OrderBy` is stable (equal keys keep their order) and `ThenBy` adds a tie-breaker; `List<T>.Sort` is not guaranteed to be stable.',
        ],
      },
      {
        title: 'Fast membership tests',
        goal: 'Filter words against a blocklist, ignoring case.',
        code: csharp(
          `var blocked = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "spam", "scam" };
string[] words = ["Hello", "SPAM", "world", "Scam"];
var clean = words.Where(w => !blocked.Contains(w));
Console.WriteLine(string.Join(" ", clean));
Console.WriteLine(blocked.Contains("Spam"));`,
          'Hello world\nTrue',
        ),
        steps: [
          'Each `Contains` on the set is a hash lookup, so the filter stays linear however long the blocklist gets.',
          'The comparer decides equality: with `OrdinalIgnoreCase`, `"SPAM"` and `"spam"` are the same entry.',
          'A `List<string>` with `Contains` would compare every word with every blocked entry.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading a key that may be missing',
        text: '`dict[key]` throws `KeyNotFoundException` when the key is absent; it does not return a default. Use `TryGetValue` or `GetValueOrDefault` whenever absence is a normal case.',
        wrong: fragment('csharp', 'var stock = inventory[sku];   // throws for an unknown sku'),
        right: fragment('csharp', 'if (inventory.TryGetValue(sku, out var stock)) Reserve(stock);'),
      },
      {
        title: 'Duplicate keys in an initializer',
        text: 'The `{ { key, value } }` initializer calls `Add` and throws `ArgumentException` on a duplicate at run time, while the `{ [key] = value }` form uses the indexer and silently keeps the last value. Pick the form whose behavior you want, and do not expect the compiler to spot duplicates.',
      },
      {
        title: 'Calling `Remove` inside `foreach`',
        text: 'Changing a `List<T>` while a `foreach` walks it throws `InvalidOperationException` on the next iteration. Use `RemoveAll`, iterate over a copy (`list.ToList()`), or loop backwards by index.',
      },
      {
        title: 'Passing an array where a growable collection is expected',
        text: 'Arrays implement `ICollection<T>` and `IList<T>`, so the call compiles, but `Add` and `Remove` throw `NotSupportedException`. Accept read-only interfaces when you only read, and return a new collection rather than adding to the caller’s.',
      },
      {
        title: 'Enumerating an `IEnumerable<T>` parameter twice',
        text: 'A lazy sequence runs its producer each time it is enumerated, so `items.Count()` followed by `foreach (var x in items)` can repeat a query or a file read. Take an `IReadOnlyCollection<T>`, or materialize once with `ToList()`.',
      },
    ],
    api: [
      {
        name: 'List<T>',
        signature: 'Add, Insert, Remove, RemoveAt, RemoveAll, Contains, Sort, Count',
        summary: 'Ordered, growable list with index access; searching is O(n).',
      },
      {
        name: 'Dictionary<TKey, TValue>',
        signature: 'this[key], Add, TryAdd, TryGetValue, GetValueOrDefault, Remove, ContainsKey',
        summary: 'Key-to-value lookups in O(1) on average; keys are unique.',
      },
      {
        name: 'HashSet<T>',
        signature: 'Add (returns bool), Contains, UnionWith, IntersectWith, ExceptWith',
        summary:
          'Unique items with fast membership tests; the set operations modify the set in place.',
      },
      {
        name: 'Queue<T> / Stack<T>',
        signature: 'Enqueue/Dequeue, Push/Pop, Peek, TryDequeue, TryPop',
        summary: 'First-in-first-out and last-in-first-out processing.',
      },
      {
        name: 'Collection expression',
        signature: 'int[] a = [1, 2]; List<int> b = [0, .. a, 3];',
        summary:
          'Creates a new collection of the target type; `..` spreads another collection’s elements.',
      },
    ],
    patterns: [
      {
        title: 'Lookups built once, used many times',
        text: 'When code repeatedly searches a list by id, build a `Dictionary` (`ToDictionary(x => x.Id)`) or a `HashSet` once before the loop. It is the most common fix for slow import, sync and reconciliation jobs.',
      },
      {
        title: 'Exposing collections from a class',
        text: 'Keep the mutable `List<T>` private and expose it as `IReadOnlyList<T>`, adding methods such as `AddLine` that enforce the class’s rules. Callers can read everything but cannot bypass the rules.',
      },
      {
        title: 'Work queues',
        text: 'Breadth-first searches, job schedulers and retry buffers use `Queue<T>`; undo histories and depth-first traversals use `Stack<T>`. `PriorityQueue<TElement, TPriority>` hands out the lowest priority value first when order depends on urgency.',
      },
    ],
    docs: [
      doc(
        '.NET: Collections and data structures',
        'https://learn.microsoft.com/en-us/dotnet/standard/collections/',
      ),
      doc(
        '.NET: Selecting a collection class',
        'https://learn.microsoft.com/en-us/dotnet/standard/collections/selecting-a-collection-class',
      ),
      doc(
        'C# reference: Collection expressions',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/collection-expressions',
      ),
      doc(
        'API: Dictionary<TKey,TValue>',
        'https://learn.microsoft.com/en-us/dotnet/api/system.collections.generic.dictionary-2',
      ),
    ],
  },
  {
    skillId: 'cs-oop',
    version: 1,
    versions: '.NET 10 / C# 14 (primary constructors on classes need C# 12 or later)',
    summary:
      'How C# classes combine data and behavior, and how interfaces, abstract classes, virtual methods and composition let code work with many types through one shape.',
    objectives: [
      'Write classes with constructors, properties and access modifiers that protect their rules.',
      'Predict the order in which base and derived constructors and initializers run.',
      'Explain the difference between `override` and `new`, and which method a call reaches.',
      'Choose between an interface, an abstract class and composition for a design.',
      'Recognize the traps of default interface members, explicit implementations and virtual calls in constructors.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A class bundles state with the operations allowed on it. Fields are usually `private`; callers go through properties and methods, which is where the class enforces its rules. Properties can store a value (`{ get; set; }`) or compute one on every read (`=> expression`).',
      },
      {
        kind: 'code',
        caption: 'Private state, a guarded method and computed properties.',
        code: csharp(
          `var meter = new WaterMeter("M-7");
meter.Record(120);
meter.Record(45);
Console.WriteLine($"{meter.Id}: {meter.Total} liters in {meter.Readings} readings");

class WaterMeter(string id)
{
    private readonly List<int> _readings = [];

    public string Id { get; } = id;
    public int Readings => _readings.Count;
    public int Total => _readings.Sum();

    public void Record(int liters)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(liters);
        _readings.Add(liters);
    }
}`,
          'M-7: 165 liters in 2 readings',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Polymorphism lets one piece of code work with many types. An interface declares what a type can do; a base class can also share implementation. A call through a base or interface type runs the implementation of the object’s actual class, as long as the method is `virtual` (or abstract, or an interface member) and the derived class uses `override`.',
      },
      {
        kind: 'list',
        items: [
          '`public`: anyone. `private`: only the declaring type (the default for members). `protected`: the type and its subclasses. `internal`: the same assembly.',
          '`static` members belong to the type, not to an instance: one copy shared by all objects.',
          '`abstract` classes cannot be instantiated and may declare members without bodies; `sealed` classes cannot be inherited.',
        ],
      },
    ],
    concepts: [
      {
        term: 'Stored versus computed properties',
        text: '`public int Area => Width * Height;` runs the expression on every read, so it always reflects the current state. `public int Area { get; } = width * height;` evaluates once during construction and never changes. They look similar; choose deliberately.',
      },
      {
        term: 'Constructor order',
        text: 'Creating a derived object runs, in order: the derived class’s field initializers, the base class’s field initializers, the base constructor body, then the derived constructor body. `: base(...)` chooses the base constructor and its arguments; without it the base needs a parameterless constructor. With primary constructors, the base call moves into the class header.',
      },
      {
        term: '`override` versus `new`',
        text: '`override` replaces a virtual method for every caller, whatever the variable’s type. `new` declares an unrelated method that merely hides the base one, so the compile-time type of the variable decides which runs. Hiding is rarely what you want; the compiler warns (CS0108) if you hide without writing `new`.',
      },
      {
        term: 'Interfaces and default members',
        text: 'An interface can provide a default implementation for a member. That member belongs to the interface: a class that does not implement it does not inherit it, so it is callable only through a variable of the interface type. Defaults exist so interfaces can grow without breaking existing implementers.',
      },
      {
        term: 'Explicit interface implementation',
        text: 'Writing `string IExporter.Export()` implements the interface member without adding a public method to the class. Calls through the interface reach it; calls through the class type do not. A class can then have a public method with the same name that does something else, which is legal but confusing.',
      },
      {
        term: 'Composition over inheritance',
        text: 'Inherit only for a true “is a” relationship where the subclass honors everything the base promises. To reuse behavior, hold a collaborator in a field (“has a”), usually through an interface. Composition lets you swap the part, test with a fake, and expose only the operations your class should have.',
      },
    ],
    examples: [
      {
        title: 'Which method runs?',
        goal: 'Compare an overridden method and a hidden one, called through a base and a derived variable.',
        code: csharp(
          `Message asBase = new Sms();
Sms asSms = (Sms)asBase;
Console.WriteLine($"{asBase.Channel()} {asSms.Channel()}");
Console.WriteLine($"{asBase.Footer()} | {asSms.Footer()}");

class Message
{
    public virtual string Channel() => "generic";
    public string Footer() => "sent";
}

class Sms : Message
{
    public override string Channel() => "sms";
    public new string Footer() => "sent by text";
}`,
          'sms sms\nsent | sent by text',
        ),
        steps: [
          'Both variables refer to the same `Sms` object.',
          '`Channel` is virtual and overridden, so both calls dispatch on the run-time type and print `sms`.',
          '`Footer` is not virtual: the compiler binds the call by the variable’s declared type, so the `Message` variable gets the base text.',
          'If `Sms` should change `Footer` for everyone, make the base method `virtual` and use `override`.',
        ],
      },
      {
        title: 'Abstract base class and constructor chaining',
        goal: 'Share a constructor and a template method in an abstract base, with a sealed concrete shape.',
        code: csharp(
          `Shape shape = new Triangle(3, 4);
Console.WriteLine(shape.Describe());

abstract class Shape
{
    protected Shape(string kind)
    {
        Kind = kind;
        Console.WriteLine($"Shape({kind})");
    }

    public string Kind { get; }
    public abstract double Area();
    public virtual string Describe() => $"{Kind} with area {Area():0.0}";
}

sealed class Triangle : Shape
{
    private readonly double _base;
    private readonly double _height;

    public Triangle(double baseLength, double height) : base("triangle")
    {
        _base = baseLength;
        _height = height;
        Console.WriteLine("Triangle()");
    }

    public override double Area() => 0.5 * _base * _height;
}`,
          'Shape(triangle)\nTriangle()\ntriangle with area 6.0',
        ),
        steps: [
          '`: base("triangle")` runs the protected base constructor first, so its line prints before the derived constructor’s.',
          'The variable has the abstract type `Shape`; the object is a `Triangle`, which supplies the missing `Area`.',
          '`Describe` lives in the base and calls the abstract `Area`, which dispatches to the triangle’s version.',
          '`sealed` documents that `Triangle` is not designed for further inheritance.',
        ],
      },
      {
        title: 'Composition through an interface',
        goal: 'Give an alarm a replaceable output instead of inheriting one.',
        code: csharp(
          `var loud = new Alarm(new BeepSpeaker());
loud.Trigger("smoke");
var quiet = new Alarm(new LogSpeaker());
quiet.Trigger("door");

interface ISpeaker
{
    void Announce(string text);
}

class BeepSpeaker : ISpeaker
{
    public void Announce(string text) => Console.WriteLine($"BEEP {text.ToUpperInvariant()}");
}

class LogSpeaker : ISpeaker
{
    public void Announce(string text) => Console.WriteLine($"log: {text}");
}

class Alarm(ISpeaker speaker)
{
    public void Trigger(string reason) => speaker.Announce($"{reason} detected");
}`,
          'BEEP SMOKE DETECTED\nlog: door detected',
        ),
        steps: [
          'An alarm has a speaker; it is not a speaker, so it holds one instead of inheriting from one.',
          'Any `ISpeaker` can be passed in, including a fake that records messages in a test.',
          '`Alarm` exposes only `Trigger`, not every member a speaker class might have.',
        ],
      },
      {
        title: 'Default interface members',
        goal: 'Add a member with a default body to an interface and call it.',
        code: csharp(
          `IFormatter viaInterface = new CsvFormatter();
var viaClass = new CsvFormatter();
Console.WriteLine(viaInterface.Format(["a", "b"]));
Console.WriteLine(viaInterface.Header());
Console.WriteLine(viaClass.Format(["c", "d"]));
// viaClass.Header();   would not compile: the class does not inherit the default

interface IFormatter
{
    string Format(string[] cells);
    string Header() => "(no header)";
}

class CsvFormatter : IFormatter
{
    public string Format(string[] cells) => string.Join(",", cells);
}`,
          'a,b\n(no header)\nc,d',
        ),
        steps: [
          '`CsvFormatter` implements only `Format`; the interface supplies `Header`.',
          'Through an `IFormatter` variable both members are available.',
          'Through the class type, `Header` does not exist (CS1061). Implement it in the class if callers need it there.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Hiding when you meant to override',
        text: 'Declaring a method with the same signature as a non-virtual base method (or using `new`) hides it, so code that holds a base-typed reference keeps calling the old one. Make the base member `virtual` and use `override`.',
      },
      {
        title: 'Calling virtual members from a constructor',
        text: 'A base constructor that calls a virtual method runs the derived override before the derived constructor body has set its fields, so the override sees half-initialized state. Keep constructors to assigning fields, and call such methods after construction.',
      },
      {
        title: 'Inheriting just to reuse code',
        text: 'Deriving from `List<T>` or a concrete service exposes every public member of the base and ties you to its implementation. Wrap the object in a private field and forward only the operations you want.',
        wrong: fragment(
          'csharp',
          'class History : List<string> { }   // callers can Insert, Clear, Sort...',
        ),
        right: fragment(
          'csharp',
          `class History
{
    private readonly List<string> _entries = [];
    public void Record(string entry) => _entries.Add(entry);
    public IReadOnlyList<string> Entries => _entries;
}`,
        ),
      },
      {
        title: 'Forgetting the base constructor',
        text: 'If the base class has only constructors with parameters, every derived constructor must call one with `: base(...)` (or in the primary constructor header). Otherwise the compiler reports that no parameterless constructor exists (CS7036).',
      },
      {
        title: 'Using static fields for per-object data',
        text: 'A `static` field is shared by every instance and lives for the whole process. Data that belongs to one object (a name, a balance) must be an instance member; reserve `static` for constants, caches and true counters.',
      },
    ],
    api: [
      {
        name: 'Primary constructor',
        signature: 'class Repo(HttpClient http) : Base(http) { }',
        summary: 'Constructor parameters declared in the class header and usable in member bodies.',
      },
      {
        name: 'virtual / override / base',
        signature: 'public override string Name() => base.Name() + "!";',
        summary: 'Replace a base implementation for all callers, optionally reusing it via `base`.',
      },
      {
        name: 'abstract',
        signature: 'abstract class Shape { public abstract double Area(); }',
        summary: 'A class that cannot be created, with members that subclasses must implement.',
      },
      {
        name: 'sealed',
        signature: 'sealed class Money { }',
        summary: 'Forbids inheriting from the class (or overriding a member further).',
      },
      {
        name: 'interface',
        signature: 'interface IClock { DateTimeOffset Now { get; } }',
        summary: 'A contract that any class or struct can implement, several at once.',
      },
    ],
    patterns: [
      {
        title: 'Program to interfaces at boundaries',
        text: 'Services depend on small interfaces such as `IOrderRepository` or `IEmailSender` for the things that touch the outside world. Implementations are chosen at startup, and tests substitute in-memory versions.',
      },
      {
        title: 'Template method in a base class',
        text: 'An abstract base class can fix the outline of an algorithm (validate, transform, save) in a non-virtual method and let subclasses fill in abstract steps. Use it when the subclasses really are variations of one thing; otherwise prefer composition.',
      },
    ],
    docs: [
      doc(
        'C# fundamentals: Classes',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/classes',
      ),
      doc(
        'C# fundamentals: Inheritance',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/object-oriented/inheritance',
      ),
      doc(
        'C# fundamentals: Interfaces',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/interfaces',
      ),
      doc(
        'C# guide: Knowing when to use override and new',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/classes-and-structs/knowing-when-to-use-override-and-new-keywords',
      ),
    ],
  },
  {
    skillId: 'cs-records-immutability',
    version: 1,
    versions: '.NET 10 / C# 14 (record structs need C# 10 or later)',
    summary:
      'How records give data types value equality, readable output and non-destructive copies, and how far C# immutability really goes when an object holds references to other objects.',
    objectives: [
      'Declare record classes and record structs and predict their equality, `ToString` and copy behavior.',
      'Use `with` expressions and `init` accessors to create changed copies instead of mutating.',
      'Deconstruct positional records and match them with positional patterns.',
      'Explain why `with`, `readonly` and `IReadOnlyList<T>` give only shallow immutability, and when to use immutable collections.',
      'Avoid mutable records as dictionary keys or set members.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A record is a class (or, with `record struct`, a struct) that the compiler equips for holding data: value-based `Equals` and `GetHashCode`, `==` and `!=`, a `ToString` that lists the public properties, and support for `with` expressions. A positional record also gets a constructor, properties and a `Deconstruct` method from its parameter list.',
      },
      {
        kind: 'code',
        caption:
          'Records print their properties and compare by value; `with` makes a changed copy.',
        code: csharp(
          `var home = new Location("Lisbon", 38.7);
var copy = home with { Name = "Porto" };
Console.WriteLine(home);
Console.WriteLine(copy);
Console.WriteLine(home == new Location("Lisbon", 38.7));

record Location(string Name, double Latitude);`,
          'Location { Name = Lisbon, Latitude = 38.7 }\nLocation { Name = Porto, Latitude = 38.7 }\nTrue',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The positional properties of a `record` class are `init`-only: they can be set while the object is being created (by the constructor, an object initializer or a `with` expression) and never afterwards. That makes records a natural fit for immutable data: to “change” one, you create a new one.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Immutability in C# is shallow. A record with a `List<T>` property cannot be pointed at a different list, but anyone holding that list can still add to it, and value equality compares the list by reference.',
      },
    ],
    concepts: [
      {
        term: '`init` and `readonly`',
        text: 'An `init` accessor allows assignment only during object creation; afterwards it is a compile error (CS8852). A `readonly` field can be assigned only in its initializer or a constructor (CS0191 elsewhere). Both stop reassignment of the member, not changes inside the object it refers to.',
        code: csharp(
          `var policy = new RetryPolicy { Attempts = 4 };
// policy.Attempts = 5;   would not compile: init-only
var stricter = policy with { Attempts = 2 };
Console.WriteLine($"{policy.Attempts} {stricter.Attempts} {stricter.Delay.TotalSeconds}");

record RetryPolicy
{
    public int Attempts { get; init; } = 3;
    public TimeSpan Delay { get; init; } = TimeSpan.FromSeconds(1);
}`,
          '4 2 1',
        ),
      },
      {
        term: '`with` expressions',
        text: '`x with { A = 1 }` copies `x` and then sets the listed properties on the copy; the original is untouched. Even `x with { }` produces a new object. The copy is shallow: reference-type fields of the copy point to the same objects as the original’s.',
      },
      {
        term: 'Record structs',
        text: 'A `record struct` is a value type with the record conveniences: assignment copies it. Its positional properties are settable (`get; set;`) unless you declare a `readonly record struct`, which is usually what you want for small values such as coordinates or money amounts.',
      },
      {
        term: 'Equality in depth',
        text: 'Record equality compares each field with that field type’s own equality, and also requires the same run-time type, so a base record never equals a derived one with the same values. For array or list fields that means reference equality: two records with different lists of the same contents are not equal.',
      },
      {
        term: 'Deconstruction and positional patterns',
        text: 'A positional record’s generated `Deconstruct` lets you write `var (name, price) = item;` and match `item is (_, > 100m)`. Arguments are matched in the order of the record’s parameters.',
      },
      {
        term: 'Truly immutable collections',
        text: '`IReadOnlyList<T>` is a read-only view of a collection someone else may still change. `ImmutableArray<T>`, `ImmutableList<T>` (System.Collections.Immutable) and the frozen collections cannot be changed by anyone, so copying data into them on the way in gives real immutability.',
      },
    ],
    examples: [
      {
        title: 'Record structs and readonly record structs',
        goal: 'See copy-on-assignment, and use `with` on an immutable value type.',
        code: csharp(
          `var a = new Pixel(10, 20);
var b = a;
b.X = 99;
Console.WriteLine($"{a.X} {b.X}");

var red = new Rgb(255, 0, 0);
var orange = red with { G = 128 };
Console.WriteLine(orange);
Console.WriteLine(red == new Rgb(255, 0, 0));

record struct Pixel(int X, int Y);
readonly record struct Rgb(byte R, byte G, byte B);`,
          '10 99\nRgb { R = 255, G = 128, B = 0 }\nTrue',
        ),
        steps: [
          'Assigning a struct copies it, so changing `b.X` leaves `a` alone.',
          '`Pixel` is a plain `record struct`, whose positional properties are settable.',
          '`Rgb` is `readonly`; the only way to get a different color is a `with` copy.',
          'Equality compares the three bytes, so a separately created red equals `red`.',
        ],
      },
      {
        title: 'Shallow copies and defensive copies',
        goal: 'Compare a record that keeps the caller’s list with one that copies it into an immutable list.',
        code: csharp(
          `using System.Collections.Immutable;

var tags = new List<string> { "red" };
var draft = new Draft("Logo", tags);
var final = new Final("Logo", tags.ToImmutableList());
tags.Add("blue");
Console.WriteLine($"{draft.Tags.Count} {final.Tags.Count}");

var renamed = draft with { Title = "Icon" };
Console.WriteLine(ReferenceEquals(draft.Tags, renamed.Tags));

record Draft(string Title, IReadOnlyList<string> Tags);
record Final(string Title, ImmutableList<string> Tags);`,
          '2 1\nTrue',
        ),
        steps: [
          '`Draft` stores the caller’s list behind a read-only interface, so the later `Add` shows up inside the “immutable” record.',
          '`Final` received its own immutable copy, which nobody can change.',
          'The `with` copy shares the same list object as the original: copying a record never copies what its fields point to.',
        ],
      },
      {
        title: 'Collection fields and value equality',
        goal: 'Make two teams with the same members compare equal.',
        code: csharp(
          `var a = new Team("Owls", ["Kai", "Noa"]);
var b = new Team("Owls", ["Kai", "Noa"]);
Console.WriteLine(a == b);

var c = new Squad("Owls", ["Kai", "Noa"]);
var d = new Squad("Owls", ["Kai", "Noa"]);
Console.WriteLine(c == d);

record Team(string Name, string[] Members);

record Squad(string Name, string[] Members)
{
    public virtual bool Equals(Squad? other) =>
        other is not null && Name == other.Name && Members.SequenceEqual(other.Members);

    public override int GetHashCode() => HashCode.Combine(Name, Members.Length);
}`,
          'False\nTrue',
        ),
        steps: [
          'The generated equality compares `Members` with array equality, which is reference equality, so `a != b`.',
          'A record may declare its own `Equals(T? other)`; `==` uses it, and you must keep `GetHashCode` consistent with it.',
          'Often simpler: store an immutable collection type whose equality you control, or compare contents only where you need to.',
        ],
      },
      {
        title: 'Inheritance, `with` and deconstruction',
        goal: 'See how records behave in a small hierarchy.',
        code: csharp(
          `Shipment basic = new Shipment("P-9", 2.5m);
Shipment parcel = new Parcel("P-9", 2.5m);
Console.WriteLine(basic == parcel);

Shipment pallet = new Pallet("P-9", 2.5m, 12);
Shipment moved = pallet with { Code = "P-10" };
Console.WriteLine(moved);

var (code, weight) = moved;
Console.WriteLine($"{code} {weight} {moved is (_, > 2m)}");

record Shipment(string Code, decimal Weight);
record Parcel(string Code, decimal Weight) : Shipment(Code, Weight);
record Pallet(string Code, decimal Weight, int Boxes) : Shipment(Code, Weight);`,
          'False\nPallet { Code = P-10, Weight = 2.5, Boxes = 12 }\nP-10 2.5 True',
        ),
        steps: [
          'Same values, different run-time types: record equality says `false`.',
          '`with` on a `Shipment` variable still copies the real `Pallet`, so `Boxes` survives; only base properties can be set in the braces.',
          'Deconstruction uses the base record’s two positional parameters, and the positional pattern tests the weight.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `with` to change the original',
        text: '`with` returns a new object. `order with { Status = "Paid" };` on its own line does nothing useful; assign the result.',
        wrong: fragment('csharp', 'invoice with { Paid = true };       // result discarded'),
        right: fragment('csharp', 'invoice = invoice with { Paid = true };'),
      },
      {
        title: 'Mutable records as keys',
        text: 'A record’s hash code is computed from its fields. If a record in a `HashSet` or used as a dictionary key is changed afterwards, lookups use the new hash and no longer find it. Keep key records immutable.',
      },
      {
        title: 'Treating a read-only view as immutable',
        text: 'Declaring a property as `IReadOnlyList<T>` stops callers from adding through that property, but whoever owns the underlying `List<T>` can still change it. Copy into an immutable collection in the constructor if the data must never change.',
      },
      {
        title: 'Assuming `readonly` freezes the object',
        text: 'A `readonly List<T>` field always refers to the same list, but the list’s contents can change freely. Expose a read-only view over a private list, or use an immutable collection.',
      },
      {
        title: 'Using a mutable `record struct` like a class',
        text: 'Positional `record struct` properties are settable, and struct copies are silent, so changes made through a copy (a list element, a `foreach` variable) are lost. Prefer `readonly record struct` and `with`.',
      },
    ],
    api: [
      {
        name: 'record / record struct',
        signature: 'record Person(string Name); readonly record struct Point(int X, int Y);',
        summary:
          'Data types with generated value equality, `ToString`, `Deconstruct` and `with` support.',
      },
      {
        name: 'with',
        signature: 'var b = a with { Name = "new" };',
        summary: 'Shallow copy with some properties changed; the original is not modified.',
      },
      {
        name: 'init',
        signature: 'public string Name { get; init; }',
        summary: 'A property that can be set only during object creation.',
      },
      {
        name: 'Immutable collections',
        signature: 'list.ToImmutableList(), ImmutableArray.Create(...), items.ToFrozenSet()',
        summary:
          'Collections that cannot be changed after creation (System.Collections.Immutable, System.Collections.Frozen).',
      },
    ],
    patterns: [
      {
        title: 'DTOs, messages and events',
        text: 'Request and response bodies, queue messages and domain events are usually records: they are created once, compared in tests with a single `Assert.Equal`, and printed readably in logs.',
      },
      {
        title: 'Value objects',
        text: 'Small domain values such as money, date ranges or email addresses work well as `readonly record struct`s or records whose constructor validates the input. Equality by value is exactly what these types need.',
      },
      {
        title: 'State updates in UI and reducers',
        text: 'Front-end state stores and simulation code often replace state with `state with { ... }` instead of mutating it, which makes changes easy to detect (`!=`) and to undo.',
      },
    ],
    docs: [
      doc(
        'C# reference: Records',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/record',
      ),
      doc(
        'C# reference: with expression',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/with-expression',
      ),
      doc(
        'C# reference: init keyword',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/init',
      ),
      doc(
        'API: System.Collections.Immutable',
        'https://learn.microsoft.com/en-us/dotnet/api/system.collections.immutable',
      ),
    ],
  },
  {
    skillId: 'cs-generics-methods',
    version: 1,
    versions: '.NET 10 / C# 14 (extension blocks are new in C# 14)',
    summary:
      'How to design C# methods that are easy to call, pass data in and out, and work for many types at once through generics, constraints and extension methods.',
    objectives: [
      'Use optional and named arguments, and predict which parameter each argument fills.',
      'Predict which overload the compiler picks, including with generic methods and `params`.',
      'Choose between value, `ref`, `out` and `in` parameters and follow their rules.',
      'Write generic methods and classes with the constraints they need, and know what `default(T)` produces.',
      'Write extension methods, both the classic `this` form and C# 14 extension blocks.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A method signature is an API for its callers. Optional parameters give sensible defaults, named arguments make calls readable and let callers skip optional parameters, and overloads offer the same operation for different argument types. Generics go one step further: one implementation that works for any type satisfying its constraints.',
      },
      {
        kind: 'code',
        caption: 'Defaults and named arguments.',
        code: csharp(
          `Console.WriteLine(Money(1234.56m));
Console.WriteLine(Money(1234.56m, decimals: 0));
Console.WriteLine(Money(1234.56m, symbol: "EUR ", decimals: 1));

static string Money(decimal amount, string symbol = "$", int decimals = 2) =>
    symbol + amount.ToString("N" + decimals);`,
          '$1,234.56\n$1,235\nEUR 1,234.6',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Positional arguments fill parameters from left to right. A named argument goes to the parameter with that name, wherever it appears in the call, and any optional parameter you do not mention keeps its default. Default values must be compile-time constants (or `default`).',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Generic constraints are checked at compile time. Passing a type argument that violates a constraint is a compile error, never a run-time surprise.',
      },
    ],
    concepts: [
      {
        term: 'Overload resolution',
        text: 'The compiler picks the overload whose parameters need the best conversions from the arguments: an exact match beats a widening conversion (`int` to `long` or `double`), which beats boxing to `object`. Types with no implicit numeric conversion, such as `decimal` to `double` or `int?` to `int`, can only reach an `object` overload. On a tie between a generic and a non-generic method, the non-generic one wins.',
      },
      {
        term: '`ref`, `out` and `in`',
        text: '`ref` passes the caller’s variable for reading and writing. `out` is for results: the method must assign it on every path before returning (CS0177 otherwise), and the caller can declare it inline (`out var x`). `in` passes by reference but read-only; assigning to it is an error.',
      },
      {
        term: '`params`',
        text: 'A `params` parameter turns separate arguments into a collection; with no arguments it is empty, not `null`. If you pass an existing array of the right type, the array itself is used. Since C# 13, `params` can also be a span or another collection type, such as `params ReadOnlySpan<int>`.',
        code: csharp(
          `Console.WriteLine(Total());
Console.WriteLine(Total(4, 5, 6));
int[] existing = [10, 20];
Console.WriteLine(Total(existing));

static int Total(params int[] values) => values.Sum();`,
          '0\n15\n30',
        ),
      },
      {
        term: 'Generic type inference and `default(T)`',
        text: 'The compiler usually infers a generic method’s type arguments from the arguments you pass; when there are none to infer from, write them explicitly (`Parse<int>(text)`). `default` for a type parameter is `null` for reference types and the zero value for value types (`0`, `false`).',
      },
      {
        term: 'Constraints',
        text: '`where T : IComparable<T>` lets the method call `CompareTo`. `struct` requires a non-nullable value type (`int?` is excluded), `class` a reference type, `notnull` any non-nullable type, `new()` a public parameterless constructor, and a base class name requires that class or a subclass.',
      },
      {
        term: 'Each closed generic type is separate',
        text: '`Cache<int>` and `Cache<string>` are different types at run time, each with its own static fields. A static field in a generic class is therefore one per type argument, not one for the whole generic definition.',
        code: csharp(
          `Registry<string>.Add("a");
Registry<string>.Add("b");
Registry<int>.Add(1);
Console.WriteLine($"{Registry<string>.Count} {Registry<int>.Count} {Registry<bool>.Count}");

static class Registry<T>
{
    private static readonly List<T> Items = [];
    public static void Add(T item) => Items.Add(item);
    public static int Count => Items.Count;
}`,
          '2 1 0',
        ),
      },
      {
        term: 'Extension methods',
        text: 'A static method whose first parameter is marked `this` can be called as if it were an instance method; `text.Shorten(5)` compiles to `TextTools.Shorten(text, 5)`. It must be declared in a static, non-generic, non-nested class. Because it is just a static call, it can run on a `null` receiver without a `NullReferenceException`.',
      },
    ],
    syntax: [
      {
        title: 'Generic method with constraints',
        code: fragment(
          'csharp',
          `static T Clamp<T>(T value, T min, T max) where T : IComparable<T>
{
    if (value.CompareTo(min) < 0) return min;
    return value.CompareTo(max) > 0 ? max : value;
}

class Repository<TEntity, TKey>
    where TEntity : class, new()
    where TKey : notnull
{ ... }`,
        ),
      },
    ],
    examples: [
      {
        title: 'The Try pattern and `ref`',
        goal: 'Return a success flag plus a value with `out`, and swap two variables with `ref`.',
        code: csharp(
          `if (TryParseSeconds("90s", out var seconds)) Console.WriteLine(seconds);
Console.WriteLine($"{TryParseSeconds("abc", out var none)} {none}");

int left = 1, right = 2;
Swap(ref left, ref right);
Console.WriteLine($"{left} {right}");

static bool TryParseSeconds(string text, out int seconds)
{
    seconds = 0;
    if (!text.EndsWith('s')) return false;
    return int.TryParse(text[..^1], out seconds);
}

static void Swap<T>(ref T a, ref T b) => (a, b) = (b, a);`,
          '90\nFalse 0\n2 1',
        ),
        steps: [
          '`seconds = 0;` first satisfies the rule that an `out` parameter is assigned on every path, including the early `return false`.',
          'The caller declares the variable inline with `out var` and uses it only when the method returned `true`.',
          '`Swap<T>` is generic, and `ref` lets it change the caller’s two variables; the tuple assignment exchanges them.',
        ],
      },
      {
        title: 'A constrained generic method',
        goal: 'Find the largest element of any comparable type, without writing one method per type.',
        code: csharp(
          `Console.WriteLine(Largest(new[] { 3, 9, 4 }));
Console.WriteLine(Largest(new[] { "kiwi", "fig", "lemon" }));
Console.WriteLine(Largest(Array.Empty<double>()));

static T? Largest<T>(IEnumerable<T> items) where T : IComparable<T>
{
    T? best = default;
    bool any = false;
    foreach (var item in items)
    {
        if (!any || item.CompareTo(best!) > 0)
        {
            best = item;
            any = true;
        }
    }
    return best;
}`,
          '9\nlemon\n0',
        ),
        steps: [
          '`T` is inferred as `int`, `string` and `double` from the arrays.',
          'The `IComparable<T>` constraint is what makes `item.CompareTo` legal inside the method.',
          'For an empty sequence the method returns `default`, which is `0` for `double`: indistinguishable from a real zero. A `Try` method or `where T : struct` with `T?` would make “none” explicit.',
        ],
      },
      {
        title: 'Which overload is chosen?',
        goal: 'Predict the compiler’s choice for several argument types.',
        code: csharp(
          `byte? maybe = 7;
Report.Write(7);
Report.Write(7.0f);
Report.Write(7m);
Report.Write((short)7);
Report.Write(maybe);

static class Report
{
    public static void Write(int value) => Console.WriteLine($"int {value}");
    public static void Write(double value) => Console.WriteLine($"double {value}");
    public static void Write(object value) => Console.WriteLine($"object {value}");
}`,
          'int 7\ndouble 7\nobject 7\nint 7\nobject 7',
        ),
        steps: [
          '`7` is an `int` literal, an exact match.',
          'There is no `float` overload; `float` widens implicitly to `double`, which is a better conversion than boxing to `object`.',
          '`decimal` has no implicit conversion to `double` (it could lose precision), so `object` is the only applicable overload.',
          '`short` widens to both `int` and `double`; `int` is the more specific target, so it wins.',
          '`byte?` has no implicit conversion to any numeric type, because it might be `null`, so it is boxed to `object`.',
          'Adding a generic `Write<T>(T value)` would change several answers: an exact match through `T` beats a conversion, and only a tie goes to the non-generic method.',
        ],
      },
      {
        title: 'Extension methods, classic and C# 14',
        goal: 'Add a null-safe helper to `string` and an extension property with an extension block.',
        code: csharp(
          `string? note = null;
Console.WriteLine($"[{note.Shorten(5)}]");
Console.WriteLine("Refactoring".Shorten(5));
Console.WriteLine("   ".IsBlank);

static class TextTools
{
    public static string Shorten(this string? text, int max) =>
        text is null ? "" : text.Length <= max ? text : text[..max] + "...";

    extension(string text)
    {
        public bool IsBlank => text.Trim().Length == 0;
    }
}`,
          '[]\nRefac...\nTrue',
        ),
        steps: [
          '`note.Shorten(5)` compiles to `TextTools.Shorten(note, 5)`, so the `null` receiver is just an argument the method handles.',
          'The `this` parameter decides which type the method extends; the class must be static and non-generic.',
          'C# 14 extension blocks (`extension(string text) { ... }`) can also declare extension properties such as `IsBlank`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Leaving an `out` parameter unassigned',
        text: 'Every path out of the method must assign each `out` parameter, including early returns. Assign a default at the top (`result = default;`) and overwrite it on success.',
      },
      {
        title: 'Expecting `decimal` or `int?` to pick a numeric overload',
        text: 'There is no implicit conversion from `decimal` to `double` or from `int?` to `int`, so with only `int`, `double` and `object` overloads both go to `object` (boxing). Add the overload you need or convert explicitly.',
      },
      {
        title: 'Passing an array to `params object[]`',
        text: 'An `object[]` argument becomes the `params` array itself, not a single element. Cast it to `object` if you mean “one argument that happens to be an array”.',
      },
      {
        title: 'Assuming `T?` means nullable for every `T`',
        text: 'For an unconstrained `T`, `T?` with `T = int` is plain `int`, and `default` is `0`. Constrain with `where T : struct` to get `Nullable<T>`, or return a success flag.',
      },
      {
        title: 'Declaring extensions in the wrong kind of class',
        text: 'Classic extension methods must live in a top-level `static` class that is not generic; otherwise the compiler reports CS1106 (or CS1109 for a nested class). Make the method generic instead of the class.',
      },
    ],
    api: [
      {
        name: 'Optional and named arguments',
        signature: 'void Send(string to, bool urgent = false); Send("ops", urgent: true);',
        summary: 'Defaults for trailing parameters; names choose the parameter at the call site.',
      },
      {
        name: 'ref / out / in',
        signature: 'void M(ref int a, out int b, in Matrix c)',
        summary: 'By-reference parameters: read-write, must-assign, read-only.',
      },
      {
        name: 'params',
        signature: 'int Sum(params int[] xs); int Sum(params ReadOnlySpan<int> xs)',
        summary: 'Accept any number of arguments as one collection.',
      },
      {
        name: 'Generic constraints',
        signature: 'where T : class | struct | notnull | new() | BaseType | IInterface',
        summary: 'Restrict type arguments so the method can use their members.',
      },
      {
        name: 'Extension method / block',
        signature: 'static R M(this T x); extension(T x) { public R P => ...; }',
        summary: 'Add methods (and, since C# 14, properties) to a type you do not own.',
      },
    ],
    patterns: [
      {
        title: 'The Try pattern',
        text: 'APIs such as `int.TryParse` and `Dictionary.TryGetValue` return `bool` and give the value through `out`. Use the same shape for your own operations where failure is common and not exceptional, such as parsing user input.',
      },
      {
        title: 'Generic infrastructure',
        text: 'Repositories, result types (`Result<T>`), caches and paging helpers (`Page<T>`) are written once as generics. Constraints such as `where TEntity : class, IEntity` let them use the members they need.',
      },
      {
        title: 'Extensions for fluent APIs',
        text: 'LINQ and the ASP.NET Core startup API (`services.AddScoped<...>()`) are built from extension methods. Libraries ship extensions on interfaces so every implementation gets the helpers for free.',
      },
    ],
    docs: [
      doc(
        'C# fundamentals: Generic types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/generics',
      ),
      doc(
        'C# guide: Constraints on type parameters',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/generics/constraints-on-type-parameters',
      ),
      doc(
        'C# guide: Named and optional arguments',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/classes-and-structs/named-and-optional-arguments',
      ),
      doc(
        'C# reference: Extension members',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/classes-and-structs/extension-methods',
      ),
    ],
  },
  {
    skillId: 'cs-delegates-events',
    version: 1,
    versions: '.NET 10 / C# 14 (lambda natural types need C# 10 or later)',
    summary:
      'How C# treats behavior as a value: delegates and lambdas let you pass code to other code, closures carry state with them, and events let objects announce what happened without knowing who listens.',
    objectives: [
      'Use `Func`, `Action` and `Predicate` and convert lambdas and method groups to them.',
      'Predict what a lambda sees when it captures a variable, including loop variables.',
      'Explain how multicast delegates call their handlers and what `+=` and `-=` do.',
      'Declare and raise events with `EventHandler<T>`, and subscribe and unsubscribe correctly.',
      'Choose between a lambda, a static lambda and a local function.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A delegate is a type-safe reference to a method. The built-in generic delegates cover almost every need: `Func<T1, ..., TResult>` returns its last type argument, `Action<T1, ...>` returns nothing, and `Predicate<T>` takes a `T` and returns `bool`. A lambda expression (`x => x * 2`) or a method name without parentheses (a method group) converts to any delegate type whose signature fits.',
      },
      {
        kind: 'code',
        caption: 'Three delegate types, each holding a lambda.',
        code: csharp(
          `Func<double, double> toFahrenheit = c => c * 9 / 5 + 32;
Action<string> shout = s => Console.WriteLine(s.ToUpperInvariant() + "!");
Predicate<string> isShort = s => s.Length <= 3;

Console.WriteLine(toFahrenheit(100));
shout("go");
Console.WriteLine(isShort("cat"));`,
          '212\nGO!\nTrue',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Passing behavior as a parameter is what makes LINQ, sorting with a comparison, retry helpers and callbacks possible. The receiving method decides when (and whether, and how often) to call the code it was given.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'With `var`, a lambda needs a “natural type”: `var twice = (int x) => x * 2;` works because the parameter type is written out, while `var inc = x => x + 1;` does not compile. Declare the delegate type when the lambda cannot say it.',
      },
    ],
    concepts: [
      {
        term: 'Closures',
        text: 'A lambda can use local variables and parameters of the method around it. It captures the variable itself, not a snapshot of its value: if the variable changes before the lambda runs, the lambda sees the new value, and changes the lambda makes are visible outside.',
      },
      {
        term: 'Loop variables',
        text: 'A `foreach` loop declares a fresh variable for every iteration, so each lambda created in the body captures its own. A `for` loop has one counter for the whole loop, so every lambda captures the same variable and sees its final value. Copy the counter into a local declared inside the body to give each lambda its own.',
      },
      {
        term: 'Multicast delegates',
        text: '`+=` combines delegates into an invocation list; calling the delegate calls every entry in order, each with the same arguments. For a delegate that returns a value, the call returns only the last handler’s result. `-=` removes the last occurrence of a matching delegate.',
      },
      {
        term: 'Events',
        text: 'An `event` is a delegate field with restricted access: outside the declaring class, code can only `+=` and `-=` handlers. Only the class itself can raise the event or reset it, which stops subscribers from triggering it or wiping out each other’s handlers.',
      },
      {
        term: 'Delegate equality',
        text: 'Two delegates are equal if they target the same method on the same object. Every lambda expression in your source is a separate method, so two identical-looking lambdas are not equal, and `-=` with a new lambda removes nothing. Keep the handler in a variable or use a named method if you need to unsubscribe.',
      },
      {
        term: 'Static lambdas and local functions',
        text: 'A `static` lambda cannot capture locals or `this`, which guarantees no hidden state and no closure allocation. A local function is a named method inside a method: it can be generic, recursive and called before its declaration, and it only becomes a delegate when you convert it to one.',
      },
    ],
    examples: [
      {
        title: 'Passing rules as parameters',
        goal: 'Apply different pricing rules to the same amounts with one helper.',
        code: csharp(
          `decimal[] amounts = [120m, 80m, 45m];
Console.WriteLine(Apply(amounts, a => a * 0.9m));
Console.WriteLine(Apply(amounts, RoundToTen));

static string Apply(decimal[] values, Func<decimal, decimal> rule) =>
    string.Join(" ", values.Select(rule));

static decimal RoundToTen(decimal value) => Math.Round(value / 10) * 10;`,
          '108.0 72.0 40.5\n120 80 40',
        ),
        steps: [
          '`Apply` does not know any pricing rule; it receives one as a `Func<decimal, decimal>`.',
          'The first call passes a lambda. `decimal` keeps the scale of its operands, so `120m * 0.9m` prints as `108.0`.',
          'The second call passes the method group `RoundToTen`, which converts to the same delegate type.',
          '`Math.Round` on a `decimal` rounds half to even by default, so `4.5` becomes `4` and `45` becomes `40`.',
        ],
      },
      {
        title: 'Capturing a loop counter',
        goal: 'Create one function per iteration and see which value each one uses.',
        code: csharp(
          `var shared = new List<Func<int>>();
var own = new List<Func<int>>();
for (int i = 1; i <= 3; i++)
{
    shared.Add(() => i * 10);
    int step = i;
    own.Add(() => step * 10);
}
Console.WriteLine(string.Join(",", shared.Select(f => f())));
Console.WriteLine(string.Join(",", own.Select(f => f())));`,
          '40,40,40\n10,20,30',
        ),
        steps: [
          'All lambdas in `shared` capture the single `for` counter, which is `4` once the loop ends.',
          '`step` is declared inside the body, so each iteration has its own variable and each lambda keeps its value.',
          'The lambdas run only when `Select` calls them, after the loop has finished.',
        ],
      },
      {
        title: 'An event with subscribers',
        goal: 'Raise an event with data, add two handlers, and remove one of them later.',
        code: csharp(
          `var kettle = new Kettle();
EventHandler<HeatedEventArgs> display = (_, e) => Console.WriteLine($"display: {e.Celsius}");
kettle.Heated += display;
kettle.Heated += (_, e) =>
{
    if (e.Celsius >= 100) Console.WriteLine("whistle");
};

kettle.Heat(60);
kettle.Heat(100);
kettle.Heated -= display;
kettle.Heat(100);

class HeatedEventArgs(int celsius) : EventArgs
{
    public int Celsius { get; } = celsius;
}

class Kettle
{
    public event EventHandler<HeatedEventArgs>? Heated;

    public void Heat(int celsius) => OnHeated(new HeatedEventArgs(celsius));

    protected virtual void OnHeated(HeatedEventArgs e) => Heated?.Invoke(this, e);
}`,
          'display: 60\ndisplay: 100\nwhistle\nwhistle',
        ),
        steps: [
          'Handlers follow the standard shape: the sender, then an `EventArgs` subclass with the data.',
          'Both handlers run for each `Heat`, in subscription order.',
          'Removing `display` works because the same delegate instance is passed to `-=`.',
          '`Heated?.Invoke` raises the event safely when nobody is subscribed; the protected virtual `OnHeated` lets subclasses react too.',
        ],
      },
      {
        title: 'Combined delegates do not form a pipeline',
        goal: 'Compare `+=` with real composition of two transformations.',
        code: csharp(
          `Func<string, string> trim = s => s.Trim();
Func<string, string> upper = s => s.ToUpperInvariant();

Func<string, string> combined = trim;
combined += upper;
Console.WriteLine($"[{combined("  hi ")}]");
Console.WriteLine(combined.GetInvocationList().Length);

Func<string, string> composed = s => upper(trim(s));
Console.WriteLine($"[{composed("  hi ")}]");`,
          '[  HI ]\n2\n[HI]',
        ),
        steps: [
          'Both handlers in `combined` receive the original input; the trimmed string is thrown away.',
          'The call returns the result of the last handler only.',
          'To feed one function’s output into another, call them inside a new lambda.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Unsubscribing with a new lambda',
        text: '`button.Click -= (s, e) => Save();` creates a different delegate from the one that was added, so nothing is removed and the handler keeps firing. Store the handler in a variable or field, or subscribe a named method.',
      },
      {
        title: 'Capturing a `for` counter',
        text: 'Lambdas created in a `for` loop and run later all see the counter’s final value (and may index out of range with it). Copy the counter into a local inside the loop body, or use `foreach`.',
      },
      {
        title: 'Exposing a public delegate field instead of an event',
        text: 'A public `Action` or `EventHandler` field lets any code invoke it or replace all handlers with `=`. Add the `event` keyword so outsiders can only subscribe and unsubscribe.',
        wrong: fragment('csharp', 'public EventHandler? Saved;'),
        right: fragment('csharp', 'public event EventHandler? Saved;'),
      },
      {
        title: 'Raising an event without a null check',
        text: 'An event with no subscribers is `null`, so `Saved(this, EventArgs.Empty)` throws `NullReferenceException`. Use `Saved?.Invoke(this, EventArgs.Empty)`.',
      },
      {
        title: 'Forgetting that subscriptions keep objects alive',
        text: 'A publisher holds references to its subscribers. A short-lived object that subscribes to a long-lived publisher (a static event, an app-wide service) is never garbage collected until it unsubscribes. Unsubscribe in `Dispose` or when the subscriber’s work ends.',
      },
    ],
    api: [
      {
        name: 'Func / Action / Predicate',
        signature: 'Func<T, TResult>, Action<T>, Predicate<T>',
        summary: 'Generic delegate types for functions, procedures and tests.',
      },
      {
        name: 'Lambda expression',
        signature: '(a, b) => a + b, x => { ...; return y; }, static x => x * 2',
        summary: 'Anonymous function that converts to a delegate (or expression tree) type.',
      },
      {
        name: 'event',
        signature: 'public event EventHandler<TArgs>? Changed;',
        summary: 'A delegate member that outside code can only `+=` and `-=`.',
      },
      {
        name: 'EventHandler<TEventArgs>',
        signature: 'void Handler(object? sender, TEventArgs e)',
        summary: 'The standard .NET event signature.',
      },
      {
        name: 'GetInvocationList',
        signature: 'Delegate[] list = handler.GetInvocationList();',
        summary: 'The individual delegates in a multicast delegate, in call order.',
      },
    ],
    patterns: [
      {
        title: 'Strategies and callbacks',
        text: 'Instead of an interface with one method, many APIs take a `Func` or `Action`: a retry helper takes the operation to retry, a cache takes the factory that loads a missing value (`GetOrAdd(key, k => Load(k))`), and sorting takes a comparison.',
      },
      {
        title: 'Events for notifications',
        text: 'UI controls, file watchers and domain objects use events to report that something happened (`Changed`, `Completed`). The publisher stays unaware of its listeners, which keeps it reusable.',
      },
    ],
    docs: [
      doc(
        'C# guide: Delegates',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/delegates/',
      ),
      doc(
        'C# reference: Lambda expressions',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/lambda-expressions',
      ),
      doc(
        'C# guide: Events',
        'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/events/',
      ),
      doc(
        '.NET: Standard event patterns',
        'https://learn.microsoft.com/en-us/dotnet/csharp/event-pattern',
      ),
    ],
  },
  {
    skillId: 'cs-linq',
    version: 1,
    versions:
      '.NET 10 / C# 14 (`Chunk` and the `OrDefault` overloads with a default value need .NET 6 or later)',
    summary:
      'How to filter, transform, sort, group, join and summarize in-memory data with LINQ, and how the standard operators behave on empty input and duplicates.',
    objectives: [
      'Build queries with `Where`, `Select`, `SelectMany`, `OrderBy`/`ThenBy` and `GroupBy`.',
      'Choose the right element operator (`First`, `Single`, their `OrDefault` forms) and predict when each throws.',
      'Predict aggregates such as `Sum`, `Max`, `Average`, `Any` and `All` on empty sequences.',
      'Combine two sequences with `Join` and `GroupJoin`, and read query syntax as method calls.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'LINQ (Language Integrated Query) is a set of extension methods on `IEnumerable<T>` that describe what you want from a sequence instead of how to loop over it. Each operator takes a sequence and returns a new one (or a single value), so they chain into readable pipelines. None of them change the source collection.',
      },
      {
        kind: 'code',
        caption: 'Filter, sort and project in one pipeline.',
        code: csharp(
          `Movie[] movies =
[
    new("Arrival", "sci-fi", 116),
    new("Heat", "crime", 170),
    new("Up", "animation", 96),
    new("Alien", "sci-fi", 117),
];
var sciFi = movies
    .Where(m => m.Genre == "sci-fi")
    .OrderByDescending(m => m.Minutes)
    .Select(m => $"{m.Title} ({m.Minutes} min)");
Console.WriteLine(string.Join("; ", sciFi));

record Movie(string Title, string Genre, int Minutes);`,
          'Alien (117 min); Arrival (116 min)',
        ),
      },
      {
        kind: 'list',
        items: [
          'Filtering: `Where`, `Distinct`, `Skip`, `Take`, `OfType<T>`.',
          'Projection: `Select` (one result per element, with an optional index), `SelectMany` (flattens).',
          'Ordering: `OrderBy`, `OrderByDescending`, then `ThenBy`/`ThenByDescending` for ties; `Order()` for the elements themselves.',
          'Grouping and joining: `GroupBy`, `Join`, `GroupJoin`, `Chunk`.',
          'Single results: `First`, `Single`, `Last`, `ElementAt` and their `OrDefault` forms; `Any`, `All`, `Count`, `Sum`, `Min`, `Max`, `Average`, `Aggregate`.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`Where` and `Select` keep the original order of the elements they pass along. Nothing is sorted unless you ask for it, and `GroupBy` returns groups in the order their keys first appear.',
      },
    ],
    concepts: [
      {
        term: 'Sorting by several keys',
        text: '`OrderBy` starts a new sort over the whole sequence. To break ties, follow it with `ThenBy`; a second `OrderBy` would discard the first ordering (except where the new keys are equal, because LINQ sorting is stable).',
      },
      {
        term: 'Element operators',
        text: '`First` returns the first match and throws `InvalidOperationException` if there is none. `Single` also throws if there is more than one. The `OrDefault` versions return `default` (or a value you pass) when there is no match, but `SingleOrDefault` still throws for two or more matches.',
      },
      {
        term: 'Aggregates on empty input',
        text: '`Count` and `Sum` of nothing are 0, `Any` is false, and `All` is true (no element fails the test). `Min`, `Max` and `Average` of an empty sequence of a non-nullable type throw `InvalidOperationException`; on a sequence of nullable values they return `null`.',
      },
      {
        term: '`Select` versus `SelectMany`',
        text: '`Select(o => o.Items)` gives one collection per element: a sequence of collections. `SelectMany(o => o.Items)` flattens them into one sequence of items, and an overload with a result selector still has access to the parent element.',
        code: csharp(
          `string[][] shelves = [["atlas", "map"], [], ["codex"]];
Console.WriteLine(shelves.Select(s => s).Count());
Console.WriteLine(string.Join(",", shelves.SelectMany(s => s)));`,
          '3\natlas,map,codex',
        ),
      },
      {
        term: 'Joins',
        text: '`Join` is an inner join: only pairs with matching keys appear, ordered by the outer sequence and then the inner one. `GroupJoin` returns every outer element exactly once, together with the (possibly empty) collection of its matches, which is how you write a left join.',
      },
      {
        term: 'Query syntax',
        text: 'The `from ... where ... orderby ... select` form is translated by the compiler into the same method calls: `where` becomes `Where`, a second `from` becomes `SelectMany`, `group ... by` becomes `GroupBy`. Use whichever reads better; `let` and multiple `from` clauses are where query syntax shines.',
        code: csharp(
          `int[] hours = [9, 14, 11, 17, 8];
var morning = from h in hours where h < 12 orderby h select $"{h}:00";
var same = hours.Where(h => h < 12).OrderBy(h => h).Select(h => $"{h}:00");
Console.WriteLine(string.Join(" ", morning));
Console.WriteLine(morning.SequenceEqual(same));`,
          '8:00 9:00 11:00\nTrue',
        ),
      },
    ],
    examples: [
      {
        title: 'Grouping with statistics',
        goal: 'Summarize movies per genre, sorted by genre name.',
        code: csharp(
          `Movie[] movies =
[
    new("Arrival", "sci-fi", 116), new("Heat", "crime", 170), new("Up", "animation", 96),
    new("Alien", "sci-fi", 117), new("Fargo", "crime", 98), new("Coco", "animation", 105),
];
foreach (var g in movies.GroupBy(m => m.Genre).OrderBy(g => g.Key))
{
    Console.WriteLine($"{g.Key}: {g.Count()} films, longest {g.Max(m => m.Minutes)}, avg {g.Average(m => m.Minutes):0.0}");
}

record Movie(string Title, string Genre, int Minutes);`,
          'animation: 2 films, longest 105, avg 100.5\ncrime: 2 films, longest 170, avg 134.0\nsci-fi: 2 films, longest 117, avg 116.5',
        ),
        steps: [
          '`GroupBy` returns one `IGrouping<string, Movie>` per genre; each group has a `Key` and is itself a sequence of movies.',
          'Groups come out in first-seen order (sci-fi, crime, animation), so the explicit `OrderBy(g => g.Key)` sorts them.',
          'Aggregates such as `Count`, `Max` and `Average` run per group; groups are never empty, so `Max` cannot throw here.',
        ],
      },
      {
        title: 'Element operators and empty input',
        goal: 'Pick single items from a sequence safely, and summarize an empty one.',
        code: csharp(
          `string[] codes = ["AX1", "BX2", "BY3"];
Console.WriteLine(codes.First(c => c.StartsWith('B')));
Console.WriteLine(codes.FirstOrDefault(c => c.StartsWith('Z')) ?? "(none)");
Console.WriteLine(codes.FirstOrDefault(c => c.StartsWith('Z'), "fallback"));
Console.WriteLine(codes.Single(c => c.EndsWith('3')));
try
{
    codes.Single(c => c.StartsWith('B'));
}
catch (InvalidOperationException)
{
    Console.WriteLine("more than one match");
}

int[] waits = [];
Console.WriteLine($"{waits.Sum()} {waits.Any()} {waits.All(w => w < 10)}");
Console.WriteLine(waits.DefaultIfEmpty().Max());
Console.WriteLine(waits.Select(w => (int?)w).Min() ?? -1);`,
          'BX2\n(none)\nfallback\nBY3\nmore than one match\n0 False True\n0\n-1',
        ),
        steps: [
          '`First` with a predicate stops at the first `B` code.',
          'For a reference type, `FirstOrDefault` returns `null` when nothing matches; the overload with a default value returns that instead.',
          '`Single` is an assertion: exactly one match, or an exception.',
          'For the empty array, `Sum` is 0, `Any` is false and `All` is vacuously true.',
          '`Max` would throw on an empty `int[]`; `DefaultIfEmpty()` supplies one `0`, and projecting to `int?` makes `Min` return `null`.',
        ],
      },
      {
        title: 'Inner join and left join',
        goal: 'Pair authors with their books, and count books per author including authors with none.',
        code: csharp(
          `Author[] authors = [new(1, "Le Guin"), new(2, "Pratchett"), new(3, "Herbert")];
Book[] books = [new(2, "Mort"), new(1, "Earthsea"), new(2, "Sourcery"), new(7, "Orphan")];

var pairs = authors.Join(books, a => a.Id, b => b.AuthorId, (a, b) => $"{a.Name}/{b.Title}");
Console.WriteLine(string.Join(", ", pairs));

var counts = authors.GroupJoin(books, a => a.Id, b => b.AuthorId, (a, mine) => $"{a.Name}:{mine.Count()}");
Console.WriteLine(string.Join(", ", counts));

record Author(int Id, string Name);
record Book(int AuthorId, string Title);`,
          'Le Guin/Earthsea, Pratchett/Mort, Pratchett/Sourcery\nLe Guin:1, Pratchett:2, Herbert:0',
        ),
        steps: [
          '`Join` takes the outer sequence, the inner sequence, a key selector for each, and a result selector.',
          'Herbert has no books and the book for author 7 has no author, so neither appears in the inner join.',
          '`GroupJoin` keeps every author once, with the collection of their books; Herbert’s is empty.',
        ],
      },
      {
        title: 'Paging and batching',
        goal: 'Take one page of distinct values and split a sequence into fixed-size batches.',
        code: csharp(
          `int[] ids = [5, 3, 5, 8, 1, 3, 9, 2];
var page2 = ids.Distinct().Order().Skip(3).Take(3);
Console.WriteLine(string.Join(" ", page2));

foreach (var batch in Enumerable.Range(1, 7).Chunk(3))
{
    Console.WriteLine(string.Join("+", batch));
}
Console.WriteLine(ids.Skip(100).Count());`,
          '5 8 9\n1+2+3\n4+5+6\n7\n0',
        ),
        steps: [
          '`Distinct` keeps the first occurrence of each value; `Order` sorts the elements themselves: 1 2 3 5 8 9.',
          '`Skip(3).Take(3)` returns the second page of three.',
          '`Chunk(3)` yields arrays of three, and the last chunk holds what is left.',
          '`Skip` and `Take` never throw for counts larger than the sequence: skipping 100 of 8 elements simply leaves an empty sequence, whose count is `0`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `OrderBy` twice',
        text: 'A second `OrderBy` re-sorts everything by the new key. For “by department, then by name” write `OrderBy(e => e.Department).ThenBy(e => e.Name)`.',
        wrong: fragment('csharp', 'staff.OrderBy(e => e.Department).OrderBy(e => e.Name)'),
        right: fragment('csharp', 'staff.OrderBy(e => e.Department).ThenBy(e => e.Name)'),
      },
      {
        title: 'Treating `All` on an empty sequence as false',
        text: '`All` is true when nothing fails the test, so an empty list of payments is “all approved”. Combine it with `Any()` when an empty input should not pass.',
      },
      {
        title: 'Reading `FirstOrDefault` of a value type',
        text: 'For an `int` sequence, “no match” and “the match is 0” both return `0`. Use the overload with a default value, project to a nullable type, or use `Any` first.',
      },
      {
        title: 'Thinking `SingleOrDefault` never throws',
        text: 'It returns a default only for zero matches; two or more matches throw. Use `FirstOrDefault` when any match will do, and `SingleOrDefault` only when duplicates mean the data is broken.',
      },
      {
        title: 'Calling `Max` or `Average` on possibly empty data',
        text: 'They throw `InvalidOperationException` for an empty sequence of non-nullable numbers. Guard with `Any()`, use `DefaultIfEmpty(value)`, or project to `int?`/`decimal?`.',
      },
    ],
    api: [
      {
        name: 'Where / Select',
        signature: 'Where(x => cond), Select(x => value), Select((x, i) => value)',
        summary: 'Filter and transform, keeping the original order.',
      },
      {
        name: 'OrderBy / ThenBy',
        signature: 'OrderBy(k), OrderByDescending(k), ThenBy(k), Order()',
        summary: 'Stable sorts that return a new sequence.',
      },
      {
        name: 'GroupBy / Chunk',
        signature: 'GroupBy(x => key), Chunk(size)',
        summary: 'Groups by key in first-seen order; fixed-size batches.',
      },
      {
        name: 'Join / GroupJoin / SelectMany',
        signature: 'outer.Join(inner, ok, ik, (o, i) => r)',
        summary: 'Inner join, grouped (left) join, and flattening.',
      },
      {
        name: 'First / Single / OrDefault',
        signature: 'First(pred), FirstOrDefault(pred, fallback), Single(pred)',
        summary: 'Pick one element; throw or return a default when there is none.',
      },
      {
        name: 'Aggregates',
        signature: 'Count, Sum, Min, Max, Average, Any, All, Aggregate(seed, f)',
        summary: 'Reduce a sequence to one value; mind the empty case.',
      },
    ],
    patterns: [
      {
        title: 'Reports and dashboards from in-memory data',
        text: 'Grouping orders by month, summing revenue per product and picking the top five customers are each a few lines of LINQ that read like the requirement.',
      },
      {
        title: 'Lookups before loops',
        text: '`ToDictionary`, `ToLookup` and `ToHashSet` turn a list into a fast lookup once, so later code can find related data by key instead of searching with `Where` inside a loop.',
      },
    ],
    docs: [
      doc(
        'C#: Language Integrated Query (LINQ)',
        'https://learn.microsoft.com/en-us/dotnet/csharp/linq/',
      ),
      doc(
        'C#: Standard query operators overview',
        'https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/',
      ),
      doc(
        'C#: Grouping data',
        'https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/grouping-data',
      ),
      doc(
        'C#: Join operations',
        'https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/join-operations',
      ),
    ],
  },
  {
    skillId: 'cs-linq-execution',
    version: 1,
    versions: '.NET 10 / C# 14',
    summary:
      'When a LINQ query actually runs, what happens when it runs more than once, and how to keep queries fast and their errors where you expect them.',
    objectives: [
      'Tell deferred operators from immediate ones and predict when a query reads its source.',
      'Predict what a query sees when its source or a captured variable changes after it was defined.',
      'Spot and fix multiple enumeration, and choose when to materialize with `ToList` or `ToArray`.',
      'Explain where exceptions from queries and iterator methods surface.',
      'Avoid common performance traps, and know the difference between `IEnumerable<T>` and `IQueryable<T>`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most LINQ operators are deferred: calling `Where` or `Select` only builds a description of the work. Nothing reads the source until something enumerates the query, with a `foreach`, `ToList`, `Count`, `First`, `string.Join` and so on. Then the elements flow through the pipeline one at a time.',
      },
      {
        kind: 'code',
        caption: 'Watch the pipeline run, one element at a time, only when enumerated.',
        code: csharp(
          `int[] readings = [3, 8, 5];
var query = readings
    .Where(r => { Console.WriteLine($"check {r}"); return r > 4; })
    .Select(r => { Console.WriteLine($"map {r}"); return r * 10; });
Console.WriteLine("defined");
foreach (var value in query)
{
    Console.WriteLine($"got {value}");
}`,
          'defined\ncheck 3\ncheck 8\nmap 8\ngot 80\ncheck 5\nmap 5\ngot 50',
        ),
      },
      {
        kind: 'list',
        items: [
          'Deferred and streaming: `Where`, `Select`, `SelectMany`, `Skip`, `Take`, `Distinct`, `Concat`, `Chunk`.',
          'Deferred but buffering (they read the whole input when enumeration starts): `OrderBy`, `GroupBy`, `Reverse`, and the inner side of `Join`.',
          'Immediate: `ToList`, `ToArray`, `ToDictionary`, `ToHashSet`, `Count`, `Sum`, `Max`, `First`, `Single`, `Any`, `All`, `Contains`.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A query variable is a recipe, not a result. Every time it is enumerated, the whole pipeline runs again against the current state of the source, including any side effects in its lambdas.',
      },
    ],
    concepts: [
      {
        term: 'Captured variables are read late',
        text: 'Lambdas in a query capture variables, not values. If you change a variable after defining the query, the query uses the new value when it eventually runs.',
        code: csharp(
          `int limit = 10;
int[] sizes = [4, 12, 25];
var big = sizes.Where(s => s > limit);
limit = 20;
Console.WriteLine(string.Join(",", big));`,
          '25',
        ),
      },
      {
        term: 'Materializing',
        text: '`ToList()` or `ToArray()` runs the query once and stores the results. Do it when you will enumerate several times, when the source may change and you want a snapshot, or before leaving a scope that owns the source (a database context, an open file).',
      },
      {
        term: 'Short-circuiting',
        text: '`Any`, `First`, `Take` and `Contains` stop as soon as they have their answer, and lazy operators before them only process the elements actually pulled. `Count()` must see everything. So `Any(predicate)` is the right way to ask “is there at least one?”.',
      },
      {
        term: 'Where exceptions appear',
        text: 'An exception thrown inside a lambda appears during enumeration, not where the query is defined. Built-in operators check their own arguments (such as a `null` source) immediately. In your own iterator methods (with `yield return`), the whole body runs only when enumeration starts, so even argument checks are delayed unless you split them out.',
      },
      {
        term: '`IEnumerable<T>` versus `IQueryable<T>`',
        text: '`Enumerable.Where` takes a compiled `Func<T, bool>` and runs it in your process. `Queryable.Where` takes an `Expression<Func<T, bool>>`, a data structure describing the lambda, which a provider such as Entity Framework Core translates to SQL. Calling `AsEnumerable()` or `ToList()` switches to in-memory LINQ for everything after it.',
        code: csharp(
          `using System.Linq.Expressions;

Func<int, bool> compiled = n => n > 3;
Expression<Func<int, bool>> described = n => n > 3;
Console.WriteLine(compiled(5));
Console.WriteLine(described.Body);
Console.WriteLine(described.Compile()(2));`,
          'True\n(n > 3)\nFalse',
        ),
      },
    ],
    examples: [
      {
        title: 'Live query versus snapshot',
        goal: 'See which results change when the source list grows.',
        code: csharp(
          `var inbox = new List<string> { "hi", "invoice", "lunch?" };
var longOnes = inbox.Where(m => m.Length > 4);
var snapshot = longOnes.ToArray();
inbox.Add("meeting notes");
Console.WriteLine(longOnes.Count());
Console.WriteLine(snapshot.Length);`,
          '3\n2',
        ),
        steps: [
          '`longOnes` is deferred, so `Count()` runs it against the list as it is now, with the added message.',
          '`ToArray()` ran the query once, before the `Add`, and stored two results.',
          'Choose deliberately: a live view of changing data, or a fixed snapshot.',
        ],
      },
      {
        title: 'Multiple enumeration of an iterator',
        goal: 'Count how often an expensive source runs when its result is used twice.',
        code: csharp(
          `int fetches = 0;
IEnumerable<int> LoadScores()
{
    fetches++;
    yield return 70;
    yield return 90;
}

var scores = LoadScores();
Console.WriteLine($"{scores.Max()} {scores.Min()} {fetches}");

var cached = LoadScores().ToList();
Console.WriteLine($"{cached.Max()} {cached.Min()} {fetches}");`,
          '90 70 2\n90 70 3',
        ),
        steps: [
          '`Max` and `Min` each enumerate `scores`, so the iterator body runs twice.',
          'With a database query or HTTP call behind it, that doubles the cost, and the two passes might even see different data.',
          '`ToList()` runs the iterator once; both aggregates then read the list.',
        ],
      },
      {
        title: 'Iterator argument checks that fire too late',
        goal: 'Validate arguments of an iterator method when it is called, not when it is first enumerated.',
        code: csharp(
          `try
{
    var batches = Batches([1, 2, 3], 0);
    Console.WriteLine("created");
    Console.WriteLine(batches.Count());
}
catch (ArgumentOutOfRangeException)
{
    Console.WriteLine("caught late");
}

try
{
    var batches = CheckedBatches([1, 2, 3], 0);
    Console.WriteLine("created");
}
catch (ArgumentOutOfRangeException)
{
    Console.WriteLine("caught early");
}

static IEnumerable<int[]> Batches(int[] items, int size)
{
    ArgumentOutOfRangeException.ThrowIfNegativeOrZero(size);
    for (int i = 0; i < items.Length; i += size)
        yield return items[i..Math.Min(i + size, items.Length)];
}

static IEnumerable<int[]> CheckedBatches(int[] items, int size)
{
    ArgumentOutOfRangeException.ThrowIfNegativeOrZero(size);
    return Iterate();

    IEnumerable<int[]> Iterate()
    {
        for (int i = 0; i < items.Length; i += size)
            yield return items[i..Math.Min(i + size, items.Length)];
    }
}`,
          'created\ncaught late\ncaught early',
        ),
        steps: [
          '`Batches` contains `yield`, so its entire body, guard included, waits for the first `MoveNext`: the bad size surfaces at `Count()`.',
          '`CheckedBatches` has no `yield` itself; it validates immediately and returns an iterator from a local function.',
          'This is how the built-in operators report bad arguments at the call site.',
        ],
      },
      {
        title: 'A lookup inside a filter',
        goal: 'Filter a large list against another collection in linear time.',
        code: csharp(
          `var skus = Enumerable.Range(1, 10_000).Select(i => $"SKU{i}").ToList();
var discontinued = Enumerable.Range(1, 2_000).Select(i => $"SKU{i * 5}").ToHashSet();
var active = skus.Where(s => !discontinued.Contains(s)).ToList();
Console.WriteLine(active.Count);`,
          '8000',
        ),
        steps: [
          'The predicate runs once per SKU, so whatever it does is multiplied by 10,000.',
          'With `discontinued` as a `List<string>`, each `Contains` would scan up to 2,000 strings; as a `HashSet<string>` it is one hash lookup.',
          'Build the set once, outside the query; building it inside the lambda would redo the work for every element.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating a query as a stored result',
        text: 'Defining a query does not run it, and enumerating it twice runs it twice. Call `ToList()` once when you need stable results or several passes.',
      },
      {
        title: 'Using `Count() > 0` to test for existence',
        text: '`Count` enumerates the whole sequence. `Any()` stops at the first element (or the first match with a predicate).',
        wrong: fragment('csharp', 'if (lines.Count(l => l.Contains("FATAL")) > 0) Alert();'),
        right: fragment('csharp', 'if (lines.Any(l => l.Contains("FATAL"))) Alert();'),
      },
      {
        title: 'Capturing a `for` counter in a deferred query',
        text: 'Queries built in a `for` loop and enumerated after it all read the counter’s final value, which can filter the wrong items or index out of range. Copy the value into a local inside the loop, or use `foreach`.',
      },
      {
        title: 'Sorting before filtering',
        text: 'LINQ to Objects runs operators in the order written. `OrderBy(...).Where(...)` sorts everything and then throws most of it away; `Where(...).OrderBy(...)` gives the same result and sorts less.',
      },
      {
        title: 'Switching to memory too early with `IQueryable<T>`',
        text: 'Calling `ToList()` or `AsEnumerable()` before `Where` on a database query loads every row and filters in your process. Keep filters, projections and paging on the `IQueryable<T>` so the provider can translate them.',
      },
    ],
    api: [
      {
        name: 'ToList / ToArray',
        signature: 'query.ToList(), query.ToArray()',
        summary: 'Run the query now and store the results.',
      },
      {
        name: 'ToHashSet / ToDictionary / ToLookup',
        signature: 'items.ToHashSet(), items.ToDictionary(x => x.Id)',
        summary: 'Run the query and build a fast lookup structure.',
      },
      {
        name: 'Any',
        signature: 'source.Any(), source.Any(predicate)',
        summary: 'Stops at the first element or match.',
      },
      {
        name: 'yield return',
        signature: 'IEnumerable<T> M() { yield return x; }',
        summary: 'Writes a lazy iterator; the body runs as the caller enumerates.',
      },
      {
        name: 'AsEnumerable / AsQueryable',
        signature: 'query.AsEnumerable()',
        summary:
          'Changes which `Where`, `Select`, ... overloads are chosen: in-memory or provider-translated.',
      },
    ],
    patterns: [
      {
        title: 'Return materialized results from services',
        text: 'Repository and service methods usually return `IReadOnlyList<T>` (built with `ToListAsync` or `ToList`) rather than a lazy query, so callers cannot accidentally run a database query twice or after the context is disposed.',
      },
      {
        title: 'Streaming large inputs',
        text: 'For files or data too large for memory, deferred execution is a feature: `File.ReadLines(path).Where(...).Take(100)` reads only as much of the file as it needs.',
      },
    ],
    docs: [
      doc(
        '.NET: Deferred execution and lazy evaluation',
        'https://learn.microsoft.com/en-us/dotnet/standard/linq/deferred-execution-lazy-evaluation',
      ),
      doc(
        'C#: Standard query operators overview',
        'https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/',
      ),
      doc(
        'C# reference: yield statement',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/yield',
      ),
      doc(
        'C#: Expression trees',
        'https://learn.microsoft.com/en-us/dotnet/csharp/advanced-topics/expression-trees/',
      ),
    ],
  },
  {
    skillId: 'cs-exceptions',
    version: 1,
    versions: '.NET 10 / C# 14 (most `ThrowIf...` guard helpers need .NET 8 or later)',
    summary:
      'How C# signals and handles failure with exceptions, and how `finally`, `using` and `IDisposable` guarantee that resources are released whatever happens.',
    objectives: [
      'Predict the order in which `try`, `catch`, `finally` and the code after them run, including with `return`.',
      'Order `catch` clauses correctly and use `when` filters and custom exception types.',
      'Rethrow without losing the stack trace, and wrap exceptions with an inner exception.',
      'Release resources with `using` and `await using`, and know the order of disposal.',
      'Write guard clauses with the built-in `ThrowIf...` helpers.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'When code cannot do what it was asked, it throws an exception. The runtime then looks up the call stack for a `catch` clause that matches the exception’s type. Code between the throw and the handler is skipped, except `finally` blocks, which always run on the way out.',
      },
      {
        kind: 'code',
        caption: '`finally` runs after the `try` returns and after a `catch` handles a failure.',
        code: csharp(
          `Console.WriteLine(ReadPort("8080"));
Console.WriteLine(ReadPort("http"));

static int ReadPort(string text)
{
    try
    {
        return int.Parse(text);
    }
    catch (FormatException)
    {
        Console.WriteLine($"'{text}' is not a number, using 80");
        return 80;
    }
    finally
    {
        Console.WriteLine("parsed");
    }
}`,
          "parsed\n8080\n'http' is not a number, using 80\nparsed\n80",
        ),
      },
      {
        kind: 'paragraph',
        text: 'A `return` inside `try` or `catch` decides the return value at that moment, then `finally` runs, then the method returns. Changing a local variable in `finally` does not change a value that was already chosen, and `finally` itself may not `return` (CS0157).',
      },
      {
        kind: 'list',
        items: [
          'Catch only exceptions you can handle meaningfully; let the rest reach a top-level handler that logs them.',
          'Order `catch` clauses from most specific to most general. A clause that can never be reached because an earlier one catches a base type is a compile error (CS0160).',
          'Use `TryParse`-style methods for expected failures such as user input; exceptions are for exceptional situations.',
        ],
      },
    ],
    concepts: [
      {
        term: 'Exception filters',
        text: '`catch (HttpRequestException e) when (e.StatusCode == HttpStatusCode.NotFound)` enters the clause only if the filter is true; otherwise the search continues with the next clause. Filters run before the stack unwinds, so inner `finally` blocks have not run yet when the filter is evaluated. That makes filters a good place to log the original state.',
      },
      {
        term: 'Custom exceptions',
        text: 'Derive from the most fitting existing type (`InvalidOperationException`, `ArgumentException`, or `Exception`) and add properties for the data a handler needs. A handler for the base type also catches yours, and `GetType()` still reports the derived type.',
      },
      {
        term: '`throw;` versus `throw ex;`',
        text: 'Inside a `catch`, `throw;` rethrows the current exception with its original stack trace. `throw ex;` throws the same object but restarts the stack trace at that line, hiding where the error really happened. To add context, throw a new exception and pass the original as its inner exception.',
      },
      {
        term: '`using` and `IDisposable`',
        text: 'A `using` statement or declaration calls `Dispose` when the scope ends, even if an exception is propagating; it compiles to a `try`/`finally`. Several `using` declarations in one scope are disposed in reverse order. `await using` does the same for `IAsyncDisposable`, awaiting `DisposeAsync`.',
        code: csharp(
          `await using (var log = new BufferedLog())
{
    Console.WriteLine("write");
}
Console.WriteLine("done");

sealed class BufferedLog : IAsyncDisposable
{
    public async ValueTask DisposeAsync()
    {
        await Task.Delay(1);
        Console.WriteLine("flushed");
    }
}`,
          'write\nflushed\ndone',
        ),
      },
      {
        term: 'Cleanup code must not throw',
        text: 'If a `finally` block or a `Dispose` method throws while another exception is already propagating, the new exception replaces the original, which is lost for good (it is not attached as an inner exception). Keep cleanup simple, and catch and log failures inside it.',
      },
      {
        term: 'Guard clauses and throw expressions',
        text: '`ArgumentNullException.ThrowIfNull(x)`, `ArgumentException.ThrowIfNullOrWhiteSpace(s)` and `ArgumentOutOfRangeException.ThrowIfNegative(n)` validate arguments in one line and fill in the parameter name automatically. A `throw` expression fits where a value is expected: `_name = name ?? throw new ArgumentNullException(nameof(name));`.',
      },
    ],
    examples: [
      {
        title: 'A custom exception with a filter',
        goal: 'Retry some failures and report others, keeping the original cause.',
        code: csharp(
          `foreach (var code in new[] { "ok", "busy", "gone" })
{
    try
    {
        Reserve(code);
        Console.WriteLine($"{code}: reserved");
    }
    catch (SeatException e) when (e.Retryable)
    {
        Console.WriteLine($"{code}: try again later");
    }
    catch (SeatException e)
    {
        Console.WriteLine($"{code}: {e.Message} ({e.InnerException?.GetType().Name})");
    }
}

static void Reserve(string code)
{
    var seats = new Dictionary<string, int> { ["ok"] = 1, ["busy"] = 2 };
    if (code == "busy") throw new SeatException("seat locked", retryable: true);
    try
    {
        _ = seats[code];
    }
    catch (KeyNotFoundException inner)
    {
        throw new SeatException("seat removed", retryable: false, inner);
    }
}

class SeatException(string message, bool retryable, Exception? inner = null)
    : Exception(message, inner)
{
    public bool Retryable { get; } = retryable;
}`,
          'ok: reserved\nbusy: try again later\ngone: seat removed (KeyNotFoundException)',
        ),
        steps: [
          'The exception type carries a `Retryable` flag, so the decision is data, not string matching on messages.',
          'For `busy`, the filter is true and the first clause handles it. For `gone`, the filter is false, so the second clause gets it.',
          'The low-level `KeyNotFoundException` is wrapped, not lost: callers see a domain error and can still inspect `InnerException`.',
        ],
      },
      {
        title: 'Disposal order when something fails',
        goal: 'Follow two `using` declarations, an exception, a `catch` and a `finally`.',
        code: csharp(
          `try
{
    using var connection = new Tracked("connection");
    using var command = new Tracked("command");
    Console.WriteLine("executing");
    throw new TimeoutException("slow query");
}
catch (TimeoutException e)
{
    Console.WriteLine($"handled: {e.Message}");
}
finally
{
    Console.WriteLine("outer finally");
}

sealed class Tracked(string name) : IDisposable
{
    public void Dispose() => Console.WriteLine($"closed {name}");
}`,
          'executing\nclosed command\nclosed connection\nhandled: slow query\nouter finally',
        ),
        steps: [
          'The `using` declarations belong to the `try` block, so they are disposed as the exception leaves that block.',
          'Disposal runs in reverse order: the command (which depends on the connection) closes first.',
          'Only after cleanup does the `catch` run, and the outer `finally` comes last.',
        ],
      },
      {
        title: 'Guard clauses',
        goal: 'Reject bad arguments at the start of a method with precise exception types.',
        code: csharp(
          `(string?, int)[] requests = [("Atlas", 12), (null, 4), ("Lab", -1)];
foreach (var (room, seats) in requests)
{
    try
    {
        Console.WriteLine(Book(room, seats));
    }
    catch (ArgumentException e)
    {
        Console.WriteLine($"{e.GetType().Name} ({e.ParamName})");
    }
}

static string Book(string? room, int seats)
{
    ArgumentException.ThrowIfNullOrWhiteSpace(room);
    ArgumentOutOfRangeException.ThrowIfNegativeOrZero(seats);
    return $"{room} for {seats}";
}`,
          'Atlas for 12\nArgumentNullException (room)\nArgumentOutOfRangeException (seats)',
        ),
        steps: [
          '`ThrowIfNullOrWhiteSpace` throws `ArgumentNullException` for `null` and `ArgumentException` for empty or blank text.',
          'The helpers capture the argument expression, so `ParamName` is filled in without `nameof`.',
          'Both exception types derive from `ArgumentException`, so one `catch` clause handles them while `GetType()` shows the specific type.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Rethrowing with `throw ex;`',
        text: 'It resets the stack trace to the `catch` block, so the log no longer shows where the failure started. Use `throw;`, or wrap it in a new exception with the original as the inner exception.',
        wrong: fragment('csharp', 'catch (IOException ex) { Log(ex); throw ex; }'),
        right: fragment('csharp', 'catch (IOException ex) { Log(ex); throw; }'),
      },
      {
        title: 'Catching `Exception` first',
        text: 'A general clause before specific ones makes them unreachable, which the compiler rejects. Put specific types first, and add `catch (Exception)` only at a level that can really deal with anything (usually the top of a request or the main loop).',
      },
      {
        title: 'Swallowing exceptions',
        text: 'An empty `catch { }` hides bugs and leaves the program in an unknown state. At minimum log the exception; better, catch only the specific exceptions you expect and can recover from.',
      },
      {
        title: 'Throwing from `finally` or `Dispose`',
        text: 'An exception from cleanup code replaces the one that triggered the cleanup, so the real cause disappears from the logs. Cleanup should catch its own failures.',
      },
      {
        title: 'Forgetting to dispose',
        text: 'Files, streams, database connections, timers and `CancellationTokenSource` hold resources that the garbage collector does not release promptly. Create them in a `using` declaration so `Dispose` runs on every path.',
      },
    ],
    api: [
      {
        name: 'try / catch / finally',
        signature: 'try { } catch (T e) when (cond) { } finally { }',
        summary: 'Handle matching exceptions and always run cleanup.',
      },
      {
        name: 'throw',
        signature: 'throw new X(msg, inner); throw; x ?? throw new Y();',
        summary: 'Throw a new exception, rethrow the current one, or throw from an expression.',
      },
      {
        name: 'using / await using',
        signature: 'using var r = Open(); await using var c = Connect();',
        summary: 'Dispose at the end of the scope, in reverse order of declaration.',
      },
      {
        name: 'Guard helpers',
        signature:
          'ArgumentNullException.ThrowIfNull(x); ArgumentOutOfRangeException.ThrowIfNegative(n);',
        summary: 'One-line argument validation with the parameter name filled in.',
      },
      {
        name: 'Exception members',
        signature: 'Message, InnerException, StackTrace, Data',
        summary: 'What a handler or logger can learn about a failure.',
      },
    ],
    patterns: [
      {
        title: 'Handle at the boundary',
        text: 'Most methods let exceptions pass through. A boundary (an ASP.NET Core exception handler, a message consumer’s loop, a background job runner) catches everything, logs it with context and turns it into a response, a retry or a dead-letter message.',
      },
      {
        title: 'Translate low-level errors',
        text: 'A repository can catch a database driver’s exception and throw a domain exception (`DuplicateEmailException`) with the original as inner exception, so callers handle a meaningful type without depending on the driver.',
      },
    ],
    docs: [
      doc(
        'C# fundamentals: Exceptions',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/exceptions/',
      ),
      doc(
        'C# reference: Exception-handling statements',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/exception-handling-statements',
      ),
      doc(
        'C# reference: using statement',
        'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using',
      ),
      doc(
        '.NET: Best practices for exceptions',
        'https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions',
      ),
    ],
  },
  {
    skillId: 'cs-async',
    version: 1,
    versions: '.NET 10 / C# 14',
    summary:
      'How `async` and `await` let C# code wait for I/O without blocking a thread, how to run independent operations concurrently, and how cancellation and exceptions flow through tasks.',
    objectives: [
      'Write `async Task` and `async Task<T>` methods and explain what `await` does.',
      'Predict the order of output around an `await`, given whether the awaited task has completed.',
      'Run independent operations concurrently with `Task.WhenAll`, and use `Task.WhenAny` for timeouts.',
      'Support cooperative cancellation with `CancellationToken`.',
      'Avoid `async void`, blocking on tasks, and lost exceptions.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `Task` represents an operation that will finish later; `Task<T>` also carries its result. `await` pauses the current method until the task is done, without blocking the thread: the method returns an incomplete task to its caller, and the rest of the method runs when the awaited task completes. When it resumes, `await` gives you the result, or rethrows the exception the task failed with.',
      },
      {
        kind: 'code',
        caption: 'Start two operations, then wait for both.',
        code: csharp(
          `Console.WriteLine("ordering");
Task<string> coffee = PrepareAsync("latte", 30);
Task<string> toast = PrepareAsync("toast", 10);
Console.WriteLine("waiting");
string[] ready = await Task.WhenAll(coffee, toast);
Console.WriteLine(string.Join(" + ", ready));

static async Task<string> PrepareAsync(string item, int ms)
{
    await Task.Delay(ms);
    return item;
}`,
          'ordering\nwaiting\nlatte + toast',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Calling an async method starts it. Both tasks above run at the same time, and `WhenAll` returns their results in the order the tasks were passed, not the order they finished. Awaiting a task never restarts it: a completed task simply hands back its stored result.',
      },
      {
        kind: 'list',
        items: [
          '`async Task` is the async version of a `void` method; `async Task<T>` returns a `T` with a plain `return value;`.',
          '`await` is allowed only in `async` methods (and top-level code). Making a method async usually makes its callers async too.',
          '`async void` is only for event handlers: callers cannot await it or catch its exceptions.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`async` does not mean “runs on another thread”. An async method runs synchronously on the caller’s thread until it reaches an `await` on a task that is not yet complete.',
      },
    ],
    concepts: [
      {
        term: 'Synchronous until the first real wait',
        text: 'Everything before the first `await` of an incomplete task runs immediately, before the call returns. Awaiting an already-completed task (such as `Task.CompletedTask` or a cached result) does not pause at all.',
      },
      {
        term: 'Sequential versus concurrent',
        text: '`var a = await GetA(); var b = await GetB();` does not start `GetB` until `GetA` has finished. For independent operations, start both first and then await them, or `await Task.WhenAll(...)`: the total time is about the slowest one instead of the sum.',
      },
      {
        term: '`WhenAll` and `WhenAny`',
        text: '`Task.WhenAll` completes when every task has completed. `Task.WhenAny` completes when the first one does and returns that task; it does not stop the others. Use a `CancellationToken` to stop work you no longer need.',
      },
      {
        term: 'Cooperative cancellation',
        text: 'A `CancellationTokenSource` produces tokens; `Cancel()` or `CancelAfter(...)` only sets a flag. Code that receives the token stops by passing it on to APIs that accept it, or by calling `token.ThrowIfCancellationRequested()`. Cancellation surfaces as `OperationCanceledException` (or the derived `TaskCanceledException`); catch the base type.',
      },
      {
        term: 'Exceptions in tasks',
        text: 'An exception inside an async method is stored in its task and thrown when the task is awaited. `await` rethrows the original exception. The blocking `.Wait()` and `.Result` wrap it in an `AggregateException`. When `WhenAll` fails, `await` rethrows one exception, while the task’s `Exception.InnerExceptions` holds all of them.',
      },
      {
        term: 'Blocking and context',
        text: 'In apps with a `SynchronizationContext` (WPF, WinForms, classic ASP.NET), `await` resumes on the original thread. Blocking that thread with `.Result` while the task needs it to resume is a deadlock. `ConfigureAwait(false)` lets library code resume on any thread. ASP.NET Core and console apps have no such context, but blocking still wastes thread-pool threads.',
      },
    ],
    examples: [
      {
        title: 'Where the method pauses',
        goal: 'Number the steps of a caller and an async method that waits for an incomplete task.',
        code: csharp(
          `var signal = new TaskCompletionSource<int>();
Console.WriteLine("1 caller starts");
Task<int> job = DoubleLaterAsync(signal.Task);
Console.WriteLine("3 caller has a task");
signal.SetResult(8);
Console.WriteLine($"5 result {await job}");

static async Task<int> DoubleLaterAsync(Task<int> input)
{
    Console.WriteLine("2 method runs synchronously");
    int value = await input;
    Console.WriteLine("4 method resumes");
    return value * 2;
}`,
          '1 caller starts\n2 method runs synchronously\n3 caller has a task\n4 method resumes\n5 result 16',
        ),
        steps: [
          'The call runs the method’s first line on the caller’s thread.',
          '`await input` finds an incomplete task, so the method returns an incomplete `Task<int>` and the caller continues.',
          '`SetResult` completes the awaited task, which lets the rest of the method run.',
          '`await job` waits for the method to finish and unwraps the `16`.',
        ],
      },
      {
        title: 'Sequential awaits versus concurrent start',
        goal: 'Measure how many operations are in flight at once, without relying on timing.',
        code: csharp(
          `int running = 0, peak = 0;

async Task<int> FetchAsync(int id)
{
    peak = Math.Max(peak, Interlocked.Increment(ref running));
    await Task.Delay(20);
    Interlocked.Decrement(ref running);
    return id * 10;
}

int a = await FetchAsync(1);
int b = await FetchAsync(2);
Console.WriteLine($"sequential: {a + b}, peak {peak}");

peak = 0;
Task<int> first = FetchAsync(3);
Task<int> second = FetchAsync(4);
int[] both = await Task.WhenAll(first, second);
Console.WriteLine($"concurrent: {both.Sum()}, peak {peak}");`,
          'sequential: 30, peak 1\nconcurrent: 70, peak 2',
        ),
        steps: [
          'In the first version, the second call does not even start until the first has been awaited: only one operation is ever in flight.',
          'In the second version, both calls start before anything is awaited, so two operations overlap.',
          'With real I/O of a second each, that is the difference between about two seconds and about one.',
        ],
      },
      {
        title: 'A timeout with a cancellation token',
        goal: 'Stop a long operation after a time limit and report it.',
        code: csharp(
          `using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));
try
{
    await BuildReportAsync(cts.Token);
}
catch (OperationCanceledException) when (cts.IsCancellationRequested)
{
    Console.WriteLine("report timed out");
}

static async Task BuildReportAsync(CancellationToken token)
{
    for (int page = 1; page <= 100; page++)
    {
        await Task.Delay(20, token);
    }
    Console.WriteLine("report finished");
}`,
          'report timed out',
        ),
        steps: [
          'The token source cancels itself after 50 ms; that only sets a flag.',
          'The method passes the token to every API that accepts one, so `Task.Delay` stops waiting and its task ends as canceled.',
          'Awaiting a canceled task throws `TaskCanceledException`, which the `OperationCanceledException` clause catches; the filter confirms it was our token.',
        ],
      },
      {
        title: 'Exceptions surface at the await',
        goal: 'See that calling a failing async method throws nothing until the task is awaited.',
        code: csharp(
          `Task<int> pending = ParseLaterAsync("x1");
Console.WriteLine("called, nothing thrown yet");
try
{
    await pending;
}
catch (FormatException)
{
    Console.WriteLine("thrown at await");
}
Console.WriteLine(pending.Status);

static async Task<int> ParseLaterAsync(string text)
{
    await Task.Yield();
    return int.Parse(text);
}`,
          'called, nothing thrown yet\nthrown at await\nFaulted',
        ),
        steps: [
          'The `FormatException` happens inside the async method and is stored in its task.',
          '`await` rethrows the original exception type, so an ordinary `catch (FormatException)` works.',
          'A task that is never awaited hides its failure completely; always await (or otherwise observe) the tasks you start.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Writing `async void` methods',
        text: 'The caller gets no task, so it cannot wait for completion or catch exceptions, and an exception after the first `await` can crash the process. Return `Task` and await it; keep `async void` for event handlers.',
        wrong: fragment(
          'csharp',
          'public async void SaveAsync() { await _db.SaveChangesAsync(); }',
        ),
        right: fragment(
          'csharp',
          'public async Task SaveAsync() { await _db.SaveChangesAsync(); }',
        ),
      },
      {
        title: 'Blocking on async code',
        text: '`.Result`, `.Wait()` and `GetAwaiter().GetResult()` block a thread until the task is done. In UI apps that can deadlock; on servers it starves the thread pool under load. Make the calling code async all the way up.',
      },
      {
        title: 'Awaiting independent work one by one',
        text: 'Awaiting each call before starting the next serializes operations that could overlap. Start them first, then `await Task.WhenAll(...)`.',
      },
      {
        title: 'Expecting `WhenAny` to stop the slower tasks',
        text: 'The other tasks keep running and their failures go unobserved. Cancel them with a token, and await or log them if their outcome matters.',
      },
      {
        title: 'Ignoring the cancellation token',
        text: 'Accepting a `CancellationToken` and never passing it on means the operation cannot actually be canceled. Pass it to every async API you call, and check it in long CPU-bound loops.',
      },
    ],
    api: [
      {
        name: 'Task / Task<T>',
        signature: 'async Task M(), async Task<int> N()',
        summary: 'An operation that completes later, with or without a result.',
      },
      {
        name: 'Task.WhenAll / WhenAny',
        signature: 'T[] r = await Task.WhenAll(t1, t2); Task first = await Task.WhenAny(t1, t2);',
        summary: 'Wait for all tasks (results in input order), or for the first to finish.',
      },
      {
        name: 'CancellationTokenSource',
        signature: 'new CancellationTokenSource(timeout); cts.Cancel(); cts.Token',
        summary: 'Requests cancellation; the token is passed to the work.',
      },
      {
        name: 'ThrowIfCancellationRequested',
        signature: 'token.ThrowIfCancellationRequested();',
        summary: 'Throws `OperationCanceledException` if cancellation was requested.',
      },
      {
        name: 'ValueTask<T>',
        signature: 'ValueTask<T> GetAsync()',
        summary:
          'Avoids an allocation when results are often available synchronously; await it only once.',
      },
      {
        name: 'ConfigureAwait',
        signature: 'await task.ConfigureAwait(false);',
        summary: 'Do not resume on the captured context; common in library code.',
      },
    ],
    patterns: [
      {
        title: 'Async all the way in web apps',
        text: 'ASP.NET Core actions, EF Core queries (`ToListAsync`) and `HttpClient` calls are awaited from top to bottom, and each accepts the request’s `CancellationToken`, so an abandoned request stops its database and HTTP work.',
      },
      {
        title: 'Fan-out with a limit',
        text: 'To call an API for many items concurrently without overwhelming it, use `Parallel.ForEachAsync` with `MaxDegreeOfParallelism`, or a `SemaphoreSlim` around each call, and collect the results with `Task.WhenAll`.',
      },
    ],
    docs: [
      doc(
        'C#: Asynchronous programming with async and await',
        'https://learn.microsoft.com/en-us/dotnet/csharp/asynchronous-programming/',
      ),
      doc(
        'C#: Async return types',
        'https://learn.microsoft.com/en-us/dotnet/csharp/asynchronous-programming/async-return-types',
      ),
      doc(
        '.NET: Task cancellation',
        'https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-cancellation',
      ),
      doc(
        '.NET: Task-based asynchronous pattern',
        'https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap',
      ),
    ],
  },
  {
    skillId: 'cs-unit-testing',
    version: 1,
    versions: '.NET 10 / C# 14 (the ideas apply to xUnit, NUnit and MSTest alike)',
    summary:
      'How to write small, fast, reliable tests that pin down what your code does, choose the inputs that find bugs, replace awkward dependencies with test doubles, and let tests drive the design.',
    objectives: [
      'Structure a test as Arrange, Act, Assert, with one behavior and a descriptive name per test.',
      'Pick test inputs at boundaries and in cases that distinguish right code from plausible wrong code.',
      'Choose between a stub, a spy, a fake and a mock, and make time and other hidden inputs controllable.',
      'Keep tests isolated and focused on behavior rather than implementation details.',
      'Follow the red-green-refactor cycle, and explain what code coverage does and does not tell you.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A unit test runs a small piece of code with chosen inputs and checks the result. A test fails when an assertion fails or anything throws; the test runner reports the failure and moves on to the next test. In real projects a framework such as xUnit provides the runner (`[Fact]`, `[Theory]`) and assertions (`Assert.Equal(expected, actual)`); the samples here use a tiny hand-written runner so they run anywhere, but the ideas are identical.',
      },
      {
        kind: 'code',
        caption: 'A framework-free runner, an assertion helper and one Arrange-Act-Assert test.',
        code: csharp(
          `Test("Add_TwoItems_TotalIsSum", () =>
{
    // Arrange
    var tab = new Tab();

    // Act
    tab.Add("tea", 3.20m);
    tab.Add("scone", 2.80m);

    // Assert
    Expect.Equal(6.00m, tab.Total);
});

static void Test(string name, Action body)
{
    try
    {
        body();
        Console.WriteLine($"PASS {name}");
    }
    catch (Exception e)
    {
        Console.WriteLine($"FAIL {name}: {e.Message}");
    }
}

class Tab
{
    private readonly List<decimal> _prices = [];
    public decimal Total => _prices.Sum();
    public void Add(string item, decimal price) => _prices.Add(price);
}

static class Expect
{
    public static void Equal<T>(T expected, T actual)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new Exception($"expected {expected} but was {actual}");
    }
}`,
          'PASS Add_TwoItems_TotalIsSum',
        ),
      },
      {
        kind: 'list',
        items: [
          'Arrange: create the object under test and its inputs.',
          'Act: call the one operation the test is about.',
          'Assert: check the observable result. Printing a value is not an assertion; nobody reads it.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Name tests after the behavior: unit, scenario, expected outcome (`Withdraw_MoreThanBalance_Throws`). When it fails, the name alone should tell you what broke.',
      },
    ],
    concepts: [
      {
        term: 'One behavior per test',
        text: 'A test that acts twice and asserts twice fails with a vague name and hides the second problem behind the first. Separate tests, each with its own Arrange, fail independently and point at the exact behavior.',
      },
      {
        term: 'Choosing inputs',
        text: 'Most off-by-one mistakes hide at the edges of a rule: a limit value, an empty input, a single item, the largest allowed size. Pick values at, just below and just above each limit, and prefer inputs whose correct answer differs from what a likely bug would give. Values far from the limits cannot tell `>` from `>=`.',
      },
      {
        term: 'Test doubles',
        text: 'A stub returns canned answers so the code can run. A spy records how it was called so the test can check the calls afterwards. A fake is a working lightweight implementation, such as an in-memory repository. A mock is set up with expected calls and verifies them itself (libraries such as Moq or NSubstitute create these). Use the simplest one that makes the test clear.',
      },
      {
        term: 'Hidden inputs',
        text: 'Code that reads `DateTime.Now`, random numbers, environment variables or static state cannot be tested reliably. Make such inputs explicit: inject a `TimeProvider` (built into .NET 8 and later) or another abstraction, so each test chooses the moment or value it needs.',
      },
      {
        term: 'Isolation',
        text: 'Each test must pass on its own and in any order; runners do not guarantee an order and may run tests in parallel. Create fresh objects in every test, and avoid static mutable state that one test can leave behind for the next.',
      },
      {
        term: 'Red, green, refactor',
        text: 'In test-driven development you write a failing test first (red), make it pass with the simplest code (green), then improve the code while all tests stay green (refactor). Each step is small, so when something breaks you know which change did it.',
      },
    ],
    examples: [
      {
        title: 'Boundary values find the bug',
        goal: 'Test the rule “visitors aged 65 and over pay half price”.',
        code: csharp(
          `foreach (var (age, expected) in new[] { (64, 12), (65, 6), (80, 6) })
{
    Test($"Price_Age{age}", () => Expect.Equal(expected, Fares.Price(age)));
}

static void Test(string name, Action body)
{
    try
    {
        body();
        Console.WriteLine($"PASS {name}");
    }
    catch (Exception e)
    {
        Console.WriteLine($"FAIL {name}: {e.Message}");
    }
}

static class Fares
{
    public static int Price(int age) => age > 65 ? 6 : 12;
}

static class Expect
{
    public static void Equal<T>(T expected, T actual)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new Exception($"expected {expected} but was {actual}");
    }
}`,
          'PASS Price_Age64\nFAIL Price_Age65: expected 6 but was 12\nPASS Price_Age80',
        ),
        steps: [
          'The three cases sit just below, exactly at, and well above the limit.',
          'Only the case at exactly 65 exposes that the code uses `>` instead of `>=`.',
          'The loop is a data-driven test; in xUnit the same idea is a `[Theory]` with one `[InlineData(age, expected)]` per case.',
          'The failing test does not stop the others: the runner reports it and continues.',
        ],
      },
      {
        title: 'A stub and a spy',
        goal: 'Test a price alert without a real exchange-rate service or a real notification channel.',
        code: csharp(
          `var rates = new FixedRates(1.10m);
var notifier = new RecordingNotifier();
var alert = new PriceAlert(rates, notifier);

alert.Check("EUR", 100m, limitUsd: 105m);
alert.Check("EUR", 90m, limitUsd: 105m);

if (notifier.Messages.Count != 1) throw new Exception("expected one message");
if (notifier.Messages[0] != "EUR 100 is above 105 USD") throw new Exception("wrong text");
Console.WriteLine("PASS alerts only above the limit");

interface IRates
{
    decimal ToUsd(string currency);
}

interface INotifier
{
    void Notify(string message);
}

class FixedRates(decimal rate) : IRates
{
    public decimal ToUsd(string currency) => rate;
}

class RecordingNotifier : INotifier
{
    public List<string> Messages { get; } = [];
    public void Notify(string message) => Messages.Add(message);
}

class PriceAlert(IRates rates, INotifier notifier)
{
    public void Check(string currency, decimal amount, decimal limitUsd)
    {
        if (amount * rates.ToUsd(currency) > limitUsd)
            notifier.Notify($"{currency} {amount} is above {limitUsd} USD");
    }
}`,
          'PASS alerts only above the limit',
        ),
        steps: [
          '`FixedRates` is a stub: it feeds a known rate into the code and is never checked itself.',
          '`RecordingNotifier` is a spy: sending a notification has no return value, so the test records the calls and asserts on them afterwards.',
          'Both doubles exist because `PriceAlert` receives its dependencies through the constructor as interfaces.',
        ],
      },
      {
        title: 'Controlling time',
        goal: 'Test a greeting that depends on the hour at chosen moments.',
        code: csharp(
          `var clock = new ManualClock(new DateTimeOffset(2026, 7, 1, 23, 30, 0, TimeSpan.Zero));
var greeter = new Greeter(clock);
Console.WriteLine(greeter.Greeting());

clock.Now = clock.Now.AddHours(8);
Console.WriteLine(greeter.Greeting());

class ManualClock(DateTimeOffset start) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = start;
    public override DateTimeOffset GetUtcNow() => Now;
}

class Greeter(TimeProvider time)
{
    public string Greeting() => time.GetUtcNow().Hour switch
    {
        < 12 => "Good morning",
        < 18 => "Good afternoon",
        _ => "Good evening",
    };
}`,
          'Good evening\nGood morning',
        ),
        steps: [
          '`Greeter` reads the time only through the injected `TimeProvider`; production code passes `TimeProvider.System`.',
          'The test clock is set to 23:30, then moved forward eight hours to 07:30, so both branches are tested at known moments.',
          'The `Microsoft.Extensions.TimeProvider.Testing` package offers a ready-made `FakeTimeProvider` with the same idea.',
        ],
      },
      {
        title: 'Full coverage, wrong answer',
        goal: 'See why a green test suite with 100% line coverage can still miss a bug.',
        code: csharp(
          `if (Stats.Median([1, 5, 9]) != 5) throw new Exception("odd count failed");
Console.WriteLine("PASS median of an odd count");
Console.WriteLine(Stats.Median([1, 2, 3, 4]));

static class Stats
{
    public static double Median(int[] values)
    {
        var sorted = values.Order().ToArray();
        return sorted[sorted.Length / 2];
    }
}`,
          'PASS median of an odd count\n3',
        ),
        steps: [
          'The single test executes every line of `Median`, so coverage tools report 100%.',
          'For an even count the median is the mean of the two middle values (2.5 here), but the method returns 3.',
          'Coverage shows what ran, not what was checked. Ask which inputs would fail if the code were wrong, and test those.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Tests without assertions',
        text: 'A test that only calls code and prints the result passes whatever the code does, unless it throws. Every test needs an assertion on the outcome it is about.',
      },
      {
        title: 'Shared mutable state between tests',
        text: 'Static lists, counters or singletons carry data from one test to the next, so results depend on the order tests run in. Give each test fresh objects, or reset the state in setup.',
      },
      {
        title: 'Testing how instead of what',
        text: 'Asserting how many times a repository was called, or which private steps ran, breaks on every harmless refactoring (adding a cache, merging two queries). Assert on observable results, and check interactions only when the interaction is itself the requirement, such as “sends exactly one email”.',
      },
      {
        title: 'Reading the real clock',
        text: 'A test that depends on `DateTime.Now` passes or fails depending on when it runs. Inject a clock, and make sure every read of the time goes through it.',
      },
      {
        title: 'Fixing a bug before reproducing it',
        text: 'Write a test that fails for the reported reason first. It proves you understood the bug, proves the fix works when it turns green, and stays behind as a regression test.',
      },
    ],
    api: [
      {
        name: 'xUnit facts and theories',
        signature: '[Fact] void M(); [Theory, InlineData(65, 6)] void N(int age, int price);',
        summary: 'A single test, and a test run once per data row.',
      },
      {
        name: 'Assertions',
        signature: 'Assert.Equal(expected, actual); Assert.Throws<T>(() => ...);',
        summary: 'Fail the test with a clear message when the result is wrong.',
      },
      {
        name: 'TimeProvider',
        signature: 'TimeProvider.System, override GetUtcNow()',
        summary: 'Abstraction over the clock and timers, so tests can control time.',
      },
      {
        name: 'dotnet test',
        signature: 'dotnet test --filter "FullyQualifiedName~Fares"',
        summary: 'Builds and runs the tests of a solution or project.',
      },
    ],
    patterns: [
      {
        title: 'The test pyramid',
        text: 'Many fast unit tests for rules and calculations, fewer integration tests for database queries and HTTP endpoints (for example with `WebApplicationFactory`), and a handful of end-to-end tests for critical journeys.',
      },
      {
        title: 'Characterization tests before changing legacy code',
        text: 'When code has no tests, first write tests that record what it does today, including odd behavior. They become the safety net that tells you whether a refactoring changed anything.',
      },
    ],
    docs: [
      doc(
        '.NET: Unit testing best practices',
        'https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices',
      ),
      doc(
        '.NET: Unit testing C# with xUnit',
        'https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-csharp-with-xunit',
      ),
      doc(
        '.NET: What is TimeProvider?',
        'https://learn.microsoft.com/en-us/dotnet/standard/datetime/timeprovider-overview',
      ),
    ],
  },
  {
    skillId: 'cs-solid-di',
    version: 1,
    versions: '.NET 10 / C# 14 with Microsoft.Extensions.DependencyInjection',
    summary:
      'How dependency injection and the SOLID principles keep classes small, replaceable and testable, how the .NET container manages lifetimes, and when an extra abstraction is not worth it.',
    objectives: [
      'Inject dependencies through constructors instead of creating them inside a class or pulling them from a global.',
      'Register services as singleton, scoped or transient, and predict which instance each resolve returns.',
      'Recognize and prevent captive dependencies with scope validation.',
      'Apply the five SOLID principles to concrete C# designs.',
      'Judge when an interface earns its place and when it is just indirection.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Dependency injection means a class receives the objects it works with instead of creating them. The constructor lists what the class needs, typically as interfaces; whoever creates the class decides which implementations to pass. In .NET apps a container (`IServiceCollection`/`IServiceProvider`) does the wiring: you register services at startup, and it builds each object with its dependencies.',
      },
      {
        kind: 'code',
        caption: 'Register an implementation for an interface, then resolve a class that needs it.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddSingleton<IGreetingStore, InMemoryGreetings>();
services.AddTransient<Welcomer>();
using var provider = services.BuildServiceProvider();

Console.WriteLine(provider.GetRequiredService<Welcomer>().Welcome("Ravi"));
Console.WriteLine(provider.GetRequiredService<Welcomer>().Welcome("Ana", "es"));

interface IGreetingStore
{
    string Template(string language);
}

class InMemoryGreetings : IGreetingStore
{
    public string Template(string language) => language == "es" ? "Hola, {0}" : "Hello, {0}";
}

class Welcomer(IGreetingStore store)
{
    public string Welcome(string name, string language = "en") =>
        string.Format(store.Template(language), name);
}`,
          'Hello, Ravi\nHola, Ana',
        ),
      },
      {
        kind: 'list',
        items: [
          'Single responsibility: a class has one reason to change.',
          'Open/closed: add expected kinds of behavior by adding code, not by editing working code.',
          'Liskov substitution: a subtype must work wherever its base type is expected.',
          'Interface segregation: small, client-focused interfaces instead of one large one.',
          'Dependency inversion: business logic depends on abstractions it owns, not on infrastructure details.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The principles are tools, not rules to apply everywhere. Introduce an abstraction where you need to vary or isolate something: I/O, time, randomness, external services, or a real second implementation.',
      },
    ],
    concepts: [
      {
        term: 'Constructor injection',
        text: 'Dependencies in the constructor are visible, required and easy to replace in tests. Creating a dependency with `new` inside the class hard-wires it, and fetching it from a static service locator hides it: the class signature claims it needs nothing, and a missing registration fails only at run time.',
      },
      {
        term: 'Lifetimes',
        text: 'Singleton: one instance for the whole application. Scoped: one instance per scope; ASP.NET Core creates a scope per HTTP request. Transient: a new instance every time it is resolved. The container disposes what it created when the owning scope (or, for singletons, the root provider) is disposed.',
      },
      {
        term: 'Captive dependencies',
        text: 'A service may only depend on services that live at least as long as it does. A singleton that takes a scoped service keeps the first instance it got forever, so later requests see stale or wrong data. `ValidateScopes` reports this when such a singleton is resolved, and `ValidateOnBuild` checks all registrations at startup; ASP.NET Core enables both in the Development environment.',
      },
      {
        term: 'Multiple registrations',
        text: 'Registering the same service type twice adds a second registration. Resolving the service returns the last one; resolving `IEnumerable<T>` returns all of them in registration order. `TryAdd...` methods add a registration only if none exists for the service, and `TryAddEnumerable` skips an identical service and implementation pair.',
      },
      {
        term: 'Liskov substitution',
        text: 'An override must not demand more than the base method (a stronger precondition, such as a higher minimum argument) or deliver less (throwing `NotSupportedException` for an operation the base supports). If a subtype cannot honor the contract, the abstraction is wrong: split it.',
      },
      {
        term: 'Where abstractions pay off',
        text: 'Wrapping pure, deterministic code (rounding, formatting, tax arithmetic) in an interface adds a type and a registration, and tests that mock it check only that the mock was called. Use the real class, and reserve interfaces for slow, external or nondeterministic collaborators.',
      },
    ],
    examples: [
      {
        title: 'Lifetimes in practice',
        goal: 'Resolve services in two simulated requests and see which instances are shared and when they are disposed.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddSingleton<AppSettings>();
services.AddScoped<UnitOfWork>();
services.AddTransient<Formatter>();
using var root = services.BuildServiceProvider();

for (int request = 1; request <= 2; request++)
{
    using var scope = root.CreateScope();
    var sp = scope.ServiceProvider;
    var u1 = sp.GetRequiredService<UnitOfWork>();
    var u2 = sp.GetRequiredService<UnitOfWork>();
    var f1 = sp.GetRequiredService<Formatter>();
    var f2 = sp.GetRequiredService<Formatter>();
    var s = sp.GetRequiredService<AppSettings>();
    Console.WriteLine($"request {request}: settings {s.Id}, unit {u1.Id}/{u2.Id}, formatter {f1.Id}/{f2.Id}");
}

class AppSettings
{
    private static int _count;
    public int Id { get; } = ++_count;
}

class UnitOfWork : IDisposable
{
    private static int _count;
    public int Id { get; } = ++_count;
    public void Dispose() => Console.WriteLine($"unit {Id} disposed");
}

class Formatter
{
    private static int _count;
    public int Id { get; } = ++_count;
}`,
          'request 1: settings 1, unit 1/1, formatter 1/2\nunit 1 disposed\nrequest 2: settings 1, unit 2/2, formatter 3/4\nunit 2 disposed',
        ),
        steps: [
          'The singleton `AppSettings` is created once and shared by both requests.',
          'The scoped `UnitOfWork` is the same object within a request and a new one in the next.',
          'Every resolve of the transient `Formatter` creates a new instance.',
          'Disposing the scope at the end of each request disposes the scoped unit of work; the code never calls `Dispose` itself.',
        ],
      },
      {
        title: 'Catching a captive dependency at startup',
        goal: 'Let the container reject a singleton that depends on a scoped service.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var options = new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true };

var broken = new ServiceCollection();
broken.AddScoped<TenantContext>();
broken.AddSingleton<ReportCache>();
try
{
    using var provider = broken.BuildServiceProvider(options);
}
catch (AggregateException e)
{
    var problem = e.InnerExceptions[0];
    Console.WriteLine($"{problem.GetType().Name}: {problem.Message.Contains("Cannot consume scoped service")}");
}

var fixedUp = new ServiceCollection();
fixedUp.AddScoped<TenantContext>();
fixedUp.AddScoped<ReportCache>();
using (var provider = fixedUp.BuildServiceProvider(options))
{
    Console.WriteLine("built");
}

class TenantContext
{
    public string Tenant { get; set; } = "";
}

class ReportCache(TenantContext context)
{
    public string For => context.Tenant;
}`,
          'InvalidOperationException: True\nbuilt',
        ),
        steps: [
          '`ReportCache` is a singleton that needs the per-request `TenantContext`: a captive dependency.',
          '`ValidateOnBuild` checks every registration while building the provider and collects the problems into an `AggregateException`.',
          'Making `ReportCache` scoped (or passing the tenant as a method argument) removes the problem.',
        ],
      },
      {
        title: 'Open for extension with registered strategies',
        goal: 'Add payment methods without editing the checkout.',
        code: csharp(
          `using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddSingleton<IPaymentMethod, CardPayment>();
services.AddSingleton<IPaymentMethod, InvoicePayment>();
services.AddSingleton<Checkout>();
using var provider = services.BuildServiceProvider();

var checkout = provider.GetRequiredService<Checkout>();
Console.WriteLine(string.Join(", ", checkout.Options()));
Console.WriteLine(checkout.Pay("invoice", 80m));
Console.WriteLine(provider.GetRequiredService<IPaymentMethod>().Name);

interface IPaymentMethod
{
    string Name { get; }
    string Charge(decimal amount);
}

class CardPayment : IPaymentMethod
{
    public string Name => "card";
    public string Charge(decimal amount) => $"card charged {amount}";
}

class InvoicePayment : IPaymentMethod
{
    public string Name => "invoice";
    public string Charge(decimal amount) => $"invoice sent for {amount}";
}

class Checkout(IEnumerable<IPaymentMethod> methods)
{
    public IEnumerable<string> Options() => methods.Select(m => m.Name);
    public string Pay(string name, decimal amount) => methods.Single(m => m.Name == name).Charge(amount);
}`,
          'card, invoice\ninvoice sent for 80\ninvoice',
        ),
        steps: [
          '`Checkout` asks for `IEnumerable<IPaymentMethod>` and receives every registration, in order.',
          'A new payment method is one new class and one registration; `Checkout` and the existing methods are not touched.',
          'Resolving a single `IPaymentMethod` returns the last registration, which is rarely what you want when there are several.',
        ],
      },
      {
        title: 'Role interfaces instead of a fat one',
        goal: 'Model a read-only archive so it can never be passed where writing is required.',
        code: csharp(
          `IDocumentReader[] sources = [new LocalDisk(), new Archive()];
foreach (var source in sources)
{
    Console.WriteLine(source.Read("notes"));
}

IDocumentWriter target = new LocalDisk();
target.Write("notes", "v2");
// IDocumentWriter wrong = new Archive();   would not compile

interface IDocumentReader
{
    string Read(string path);
}

interface IDocumentWriter
{
    void Write(string path, string content);
}

class LocalDisk : IDocumentReader, IDocumentWriter
{
    public string Read(string path) => $"disk: {path}";
    public void Write(string path, string content) => Console.WriteLine($"saved {path}");
}

class Archive : IDocumentReader
{
    public string Read(string path) => $"archive: {path}";
}`,
          'disk: notes\narchive: notes\nsaved notes',
        ),
        steps: [
          'Readers depend only on `IDocumentReader`, so both stores work for them (interface segregation).',
          '`Archive` implements only what it can honor; it has no `Write` that throws (Liskov substitution).',
          'Code that needs to write asks for `IDocumentWriter`, and the compiler refuses an archive.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Creating dependencies with `new` inside the class',
        text: 'A class that builds its own `SmtpClient` or `HttpClient` cannot be tested without them and cannot be reconfigured. Take the dependency (or an abstraction of it) as a constructor parameter.',
        wrong: fragment('csharp', 'private readonly SmtpMailer _mailer = new();'),
        right: fragment('csharp', 'class Signup(IMailer mailer) { ... }'),
      },
      {
        title: 'Using a service locator',
        text: 'Calling `provider.GetService<T>()` or a static registry inside business code hides dependencies and couples every class to the container. Resolve only at the composition root (startup, middleware, factories).',
      },
      {
        title: 'Injecting a scoped service into a singleton',
        text: 'The singleton captures one scoped instance for its whole life. Make the consumer scoped too, pass the data as a method argument, or create a scope explicitly with `IServiceScopeFactory` when a singleton must do per-operation work.',
      },
      {
        title: 'Overrides that refuse the base contract',
        text: 'A subclass that throws `NotSupportedException` or rejects inputs the base accepted forces every caller to know the concrete type. Split the abstraction so each type implements only what it supports.',
      },
      {
        title: 'An interface for everything',
        text: 'One-implementation interfaces around pure logic add files and indirection and lead to tests that verify mocks instead of behavior. Inject the concrete class; extract an interface when a second implementation or an isolation need appears.',
      },
    ],
    api: [
      {
        name: 'AddSingleton / AddScoped / AddTransient',
        signature: 'services.AddScoped<IRepo, SqlRepo>();',
        summary: 'Register a service with its lifetime.',
      },
      {
        name: 'GetRequiredService / GetServices',
        signature: 'sp.GetRequiredService<T>(), sp.GetServices<T>()',
        summary: 'Resolve one service (throws if missing) or all registrations.',
      },
      {
        name: 'CreateScope',
        signature: 'using var scope = provider.CreateScope();',
        summary: 'A unit of work whose scoped services are disposed with it.',
      },
      {
        name: 'TryAdd / TryAddEnumerable',
        signature: 'services.TryAddSingleton<IClock, SystemClock>();',
        summary:
          'Register defaults without overriding the app’s own choices (Microsoft.Extensions.DependencyInjection.Extensions).',
      },
      {
        name: 'ServiceProviderOptions',
        signature: 'new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true }',
        summary: 'Detect lifetime mistakes when resolving, or all at once at startup.',
      },
    ],
    patterns: [
      {
        title: 'Composition root',
        text: 'All registrations live in `Program.cs` (often grouped into extension methods such as `services.AddBilling()`). Everything else just declares constructor parameters, so the container is invisible to business code.',
      },
      {
        title: 'Lifetimes by role',
        text: 'Typical choices: `DbContext` and per-request state are scoped; stateless services and thread-safe caches are singletons; lightweight helpers with no state are transient. `HttpClient` is best obtained through `IHttpClientFactory` (`services.AddHttpClient<T>()`).',
      },
    ],
    docs: [
      doc(
        '.NET: Dependency injection',
        'https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection',
      ),
      doc(
        '.NET: Dependency injection guidelines',
        'https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection-guidelines',
      ),
      doc(
        '.NET architecture: Architectural principles',
        'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles',
      ),
    ],
  },
  {
    skillId: 'cs-refactoring',
    version: 1,
    versions: '.NET 10 / C# 14',
    summary:
      'How to recognize code that is hard to read or change, improve its structure in small behavior-preserving steps, and spot the “harmless” refactorings that quietly change what the code does.',
    objectives: [
      'Name common code smells such as magic numbers, deep nesting, duplication, feature envy and primitive obsession.',
      'Apply refactorings such as guard clauses, extract method, introduce constant and replace conditional with a switch expression.',
      'Recognize refactorings that change behavior: reordered conditions, changed types, moved side effects and different LINQ semantics.',
      'Write names and comments that explain meaning and intent.',
      'Refactor safely: tests first, small steps, structure and behavior changes kept apart.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Refactoring changes the structure of code without changing its behavior: same inputs, same outputs, same side effects. Its purpose is to make the next change easy. That definition is also the test of every refactoring: if any caller could observe a difference, it was not a refactoring but a behavior change, and it deserves its own decision, test and commit.',
      },
      {
        kind: 'code',
        caption: 'Run the old and new versions side by side on chosen inputs.',
        code: csharp(
          `int[] samples = [0, 3, 10, 11, 250];
foreach (var n in samples)
{
    Console.WriteLine($"{n}: {Old(n)} | {New(n)}");
}

static string Old(int q)
{
    if (q <= 0) return "none";
    else
    {
        if (q < 10) return "few";
        else
        {
            if (q <= 100) return "some";
            else return "many";
        }
    }
}

static string New(int quantity) => quantity switch
{
    <= 0 => "none",
    < 10 => "few",
    <= 100 => "some",
    _ => "many",
};`,
          '0: none | none\n3: few | few\n10: some | some\n11: some | some\n250: many | many',
        ),
      },
      {
        kind: 'list',
        items: [
          'Magic numbers and strings: business rules without names. Introduce named constants.',
          'Deep nesting: the reader must track every open condition. Use guard clauses that return early.',
          'Duplicated logic: the same rule in several places drifts apart. Extract one shared method.',
          'Feature envy: a method that mostly uses another object’s data. Move it to that object.',
          'Primitive obsession: emails, ids and amounts as raw `string`/`decimal`. Introduce small value types.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never mix a refactoring with a behavior change in one step. If a test turns red, you must be able to tell which of the two caused it.',
      },
    ],
    concepts: [
      {
        term: 'Guard clauses',
        text: 'Turn nested `if`/`else` pyramids into a flat list of early returns, one per failure case, followed by the main path. The order of the guards is the priority of the rules: when inputs can fail several checks, reordering the guards changes which message wins.',
      },
      {
        term: 'Extract method and variable',
        text: 'Pulling an expression into a well-named method or variable is the most common refactoring. It is safe only if evaluation stays the same: the same types (an `int / int` that used to be a `decimal` division is not), the same order, and the same short-circuiting.',
      },
      {
        term: 'Moving side effects',
        text: '`&&`, `||`, `?:`, `??` and `?.` skip their right side in some cases. Extracting a call with side effects (a save, a log, an expensive load) out of such an expression into a variable makes it run every time.',
      },
      {
        term: 'Value objects for primitives',
        text: 'Two `string` parameters can be swapped without a compiler error; an `EmailAddress` and a `RoomCode` cannot. Small `readonly record struct` types also give validation one home in their constructor.',
      },
      {
        term: 'Names and comments',
        text: 'Name things for what they mean in the problem (`rentalDays`, `DaysBetween(start, end)`), not their type or how they are computed. Comments that restate the code go stale; keep comments for why (a contract clause, a workaround, a surprising requirement).',
      },
      {
        term: 'A safe order of work',
        text: 'Before changing untested code, write characterization tests that pin its current behavior, including odd results. Then refactor in small steps, running the tests after each, and commit often. Make the behavior change last, as a separate commit with its own test.',
      },
    ],
    examples: [
      {
        title: 'Flattening nested conditions',
        goal: 'Replace a nested decision with guard clauses and prove both versions agree.',
        code: csharp(
          `Applicant?[] cases = [null, new(17, 900m, 0m), new(30, 0m, 0m), new(30, 900m, 600m), new(30, 900m, 100m)];
foreach (var a in cases)
{
    Console.WriteLine($"{Nested(a)} | {Guarded(a)}");
}

static string Nested(Applicant? a)
{
    if (a != null)
    {
        if (a.Age >= 18)
        {
            if (a.Income > 0)
            {
                if (a.Debt > a.Income / 2) return "refer";
                else return "approve";
            }
            else return "no income";
        }
        else return "too young";
    }
    else return "missing";
}

static string Guarded(Applicant? a)
{
    if (a is null) return "missing";
    if (a.Age < 18) return "too young";
    if (a.Income <= 0) return "no income";
    return a.Debt > a.Income / 2 ? "refer" : "approve";
}

record Applicant(int Age, decimal Income, decimal Debt);`,
          'missing | missing\ntoo young | too young\nno income | no income\nrefer | refer\napprove | approve',
        ),
        steps: [
          'Each `else` branch of the pyramid becomes one guard, inverted and returning early.',
          'The guards keep the nesting order, so an applicant failing several checks still gets the same message.',
          'The happy path ends up at the bottom, unindented.',
          'The inputs cover every exit, which is what makes the side-by-side comparison meaningful.',
        ],
      },
      {
        title: 'Two refactorings that change behavior',
        goal: 'Spot an extracted division and an extracted fallback that no longer behave like the original.',
        code: csharp(
          `Console.WriteLine($"{ShareBefore(1, 3):0.0} {ShareAfter(1, 3):0.0}");

int loads = 0;
string? cached = "theme:dark";
Console.WriteLine($"{ThemeBefore(cached)} {loads}");
Console.WriteLine($"{ThemeAfter(cached)} {loads}");

static double ShareBefore(int part, int whole) => 100.0 * part / whole;

static double ShareAfter(int part, int whole)
{
    var ratio = part / whole;
    return ratio * 100.0;
}

string ThemeBefore(string? fromCache) => fromCache ?? LoadDefault();

string ThemeAfter(string? fromCache)
{
    var fallback = LoadDefault();
    return fromCache ?? fallback;
}

string LoadDefault()
{
    loads++;
    return "theme:light";
}`,
          '33.3 0.0\ntheme:dark 0\ntheme:dark 1',
        ),
        steps: [
          'In `ShareBefore`, `100.0 * part` is a `double`, so the division is floating point. The extracted `part / whole` divides two `int`s and truncates to 0.',
          '`??` evaluates its right side only when the left is `null`. Extracting `LoadDefault()` into a variable runs it every time.',
          'Both versions return the same theme, so a test that checks only the return value passes; the extra load is a hidden behavior change.',
        ],
      },
      {
        title: 'Replacing primitives with value types',
        goal: 'Make a parcel’s weight and destination impossible to mix up or create invalid.',
        code: csharp(
          `var parcel = new Parcel(Weight.Kilograms(2.5m), new PostalCode("30301"));
Console.WriteLine(parcel);
try
{
    _ = new PostalCode("ABC");
}
catch (ArgumentException e)
{
    Console.WriteLine(e.Message);
}

readonly record struct Weight(decimal Kg)
{
    public static Weight Kilograms(decimal kg) =>
        kg >= 0 ? new Weight(kg) : throw new ArgumentOutOfRangeException(nameof(kg));
}

readonly record struct PostalCode
{
    public PostalCode(string value)
    {
        if (value.Length != 5 || !value.All(char.IsDigit))
            throw new ArgumentException($"'{value}' is not a 5-digit postal code");
        Value = value;
    }

    public string Value { get; }
    public override string ToString() => Value;
}

record Parcel(Weight Weight, PostalCode To);`,
          "Parcel { Weight = Weight { Kg = 2.5 }, To = 30301 }\n'ABC' is not a 5-digit postal code",
        ),
        steps: [
          'Passing a `PostalCode` where a `Weight` is expected is now a compile error instead of a silent bug.',
          'Validation happens once, in the constructor, so every `PostalCode` in the program is valid.',
          'Records keep equality and readable output, so the new types cost a few lines each.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Refactoring without a safety net',
        text: 'Without tests you cannot tell whether a change kept the behavior. Write characterization tests first, even if they pin behavior that looks wrong, and fix such behavior later as a deliberate, separate change.',
      },
      {
        title: 'Reordering guard clauses as “tidying”',
        text: 'When conditions overlap, the first matching guard decides the result. Moving one up changes the answer for inputs that fail several checks. Treat a reorder as a behavior change and test the overlapping cases.',
      },
      {
        title: 'Swapping a first-match loop for `Single`',
        text: 'A loop that returns the first match and `Single(...)` agree on clean data, but `Single` throws on duplicates and on no match. Use `FirstOrDefault` for a faithful translation, and switch to `Single` only as a deliberate decision.',
      },
      {
        title: 'Comments that restate the code',
        text: '`// add one to count` above `count++;` adds reading time and goes stale. Delete it, or replace it with the reason the code exists if that is not obvious.',
        wrong: fragment('csharp', '// multiply by 0.8\nvar price = basePrice * 0.8m;'),
        right: fragment(
          'csharp',
          'const decimal LoyaltyDiscountFactor = 0.8m; // 20% off, per the 2026 loyalty terms\nvar price = basePrice * LoyaltyDiscountFactor;',
        ),
      },
      {
        title: 'Sorting the caller’s list in a query-like method',
        text: '`List<T>.Sort` reorders the list in place, so a method like `TopThree(list)` that sorts its argument changes the caller’s data. Use `Order()`/`OrderBy` to get a sorted copy, and accept `IReadOnlyList<T>` to make the intent explicit.',
      },
    ],
    api: [
      {
        name: 'Switch expression',
        signature: 'x switch { < 10 => "a", _ => "b" }',
        summary: 'A compact replacement for `if`/`else` chains that map a value to a result.',
      },
      {
        name: 'const and static readonly',
        signature:
          'const int MaxRetries = 3; static readonly TimeSpan Timeout = TimeSpan.FromSeconds(5);',
        summary: 'Named values in place of magic numbers.',
      },
      {
        name: 'readonly record struct',
        signature: 'readonly record struct OrderId(Guid Value);',
        summary: 'Cheap, immutable value types for domain primitives.',
      },
      {
        name: 'IDE refactorings',
        signature: 'Ctrl+. (Quick Actions), Ctrl+R, Ctrl+R (Rename) in Visual Studio',
        summary:
          'Automated rename, extract method, introduce variable and more, applied consistently.',
      },
    ],
    patterns: [
      {
        title: 'Preparatory refactoring',
        text: 'Before adding a feature, first reshape the code so the feature becomes a small change (“make the change easy, then make the easy change”), committing the refactoring separately so reviewers can check it on its own.',
      },
      {
        title: 'Boy scout rule',
        text: 'Leave code a little cleaner than you found it: rename a confusing variable or extract a constant in the area you are already changing, covered by the tests you are running anyway.',
      },
    ],
    docs: [
      doc(
        'C#: Identifier naming rules and conventions',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/coding-style/identifier-names',
      ),
      doc(
        'C#: Common code conventions',
        'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/coding-style/coding-conventions',
      ),
      doc(
        'Visual Studio: Refactor code',
        'https://learn.microsoft.com/en-us/visualstudio/ide/refactoring-in-visual-studio',
      ),
    ],
  },
];
