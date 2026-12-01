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
];
