import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, swift } from '../helpers';

/** Swift code keeps its backslashes (`\(x)`, `\u{301}`) exactly as written. */
const sw = String.raw;

export const swiftLessons: readonly LessonSource[] = [
  {
    skillId: 'swift-basics',
    version: 1,
    versions: 'Swift 6.4 (the rules shown are stable since Swift 5)',
    summary:
      'Declaring constants and variables, letting Swift infer types or annotating them, and working with numeric types that never convert implicitly and never overflow silently.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Swift declares a constant with `let` and a variable with `var`. Prefer `let`: the compiler then reports any accidental change, and readers know the value is fixed. A `let` does not have to be initialized on the line where it is declared, as long as every path assigns it exactly once before it is read.',
      },
      {
        kind: 'paragraph',
        text: 'Every value has one static type. Swift infers it from the initial value (`let count = 3` is an `Int`, `let ratio = 0.5` is a `Double`), or you annotate it (`let ratio: Double = 1`). An integer literal takes whatever numeric type the context asks for, but a variable of one numeric type is never converted to another without an explicit initializer such as `Double(itemCount)`.',
      },
      {
        kind: 'code',
        caption: 'Integer division, remainder and an explicit conversion.',
        code: swift(
          sw`let boxes = 9
let pricePerBox = 4.25
let total = Double(boxes) * pricePerBox
print(total)
print(boxes / 4, boxes % 4)
print(-boxes / 4, -boxes % 4)`,
          '38.25\n2 1\n-2 -1',
        ),
      },
      {
        kind: 'paragraph',
        text: 'With two integer operands `/` is integer division: the fraction is dropped by truncating toward zero, and `%` keeps the sign of the left operand. Integer division by zero, and any arithmetic result that does not fit the type, stops the program with a runtime error (a trap) instead of producing a wrong number.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Habits from C-family languages do not compile in Swift: there is no `++` or `--` (write `+= 1`), assignment is not an expression (`if x = 5` is an error), and conditions must be `Bool` (`if count` is an error; write `if count != 0`).',
      },
    ],
    concepts: [
      {
        term: 'Numeric types',
        text: 'Use `Int` for whole numbers (the platform word size: 64 bits on Macs, iPhones and Linux servers) and `Double` for fractions. Sized types such as `Int8`, `UInt8`, `Int32` and `UInt` exist for interoperability and binary formats; each has `.min` and `.max`. `Float` has only about 7 significant digits, so prefer `Double`.',
      },
      {
        term: 'No implicit conversion',
        text: 'Two operands of a binary operator must have the same type, so `Int * Double` and `Int8 + Int` do not compile. Convert explicitly with the target type’s initializer. Literals are different: in `price * 2` the literal becomes a `Double` because of the other operand.',
      },
      {
        term: 'Overflow traps',
        text: '`+`, `-` and `*` check for overflow and trap when the result does not fit, both for signed and unsigned types. `UInt` subtraction below zero traps too. When wrapping is really what you want (hashes, checksums), use the overflow operators `&+`, `&-` and `&*`.',
      },
      {
        term: 'Converting between numeric types',
        text: '`Int(someDouble)` truncates toward zero. `UInt8(someInt)` traps if the value does not fit. Safer variants say what to do instead: `init(exactly:)` returns `nil` unless the conversion is exact, `init(clamping:)` saturates at the bounds, and `init(truncatingIfNeeded:)` keeps the low bits.',
      },
      {
        term: 'Parsing text',
        text: '`Int("42")` and `Double("4.5")` are failable initializers: they return an optional, `nil` for text that is not a valid number. `Int("4.5")` is `nil`; it does not truncate. Unwrap with `if let`, `guard let` or `??`.',
      },
      {
        term: 'Floating point',
        text: '`Double` is binary floating point, so `0.1 + 0.7` is not exactly `0.8`. Floating-point division by zero gives infinity or NaN rather than trapping, and NaN is not equal to itself (use `isNaN`). Compare computed values with a tolerance, and keep money in integer cents or `Decimal`.',
      },
    ],
    syntax: [
      {
        title: 'Declarations',
        code: fragment(
          'swift',
          `let name = "Ada"          // inferred String, constant
var attempts = 0          // inferred Int, variable
let limit: Double = 10    // annotation makes the literal a Double
let label: String         // assigned exactly once later`,
        ),
      },
    ],
    examples: [
      {
        title: 'Parsing numbers from text',
        goal: 'Turn user input into numbers, handling text that is not a valid integer.',
        code: swift(
          sw`let inputs = ["17", "4.5", "abc"]
for text in inputs {
    if let whole = Int(text) {
        print("int \(whole)")
    } else if let value = Double(text) {
        print("double \(value), truncated \(Int(value))")
    } else {
        print("not a number: \(text)")
    }
}`,
          'int 17\ndouble 4.5, truncated 4\nnot a number: abc',
        ),
        steps: [
          '`Int("17")` succeeds, so the first branch binds `whole`.',
          '`Int("4.5")` is `nil`, so the code tries `Double("4.5")`, which succeeds.',
          '`Int(value)` converts the `Double` by dropping the fraction, giving `4`; round first when you want the nearest whole number.',
          '`"abc"` fails both conversions and reaches the `else` branch.',
        ],
      },
      {
        title: 'Choosing what happens on overflow',
        goal: 'Handle a value that does not fit in a `UInt8` without crashing.',
        code: swift(
          sw`let level: UInt8 = 240
print(level &+ 20)
let (sum, overflowed) = level.addingReportingOverflow(20)
print(sum, overflowed)
print(UInt8(clamping: 300))
print(UInt8(exactly: 300) == nil)
print(Int8(truncatingIfNeeded: 200))`,
          '4\n4 true\n255\ntrue\n-56',
        ),
        steps: [
          '`240 + 20` is `260`, which does not fit in `UInt8`. `&+` wraps modulo 256 to `4`; a plain `+` would trap.',
          '`addingReportingOverflow` returns the wrapped result together with a flag, so the code can react.',
          '`clamping:` saturates at `UInt8.max`, `255`.',
          '`exactly:` returns `nil` because `300` cannot be represented.',
          '`truncatingIfNeeded:` keeps the low 8 bits of `200`, which as a signed byte is `-56`.',
        ],
      },
      {
        title: 'Truncation and float error',
        goal: 'Convert a negative reading to an `Int` deliberately and compare floating-point results safely.',
        code: swift(
          sw`let celsius = -3.8
print(Int(celsius))
print(Int(-0.9))
print(Int(celsius - 0.5))
let sum = 0.1 + 0.7
print(sum)
print(abs(sum - 0.8) < 1e-9)`,
          '-3\n0\n-4\n0.7999999999999999\ntrue',
        ),
        steps: [
          '`Int(_:)` truncates toward zero, so `-3.8` becomes `-3`.',
          'Truncation moves toward zero, so `-0.9` becomes `0`, not `-1`. Subtracting `0.5` first (`-4.3`) truncates to `-4`, the nearest whole number for a negative input; for general rounding call `rounded()` before converting.',
          'The sum of two binary approximations prints as the shortest decimal that identifies it exactly.',
          'A tolerance comparison treats values that differ only by representation error as equal.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Mixing numeric types',
        text: 'Multiplying an `Int` count by a `Double` price, or adding an `Int8` to an `Int`, does not compile. Convert one side explicitly. Choose the conversion deliberately: `Int(price)` truncates, so convert the count to `Double` when you need the fraction.',
        wrong: fragment('swift', 'let total = quantity * unitPrice   // Int * Double'),
        right: fragment('swift', 'let total = Double(quantity) * unitPrice'),
      },
      {
        title: 'Changing a `let` value',
        text: 'Reassigning a `let` constant, or calling a mutating method such as `append` on a `let` array, is a compile error, because arrays are values and the whole value is constant. Declare it with `var` if it must change.',
      },
      {
        title: 'Expecting overflow to wrap',
        text: 'Code ported from C or Java often relies on wrapping arithmetic. In Swift a sum that exceeds the type traps at run time. Accumulate in a wider type (`Int` rather than `Int8`), check before subtracting unsigned values, or use `&+` when wrapping is intended.',
      },
      {
        title: 'Forgetting that parsing can fail',
        text: '`Int(text)` returns `Int?`, not `Int`. Force-unwrapping it with `!` crashes on bad input. Unwrap with `if let` or provide a fallback with `??`.',
      },
      {
        title: 'Using `++` and C-style conditions',
        text: 'Swift removed `++` and `--`, and it never treats numbers as conditions. Write `count += 1` and `if count > 0`.',
      },
    ],
    api: [
      {
        name: 'Int.min / Int.max',
        signature: 'Int8.max, UInt8.min',
        summary: 'The range of each integer type.',
      },
      {
        name: '&+ / &- / &*',
        signature: 'a &+ b',
        summary: 'Overflow operators that wrap instead of trapping.',
      },
      {
        name: 'addingReportingOverflow',
        signature: 'a.addingReportingOverflow(b) -> (partialValue, overflow)',
        summary: 'Wrapped result plus a flag that tells whether overflow happened.',
      },
      {
        name: 'init(exactly:) / init(clamping:) / init(truncatingIfNeeded:)',
        signature: 'UInt8(clamping: value)',
        summary:
          'Conversions that return `nil`, saturate or keep the low bits instead of trapping.',
      },
      {
        name: 'rounded',
        signature: 'x.rounded(_ rule: FloatingPointRoundingRule)',
        summary: 'Rounds a floating-point value; `.down`, `.up`, `.towardZero` and others.',
      },
    ],
    patterns: [
      {
        title: '`let` by default',
        text: 'Swift style declares everything with `let` and switches to `var` only when the compiler asks. Constants make data flow obvious and are safe to share between concurrent tasks.',
      },
      {
        title: 'Validate at the boundary',
        text: 'Convert text and external numbers with the failable or clamping initializers where they enter the program, so the rest of the code works with values that are known to fit.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: The Basics',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/thebasics/',
      ),
      doc(
        'The Swift Programming Language: Basic Operators',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/basicoperators/',
      ),
      doc(
        'The Swift Programming Language: Advanced Operators',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/advancedoperators/',
      ),
    ],
  },
  {
    skillId: 'swift-strings',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Building strings with interpolation, and reading them correctly: Unicode-aware characters, `String.Index` instead of integer positions, and `Substring` slices.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Swift `String` is a value type: assigning it or passing it to a function gives the receiver its own value, and changing one copy never affects another. Build strings with `+`, `+=` and interpolation, which evaluates any expression written inside `\\(...)`.',
      },
      {
        kind: 'code',
        caption: 'Interpolation and a multi-line string literal.',
        code: swift(
          sw`let guest = "Noor"
let nights = 3
let rate = 89
var note = "Booking for \(guest)"
note += ": \(nights) nights"
let receipt = """
    \(note)
      total \(nights * rate) USD
    """
print(receipt)`,
          'Booking for Noor: 3 nights\n  total 267 USD',
        ),
      },
      {
        kind: 'paragraph',
        text: 'In a multi-line literal, the indentation of the closing `"""` is removed from every line, so only extra indentation is kept. Interpolation works the same inside it.',
      },
      {
        kind: 'paragraph',
        text: 'Reading strings is where Swift differs most from other languages. A `Character` is what a user perceives as one character (an extended grapheme cluster), and it can be made of several Unicode scalars and many bytes. Because characters have different sizes, Swift does not let you jump to “character number 5” with an integer: positions are `String.Index` values computed from the string itself.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Interpolating an optional prints its wrapper, such as `Optional("x")` or `nil`, and the compiler warns about it. Unwrap first, or supply a fallback with `??`.',
      },
    ],
    concepts: [
      {
        term: 'Counting characters',
        text: '`count` counts characters, not bytes. The views `utf8`, `utf16` and `unicodeScalars` count code units and scalars. An accented letter or an emoji with a skin tone is one `Character` but several bytes, so use `utf8.count` for storage limits and `count` for what users see.',
        code: swift(
          sw`let word = "naïve"
let thumbs = "👍🏽"
print(word.count, word.utf8.count)
print(thumbs.count, thumbs.unicodeScalars.count, thumbs.utf8.count)
print("e\u{301}" == "\u{E9}")`,
          '5 6\n1 2 8\ntrue',
        ),
      },
      {
        term: 'Canonical equivalence',
        text: 'Two strings are equal when they look the same to a reader, even if they are built from different scalars: `e` followed by a combining accent equals the precomposed `é`. Comparison and counting both work on characters.',
      },
      {
        term: '`Character` and `String`',
        text: '`Character` and `String` are different types. A `Character` literal must be exactly one character, `String + Character` does not compile, and you convert with `String(someCharacter)` or add it with `append`.',
      },
      {
        term: '`String.Index`',
        text: 'Every string has `startIndex` (the first character) and `endIndex` (the position after the last character, not a valid subscript). Move with `index(after:)`, `index(before:)` and `index(_:offsetBy:)`. Moving past `endIndex` traps; `index(_:offsetBy:limitedBy:)` returns `nil` instead. For common cases, `first`, `last`, `prefix(_:)`, `dropFirst(_:)` and `firstIndex(of:)` avoid index arithmetic altogether.',
      },
      {
        term: '`Substring`',
        text: 'Slicing a string with a range of indices, or splitting it, produces `Substring` values that share the original storage. A `Substring` supports the same string operations, but where a `String` is required you must convert with `String(slice)`. The separate type stops a tiny slice from silently keeping a large original string in memory.',
      },
    ],
    syntax: [
      {
        title: 'Working with indices',
        code: fragment(
          'swift',
          `let i = text.index(text.startIndex, offsetBy: 2)        // traps if too far
let j = text.index(text.startIndex, offsetBy: 9,
                   limitedBy: text.endIndex)               // String.Index?
let last = text[text.index(before: text.endIndex)]
let head = text[..<i]                                     // Substring
let copy = String(head)                                   // String`,
        ),
      },
    ],
    examples: [
      {
        title: 'Extracting fields with indices',
        goal: 'Read the ID and status out of a record such as `order:A-1042:shipped`.',
        code: swift(
          sw`let record = "order:A-1042:shipped"
if let firstColon = record.firstIndex(of: ":") {
    let rest = record[record.index(after: firstColon)...]
    if let secondColon = rest.firstIndex(of: ":") {
        let id = rest[..<secondColon]
        let status = String(rest[rest.index(after: secondColon)...])
        print(id)
        print(status.uppercased())
    }
}`,
          'A-1042\nSHIPPED',
        ),
        steps: [
          '`firstIndex(of:)` returns an optional index, unwrapped with `if let`.',
          '`index(after:)` moves one character past the colon, and a one-sided range takes everything from there.',
          'A `Substring` shares indices with its base string, so `rest.firstIndex(of:)` returns an index valid for `rest`.',
          '`..<` excludes the second colon. The status is converted to a `String` before it is kept.',
        ],
      },
      {
        title: 'Safe access by offset',
        goal: 'Return the character at a position, or `nil` when the string is too short.',
        code: swift(
          sw`func character(at offset: Int, in text: String) -> Character? {
    guard let index = text.index(text.startIndex, offsetBy: offset, limitedBy: text.endIndex),
          index < text.endIndex else {
        return nil
    }
    return text[index]
}

print(character(at: 2, in: "swift") ?? "?")
print(character(at: 5, in: "swift") ?? "?")
print(character(at: 9, in: "swift") ?? "?")`,
          'i\n?\n?',
        ),
        steps: [
          'The `limitedBy:` variant returns `nil` instead of trapping when the offset would pass `endIndex`.',
          'An offset equal to the length lands exactly on `endIndex`, which is allowed as an index but not as a subscript, hence the second check.',
          'Offsets are zero-based, so offset 2 of `swift` is `i`.',
        ],
      },
      {
        title: 'Splitting and converting slices',
        goal: 'Get initials and the last name from a full name.',
        code: swift(
          sw`let fullName = "Katherine Coleman Johnson"
let words = fullName.split(separator: " ")
var initials = ""
for word in words {
    if let letter = word.first {
        initials.append(letter)
    }
}
let lastName: String = String(words[words.count - 1])
print(initials, lastName)
print(fullName.prefix(5), fullName.hasPrefix("Kath"))`,
          'KCJ Johnson\nKathe true',
        ),
        steps: [
          '`split(separator:)` returns an array of `Substring` values.',
          '`first` is an optional `Character`; `append` adds a `Character` to a `String`.',
          'Assigning a slice to a `String` variable requires the explicit `String(...)` conversion.',
          '`prefix(5)` takes characters, not bytes, and returns a `Substring`, which prints like a string.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Subscripting with an integer',
        text: '`name[0]` does not compile: strings have no integer subscript. Use `name.first`, `name.prefix(n)`, or an index computed with `index(_:offsetBy:)`.',
      },
      {
        title: 'Subscripting `endIndex` or going past it',
        text: '`endIndex` is one past the last character, so `text[text.endIndex]` traps, and so does an offset beyond the end. Check the length, or use `index(_:offsetBy:limitedBy:)` and handle `nil`.',
      },
      {
        title: 'Passing a `Substring` where a `String` is expected',
        text: 'Results of slicing and `split` are `Substring`. A function that takes `String` will not accept them; convert with `String(slice)`, or make the function accept any `StringProtocol`.',
        wrong: fragment('swift', 'let city: String = address.split(separator: ",")[1]'),
        right: fragment('swift', 'let city = String(address.split(separator: ",")[1])'),
      },
      {
        title: 'Printing optionals inside interpolation',
        text: 'A dictionary lookup or `first` returns an optional, and interpolating it shows `Optional(...)`. Unwrap it with `if let` or `??` before building user-facing text.',
      },
      {
        title: 'Using `count` for byte limits',
        text: '`count` is the number of characters. A database column or a protocol field limited in bytes needs `utf8.count`, which is larger for any non-ASCII text.',
      },
    ],
    api: [
      {
        name: 'count / utf8.count / unicodeScalars.count',
        signature: 'text.count',
        summary: 'Characters, UTF-8 bytes and Unicode scalars.',
      },
      {
        name: 'startIndex / endIndex',
        signature: 'text[text.startIndex]',
        summary: 'First position, and the position after the last character.',
      },
      {
        name: 'index(_:offsetBy:limitedBy:)',
        signature: 'text.index(i, offsetBy: n, limitedBy: text.endIndex)',
        summary: 'Moves an index, returning `nil` instead of passing the limit.',
      },
      {
        name: 'firstIndex(of:)',
        signature: 'text.firstIndex(of: "@")',
        summary: 'The index of the first matching character, or `nil`.',
      },
      {
        name: 'split(separator:)',
        signature: 'text.split(separator: ",")',
        summary: 'Splits into `[Substring]`, dropping empty pieces by default.',
      },
      {
        name: 'prefix / dropFirst / hasPrefix',
        signature: 'text.prefix(3)',
        summary: 'Character-based slicing and prefix tests without index arithmetic.',
      },
    ],
    patterns: [
      {
        title: 'Prefer collection APIs to index math',
        text: 'Most real code needs “the part before the `@`” or “the first word”, which `firstIndex(of:)`, `split`, `prefix` and `dropFirst` express directly. Manual offsets are rarely necessary and are where crashes come from.',
      },
      {
        title: 'Convert slices before storing them',
        text: 'Keep `Substring` for short-lived work inside a function, and convert to `String` before storing a value in a property or returning it, so the large original string can be released.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Strings and Characters',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/stringsandcharacters/',
      ),
      doc(
        'Swift standard library: String',
        'https://developer.apple.com/documentation/swift/string',
      ),
      doc(
        'Swift standard library: Substring',
        'https://developer.apple.com/documentation/swift/substring',
      ),
    ],
  },
  {
    skillId: 'swift-optionals',
    version: 1,
    versions: 'Swift 6.4 (the `if let x` shorthand needs Swift 5.7 or later)',
    summary:
      'Representing a value that may be missing with an Optional, and getting the value out safely with binding, `guard`, `??`, optional chaining and `map`/`flatMap` instead of crashing with `!`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An Optional says “there may be a value here, or there may be nothing”. `Int?` is shorthand for `Optional<Int>`, an enum with two cases: `.some(value)` and `.none`, written `nil`. Only Optional types can hold `nil`, so a plain `Int` is guaranteed to contain a number, and the compiler makes you deal with the missing case before you can use the value inside.',
      },
      {
        kind: 'paragraph',
        text: 'Many standard APIs return Optionals because they can fail without it being an error: converting text with `Int(text)`, looking up a dictionary key, reading `first` or `last` of a collection that may be empty, or `min()` and `max()`. An `Int?` has no arithmetic operators and is not a `Bool`, so `count + 1` or `if count` does not compile while `count` is optional.',
      },
      {
        kind: 'code',
        caption: 'Three ways to get at the wrapped value.',
        code: swift(
          sw`let stored: [String: Int] = ["apples": 12]
let apples = stored["apples"]
let pears = stored["pears"]

if let apples {
    print("apples: \(apples + 1)")
}
let pearCount = pears ?? 0
print("pears: \(pearCount)")
print(pears == nil)`,
          'apples: 13\npears: 0\ntrue',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Inside the `if let` body the name refers to an unwrapped `Int`. Since Swift 5.7, `if let apples` is shorthand for `if let apples = apples`. Several conditions can be combined with commas, and all of them must succeed: `if let a, let b, a < b { ... }`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'The force-unwrap operator `!` says “I am certain this is not nil”. When you are wrong, the program stops with a fatal error. Reserve it for values that cannot be missing by construction, never for user input, files or network data.',
      },
    ],
    concepts: [
      {
        term: '`guard let` for early exits',
        text: '`guard let value = optional else { ... }` unwraps for the rest of the enclosing scope, which keeps the main path unindented. The `else` block must leave the scope: `return`, `throw`, `break` or `continue` in a loop, or a call that never returns such as `fatalError`.',
      },
      {
        term: 'Nil coalescing `??`',
        text: '`a ?? b` gives the wrapped value of `a`, or `b` when `a` is `nil`; `b` is evaluated only when needed. With a non-optional right side the result is not optional. `??` has lower precedence than arithmetic, so `x ?? 0 + 1` means `x ?? (0 + 1)`; write `(x ?? 0) + 1` to add in both cases. It is right-associative, so `a ?? b ?? c` tries each in turn.',
      },
      {
        term: 'Optional chaining',
        text: '`order.customer?.address?.city` stops at the first `nil` and returns `nil`; otherwise it returns the final value. The result is always optional, even when the last property is not, so `items?.count` is an `Int?`. When a chain stops, nothing to its right runs, including the arguments of a method call. Chaining also works for assignment and mutating calls: `profile.settings?.volume += 1` does nothing when `settings` is `nil`.',
      },
      {
        term: '`map` and `flatMap` on Optionals',
        text: '`optional.map { ... }` transforms the value if there is one and keeps `nil` otherwise. If the closure itself returns an Optional, `map` produces a double Optional such as `Int??`; `flatMap` flattens it into a single `Int?`.',
      },
      {
        term: 'Double Optionals',
        text: 'A type such as `Int??` can be `nil` (the outer level is empty) or `.some(nil)` (there is an outer value whose content is `nil`). They show up with `first` on an array of Optionals or with dictionaries whose value type is optional. `if let` removes one level; `?? nil` or `compactMap` removes the inner one.',
      },
      {
        term: 'Implicitly unwrapped optionals',
        text: 'A declaration such as `var label: String!` is an Optional that the compiler force-unwraps when a non-optional value is required. Assigning it to a new constant without an annotation infers a normal `String?`. You meet `T!` mainly in older APIs and in properties set right after initialization; prefer a real Optional or a non-optional value in new code.',
      },
    ],
    examples: [
      {
        title: 'Validating input with `guard`',
        goal: 'Read numeric settings from text, reporting what is wrong and falling back to defaults.',
        code: swift(
          sw`func pixels(_ key: String, in settings: [String: String]) -> Int? {
    guard let raw = settings[key] else {
        print("missing \(key)")
        return nil
    }
    guard let value = Int(raw) else {
        print("bad \(key): \(raw)")
        return nil
    }
    return value
}

let settings = ["width": "640", "depth": "deep"]
let width = pixels("width", in: settings) ?? 0
let depth = pixels("depth", in: settings) ?? 0
let margin = pixels("margin", in: settings) ?? 8
print(width, depth, margin)`,
          'bad depth: deep\nmissing margin\n640 0 8',
        ),
        steps: [
          'The first `guard` unwraps the dictionary lookup; a missing key exits early.',
          'The second `guard` unwraps the conversion. After both, `value` is a plain `Int` for the rest of the function.',
          'The function returns `Int?`, so callers decide what a missing value means; here `??` supplies a default per setting.',
          'No `!` appears anywhere, so bad input cannot crash the program.',
        ],
      },
      {
        title: 'Chaining through optional properties',
        goal: 'Read and update a value that sits behind two optional links.',
        code: swift(
          sw`struct Engine {
    var horsepower: Int
}
struct Vehicle {
    var engine: Engine?
}
struct Garage {
    var vehicle: Vehicle?
}

var busy = Garage(vehicle: Vehicle(engine: Engine(horsepower: 180)))
let vacant = Garage(vehicle: nil)

let power: Int? = busy.vehicle?.engine?.horsepower
print(power ?? -1)
print(vacant.vehicle?.engine?.horsepower ?? -1)

busy.vehicle?.engine?.horsepower += 20
if let tuned = busy.vehicle?.engine?.horsepower {
    print("tuned to \(tuned)")
}`,
          '180\n-1\ntuned to 200',
        ),
        steps: [
          '`horsepower` is an `Int`, but read through the chain it becomes `Int?`.',
          'For the vacant garage the chain stops at `vehicle` and the fallback is printed.',
          'The compound assignment goes through the same chain and changes the stored value because `busy` is a `var`.',
          '`if let` unwraps the chained result in one step.',
        ],
      },
      {
        title: 'Transforming without unwrapping',
        goal: 'Convert an optional price text into cents, and see where a double Optional appears.',
        code: swift(
          sw`let priceText: String? = "12.50"
let cents = priceText.flatMap { Double($0) }.map { Int($0 * 100) }
print(cents ?? 0)

let garbled: String? = "twelve"
let layered = garbled.map { Double($0) }
let flat = garbled.flatMap { Double($0) }
print(layered == nil, flat == nil)
print((layered ?? nil) == nil)`,
          '1250\nfalse true\ntrue',
        ),
        steps: [
          '`Double($0)` returns `Double?`, so `flatMap` is used to avoid nesting. `map` then converts the unwrapped value.',
          'With `map`, `layered` is a `Double??` holding `.some(nil)`: the outer level has a value, so it is not equal to `nil`.',
          '`flatMap` collapses both levels, so `flat` is a plain `nil`.',
          '`layered ?? nil` removes the outer level and leaves the inner `nil`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Force-unwrapping data you do not control',
        text: 'Writing `Int(field)!` or `lookup[key]!` works in testing and crashes on the first unexpected value. Decide what a missing value means, then say it with `guard let`, `if let` or `??`.',
        wrong: fragment('swift', 'let quantity = Int(form["quantity"]!)!'),
        right: fragment(
          'swift',
          'guard let text = form["quantity"], let quantity = Int(text) else { return }',
        ),
      },
      {
        title: 'Using an Optional as if it were the value',
        text: 'Arithmetic on an `Int?`, passing it where an `Int` is required, or writing `if value` all fail to compile. The fix is never to change the annotation; unwrap the value or provide a default.',
      },
      {
        title: 'Misreading `??` precedence',
        text: '`bonus ?? 0 * 2` multiplies the default, not the result, because `*` binds more tightly than `??`. Add parentheses: `(bonus ?? 0) * 2`.',
      },
      {
        title: 'A `guard` whose `else` does not exit',
        text: 'The compiler rejects a `guard` body that falls through, because the unwrapped name would not be valid afterwards. End it with `return`, `throw`, `continue` or `break`.',
      },
      {
        title: 'Expecting chaining to produce a non-optional',
        text: '`list?.count` is `Int?` even though `count` is an `Int`. Printing it shows `Optional(3)`. Unwrap the result or use `??`.',
      },
    ],
    api: [
      {
        name: 'if let / guard let',
        signature: 'if let name { ... }',
        summary: 'Optional binding.',
      },
      {
        name: '??',
        signature: 'optional ?? fallback',
        summary: 'Wrapped value or a lazily evaluated fallback.',
      },
      {
        name: '?.',
        signature: 'a?.b?.method()',
        summary: 'Optional chaining; the whole chain is `nil` if any link is.',
      },
      {
        name: '!',
        signature: 'optional!',
        summary: 'Force unwrap; a fatal error when the value is `nil`.',
      },
      {
        name: 'map / flatMap',
        signature: 'optional.flatMap { Int($0) }',
        summary: 'Transform the wrapped value; `flatMap` when the transform returns an Optional.',
      },
    ],
    patterns: [
      {
        title: 'Unwrap at the boundary',
        text: 'Validate optional input once, near where it enters (a parser, a request handler), with `guard`. Pass non-optional values inward, so most code never needs to think about `nil`.',
      },
      {
        title: 'Return `nil` for “not found”, throw for “went wrong”',
        text: 'A search that finds nothing is a normal result and fits an Optional. A failure the caller should understand, such as a corrupt file, is better modeled with a thrown error that carries the reason.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: The Basics (Optionals)',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/thebasics/',
      ),
      doc(
        'The Swift Programming Language: Optional Chaining',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/optionalchaining/',
      ),
      doc(
        'Swift standard library: Optional',
        'https://developer.apple.com/documentation/swift/optional',
      ),
    ],
  },
  {
    skillId: 'swift-collections',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Storing data in arrays, dictionaries and sets, and relying on their value semantics, Optional lookups and index rules to avoid crashes and surprising output.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Swift has three main collection types. An `Array` keeps elements in order and allows duplicates. A `Dictionary` maps unique keys to values. A `Set` holds unique elements with no order. Each is generic over its element type (`[String]`, `[String: Int]`, `Set<Int>`), so every element has the same type.',
      },
      {
        kind: 'paragraph',
        text: 'All three are value types. Assigning a collection to another variable, passing it to a function or storing it in a struct gives the receiver an independent value; changing one never changes the other. Copies are cheap because storage is shared until one side mutates (copy-on-write). A collection declared with `let` cannot change at all: no appending, removing or assigning elements, even inside nested arrays.',
      },
      {
        kind: 'code',
        caption: 'Copies are independent.',
        code: swift(
          sw`var morningQueue = ["Ruth", "Sam"]
var eveningQueue = morningQueue
eveningQueue.append("Tia")
morningQueue.removeFirst()
print(morningQueue, eveningQueue)`,
          '["Sam"] ["Ruth", "Sam", "Tia"]',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Elements that are class instances are a special case: the array copies the references, not the objects, so two arrays can point at the same object, and a property of that object can change even through a `let` array.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Dictionaries and sets have no defined order, and Swift seeds hashing differently in each process, so printing them directly can give a different order on every run. Sort keys or elements before printing or comparing output.',
      },
    ],
    concepts: [
      {
        term: 'Array access is checked',
        text: 'Valid indices are `0..<count` (also available as `indices`). Reading or writing outside them traps. `first`, `last`, `min()`, `max()` and `popLast()` return Optionals because the array may be empty, while `removeFirst()` and `removeLast()` trap on an empty array.',
      },
      {
        term: 'Dictionary lookups return Optionals',
        text: '`dict[key]` is `nil` for a missing key. `dict[key, default: 0]` reads with a fallback and is ideal for counting (`counts[word, default: 0] += 1`). Assigning `nil` through the subscript removes the key, and `updateValue(_:forKey:)` returns the previous value, or `nil` if there was none.',
      },
      {
        term: 'Set algebra',
        text: '`union`, `intersection`, `subtracting` and `symmetricDifference` build new sets; `contains` is fast regardless of size. `insert` returns a tuple whose `inserted` flag tells you whether the element was new, which makes duplicate detection a one-liner.',
      },
      {
        term: 'Slices keep their indices',
        text: '`array[2...]`, `dropFirst()` and `prefix(_:)` return an `ArraySlice` that shares the original storage and the original indices. A slice of elements 2 to 4 starts at index 2, not 0. Use `first`, `startIndex` or `indices`, or convert with `Array(slice)` to re-index from zero.',
      },
      {
        term: 'Building dictionaries from sequences',
        text: '`Dictionary(uniqueKeysWithValues:)` traps on a duplicate key; that is a precondition, not a thrown error. `Dictionary(_:uniquingKeysWith:)` lets you resolve conflicts, and `Dictionary(grouping:by:)` collects elements into arrays keyed by whatever the closure returns, keeping the original order inside each group.',
      },
    ],
    examples: [
      {
        title: 'Keeping stock counts',
        goal: 'Add, remove and update dictionary entries, then print them in a stable order.',
        code: swift(
          sw`var shelf: [String: Int] = ["bolts": 40, "nuts": 25]
shelf["washers", default: 0] += 10
shelf["nuts"] = nil
let previous = shelf.updateValue(55, forKey: "bolts")
print(previous ?? 0)
for key in shelf.keys.sorted() {
    print(key, shelf[key] ?? 0)
}
print(shelf["nuts"] == nil, shelf.count)`,
          '40\nbolts 55\nwashers 10\ntrue 2',
        ),
        steps: [
          'The `default:` subscript reads `0` for the new key and stores `10`.',
          'Assigning `nil` deletes `nuts` instead of storing an empty value.',
          '`updateValue` replaces the value and hands back the old one as an Optional.',
          'Iterating sorted keys gives the same output on every run.',
        ],
      },
      {
        title: 'Comparing groups with sets',
        goal: 'Find who attends one shift, both shifts or exactly one shift, and detect repeated IDs.',
        code: swift(
          sw`let early: Set = ["Lena", "Omar", "Priya"]
let late: Set = ["Omar", "Priya", "Tomas"]
print(early.union(late).sorted())
print(early.intersection(late).sorted())
print(early.subtracting(late).sorted())
print(early.symmetricDifference(late).sorted())

var seen = Set<Int>()
for badge in [5, 9, 5] {
    let result = seen.insert(badge)
    print(badge, result.inserted)
}`,
          '["Lena", "Omar", "Priya", "Tomas"]\n["Omar", "Priya"]\n["Lena"]\n["Lena", "Tomas"]\n5 true\n9 true\n5 false',
        ),
        steps: [
          'Each operation returns a new `Set`; `sorted()` turns it into an ordered array for printing.',
          '`symmetricDifference` keeps the names that appear in exactly one set.',
          'The second `insert(5)` reports `inserted == false` because the set already contains it.',
        ],
      },
      {
        title: 'Removing and slicing safely',
        goal: 'Drop invalid readings, work with a slice, and handle an empty array without trapping.',
        code: swift(
          sw`var readings = [12, -1, 7, -3, 20]
readings.removeAll { $0 < 0 }
print(readings)

let rest = readings.dropFirst()
print(rest.startIndex, rest.first ?? 0)
print(Array(rest)[0])

var backlog: [String] = []
print(backlog.popLast() ?? "nothing queued")
print(backlog.isEmpty ? "empty" : "busy")`,
          '[12, 7, 20]\n1 7\n7\nnothing queued\nempty',
        ),
        steps: [
          '`removeAll(where:)` removes matching elements in one pass; removing by index inside a counting loop would shift later indices and eventually go out of range.',
          'The slice from `dropFirst()` starts at index 1, so `rest[0]` would trap; `first` is always correct.',
          '`Array(rest)` creates a new array indexed from 0.',
          '`popLast()` returns `nil` on an empty array, whereas `removeLast()` would trap.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Looping with a closed range up to `count`',
        text: '`for i in 0...items.count` visits one index too many and traps on the last one. Iterate the elements directly, or use `items.indices` or `0..<items.count`.',
        wrong: fragment('swift', 'for i in 0...items.count { print(items[i]) }'),
        right: fragment('swift', 'for i in items.indices { print(items[i]) }'),
      },
      {
        title: 'Mutating a `let` collection',
        text: 'Appending to, removing from or assigning into a `let` array or dictionary is a compile error, including nested elements such as `grid[1][2] = 0`. Declare the collection with `var`.',
      },
      {
        title: 'Expecting dictionaries and sets to keep insertion order',
        text: 'Output that depends on dictionary or set order can change between runs. Sort, or keep an array alongside when order matters.',
      },
      {
        title: 'Building a dictionary from data with duplicate keys',
        text: '`Dictionary(uniqueKeysWithValues:)` stops the program on the first duplicate, and `try?` cannot catch it. Use `Dictionary(_:uniquingKeysWith:)` with an explicit rule, or group the values.',
      },
      {
        title: 'Removing from an empty collection',
        text: '`removeFirst()` and `removeLast()` assume at least one element. Check `isEmpty`, or use `popLast()` (and `popFirst()` on slices), which return Optionals.',
      },
    ],
    api: [
      {
        name: 'append / insert(_:at:) / remove(at:)',
        signature: 'list.insert(x, at: 0)',
        summary: 'Change an array; `remove(at:)` returns the removed element.',
      },
      {
        name: 'removeAll(where:)',
        signature: 'list.removeAll { $0.isEmpty }',
        summary: 'Remove every element that matches, in place.',
      },
      {
        name: 'subscript(_:default:)',
        signature: 'dict[key, default: 0] += 1',
        summary: 'Dictionary read and update with a fallback for missing keys.',
      },
      {
        name: 'updateValue(_:forKey:)',
        signature: 'dict.updateValue(v, forKey: k) -> Value?',
        summary: 'Store a value and return the previous one.',
      },
      {
        name: 'insert (Set)',
        signature: 'set.insert(x) -> (inserted: Bool, memberAfterInsert: Element)',
        summary: 'Add an element and learn whether it was new.',
      },
      {
        name: 'Dictionary(grouping:by:)',
        signature: 'Dictionary(grouping: items, by: { $0.category })',
        summary: 'Group a sequence into arrays keyed by the closure result.',
      },
    ],
    patterns: [
      {
        title: 'Grouping and merging records',
        text: 'Reports often group rows by a key and combine duplicates. Both are one initializer call, and sorting the keys keeps the output stable.',
        code: swift(
          sw`let fruits = ["kiwi", "fig", "plum", "pear", "lime"]
let byLength = Dictionary(grouping: fruits, by: { $0.count })
for length in byLength.keys.sorted() {
    print(length, byLength[length] ?? [])
}
let sales = [("north", 120), ("south", 80), ("north", 45)]
let totals = Dictionary(sales, uniquingKeysWith: { $0 + $1 })
print(totals["north"] ?? 0)`,
          '3 ["fig"]\n4 ["kiwi", "plum", "pear", "lime"]\n165',
        ),
      },
      {
        title: 'Sets for membership tests',
        text: 'When code repeatedly asks “have I seen this?” or “is this allowed?”, keep the values in a `Set` rather than calling `contains` on a large array.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Collection Types',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/collectiontypes/',
      ),
      doc('Swift standard library: Array', 'https://developer.apple.com/documentation/swift/array'),
      doc(
        'Swift standard library: Dictionary',
        'https://developer.apple.com/documentation/swift/dictionary',
      ),
      doc('Swift standard library: Set', 'https://developer.apple.com/documentation/swift/set'),
    ],
  },
  {
    skillId: 'swift-control-flow',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Branching and looping the Swift way: exhaustive `switch` statements that match values, ranges, tuples and patterns, plus ranges, `stride`, labeled loops and `if case`/`for case`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Swift’s `switch` is much more than a jump table. A case can list several values (`case "a", "e":`), a range (`case 90...100:`), a tuple pattern, a binding (`case let x`) and a `where` condition. Cases are tried from top to bottom and the first match wins. After its body runs, the `switch` ends: there is no implicit fall-through and no need for `break`.',
      },
      {
        kind: 'paragraph',
        text: 'A `switch` must be exhaustive. For a `Bool`, an enum or tuples of them, the compiler can check that every value is covered. For `Int`, `String` and other open-ended types it cannot, so you add a `default` (or a catch-all pattern). A case body can never be empty; write `break` for a case that deliberately does nothing.',
      },
      {
        kind: 'code',
        caption: 'Ranges, a list of values and a catch-all.',
        code: swift(
          sw`func bracket(forAge age: Int) -> String {
    switch age {
    case ..<0:
        return "invalid"
    case 0, 1:
        return "infant"
    case 2..<13:
        return "child"
    case 13...19:
        return "teen"
    default:
        return "adult"
    }
}
print(bracket(forAge: 1), bracket(forAge: 13), bracket(forAge: 40), bracket(forAge: -2))`,
          'infant teen adult invalid',
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Order cases from most specific to most general. A broad range or an always-true `where` placed first silently captures values meant for later cases.',
      },
    ],
    concepts: [
      {
        term: 'Ranges',
        text: '`a...b` is closed (includes `b`), `a..<b` is half-open (excludes `b`). One-sided ranges such as `2...` and `..<5` work in slicing and in patterns. `0..<0` is empty, so a loop over it runs zero times, but building a closed range with a lower bound above the upper bound (`5...1`) traps. To count down, use `(1...5).reversed()` or `stride`.',
      },
      {
        term: '`stride`',
        text: '`stride(from:to:by:)` stops before the end value; `stride(from:through:by:)` includes it when the sequence lands on it exactly. A negative step counts down, and it works for `Double` too.',
      },
      {
        term: 'Tuple patterns and `where`',
        text: 'Switching over a tuple matches each element: `_` accepts anything, a literal or range must match, and `let` binds the value. A `where` clause adds any Boolean condition, and is checked in case order like everything else.',
      },
      {
        term: '`fallthrough`',
        text: '`fallthrough` jumps into the next case’s body without checking that case’s pattern, and stops there unless that body also falls through. It is rarely needed; listing values in one case is usually clearer.',
      },
      {
        term: 'Loops and labels',
        text: '`for x in seq where condition` filters iterations. `while` checks first; `repeat { } while` runs the body at least once. In nested loops, label the outer loop (`outer: for ...`) and write `break outer` or `continue outer` to leave or advance it from inside.',
      },
      {
        term: 'Pattern matching outside `switch`',
        text: '`if case 1...9 = value` tests one pattern without needing exhaustiveness. `for case let x? in optionals` iterates only non-nil elements. Range patterns use the `~=` operator, which you can call directly: `(1...9) ~= value`.',
      },
    ],
    examples: [
      {
        title: 'Switching over a tuple',
        goal: 'Describe a parcel from its weight and whether it ships express.',
        code: swift(
          sw`func shippingNote(weight: Int, express: Bool) -> String {
    switch (weight, express) {
    case (0, _):
        return "nothing to ship"
    case (1...5, false):
        return "standard small"
    case (1...5, true):
        return "express small"
    case let (kilos, true) where kilos > 20:
        return "express freight \(kilos) kg"
    case (_, let isExpress):
        return isExpress ? "express parcel" : "standard parcel"
    }
}
print(shippingNote(weight: 0, express: true))
print(shippingNote(weight: 3, express: true))
print(shippingNote(weight: 30, express: true))
print(shippingNote(weight: 12, express: false))`,
          'nothing to ship\nexpress small\nexpress freight 30 kg\nstandard parcel',
        ),
        steps: [
          '`(0, _)` matches a zero weight whatever the second element is.',
          'The range cases match small parcels; `(3, true)` reaches the second of them.',
          '`(30, true)` binds `kilos` and passes the `where` test.',
          'The last case binds the flag and matches everything else, so the switch is exhaustive without `default`.',
        ],
      },
      {
        title: 'Ranges and strides',
        goal: 'Generate sequences for schedules and countdowns.',
        code: swift(
          sw`print(Array(stride(from: 0, to: 60, by: 15)))
print(Array(stride(from: 3, through: 0, by: -1)))
print(Array(stride(from: 1.0, through: 2.0, by: 0.25)))
print(Array((1..<4).reversed()))
let steps = ["plan", "build", "test", "ship"]
print(steps[2...], steps[..<1])
for _ in 0..<0 {
    print("never printed")
}`,
          '[0, 15, 30, 45]\n[3, 2, 1, 0]\n[1.0, 1.25, 1.5, 1.75, 2.0]\n[3, 2, 1]\n["test", "ship"] ["plan"]',
        ),
        steps: [
          '`to: 60` excludes 60; `through: 0` includes 0 because the step lands on it.',
          'A quarter is exactly representable in binary, so the `Double` stride ends exactly at `2.0`.',
          '`reversed()` walks a half-open range backward: 3, 2, 1.',
          'One-sided ranges slice to the end or from the start; an empty range never runs its loop body.',
        ],
      },
      {
        title: 'Leaving nested loops with labels',
        goal: 'Find the first empty seat in a seating chart, skipping rows that are closed.',
        code: swift(
          sw`let chart = [[1, 1, 1], [9, 0, 1], [1, 0, 0]]
var firstFree: (row: Int, seat: Int)? = nil
rows: for (r, row) in chart.enumerated() {
    for (s, value) in row.enumerated() {
        if value == 9 {
            print("row \(r) closed")
            continue rows
        }
        if value == 0 {
            firstFree = (r, s)
            break rows
        }
    }
}
if let firstFree {
    print("free: row \(firstFree.row), seat \(firstFree.seat)")
}`,
          'row 1 closed\nfree: row 2, seat 1',
        ),
        steps: [
          'A `9` marks a closed row, and `continue rows` moves straight to the next row, so the `0` after it is never examined.',
          'In row 2 the first `0` is at seat 1; `break rows` ends both loops at once.',
          'A plain `break` would only leave the inner loop and the search would continue.',
        ],
      },
      {
        title: 'Matching patterns with `if case` and `for case`',
        goal: 'Process optional sensor values and check ranges without a full `switch`.',
        code: swift(
          sw`let samples: [Int?] = [4, nil, 11, nil, 7]
var total = 0
for case let value? in samples where value > 5 {
    total += value
}
print(total)
if case 10...20 = total {
    print("in band")
}
print((1...5) ~= total, (15...) ~= total)`,
          '18\nin band\nfalse true',
        ),
        steps: [
          '`for case let value?` skips the `nil` elements and unwraps the rest; `where` keeps 11 and 7.',
          '`if case` applies the range pattern to `total`.',
          'The `~=` operator is what range patterns call; one-sided ranges work too.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting the general case first',
        text: 'If `case 0...100` comes before `case 90...100`, high scores never reach the second case. The compiler does not warn, because both cases can still match something. Put narrower cases first.',
      },
      {
        title: 'Missing `default` for open-ended types',
        text: 'A `switch` over an `Int` or `String` that lists only some values fails with “switch must be exhaustive”. Add `default`, or a pattern that covers the remaining values such as `case ..<0`.',
      },
      {
        title: 'Expecting C-style fall-through',
        text: 'An empty case does not fall into the next one; it does not compile. Combine values in one case (`case 1, 2:`). If you add `fallthrough`, remember it runs the next body unconditionally.',
        wrong: fragment('swift', 'case "sat":\ncase "sun":\n    print("weekend")'),
        right: fragment('swift', 'case "sat", "sun":\n    print("weekend")'),
      },
      {
        title: 'Counting down with a closed range',
        text: '`for i in 10...1` traps at run time, because a closed range requires its lower bound first. Use `(1...10).reversed()` or `stride(from: 10, through: 1, by: -1)`.',
      },
      {
        title: 'Plain `break` in a nested loop',
        text: 'Inside two loops, `break` leaves only the inner one. Label the outer loop and break out of it explicitly.',
      },
    ],
    api: [
      {
        name: 'switch',
        signature: 'switch value { case pattern where condition: ... }',
        summary: 'First matching case wins; must be exhaustive.',
      },
      {
        name: 'stride(from:to:by:) / stride(from:through:by:)',
        signature: 'stride(from: 10, through: 0, by: -2)',
        summary: 'Sequences with a step; `to:` excludes the end, `through:` includes it.',
      },
      {
        name: 'if case / for case',
        signature: 'for case let x? in values { ... }',
        summary: 'Match a single pattern in a condition or a loop.',
      },
      {
        name: 'Labeled statements',
        signature: 'outer: for ... { break outer }',
        summary: 'Target an outer loop with `break` or `continue`.',
      },
      {
        name: '~=',
        signature: '(1...9) ~= value',
        summary: 'The pattern-match operator used by `switch` cases.',
      },
    ],
    patterns: [
      {
        title: 'Use `switch` as an expression',
        text: 'Since Swift 5.9, `if` and `switch` can produce a value directly: `let fee = switch tier { case .basic: 0 case .pro: 10 }`. Every branch must produce a value of the same type, which keeps simple mappings compact without a temporary variable.',
      },
      {
        title: 'Filter in the loop header',
        text: 'A `where` clause on `for` or a `for case` pattern often replaces an `if` inside the loop body, keeping the body focused on the real work.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Control Flow',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/controlflow/',
      ),
      doc(
        'The Swift Programming Language: Patterns',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/patterns/',
      ),
    ],
  },
  {
    skillId: 'swift-functions',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Declaring and calling functions with argument labels, default, variadic and `inout` parameters, and treating functions as values that can be stored, passed and returned.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Each parameter has an argument label, used by callers, and a parameter name, used inside the body. Write one name and it serves as both; write two (`to recipient: String`) to separate them; write `_` as the label to call without one. Labels are part of the function’s name, so `send(_:to:)` and `send(_:cc:)` are different functions, and arguments must be given in declaration order.',
      },
      {
        kind: 'code',
        caption: 'Labels, a default value and a variadic parameter.',
        code: swift(
          sw`func move(_ item: String, from source: String, to destination: String = "storage") -> String {
    "\(item): \(source) -> \(destination)"
}

func average(of values: Double...) -> Double {
    if values.isEmpty { return 0 }
    var sum = 0.0
    for value in values { sum += value }
    return sum / Double(values.count)
}

print(move("crate", from: "dock", to: "truck"))
print(move("pallet", from: "truck"))
print(average(of: 2, 4, 9))`,
          'crate: dock -> truck\npallet: truck -> storage\n5.0',
        ),
      },
      {
        kind: 'paragraph',
        text: 'A function whose body is a single expression returns it implicitly, as `move` does. A parameter with a default can be omitted, and later labeled parameters can still be passed. A variadic parameter (`Double...`) arrives in the body as an array, which may be empty.',
      },
      {
        kind: 'paragraph',
        text: 'Parameters are constants. For value types such as structs, arrays and strings, the function receives its own copy, so it cannot change the caller’s variable by accident. When changing the caller’s value is the point, either return a new value or declare the parameter `inout`.',
      },
    ],
    concepts: [
      {
        term: '`inout` parameters',
        text: 'An `inout` parameter is copied in, can be modified, and is written back to the caller’s variable when the function returns. The call site marks it with `&` (`reset(&score)`), so the possible change is visible. Only something that can be assigned can be passed: a `var`, a `var` property, or an array element, never a `let` or a literal.',
      },
      {
        term: 'Exclusive access',
        text: 'Swift forbids overlapping accesses to the same variable when one of them writes. Passing the same variable to two `inout` parameters, or `&list[0]` and `&list[1]` together (each is a write to the whole array), is rejected. Use a single operation that does both, such as `list.swapAt(0, 1)`.',
      },
      {
        term: 'Function types',
        text: 'Every function has a type made of its parameter and return types, such as `(Int, Int) -> Int` or `(String) -> Void`. Functions with the same type can be stored in variables, arrays and dictionaries and called later. Calls through a function value use no argument labels.',
      },
      {
        term: 'Nested functions',
        text: 'A function declared inside another is visible only there and can use the outer function’s parameters and locals. Returning it hands that behavior, together with the values it uses, to the caller.',
      },
      {
        term: 'Ignored results',
        text: 'Calling a function that returns a value and ignoring the result produces a warning, not an error. Write `_ = f()` to ignore it on purpose, or mark the function `@discardableResult` when ignoring its result is normal.',
      },
    ],
    examples: [
      {
        title: 'Returning a new value versus `inout`',
        goal: 'Apply a bonus to a struct value and see which version changes the caller.',
        code: swift(
          sw`struct Tally {
    var points = 0
}

func withBonus(_ tally: Tally) -> Tally {
    var copy = tally
    copy.points += 5
    return copy
}

func applyBonus(_ tally: inout Tally) {
    tally.points += 5
}

var mine = Tally()
_ = withBonus(mine)
print(mine.points)
mine = withBonus(mine)
print(mine.points)
applyBonus(&mine)
print(mine.points)

var levels = [1, 2, 3]
func double(_ value: inout Int) { value *= 2 }
double(&levels[2])
levels.swapAt(0, 2)
print(levels)`,
          '0\n5\n10\n[6, 2, 1]',
        ),
        steps: [
          '`withBonus` changes only its local copy; discarding its result leaves `mine` unchanged.',
          'Assigning the returned value back updates `mine` to 5.',
          '`applyBonus(&mine)` writes through the `inout` parameter, giving 10.',
          'An array element can be an `inout` argument; `swapAt` swaps elements without two overlapping `inout` accesses.',
        ],
      },
      {
        title: 'Storing functions in a collection',
        goal: 'Pick an operation by name at run time.',
        code: swift(
          sw`func larger(_ a: Int, _ b: Int) -> Int { a > b ? a : b }
func difference(_ a: Int, _ b: Int) -> Int { a - b }

let operations: [(name: String, apply: (Int, Int) -> Int)] = [
    ("larger", larger),
    ("difference", difference),
]
for operation in operations {
    print(operation.name, operation.apply(9, 4))
}`,
          'larger 9\ndifference 5',
        ),
        steps: [
          'Both functions have the type `(Int, Int) -> Int`, so they fit in the same array.',
          'Referring to a function by name without calling it produces a function value.',
          'The call `operation.apply(9, 4)` passes arguments without labels.',
        ],
      },
      {
        title: 'Returning a configured function',
        goal: 'Build reusable converters from a single factory.',
        code: swift(
          sw`func makeScaler(factor: Int, unit: String) -> (Int) -> String {
    func scale(_ value: Int) -> String {
        "\(value * factor) \(unit)"
    }
    return scale
}

let toGrams = makeScaler(factor: 1000, unit: "g")
let toCentimeters = makeScaler(factor: 100, unit: "cm")
print(toGrams(3))
print(toCentimeters(2))`,
          '3000 g\n200 cm',
        ),
        steps: [
          '`scale` uses `factor` and `unit` from the enclosing call.',
          'The return type `(Int) -> String` says the caller gets a function back.',
          'Each call to `makeScaler` produces an independent function with its own settings.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Leaving out or reordering labels',
        text: 'If a parameter has a label, the caller must write it, and in declaration order. Use `_` only when the meaning is obvious from the function name, such as `print(_:)`.',
      },
      {
        title: 'Expecting a parameter change to reach the caller',
        text: 'Assigning to a parameter does not compile, and changing a local copy of a struct or array does not affect the caller. Return the new value, or use `inout` with `&` at the call site.',
        wrong: fragment('swift', 'func addTag(_ tags: [String]) { tags.append("new") }'),
        right: fragment('swift', 'func addTag(_ tags: inout [String]) { tags.append("new") }'),
      },
      {
        title: 'Passing a constant or literal as `inout`',
        text: 'There is nowhere to write the result back, so `increment(&5)` and passing a `let` value both fail to compile. Copy into a `var` first.',
      },
      {
        title: 'Two `inout` accesses to the same storage',
        text: '`swap(&items[0], &items[2])` and `transfer(&account, &account)` violate exclusive access. Use `swapAt`, or restructure so each variable is passed once.',
      },
      {
        title: 'Ignoring a returned value',
        text: 'Non-mutating functions such as `sorted()` and `withBonus(_:)` return a new value. Calling them as a statement does nothing useful; the compiler warning is the clue.',
      },
    ],
    api: [
      {
        name: 'Argument label',
        signature: 'func send(_ text: String, to recipient: String)',
        summary: '`_` omits the label; two names separate label and parameter name.',
      },
      {
        name: 'Default value',
        signature: 'func log(_ msg: String, level: Int = 1)',
        summary: 'The argument may be omitted.',
      },
      {
        name: 'Variadic',
        signature: 'func sum(_ values: Int...)',
        summary: 'Zero or more arguments, received as an array.',
      },
      {
        name: 'inout',
        signature: 'func bump(_ x: inout Int); bump(&n)',
        summary: 'Changes are written back to the caller’s variable.',
      },
      {
        name: 'Function type',
        signature: 'let f: (Int) -> String',
        summary: 'Stores, passes or returns a function.',
      },
      {
        name: '@discardableResult',
        signature: '@discardableResult func save() -> Bool',
        summary: 'Silences the unused-result warning for this function.',
      },
    ],
    patterns: [
      {
        title: 'Labels that read like a sentence',
        text: 'Swift API guidelines favor call sites that read as English: `insert(item, at: index)`, `move(item, from: a, to: b)`. Choose labels for the caller, and parameter names for the body.',
      },
      {
        title: 'Prefer returning values over `inout`',
        text: 'Returning a new value keeps data flow explicit and works well with `let`. Reserve `inout` for in-place updates of large values or for APIs modeled on `swap`.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Functions',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/functions/',
      ),
      doc(
        'The Swift Programming Language: Memory Safety',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/memorysafety/',
      ),
      doc(
        'Swift API Design Guidelines',
        'https://www.swift.org/documentation/api-design-guidelines/',
      ),
    ],
  },
  {
    skillId: 'swift-closures',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Writing closures in full and shorthand form, transforming collections with higher-order functions, and understanding what closures capture and when they must be `@escaping`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A closure is a function without a name, written inline: `{ (a: Int, b: Int) -> Bool in a < b }`. When the type is known from context, Swift lets you drop the types, the `return` of a single expression and even the parameter names (`$0`, `$1`). An operator such as `<` can be passed wherever a matching function is expected.',
      },
      {
        kind: 'code',
        caption: 'The same sort, from verbose to concise.',
        code: swift(
          sw`let prices = [40, 15, 99, 8]
let a = prices.sorted(by: { (x: Int, y: Int) -> Bool in return x < y })
let b = prices.sorted(by: { x, y in x < y })
let c = prices.sorted { $0 < $1 }
let d = prices.sorted(by: <)
print(a == b && b == c && c == d, d)`,
          'true [8, 15, 40, 99]',
        ),
      },
      {
        kind: 'paragraph',
        text: 'When the last argument is a closure, you can write it after the parentheses as a trailing closure, and drop its label. If it is the only argument, the parentheses go too: `values.first { $0 > 10 }` calls `first(where:)`.',
      },
      {
        kind: 'paragraph',
        text: 'Closures capture the variables they use from the surrounding scope. They capture the variable itself, not a snapshot of its value, so later changes are visible inside the closure, and changes made by the closure are visible outside.',
      },
    ],
    concepts: [
      {
        term: '`map`, `filter`, `reduce`',
        text: '`map` transforms every element (and can change the element type), `filter` keeps the elements for which the closure returns `true`, and `reduce(initial, combine)` folds the sequence into one value. `reduce(into:)` gives the closure an `inout` accumulator, which is efficient for building arrays and dictionaries.',
      },
      {
        term: '`compactMap` and `flatMap`',
        text: '`compactMap` applies a transform that returns an Optional and keeps only the non-nil results. `flatMap` applies a transform that returns a sequence and concatenates the results into one array. `map` with the same closures would give `[T?]` or `[[T]]`.',
      },
      {
        term: 'Capture lists',
        text: 'Writing `[name]` before the parameters copies the current value of `name` when the closure is created, so later changes are not seen. Capture lists are also where you write `[weak self]` to avoid keeping an object alive.',
      },
      {
        term: '`@escaping`',
        text: 'Closure parameters are non-escaping by default: the closure may only be called while the function runs. To store it in a property or call it later, mark the parameter `@escaping`. In a class, an escaping closure must refer to members with an explicit `self.` (or `[self]`), so that keeping `self` alive is visible.',
      },
      {
        term: 'Lazy sequences',
        text: '`collection.lazy.map { ... }` does not build a new array; the closure runs only for elements that are actually requested, for example by `first(where:)` or `prefix(_:)`. Use it when only part of the result is needed or the transform is expensive.',
      },
    ],
    examples: [
      {
        title: 'A transformation pipeline',
        goal: 'Summarize orders: revenue from shipped orders, and order counts per customer.',
        code: swift(
          sw`struct Order {
    let customer: String
    let total: Int
    let shipped: Bool
}
let orders = [
    Order(customer: "noor", total: 120, shipped: true),
    Order(customer: "lee", total: 75, shipped: false),
    Order(customer: "noor", total: 30, shipped: true),
]
let revenue = orders.filter { $0.shipped }.map { $0.total }.reduce(0, +)
print(revenue)
let perCustomer = orders.reduce(into: [String: Int]()) { counts, order in
    counts[order.customer, default: 0] += 1
}
for name in perCustomer.keys.sorted() {
    print(name, perCustomer[name] ?? 0)
}`,
          '150\nlee 1\nnoor 2',
        ),
        steps: [
          '`filter` keeps two orders, `map` extracts their totals, and `reduce(0, +)` adds them.',
          'In `reduce(into:)`, `counts` is an `inout` dictionary that the closure updates in place.',
          'Keys are sorted before printing because dictionary order is not stable.',
        ],
      },
      {
        title: '`compactMap` and `flatMap`',
        goal: 'Parse fields that may be invalid, and flatten nested arrays.',
        code: swift(
          sw`let fields = ["8", "", "x3", "15"]
let parsed = fields.compactMap { Int($0) }
let raw = fields.map { Int($0) }
print(parsed, raw.count)

let batches = [[1, 2], [], [3]]
print(batches.flatMap { $0 })
print(batches.map { $0.count })`,
          '[8, 15] 4\n[1, 2, 3]\n[2, 0, 1]',
        ),
        steps: [
          '`compactMap` drops the two fields that are not numbers.',
          '`map` keeps one `Int?` per field, so `raw` still has four elements.',
          '`flatMap` joins the inner arrays; `map` keeps one result per batch, including the empty one.',
        ],
      },
      {
        title: 'Captured state and capture lists',
        goal: 'Generate IDs from a closure that remembers its counter, and compare a live capture with a copied one.',
        code: swift(
          sw`func makeIdGenerator(prefix: String) -> () -> String {
    var next = 100
    return {
        next += 1
        return "\(prefix)-\(next)"
    }
}

func compareCaptures() {
    var limit = 10
    let live = { (n: Int) in n > limit }
    let frozen = { [limit] (n: Int) in n > limit }
    limit = 50
    print(live(20), frozen(20))
}

let orderIds = makeIdGenerator(prefix: "ORD")
let userIds = makeIdGenerator(prefix: "USR")
print(orderIds(), orderIds(), userIds())
compareCaptures()`,
          'ORD-101 ORD-102 USR-101\nfalse true',
        ),
        steps: [
          'Each call to `makeIdGenerator` creates a new `next` variable that lives on inside the returned closure.',
          '`orderIds` and `userIds` therefore count independently.',
          '`live` reads the current `limit` (50); `frozen` copied the value 10 when it was created.',
        ],
      },
      {
        title: 'Storing closures and evaluating lazily',
        goal: 'Queue work for later, and stop transforming as soon as a match is found.',
        code: swift(
          sw`final class JobQueue {
    private var jobs: [() -> Void] = []
    func add(_ job: @escaping () -> Void) {
        jobs.append(job)
    }
    func runAll() {
        for job in jobs { job() }
        jobs.removeAll()
    }
}

let queue = JobQueue()
queue.add { print("resize images") }
queue.add { print("send report") }
print("queued")
queue.runAll()

var squared = 0
let firstLarge = (1...1000).lazy.map { n -> Int in
    squared += 1
    return n * n
}.first { $0 > 50 }
print(firstLarge ?? 0, squared)`,
          'queued\nresize images\nsend report\n64 8',
        ),
        steps: [
          '`add` stores the closure in an array, so its parameter must be `@escaping`.',
          'Nothing runs until `runAll()`, after `queued` is printed.',
          'With `lazy`, the squaring closure runs only until `first` finds 64, eight times instead of a thousand.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Storing a non-escaping closure',
        text: 'Assigning a closure parameter to a property, or appending it to an array, fails with an error about a non-escaping parameter. Add `@escaping` to the parameter type.',
        wrong: fragment('swift', 'func onDone(_ handler: () -> Void) { saved = handler }'),
        right: fragment(
          'swift',
          'func onDone(_ handler: @escaping () -> Void) { saved = handler }',
        ),
      },
      {
        title: 'Expecting a snapshot without a capture list',
        text: 'Closures created in a `while` loop that all use one outer variable see its final value when they run. Capture the value explicitly with `[value]`, or use a `for`-`in` loop, which creates a fresh constant for each iteration.',
      },
      {
        title: 'Using `map` when the transform can fail',
        text: '`strings.map { Int($0) }` produces `[Int?]`, which then needs unwrapping everywhere. Use `compactMap` when failures should be dropped.',
      },
      {
        title: 'Calling `filter` or `sorted()` and ignoring the result',
        text: 'Non-mutating methods return a new collection. To change an array in place, use `removeAll(where:)` or `sort()`.',
      },
      {
        title: 'Nesting `$0` closures',
        text: 'In a closure inside another closure, `$0` refers to the inner closure’s parameter. Give the outer parameter a name when both are needed.',
      },
    ],
    api: [
      {
        name: 'map / filter / reduce',
        signature: 'xs.filter { $0 > 0 }.map { $0 * 2 }.reduce(0, +)',
        summary: 'Transform, select and combine.',
      },
      {
        name: 'reduce(into:_:)',
        signature: 'xs.reduce(into: [:]) { acc, x in acc[x, default: 0] += 1 }',
        summary: 'Fold with an `inout` accumulator.',
      },
      {
        name: 'compactMap / flatMap',
        signature: 'texts.compactMap { Int($0) }',
        summary: 'Drop `nil` results; concatenate sequence results.',
      },
      {
        name: 'sorted(by:) / first(where:)',
        signature: 'xs.first { $0.isEmpty }',
        summary: 'Common closure-taking methods, usually with trailing closures.',
      },
      {
        name: '@escaping',
        signature: 'func later(_ f: @escaping () -> Void)',
        summary: 'The closure may be stored and called after the function returns.',
      },
      {
        name: 'lazy',
        signature: 'xs.lazy.map { ... }',
        summary: 'Transforms elements on demand instead of building an array.',
      },
    ],
    patterns: [
      {
        title: 'Completion handlers',
        text: 'Callback APIs take an `@escaping` closure that is called when work finishes. In new code, `async` functions usually replace them, but you will still meet them in libraries and event handlers.',
      },
      {
        title: 'Key paths as functions',
        text: 'A key path such as `\\.total` can be passed where a closure from a value to a property is expected: `orders.map(\\.total)` is the same as `orders.map { $0.total }`.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Closures',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/closures/',
      ),
      doc(
        'Swift standard library: Sequence',
        'https://developer.apple.com/documentation/swift/sequence',
      ),
    ],
  },
  {
    skillId: 'swift-structs-classes',
    version: 1,
    versions: 'Swift 6.4 (Swift 5 and later)',
    summary:
      'Choosing between structs (values that are copied) and classes (shared references), writing their initializers, and using `mutating` methods, computed, lazy and observed properties, identity and inheritance.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Structs and classes both bundle stored properties and methods, but they behave differently when assigned. A struct is a value type: assigning it, passing it or storing it in a collection makes an independent copy. A class is a reference type: every variable that holds an instance refers to the same object, so a change through one is seen through all.',
      },
      {
        kind: 'code',
        caption: 'Copying a struct versus sharing a class instance.',
        code: swift(
          sw`struct Coordinate {
    var lat: Double
    var lon: Double
}
final class Marker {
    var label: String
    init(label: String) { self.label = label }
}

let home = Coordinate(lat: 52.5, lon: 13.4)
var office = home
office.lon = 13.5
print(home.lon, office.lon)

let pin = Marker(label: "start")
let samePin = pin
samePin.label = "finish"
print(pin.label, pin === samePin)`,
          '13.4 13.5\nfinish true',
        ),
      },
      {
        kind: 'paragraph',
        text: '`let` means different things for each. A `let` struct is entirely constant: none of its properties can change. A `let` class reference only fixes which object it points to; the object’s `var` properties can still change. `===` asks whether two references point to the same object, while `==` compares values and is available only when the type is `Equatable`.',
      },
      {
        kind: 'paragraph',
        text: 'Prefer structs for data. Use a class when you need shared mutable state, identity, inheritance or `deinit`.',
      },
    ],
    concepts: [
      {
        term: 'Initializers',
        text: 'Structs get a memberwise initializer with a labeled parameter for each stored property in declaration order; properties with a default value become optional arguments. Classes never get a memberwise initializer; if every stored property has a default they get `init()`, otherwise you must write one. Every stored property must have a value before an initializer returns.',
      },
      {
        term: 'Designated and convenience initializers',
        text: 'A designated initializer sets all of the class’s stored properties. A `convenience init` must delegate to another initializer of the same class with `self.init(...)` before using `self`. In a subclass, initialize the subclass’s own properties first, then call `super.init(...)` (two-phase initialization).',
      },
      {
        term: '`mutating` methods',
        text: 'Inside a struct method, `self` is immutable unless the method is marked `mutating`. A mutating method can change properties or replace `self` entirely, and it can only be called on a `var`. Class methods never need `mutating`, because they change the shared object, not the reference.',
      },
      {
        term: 'Computed, lazy and observed properties',
        text: 'A computed property (`var area: Double { width * height }`) is recalculated on every access. A `lazy var` runs its initializer once, on first access, and stores the result; it is not recomputed if inputs change later. `willSet` (with `newValue`) and `didSet` (with `oldValue`) run when a stored property is assigned, but not while the type’s own initializer sets it, and assigning the property inside its own `didSet` does not trigger the observers again.',
      },
      {
        term: 'Inheritance',
        text: 'Only classes inherit. A subclass marks replaced methods with `override`, and calls go to the most derived implementation at run time, even through a variable typed as the superclass. `super.method()` calls the parent’s version. `final` prevents further subclassing or overriding.',
      },
    ],
    examples: [
      {
        title: 'Changing values stored in collections',
        goal: 'Mark chores as done, and see why changing a loop variable is not enough.',
        code: swift(
          sw`struct Chore {
    var title: String
    var done = false
    mutating func complete() { done = true }
}

var chores = [Chore(title: "write"), Chore(title: "review")]
for var chore in chores {
    chore.complete()
}
print(chores.filter { $0.done }.count)

for i in chores.indices {
    chores[i].complete()
}
print(chores.filter { $0.done }.count)

var byOwner = ["mia": Chore(title: "deploy")]
byOwner["mia"]?.complete()
print(byOwner["mia"]?.done ?? false)`,
          '0\n2\ntrue',
        ),
        steps: [
          '`for var chore` gives the body a mutable copy of each element; completing the copy changes nothing in the array.',
          'Subscripting the array by index mutates the stored elements in place.',
          'Optional chaining on a dictionary subscript calls the mutating method on the stored value.',
          'The memberwise initializer lets `done` be omitted because it has a default.',
        ],
      },
      {
        title: 'Property observers and computed properties',
        goal: 'Clamp a thermostat target and report each change.',
        code: swift(
          sw`struct Thermostat {
    var target: Int = 20 {
        willSet { print("changing to \(newValue)") }
        didSet {
            if target > 28 { target = 28 }
            print("now \(target), was \(oldValue)")
        }
    }
    var fahrenheit: Int { target * 9 / 5 + 32 }
}

var thermostat = Thermostat()
thermostat.target = 22
thermostat.target = 35
print(thermostat.fahrenheit)`,
          'changing to 22\nnow 22, was 20\nchanging to 35\nnow 28, was 22\n82',
        ),
        steps: [
          'Creating the thermostat sets the default without calling the observers.',
          '`willSet` sees the incoming value; `didSet` sees the previous one.',
          'Assigning `target` inside `didSet` clamps it without re-running the observers.',
          '`fahrenheit` is computed from the current target each time it is read.',
        ],
      },
      {
        title: 'Class initializers and overriding',
        goal: 'Build a small class hierarchy with a convenience initializer and dynamic dispatch.',
        code: swift(
          sw`class Vehicle {
    let wheels: Int
    var name: String
    init(name: String, wheels: Int) {
        self.name = name
        self.wheels = wheels
    }
    convenience init(bicycleNamed name: String) {
        self.init(name: name, wheels: 2)
    }
    func kind() -> String { "vehicle" }
    func describe() -> String { "\(name): \(wheels) wheels, \(kind())" }
}

final class Truck: Vehicle {
    let payload: Int
    init(name: String, payload: Int) {
        self.payload = payload
        super.init(name: name, wheels: 6)
    }
    override func kind() -> String { "truck carrying \(payload) kg" }
}

let fleet: [Vehicle] = [Vehicle(bicycleNamed: "commuter"), Truck(name: "hauler", payload: 900)]
for vehicle in fleet {
    print(vehicle.describe())
}`,
          'commuter: 2 wheels, vehicle\nhauler: 6 wheels, truck carrying 900 kg',
        ),
        steps: [
          'The convenience initializer delegates to the designated one with `self.init`.',
          '`Truck` sets `payload` before calling `super.init`, as two-phase initialization requires.',
          '`describe()` is inherited, but its call to `kind()` uses the override for the truck, even though the array is typed `[Vehicle]`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Changing a copy instead of the stored value',
        text: '`for var item in items`, `if var x = dict[key]` and `var copy = array[i]` all produce copies of struct values. Mutate through the index or subscript (`items[i].count += 1`, `dict[key]?.count += 1`), or write the copy back.',
      },
      {
        title: 'Forgetting `mutating`',
        text: 'A struct method that assigns a property fails with “self is immutable”. Mark it `mutating`, and call it on a `var`.',
        wrong: fragment('swift', 'func reset() { count = 0 }'),
        right: fragment('swift', 'mutating func reset() { count = 0 }'),
      },
      {
        title: 'Calling `super.init` too early',
        text: 'A subclass initializer must give its own stored properties values before `super.init`. Swap the lines, or give the property a default.',
      },
      {
        title: 'Expecting observers to run in `init`',
        text: 'Assignments inside the type’s own initializer do not call `willSet` or `didSet`. If setup work is needed, do it explicitly in the initializer.',
      },
      {
        title: 'A struct that hides a shared reference',
        text: 'A struct with a class-typed property copies the reference, not the object. Two copies of the struct then share and modify the same object, so the struct does not behave like a pure value.',
      },
    ],
    api: [
      {
        name: 'mutating',
        signature: 'mutating func advance()',
        summary: 'Lets a struct or enum method change `self`.',
      },
      {
        name: 'convenience init',
        signature: 'convenience init() { self.init(size: 1) }',
        summary: 'A secondary class initializer that delegates within the class.',
      },
      {
        name: 'lazy var',
        signature: 'lazy var index = buildIndex()',
        summary: 'Initialized on first access, then stored.',
      },
      {
        name: 'willSet / didSet',
        signature: 'var x = 0 { didSet { ... } }',
        summary: 'Property observers with `newValue` and `oldValue`.',
      },
      {
        name: '=== / !==',
        signature: 'a === b',
        summary: 'Identity comparison for class instances.',
      },
      {
        name: 'override / final / super',
        signature: 'override func run() { super.run() }',
        summary: 'Replace, lock and call inherited members.',
      },
    ],
    patterns: [
      {
        title: 'Value types for models',
        text: 'Most app data (requests, records, settings) is modeled as structs, which makes copies safe to hand to other code and threads. Classes are kept for things with identity and a lifetime: a connection, a cache, a controller.',
      },
      {
        title: '`final` by default',
        text: 'Marking classes `final` unless they are designed for subclassing documents intent and lets the compiler call methods directly instead of through dynamic dispatch.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Structures and Classes',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/classesandstructures/',
      ),
      doc(
        'The Swift Programming Language: Properties',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/properties/',
      ),
      doc(
        'The Swift Programming Language: Initialization',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/initialization/',
      ),
      doc(
        'The Swift Programming Language: Inheritance',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/inheritance/',
      ),
    ],
  },
  {
    skillId: 'swift-enums',
    version: 1,
    versions: 'Swift 6.4 (`switch` expressions need Swift 5.9 or later)',
    summary:
      'Modeling a fixed set of possibilities with enums: raw values for stored codes, associated values for case-specific data, exhaustive switches, methods and recursive cases.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An enum lists every possible value of a type. A variable of that type is always exactly one case, and a `switch` over it must handle every case, so the compiler tells you every place to update when a new case appears. Enums are value types and can have methods, computed properties, initializers and protocol conformances.',
      },
      {
        kind: 'paragraph',
        text: 'Cases can carry data in two different ways. Raw values are fixed constants of one type, the same for every use of a case, typically for codes stored in files or sent over the network. Associated values are stored per value and can differ each time, like a payment amount.',
      },
      {
        kind: 'code',
        caption: 'Raw values: explicit, automatic and string-based.',
        code: swift(
          sw`enum HTTPStatus: Int {
    case ok = 200, created, accepted
    case notFound = 404
}
enum Weekday: String, CaseIterable {
    case mon, tue, wed
}

print(HTTPStatus.created.rawValue)
print(HTTPStatus(rawValue: 404) ?? .ok)
print(HTTPStatus(rawValue: 500) == nil)
print(Weekday.allCases.map { $0.rawValue })`,
          '201\nnotFound\ntrue\n["mon", "tue", "wed"]',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Integer raw values continue from the previous case (`created` is 201), and a `String` raw value defaults to the case name. `init(rawValue:)` is failable: it returns `nil` when no case matches. Printing a case shows its name, not its raw value.',
      },
    ],
    concepts: [
      {
        term: 'Associated values',
        text: 'A case such as `case card(last4: String, amount: Int)` stores its own data. You get it out with a pattern: `case .card(let last4, let amount)` or `case let .card(last4, amount)` in a `switch`, `if case` or `for case`. Patterns can also match specific values (`case .key("q")`) and add `where` conditions.',
      },
      {
        term: 'Exhaustiveness and `default`',
        text: 'A `switch` over your own enum that lists every case needs no `default`. Adding `default` compiles too, but then a newly added case silently falls into it instead of producing a compile error. Prefer listing cases for enums you own.',
      },
      {
        term: '`CaseIterable`',
        text: 'Declaring `CaseIterable` synthesizes `allCases` in declaration order, which is handy for menus and tests. It is synthesized only for enums without associated values.',
      },
      {
        term: 'Methods and `mutating`',
        text: 'Computed properties and methods usually `switch` over `self`. A `mutating` method can assign a new case to `self`, which models state transitions. Static methods work as named factories, for example converting input into a case.',
      },
      {
        term: 'Recursive enums',
        text: 'A case whose associated value is the enum itself needs `indirect` (on the case or the whole enum) so the payload is stored on the heap and the type has a finite size. A payload that holds the enum inside an array does not need it, because arrays already store elements on the heap.',
      },
    ],
    examples: [
      {
        title: 'Associated values in a `switch`',
        goal: 'Describe payments and total the cash payments.',
        code: swift(
          sw`enum Payment {
    case cash(amount: Int)
    case card(last4: String, amount: Int)
    case voucher(code: String)
}

func describe(_ payment: Payment) -> String {
    switch payment {
    case .cash(let amount) where amount >= 1000:
        "large cash \(amount)"
    case .cash(let amount):
        "cash \(amount)"
    case let .card(last4, amount):
        "card ending \(last4): \(amount)"
    case .voucher(let code):
        "voucher \(code)"
    }
}

let payments: [Payment] = [.cash(amount: 1500), .card(last4: "4242", amount: 60), .cash(amount: 25), .voucher(code: "VIP7")]
for payment in payments {
    print(describe(payment))
}
var cashTotal = 0
for case .cash(let amount) in payments {
    cashTotal += amount
}
print(cashTotal)
if case .voucher(let code) = payments[3], code.hasPrefix("VIP") {
    print("priority voucher")
}`,
          'large cash 1500\ncard ending 4242: 60\ncash 25\nvoucher VIP7\n1525\npriority voucher',
        ),
        steps: [
          'The `switch` is an expression, so each case produces the string directly.',
          'The `where` case for large cash comes before the general cash case, otherwise it would never match.',
          '`for case .cash(let amount)` visits only cash payments and binds their amounts.',
          '`if case` tests one pattern and can be combined with further conditions after a comma.',
        ],
      },
      {
        title: 'Modeling loading states',
        goal: 'Represent a screen’s state so impossible combinations cannot exist.',
        code: swift(
          sw`enum LoadState {
    case idle
    case loading(percent: Int)
    case loaded(items: [String])
    case failed(message: String)

    var label: String {
        switch self {
        case .idle: "waiting"
        case .loading(let percent): "loading \(percent)%"
        case .loaded(let items): "\(items.count) items"
        case .failed(let message): "error: \(message)"
        }
    }

    mutating func finish(with items: [String]?) {
        if let items {
            self = .loaded(items: items)
        } else {
            self = .failed(message: "no data")
        }
    }
}

var state = LoadState.idle
print(state.label)
state = .loading(percent: 40)
print(state.label)
state.finish(with: ["a", "b", "c"])
print(state.label)
state.finish(with: nil)
print(state.label)`,
          'waiting\nloading 40%\n3 items\nerror: no data',
        ),
        steps: [
          'With separate `isLoading`, `items` and `error` properties, a value could be loading and failed at once. With an enum, each state carries exactly its own data.',
          '`label` switches over `self` without `default`, so adding a case forces an update here.',
          '`finish(with:)` is `mutating` because it replaces `self` with a new case.',
        ],
      },
      {
        title: 'A recursive enum',
        goal: 'Represent and evaluate arithmetic formulas as a tree.',
        code: swift(
          sw`indirect enum Formula {
    case number(Int)
    case sum(Formula, Formula)
    case product(Formula, Formula)

    func evaluate() -> Int {
        switch self {
        case .number(let value): value
        case let .sum(left, right): left.evaluate() + right.evaluate()
        case let .product(left, right): left.evaluate() * right.evaluate()
        }
    }
}

let formula = Formula.product(.number(4), .sum(.number(2), .number(5)))
print(formula.evaluate())`,
          '28',
        ),
        steps: [
          '`indirect` lets cases contain `Formula` values without the type needing infinite size.',
          '`evaluate` recurses through the tree; each case extracts its children with a pattern.',
          'The value is 4 × (2 + 5).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Force-unwrapping `init(rawValue:)`',
        text: 'Data from users or servers may not match any case, and text may differ in case or spacing. Normalize it, then handle `nil` with `guard let` or a fallback case.',
        wrong: fragment('swift', 'let status = HTTPStatus(rawValue: code)!'),
        right: fragment(
          'swift',
          'guard let status = HTTPStatus(rawValue: code) else { return .unknown }',
        ),
      },
      {
        title: 'Adding `default` to switches over your own enums',
        text: 'A `default` hides new cases from the compiler. List the cases, so that adding one produces errors at every place that must decide what to do.',
      },
      {
        title: 'Printing a case to get its raw value',
        text: 'String interpolation and `print` show the case name. Use `.rawValue` when the stored code is what you need.',
      },
      {
        title: 'Forgetting `indirect`',
        text: 'A case that contains the enum itself fails with “recursive enum is not marked indirect”. Mark the case or the enum `indirect`.',
      },
      {
        title: 'Using raw values for per-instance data',
        text: 'Raw values are the same for every use of a case. Data that differs each time (an amount, a message) belongs in associated values.',
      },
    ],
    api: [
      {
        name: 'rawValue / init(rawValue:)',
        signature: 'Weekday(rawValue: "tue")',
        summary: 'Read a case’s raw value; convert back, returning `nil` on no match.',
      },
      {
        name: 'CaseIterable',
        signature: 'Weekday.allCases',
        summary: 'Every case in declaration order.',
      },
      {
        name: 'Associated value pattern',
        signature: 'case let .card(last4, amount):',
        summary: 'Binds the data stored with a case.',
      },
      {
        name: 'if case / for case',
        signature: 'if case .failed(let m) = state { ... }',
        summary: 'Match one case outside a `switch`.',
      },
      {
        name: 'indirect',
        signature: 'indirect enum Tree { ... }',
        summary: 'Allows recursive associated values.',
      },
    ],
    patterns: [
      {
        title: 'Optionals are enums',
        text: '`Optional` is an enum with `.some` and `.none`, so the same pattern tools apply: `case .active?` matches an optional holding `.active`, and `case nil` handles the missing value, making a `switch` over an optional enum exhaustive without `default`.',
      },
      {
        title: 'Results and events',
        text: 'Enums with associated values model results (`success` or `failure`), parsed tokens, user actions and network messages, where each kind of value carries different data.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Enumerations',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/enumerations/',
      ),
      doc(
        'Swift standard library: CaseIterable',
        'https://developer.apple.com/documentation/swift/caseiterable',
      ),
    ],
  },
  {
    skillId: 'swift-protocols',
    version: 1,
    versions: 'Swift 6.4 (`some` parameters and `any` need Swift 5.7 or later)',
    summary:
      'Describing capabilities with protocols, sharing behavior through protocol extensions, relying on synthesized `Equatable`, `Hashable` and `Comparable`, and choosing between `some` and `any`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A protocol lists requirements: methods, properties and initializers that a conforming type must provide. Structs, enums and classes can all conform, and a type can conform to any number of protocols. Code written against the protocol then works with every conforming type.',
      },
      {
        kind: 'paragraph',
        text: 'Property requirements say how the property can be used, not how it is stored. `{ get }` is satisfied by a `let`, a `var` or a computed property. `{ get set }` needs something settable, so a `let` constant or a read-only computed property does not conform.',
      },
      {
        kind: 'paragraph',
        text: 'A protocol extension adds methods to every conforming type. If the method is also a requirement, the extension provides a default implementation that a type can replace with its own. If it is not a requirement, it is a plain extension method, and that difference matters for dispatch.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Only requirements are dispatched dynamically. A method that exists only in a protocol extension is chosen at compile time from the static type: through `any Notifier` or inside a generic function, the extension version runs even if the concrete type defines a method with the same name.',
      },
    ],
    concepts: [
      {
        term: 'Synthesized conformances',
        text: 'Declaring `Equatable` or `Hashable` on a struct or enum makes the compiler write `==` and `hash(into:)` for you, as long as every stored property or associated value conforms. Enums without associated values are already `Equatable` and `Hashable`. Enums (not structs) can get synthesized `Comparable`, ordered by declaration. Classes never get synthesized `==`.',
      },
      {
        term: 'Implementing `Comparable` and `Hashable`',
        text: '`Comparable` requires only `<`; the other operators come from the standard library. Comparing tuples (`(a.x, a.y) < (b.x, b.y)`) gives a lexicographic order in one line. If you write `==` yourself, `hash(into:)` must combine exactly the information `==` uses, because equal values must have equal hashes.',
      },
      {
        term: '`some` versus `any`',
        text: '`some Protocol` is an opaque type: one specific concrete type that the compiler knows but the caller does not see. A function returning `some P` must return the same type on every path; in parameter position, `some P` is shorthand for a generic parameter. `any P` is an existential box that can hold any conforming value, and different values can have different types, at the cost of dynamic dispatch and some restrictions.',
      },
      {
        term: 'Limits of existentials',
        text: 'Two `any Equatable` values cannot be compared with `==`, because they might hold different concrete types. Requirements that use `Self` or associated types make `some` or generics the better tool.',
      },
      {
        term: 'Extending existing types',
        text: 'Extensions can add conformances and methods to types you do not own, including standard library types and protocols: `extension Collection { var isNotEmpty: Bool { !isEmpty } }` gives every array, string and dictionary the property.',
      },
    ],
    examples: [
      {
        title: 'Defaults and dispatch',
        goal: 'Share sending logic through an extension and see which implementation runs.',
        code: swift(
          sw`protocol Notifier {
    var channel: String { get }
    func send(_ message: String) -> String
}

extension Notifier {
    func send(_ message: String) -> String { "[\(channel)] \(message)" }
    func sendUrgent(_ message: String) -> String { send(message.uppercased()) }
    func signature() -> String { "generic notifier" }
}

struct EmailNotifier: Notifier {
    let channel = "email"
}

struct SMSNotifier: Notifier {
    let channel = "sms"
    func send(_ message: String) -> String { "SMS: \(message)" }
    func signature() -> String { "sms gateway" }
}

let notifiers: [any Notifier] = [EmailNotifier(), SMSNotifier()]
for notifier in notifiers {
    print(notifier.sendUrgent("ping"), "/", notifier.signature())
}
print(SMSNotifier().signature())`,
          '[email] PING / generic notifier\nSMS: PING / generic notifier\nsms gateway',
        ),
        steps: [
          '`EmailNotifier` satisfies `send` through the default implementation; a `let` satisfies the `{ get }` requirement.',
          '`sendUrgent` calls `send`, a requirement, so the SMS type’s own `send` runs.',
          '`signature()` is not a requirement. Through `any Notifier` the extension version runs.',
          'Called on the concrete type, `SMSNotifier`’s own `signature()` is chosen.',
        ],
      },
      {
        title: 'Synthesized and hand-written conformances',
        goal: 'Sort dates and severities, and remove duplicates with a `Set`.',
        code: swift(
          sw`enum Severity: Comparable {
    case low, medium, high
}

struct CalendarDate: Hashable, Comparable, CustomStringConvertible {
    let year: Int
    let month: Int
    let day: Int

    static func < (a: CalendarDate, b: CalendarDate) -> Bool {
        (a.year, a.month, a.day) < (b.year, b.month, b.day)
    }
    var description: String { "\(year)-\(month)-\(day)" }
}

let levels: [Severity] = [.high, .low, .medium]
print(levels.sorted().map { "\($0)" })
print(levels.max() ?? .low)

let dates = [
    CalendarDate(year: 2026, month: 3, day: 9),
    CalendarDate(year: 2025, month: 12, day: 31),
    CalendarDate(year: 2026, month: 3, day: 9),
]
print(dates.sorted())
print(Set(dates).count)`,
          '["low", "medium", "high"]\nhigh\n[2025-12-31, 2026-3-9, 2026-3-9]\n2',
        ),
        steps: [
          '`Severity` gets `<` for free, ordered by declaration.',
          '`CalendarDate` gets synthesized `==` and hashing because all properties are `Int`, but `<` must be written for a struct.',
          'The tuple comparison orders by year, then month, then day.',
          'The two equal dates collapse into one element of the `Set`.',
        ],
      },
      {
        title: 'Choosing `some` or `any`',
        goal: 'Apply price rules chosen at run time, and pass a rule to a generic function.',
        code: swift(
          sw`protocol PriceRule {
    func apply(to cents: Int) -> Int
}
struct PercentOff: PriceRule {
    let percent: Int
    func apply(to cents: Int) -> Int { cents - cents * percent / 100 }
}
struct FlatOff: PriceRule {
    let amount: Int
    func apply(to cents: Int) -> Int { max(0, cents - amount) }
}

func seasonalRule() -> some PriceRule {
    PercentOff(percent: 20)
}

func rule(forCode code: String) -> any PriceRule {
    if code == "FLAT5" {
        return FlatOff(amount: 500)
    }
    return PercentOff(percent: 10)
}

func checkout(_ cents: Int, using rule: some PriceRule) -> Int {
    rule.apply(to: cents)
}

let rules: [any PriceRule] = [seasonalRule(), rule(forCode: "FLAT5"), rule(forCode: "OTHER")]
print(rules.map { $0.apply(to: 4000) })
print(checkout(2500, using: seasonalRule()))
print(checkout(2500, using: rules[1]))`,
          '[3200, 3500, 3600]\n2000\n2000',
        ),
        steps: [
          '`seasonalRule` always returns a `PercentOff`, so an opaque `some PriceRule` result is allowed.',
          '`rule(forCode:)` returns different types on different paths, which requires `any PriceRule`.',
          'The array holds mixed rule types as existentials.',
          '`checkout` takes `some PriceRule`, a generic parameter; passing an `any PriceRule` opens the box and calls it with the concrete type inside.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Missing or mismatched requirements',
        text: '“Type does not conform to protocol” means a requirement is missing or has a different signature, or a `{ get set }` property was declared with `let`. Add the member, or provide a default in a protocol extension.',
      },
      {
        title: 'Expecting an extension-only method to be overridden',
        text: 'If behavior must be customizable per type, declare the method in the protocol body, not only in the extension. Otherwise calls through the protocol type always use the extension version.',
      },
      {
        title: 'Expecting `Comparable` to be synthesized for structs',
        text: 'Structs get synthesized `Equatable` and `Hashable`, but you must implement `<` yourself. Enums can have `Comparable` synthesized.',
      },
      {
        title: 'Hashing differently from equality',
        text: 'A custom `==` that ignores case paired with a synthesized hash that does not makes equal values land in different buckets, so a `Set` keeps “duplicates”. Hash the same normalized fields that `==` compares.',
      },
      {
        title: 'Returning different types as `some`',
        text: 'An opaque return type must be a single concrete type. If branches return different types, return `any Protocol` or unify the types.',
        wrong: fragment(
          'swift',
          'func pick(_ flat: Bool) -> some PriceRule {\n    if flat { return FlatOff(amount: 1) }\n    return PercentOff(percent: 1)\n}',
        ),
        right: fragment(
          'swift',
          'func pick(_ flat: Bool) -> any PriceRule {\n    if flat { return FlatOff(amount: 1) }\n    return PercentOff(percent: 1)\n}',
        ),
      },
    ],
    api: [
      {
        name: 'protocol',
        signature: 'protocol P { var x: Int { get set }; func f() }',
        summary: 'Declares requirements.',
      },
      {
        name: 'extension',
        signature: 'extension P { func f() { ... } }',
        summary: 'Default implementations and extra methods for conforming types.',
      },
      {
        name: 'Equatable / Hashable / Comparable',
        signature: 'struct S: Hashable { ... }',
        summary: 'Equality, hashing for sets and dictionary keys, ordering with `<`.',
      },
      {
        name: 'CustomStringConvertible',
        signature: 'var description: String',
        summary: 'Controls how `print` and interpolation show a value.',
      },
      {
        name: 'some / any',
        signature: 'func make() -> some P; let items: [any P]',
        summary: 'One hidden concrete type versus a box for any conforming type.',
      },
      {
        name: 'Protocol composition',
        signature: 'func f(_ x: some Named & Priced)',
        summary: 'Requires conformance to several protocols.',
      },
    ],
    patterns: [
      {
        title: 'Small protocols, composed',
        text: 'Protocol-oriented design favors several focused protocols (`Named`, `Priced`, `Persistable`) combined with `&` where needed, plus extensions that supply shared behavior, instead of deep class hierarchies.',
      },
      {
        title: 'Protocols as seams for testing',
        text: 'Depending on a protocol rather than a concrete service lets tests pass in a fake implementation, which is the basis of dependency injection in Swift.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Protocols',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/protocols/',
      ),
      doc(
        'The Swift Programming Language: Opaque and Boxed Protocol Types',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/opaquetypes/',
      ),
      doc(
        'The Swift Programming Language: Extensions',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/extensions/',
      ),
    ],
  },
  {
    skillId: 'swift-generics',
    version: 1,
    versions: 'Swift 6.4 (primary associated types need Swift 5.7 or later)',
    summary:
      'Writing functions and types that work for many types, with the constraints their bodies need, constrained extensions, associated types, and an understanding of which overload a generic call selects.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A generic function declares type parameters in angle brackets, `func firstMatch<T>(...)`, and uses them in its signature. At each call Swift infers the concrete type, so one implementation serves `Int`, `String` and your own types while keeping full type checking. The standard library is built this way: `Array<Element>`, `Dictionary<Key, Value>` and `Optional<Wrapped>` are generic types.',
      },
      {
        kind: 'paragraph',
        text: 'Inside the body, a type parameter can only do what its constraints allow. An unconstrained `T` cannot be compared, added or hashed, because some types cannot. The compiler checks the generic body once, for every possible `T`, not separately for each call site. When it reports that a type “does not conform” or that an operator “cannot be applied”, add the constraint the body needs.',
      },
      {
        kind: 'code',
        caption: 'Constraints make operations available.',
        code: swift(
          sw`func clamp<T: Comparable>(_ value: T, between low: T, and high: T) -> T {
    min(max(value, low), high)
}

func firstDuplicate<Element: Hashable>(in items: [Element]) -> Element? {
    var seen = Set<Element>()
    for item in items where !seen.insert(item).inserted {
        return item
    }
    return nil
}

print(clamp(15, between: 0, and: 10), clamp("m", between: "a", and: "f"), clamp(2.5, between: 1.0, and: 3.0))
print(firstDuplicate(in: ["x", "y", "x"]) ?? "none", firstDuplicate(in: [1, 2, 3]) ?? 0)`,
          '10 f 2.5\nx 0',
        ),
      },
    ],
    concepts: [
      {
        term: 'Constraint syntax',
        text: '`<T: Equatable>` and `<T>(...) where T: Equatable` mean the same thing; `where` reads better with several constraints or constraints on associated types (`where C.Element == Int`). `Hashable` implies `Equatable`, and `Comparable` implies `Equatable`.',
      },
      {
        term: 'Generic types',
        text: 'Structs, classes and enums can be generic: `struct Queue<Element>`. Their methods can use `Element`, and a method can introduce its own type parameter, such as `func map<U>(_ transform: (Element) -> U) -> Queue<U>`, to change the contained type.',
      },
      {
        term: 'Constrained extensions',
        text: '`extension Array where Element: Numeric { ... }` adds members only to arrays whose elements meet the constraint. A conditional conformance (`extension Pair: Equatable where T: Equatable {}`) makes a generic type conform only when its parameters do.',
      },
      {
        term: 'Associated types',
        text: 'Protocols use `associatedtype` instead of generic parameters. A conforming type fixes it, usually by inference from its method signatures. Generic code refers to it as `C.Item` and can constrain it. Primary associated types let you write `some Collection<Int>` or `any Sequence<String>`.',
      },
      {
        term: 'Overload resolution',
        text: 'When both a generic and a more specific overload exist, a call with a known concrete type picks the most specific one. Inside a generic function, the argument has type `T`, and the call is resolved once using only `T`’s constraints, so the specific overload is not chosen even if the caller passed an `Int`. Use protocol requirements when behavior must vary per type at run time.',
      },
    ],
    examples: [
      {
        title: 'A generic container with a constrained extension',
        goal: 'Keep the most recent values of any type, and sum them when they are numbers.',
        code: swift(
          sw`struct RecentValues<Element> {
    let capacity: Int
    private(set) var items: [Element] = []

    init(capacity: Int) {
        self.capacity = capacity
    }

    mutating func record(_ value: Element) {
        items.append(value)
        if items.count > capacity {
            items.removeFirst()
        }
    }

    func map<Output>(_ transform: (Element) -> Output) -> RecentValues<Output> {
        var result = RecentValues<Output>(capacity: capacity)
        for item in items {
            result.record(transform(item))
        }
        return result
    }
}

extension RecentValues where Element: Numeric {
    var total: Element { items.reduce(0, +) }
}

var latencies = RecentValues<Int>(capacity: 3)
for ms in [40, 55, 38, 61] {
    latencies.record(ms)
}
print(latencies.items, latencies.total)
let labels = latencies.map { "\($0)ms" }
print(labels.items)`,
          '[55, 38, 61] 154\n["55ms", "38ms", "61ms"]',
        ),
        steps: [
          '`RecentValues<Int>` fixes `Element` to `Int`; the oldest value is dropped after three.',
          '`map` introduces `Output`, so the result is a `RecentValues<String>`.',
          '`total` exists only where `Element: Numeric`; `labels.total` would not compile.',
        ],
      },
      {
        title: 'Associated types and `where` clauses',
        goal: 'Write a protocol for inventories and a function that only accepts integer stock.',
        code: swift(
          sw`protocol Inventory {
    associatedtype Item
    var stock: [Item] { get }
    mutating func receive(_ item: Item)
}

struct Pantry: Inventory {
    var stock: [String] = []
    mutating func receive(_ item: String) { stock.append(item) }
}

struct PalletCounts: Inventory {
    var stock: [Int] = []
    mutating func receive(_ item: Int) { stock.append(item) }
}

func totalUnits<I: Inventory>(in inventory: I) -> Int where I.Item == Int {
    inventory.stock.reduce(0, +)
}

func sumAll(_ values: some Collection<Int>) -> Int {
    values.reduce(0, +)
}

var pantry = Pantry()
pantry.receive("rice")
var pallets = PalletCounts()
pallets.receive(12)
pallets.receive(30)
print(pantry.stock, totalUnits(in: pallets))
print(sumAll([1, 2, 3]), sumAll(1...4), sumAll(Set([5])))`,
          '["rice"] 42\n6 10 5',
        ),
        steps: [
          'Neither type writes `typealias Item`; it is inferred from `receive`.',
          '`where I.Item == Int` lets the body add the items; `totalUnits(in: pantry)` would be a compile error.',
          '`some Collection<Int>` uses the primary associated type, accepting arrays, ranges and sets of `Int`.',
        ],
      },
      {
        title: 'Which overload runs',
        goal: 'See how generic context affects overload selection.',
        code: swift(
          sw`func label<T>(_ value: T) -> String { "value" }
func label<T: Numeric>(_ value: T) -> String { "number" }

func forward<T>(_ value: T) -> String {
    label(value)
}

print(label(3.5), label("text"), forward(3.5))`,
          'number value value',
        ),
        steps: [
          'At the direct call `label(3.5)`, the argument is known to be `Numeric`, so the more constrained overload wins.',
          '`"text"` is not `Numeric`, so only the unconstrained overload applies.',
          'Inside `forward`, `T` has no `Numeric` constraint, so the call was resolved to the unconstrained overload once, for all callers.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using operators on an unconstrained type parameter',
        text: '`func contains<T>(_ xs: [T], _ x: T) -> Bool { ... == ... }` fails because not every `T` is `Equatable`. Add the constraint (`T: Equatable`), even if every current caller passes an `Int`.',
        wrong: fragment('swift', 'func largest<T>(_ xs: [T]) -> T? { xs.max() }'),
        right: fragment('swift', 'func largest<T: Comparable>(_ xs: [T]) -> T? { xs.max() }'),
      },
      {
        title: 'Expecting generic code to pick a specialized overload',
        text: 'Overloads are chosen at compile time from what the compiler knows. Inside generic code that is only the constraints, so a more specific free function is never called through `T`. Make the behavior a protocol requirement instead.',
      },
      {
        title: 'Writing generic parameters on a protocol',
        text: 'Protocols do not take `<T>` like types do. Declare an `associatedtype`; primary associated types (`protocol Inventory<Item>`) then allow the angle-bracket form at use sites.',
      },
      {
        title: 'Two `some` parameters assumed to be the same type',
        text: 'In `func same(_ a: some Equatable, _ b: some Equatable)`, each `some` is its own type parameter, so `a == b` does not compile. Use one named parameter: `func same<T: Equatable>(_ a: T, _ b: T)`.',
      },
    ],
    api: [
      {
        name: 'Generic function',
        signature: 'func f<T: Comparable>(_ x: T) -> T',
        summary: 'Type parameters with constraints.',
      },
      {
        name: 'where clause',
        signature: 'where C.Element == Int, T: Hashable',
        summary: 'Constraints on type parameters and associated types.',
      },
      {
        name: 'Constrained extension',
        signature: 'extension Array where Element: Numeric { ... }',
        summary: 'Members only for matching element types.',
      },
      {
        name: 'associatedtype',
        signature: 'protocol P { associatedtype Item }',
        summary: 'A placeholder type that each conforming type fixes.',
      },
      {
        name: 'Primary associated type',
        signature: 'some Collection<Int>',
        summary: 'Constrains the element type in `some` and `any` types.',
      },
    ],
    patterns: [
      {
        title: 'Generic utilities over protocols',
        text: 'Helpers such as caches, paginators and result wrappers are written once as generic types, with constraints like `Key: Hashable` stating exactly what they need.',
      },
      {
        title: 'Prefer `some` for simple parameters',
        text: 'When a type parameter appears only once, `func log(_ value: some CustomStringConvertible)` is shorter and equivalent to a named generic parameter.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Generics',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/generics/',
      ),
      doc(
        'The Swift Programming Language: Opaque and Boxed Protocol Types',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/opaquetypes/',
      ),
    ],
  },
  {
    skillId: 'swift-error-handling',
    version: 1,
    versions: 'Swift 6.4 (typed throws need Swift 6.0 or later)',
    summary:
      'Reporting failures with thrown errors, handling them with `do`/`catch`, choosing between `try`, `try?` and `try!`, and using typed throws, `Result` and `defer`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A function that can fail in a way the caller should handle is marked `throws`. Inside, `throw` stops the function and sends an error value to the caller. Any type conforming to the `Error` protocol can be thrown; an enum with a case per failure (optionally with associated values) is the usual choice, and a struct works when every error carries the same details.',
      },
      {
        kind: 'paragraph',
        text: 'Every call to a throwing function is marked with `try`, so readers can see each point where control may leave. The error must then be handled with `do`/`catch`, or the calling function must itself be `throws` and let it propagate. When a statement in a `do` block throws, the rest of the block is skipped and the first matching `catch` runs.',
      },
      {
        kind: 'code',
        caption: 'Throwing, propagating and catching specific cases.',
        code: swift(
          sw`enum UploadError: Error {
    case empty
    case tooLarge(bytes: Int)
    case unsupported(type: String)
}

func validate(name: String, bytes: Int) throws -> String {
    guard bytes > 0 else { throw UploadError.empty }
    guard bytes <= 5_000 else { throw UploadError.tooLarge(bytes: bytes) }
    guard name.hasSuffix(".png") || name.hasSuffix(".jpg") else {
        throw UploadError.unsupported(type: String(name.split(separator: ".").last ?? ""))
    }
    return "accepted \(name)"
}

let uploads = [("cat.png", 1200), ("notes.pdf", 300), ("huge.jpg", 9000), ("blank.png", 0)]
for (name, size) in uploads {
    do {
        let message = try validate(name: name, bytes: size)
        print(message)
    } catch UploadError.tooLarge(let bytes) where bytes > 8_000 {
        print("far too large: \(bytes)")
    } catch let error as UploadError {
        print("rejected: \(error)")
    } catch {
        print("unexpected: \(error)")
    }
}`,
          'accepted cat.png\nrejected: unsupported(type: "pdf")\nfar too large: 9000\nrejected: empty',
        ),
      },
      {
        kind: 'paragraph',
        text: '`catch` clauses are tried in order: a pattern with a `where` condition, a type cast with `let error as UploadError`, and finally a bare `catch`, which binds the error implicitly as `error`. Because `validate` may throw any error, the last clause is required to make the handling complete.',
      },
    ],
    concepts: [
      {
        term: '`try?` and `try!`',
        text: '`try?` turns the result into an Optional: the value on success, `nil` on any error, and the error itself is lost. If the expression is already Optional, `try?` does not add a second level. `try!` asserts that no error will occur and stops the program if one does; keep it for cases that truly cannot fail, such as parsing a hard-coded constant.',
      },
      {
        term: 'Typed throws',
        text: '`func parse(_ s: String) throws(ParseFailure) -> Int` declares exactly which error type can escape. Inside a `catch`, `error` then has that concrete type, so a `switch` over it can be exhaustive without `default`, and `throw .badDigit` can use the short case syntax. Throwing any other type is a compile error. Plain `throws` means `throws(any Error)`.',
      },
      {
        term: '`Result`',
        text: '`Result<Success, Failure>` stores either outcome as a value, which is useful when the result must be kept or passed around. `Result { try work() }` captures a throwing call, `get()` returns the value or rethrows the error, and `map` transforms only the success value.',
      },
      {
        term: '`defer`',
        text: 'A `defer` block runs when the current scope exits, however it exits: normal end, `return`, `break` or a thrown error. Multiple `defer` blocks run in reverse order. The return value is computed before deferred code runs. `defer` belongs to the enclosing scope, so a `defer` inside a loop body runs at the end of each iteration.',
      },
      {
        term: 'Rethrowing',
        text: 'A `catch` block can log and then `throw error` again, so the caller still sees the original error. A function that only throws when a closure argument throws is declared `rethrows`, like `map`.',
      },
    ],
    examples: [
      {
        title: 'Optional results and `Result` values',
        goal: 'Parse port numbers, falling back to defaults or keeping each outcome.',
        code: swift(
          sw`enum PortError: Error {
    case invalid(String)
}

func parsePort(_ text: String) throws -> Int {
    guard let number = Int(text), (1...65_535).contains(number) else {
        throw PortError.invalid(text)
    }
    return number
}

let attempts = ["8080", "http", "70000"].map { try? parsePort($0) }
print(attempts)
let port = (try? parsePort("x")) ?? 80
print(port)

let outcomes = ["443", "0"].map { text in Result { try parsePort(text) } }
for outcome in outcomes {
    switch outcome {
    case .success(let value): print("ok \(value)")
    case .failure(let error): print("failed \(error)")
    }
}
do {
    let doubled = outcomes[0].map { $0 * 2 }
    print(try doubled.get())
    _ = try outcomes[1].get()
} catch {
    print("rethrown: \(error)")
}`,
          '[Optional(8080), nil, nil]\n80\nok 443\nfailed invalid("0")\n886\nrethrown: invalid("0")',
        ),
        steps: [
          '`try?` maps each failure to `nil`, so the array has type `[Int?]`.',
          'Parentheses around `try?` make `??` apply to the Optional result.',
          '`Result { ... }` stores either the value or the error for each input.',
          '`map` doubles only the success; `get()` on the failure rethrows the stored error into the `catch`.',
        ],
      },
      {
        title: 'Typed throws and exhaustive handling',
        goal: 'Convert temperatures and handle each failure case explicitly.',
        code: swift(
          sw`enum TemperatureError: Error {
    case notANumber(String)
    case belowAbsoluteZero(Int)
}

func kelvin(fromCelsius text: String) throws(TemperatureError) -> Int {
    guard let celsius = Int(text) else { throw .notANumber(text) }
    guard celsius >= -273 else { throw .belowAbsoluteZero(celsius) }
    return celsius + 273
}

for input in ["25", "-300", "warm"] {
    do {
        print(try kelvin(fromCelsius: input))
    } catch {
        switch error {
        case .notANumber(let text): print("not a number: \(text)")
        case .belowAbsoluteZero(let value): print("impossible: \(value)")
        }
    }
}`,
          '298\nimpossible: -300\nnot a number: warm',
        ),
        steps: [
          '`throws(TemperatureError)` lets the body throw `.notANumber(text)` without the type name.',
          'In the `catch`, `error` is a `TemperatureError`, not `any Error`.',
          'The `switch` covers both cases, so no `default` is needed; adding a case would produce a compile error here.',
        ],
      },
      {
        title: 'Cleanup with `defer`',
        goal: 'Make sure cleanup runs whether an import succeeds or fails.',
        code: swift(
          sw`enum ImportError: Error {
    case blankRow(Int)
}

func importRows(_ rows: [String]) throws -> Int {
    print("open")
    defer { print("close") }
    var imported = 0
    defer { print("imported \(imported)") }
    for (index, row) in rows.enumerated() {
        guard !row.isEmpty else { throw ImportError.blankRow(index) }
        imported += 1
    }
    return imported
}

do {
    let count = try importRows(["a", "b"])
    print("result \(count)")
    _ = try importRows(["a", "", "c"])
    print("not reached")
} catch {
    print("failed: \(error)")
}`,
          'open\nimported 2\nclose\nresult 2\nopen\nimported 1\nclose\nfailed: blankRow(1)',
        ),
        steps: [
          'Both `defer` blocks run on every exit, the later one first.',
          'The deferred `print` reads `imported` when it runs, so it shows the final count.',
          'On the second call the error is thrown at index 1; the deferred blocks still run before the caller’s `catch`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling a throwing function without handling it',
        text: 'A missing `try` is a compile error, and so is `try` in a function that neither throws nor catches (“errors thrown from here are not handled”). Wrap the call in `do`/`catch`, mark the function `throws`, or use `try?` if the reason does not matter.',
      },
      {
        title: 'Using `try!` on external data',
        text: 'Files, user input and network responses fail in normal operation. `try!` turns each failure into a crash. Handle the error and report or skip the bad item.',
        wrong: fragment('swift', 'let config = try! loadConfig(at: path)'),
        right: fragment(
          'swift',
          'do {\n    let config = try loadConfig(at: path)\n    apply(config)\n} catch {\n    report(error)\n}',
        ),
      },
      {
        title: 'Hiding the reason with `try?`',
        text: '`try?` is convenient, but every error becomes the same `nil`. When users or logs need to know what went wrong, catch the error instead.',
      },
      {
        title: 'Putting a general `catch` first',
        text: 'The first matching clause wins. A `catch let error as UploadError` above a specific `catch UploadError.empty` makes the specific one unreachable. Order clauses from specific to general.',
      },
      {
        title: 'Switching over `any Error` exhaustively',
        text: 'With untyped `throws`, the caught `error` is `any Error`, so `case .empty` cannot be resolved and a switch cannot be complete. Cast with `catch let e as MyError`, or declare typed throws.',
      },
    ],
    api: [
      {
        name: 'throws / throw',
        signature: 'func load() throws -> Data',
        summary: 'Declare and raise an error.',
      },
      {
        name: 'do / catch',
        signature: 'do { try f() } catch Pattern { } catch { }',
        summary: 'Handle errors with patterns, casts and a catch-all.',
      },
      {
        name: 'try? / try!',
        signature: 'let x = try? f()',
        summary: 'Convert an error to `nil`, or crash on an error.',
      },
      {
        name: 'throws(E)',
        signature: 'func f() throws(MyError)',
        summary: 'Typed throws: callers see the concrete error type.',
      },
      {
        name: 'Result',
        signature: 'Result { try f() }.get()',
        summary: 'Store success or failure as a value.',
      },
      {
        name: 'defer',
        signature: 'defer { file.close() }',
        summary: 'Run cleanup when the scope exits.',
      },
    ],
    patterns: [
      {
        title: 'Errors that explain themselves',
        text: 'Give error enums associated values with the details a caller needs (the line number, the invalid value) and conform them to `CustomStringConvertible` or `LocalizedError` for messages shown to users.',
      },
      {
        title: 'Throw at the boundary, decide at the top',
        text: 'Low-level code throws specific errors; the layer that talks to the user or the network catches them and decides whether to retry, show a message or log. Code in between simply propagates with `try`.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Error Handling',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/errorhandling/',
      ),
      doc(
        'Swift standard library: Result',
        'https://developer.apple.com/documentation/swift/result',
      ),
      doc(
        'The Swift Programming Language: Statements (defer)',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/statements/',
      ),
    ],
  },
  {
    skillId: 'swift-memory',
    version: 1,
    versions: 'Swift 6.4 (ARC rules unchanged since Swift 5)',
    summary:
      'How automatic reference counting decides when class instances are freed, and how to find and break retain cycles with `weak`, `unowned` and closure capture lists.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Swift manages class instances with automatic reference counting (ARC). Every strong reference to an object (a variable, a property, an array element, a closure capture) adds one to its count. When the last strong reference goes away, the count reaches zero, the object’s `deinit` runs and its memory is freed immediately, not at some later collection pass. Structs and enums are values and are not reference counted in this way.',
      },
      {
        kind: 'code',
        caption: 'An object lives exactly as long as something refers to it.',
        code: swift(
          sw`final class Session {
    let user: String
    init(user: String) {
        self.user = user
        print("open \(user)")
    }
    deinit { print("close \(user)") }
}

var primary: Session? = Session(user: "dana")
var alias = primary
primary = nil
print("still referenced: \(alias?.user ?? "-")")
alias = nil
print("both cleared")

var current: Session? = Session(user: "eli")
current = Session(user: "fay")
current = nil`,
          'open dana\nstill referenced: dana\nclose dana\nboth cleared\nopen eli\nopen fay\nclose eli\nclose fay',
        ),
      },
      {
        kind: 'paragraph',
        text: 'ARC has no cycle detector. If two objects hold strong references to each other, or an object stores a closure that strongly captures the object, their counts never reach zero even when nothing else uses them: a memory leak, and `deinit` never runs.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A cycle needs a back-reference: a child pointing at its parent, a delegate pointing at its owner, or a stored closure capturing its owner. Make that back-reference non-owning and keep ownership flowing in one direction.',
      },
    ],
    concepts: [
      {
        term: '`weak` references',
        text: 'A `weak` reference does not keep its object alive and is set to `nil` automatically when the object is freed. It must therefore be an Optional `var` of a class type. An object referenced only weakly is freed right away, so assigning a newly created object to a weak property leaves it `nil` almost immediately.',
      },
      {
        term: '`unowned` references',
        text: 'An `unowned` reference also does not keep its object alive, but it is non-optional and can be a `let`. It promises that the object outlives the reference. If that promise is broken, accessing it stops the program with a deterministic error rather than reading freed memory. Use it for a reference to an owner that always lives longer, otherwise use `weak`.',
      },
      {
        term: 'Closures and `self`',
        text: 'A closure that uses `self` holds a strong reference to it. If the object stores that closure (in a property, or in something it owns), there is a cycle. `[weak self]` in the capture list breaks it; inside, `guard let self else { return }` gets a strong reference for the duration of one call. `[unowned self]` is acceptable only if the closure can never run after the object is gone.',
      },
      {
        term: 'Non-escaping closures cannot leak',
        text: 'A closure passed to `map`, `filter` or `sorted` runs and is released before the call returns. Capturing `self` there cannot form a lasting cycle, so `[weak self]` is unnecessary noise.',
      },
    ],
    examples: [
      {
        title: 'Breaking a parent–child cycle with `weak`',
        goal: 'Let members refer to their team without keeping the team alive.',
        code: swift(
          sw`final class Team {
    let name: String
    var members: [Member] = []
    init(name: String) { self.name = name }
    deinit { print("team \(name) freed") }
}

final class Member {
    let name: String
    weak var team: Team?
    init(name: String) { self.name = name }
    deinit { print("member \(name) freed") }
}

var core: Team? = Team(name: "core")
var ivy: Member? = Member(name: "ivy")
if let core, let ivy {
    core.members.append(ivy)
    ivy.team = core
}
print(ivy?.team?.name ?? "none")
core = nil
print(ivy?.team?.name ?? "none")
ivy = nil`,
          'core\nteam core freed\nnone\nmember ivy freed',
        ),
        steps: [
          'The team owns its members strongly through the array; the member’s back-reference is `weak`.',
          'Clearing `core` removes the only strong reference to the team, so it is freed at once.',
          'The weak `team` property became `nil` automatically.',
          'The member survives until its own last strong reference, `ivy`, is cleared.',
        ],
      },
      {
        title: 'A stored closure with `[weak self]`',
        goal: 'Keep a callback that uses its owner without leaking the owner.',
        code: swift(
          sw`final class Poller {
    let id: Int
    var ticks = 0
    var onTick: (() -> Void)?

    init(id: Int) { self.id = id }

    func start() {
        onTick = { [weak self] in
            guard let self else { return }
            self.ticks += 1
            print("poller \(self.id) tick \(self.ticks)")
        }
    }

    deinit { print("poller \(id) stopped") }
}

var poller: Poller? = Poller(id: 7)
poller?.start()
poller?.onTick?()
let savedCallback = poller?.onTick
poller = nil
savedCallback?()
print("end")`,
          'poller 7 tick 1\npoller 7 stopped\nend',
        ),
        steps: [
          'The poller stores the closure; with a strong capture the closure would keep the poller alive forever.',
          'With `[weak self]`, clearing `poller` frees the object even though a copy of the closure still exists.',
          'Calling the saved closure afterwards finds `self` is `nil` and returns without doing anything.',
        ],
      },
      {
        title: '`unowned` for a reference to a longer-lived owner',
        goal: 'Let pages refer to their document, which always outlives them.',
        code: swift(
          sw`final class Document {
    let title: String
    var pages: [Page] = []
    init(title: String) { self.title = title }
    func addPage() {
        pages.append(Page(number: pages.count + 1, document: self))
    }
    deinit { print("document \(title) freed") }
}

final class Page {
    let number: Int
    unowned let document: Document
    init(number: Int, document: Document) {
        self.number = number
        self.document = document
    }
    var header: String { "\(document.title) p.\(number)" }
}

var report: Document? = Document(title: "Q3")
report?.addPage()
report?.addPage()
print(report?.pages.last?.header ?? "")
report = nil`,
          'Q3 p.2\ndocument Q3 freed',
        ),
        steps: [
          'Pages are created by and stored in their document, so the document always lives at least as long as its pages.',
          'Because the reference is `unowned`, it can be a non-optional `let`, and no unwrapping is needed in `header`.',
          'Clearing `report` frees the document, and with it the array that owned the pages.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Two strong references pointing at each other',
        text: 'Here each object keeps the other alive, so clearing both variables frees nothing and neither `deinit` runs. Make one side `weak` (or `unowned`).',
        wrong: swift(
          sw`final class Owner {
    var pet: Pet?
    deinit { print("owner freed") }
}
final class Pet {
    var owner: Owner?
    deinit { print("pet freed") }
}
var owner: Owner? = Owner()
var pet: Pet? = Pet()
owner?.pet = pet
pet?.owner = owner
owner = nil
pet = nil
print("done")`,
          'done',
        ),
        right: fragment('swift', 'final class Pet {\n    weak var owner: Owner?\n}'),
      },
      {
        title: 'Declaring `weak` as non-optional or `let`',
        text: 'A weak reference must be able to become `nil`, so the compiler requires `weak var name: Type?`. `weak` also does not apply to structs or enums.',
      },
      {
        title: 'Using `unowned` when the object may already be gone',
        text: 'If a closure or object with an `unowned` reference can outlive its target, the next access traps. When lifetimes are not guaranteed, use `weak` and handle `nil`.',
      },
      {
        title: 'Strongly capturing `self` in a stored closure',
        text: 'Callbacks stored in properties, timers or observers that use `self` form a cycle with the object. Capture `[weak self]`.',
      },
      {
        title: 'Adding `[weak self]` everywhere',
        text: 'In non-escaping closures such as `map` or `forEach`, weak capture adds optional handling without preventing any leak. Reserve it for closures that are stored or run later.',
      },
    ],
    api: [
      {
        name: 'deinit',
        signature: 'deinit { ... }',
        summary: 'Runs when a class instance’s reference count reaches zero.',
      },
      {
        name: 'weak',
        signature: 'weak var delegate: Delegate?',
        summary: 'Non-owning; becomes `nil` when the object is freed.',
      },
      {
        name: 'unowned',
        signature: 'unowned let owner: Owner',
        summary: 'Non-owning and non-optional; traps if used after the object is freed.',
      },
      {
        name: 'Capture list',
        signature: '{ [weak self] in guard let self else { return } ... }',
        summary: 'Controls how a closure captures values and references.',
      },
    ],
    patterns: [
      {
        title: 'Delegates are weak',
        text: 'An object that reports events to a delegate stores it as `weak var delegate`, usually with a class-constrained protocol (`protocol Delegate: AnyObject`) so that `weak` is allowed.',
      },
      {
        title: 'Verify with `deinit`',
        text: 'A temporary `print` in `deinit`, or a debugger’s memory graph, quickly shows whether an object is freed when you expect. A missing message after closing a screen or finishing a job usually means a cycle.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Automatic Reference Counting',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/automaticreferencecounting/',
      ),
      doc(
        'The Swift Programming Language: Deinitialization',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/deinitialization/',
      ),
    ],
  },
  {
    skillId: 'swift-concurrency',
    version: 1,
    versions: 'Swift 6.4 in the Swift 6 language mode (complete data-race checking)',
    summary:
      'Writing asynchronous code with `async`/`await`, running work concurrently with `async let` and task groups, cancelling tasks, and protecting shared state with actors and `Sendable` types.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An `async` function can suspend while it waits, for example for a network response or a timer, without blocking its thread; other work runs on the thread in the meantime. Every call to an `async` function is marked with `await`, which marks a possible suspension point. A throwing async function is called with `try await`.',
      },
      {
        kind: 'paragraph',
        text: 'Awaiting is not the same as running concurrently. Consecutive `await` lines run one after another, and calling an `async` function does not start a new task: it runs as part of the caller’s task. Concurrency comes from `async let`, task groups and new `Task`s.',
      },
      {
        kind: 'code',
        caption: 'Sequential awaits versus child tasks started with `async let`.',
        code: swift(
          sw`func fetchPrice(of item: String) async -> Int {
    try? await Task.sleep(for: .milliseconds(20))
    return item.count * 100
}

func sequentialQuote() async -> Int {
    let lamp = await fetchPrice(of: "lamp")
    let shelf = await fetchPrice(of: "bookshelf")
    return lamp + shelf
}

func concurrentQuote() async -> Int {
    async let lamp = fetchPrice(of: "lamp")
    async let shelf = fetchPrice(of: "bookshelf")
    return await lamp + shelf
}

let first = await sequentialQuote()
let second = await concurrentQuote()
print(first, second)`,
          '1300 1300',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Both versions compute the same total, but in `concurrentQuote` both child tasks start immediately and the function waits for both together, so the waits overlap. Synchronous code cannot use `await`; it starts asynchronous work with `Task { ... }`, whose `value` can be awaited later.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Child tasks finish in whatever order the scheduler allows. Never depend on that order for output or results: sort, or keep each result together with its input index.',
      },
    ],
    concepts: [
      {
        term: 'Structured concurrency',
        text: '`async let` and task groups create child tasks that cannot outlive their scope: the parent waits for all of them before returning, errors propagate to the parent, and cancelling the parent cancels the children. In a throwing group, the first error that the parent receives cancels the remaining children and is rethrown.',
      },
      {
        term: 'Cancellation is cooperative',
        text: '`task.cancel()` only sets a flag. Code notices it by checking `Task.isCancelled`, calling `try Task.checkCancellation()` (which throws `CancellationError`), or awaiting APIs such as `Task.sleep` that throw when cancelled. Code that ignores the flag keeps running to the end.',
      },
      {
        term: 'Actors',
        text: 'An actor is a reference type that protects its mutable state by running one piece of its code at a time. From outside, reading its properties and calling its methods requires `await`; inside, its own state is used synchronously. Outside code cannot assign an actor’s properties directly, even with `await`; it calls a method that makes the change.',
      },
      {
        term: 'Reentrancy',
        text: 'Each synchronous stretch of actor code runs exclusively, but an `await` inside an actor method lets other calls run on the actor before the method resumes. State checked before an `await` may have changed after it. Re-check after suspending, or record the pending work before awaiting.',
      },
      {
        term: '`Sendable` and data-race safety',
        text: 'In the Swift 6 language mode, the compiler rejects code that could let two concurrent contexts touch the same mutable state. Values crossing between tasks and actors must be `Sendable`: value types of `Sendable` parts, actors, and `final` classes with only immutable `Sendable` properties. Global and static mutable variables must be isolated (for example with `@MainActor`) or made immutable. A non-`Sendable` value may be handed to another isolation domain only if the sender never uses it again.',
      },
    ],
    examples: [
      {
        title: 'A task group with deterministic results',
        goal: 'Measure several words concurrently and return results in input order.',
        code: swift(
          sw`func measure(_ word: String) async -> Int {
    try? await Task.sleep(for: .milliseconds(word.count * 3))
    return word.count
}

func lengths(of words: [String]) async -> [Int] {
    await withTaskGroup(of: (Int, Int).self) { group in
        for (index, word) in words.enumerated() {
            group.addTask { (index, await measure(word)) }
        }
        var results = Array(repeating: 0, count: words.count)
        for await (index, length) in group {
            results[index] = length
        }
        return results
    }
}

print(await lengths(of: ["swift", "go", "kotlin", "c"]))`,
          '[5, 2, 6, 1]',
        ),
        steps: [
          'Each `addTask` starts a child task; shorter words finish first.',
          'Each child returns its index along with its result, so completion order does not matter.',
          'The group does not return until every child has finished, so the array is complete.',
        ],
      },
      {
        title: 'Protecting shared state with an actor',
        goal: 'Sell a limited number of tickets to many concurrent buyers without overselling.',
        code: swift(
          sw`actor TicketCounter {
    private var remaining: Int
    private(set) var buyers: [String] = []

    init(remaining: Int) {
        self.remaining = remaining
    }

    func buy(for name: String) -> Bool {
        guard remaining > 0 else { return false }
        remaining -= 1
        buyers.append(name)
        return true
    }
}

func runSale() async {
    let counter = TicketCounter(remaining: 3)
    let names = ["ana", "ben", "cy", "dee", "eve", "fin"]
    let sold = await withTaskGroup(of: Bool.self) { group in
        for name in names {
            group.addTask { await counter.buy(for: name) }
        }
        var count = 0
        for await success in group where success {
            count += 1
        }
        return count
    }
    let recorded = await counter.buyers.count
    print(sold, recorded)
}

await runSale()`,
          '3 3',
        ),
        steps: [
          'Six child tasks call `buy` concurrently, but the actor runs one call at a time.',
          'The check and the update in `buy` have no `await` between them, so no other call can interleave.',
          'Exactly three calls succeed. Which buyers win depends on scheduling, so the program prints counts, not names.',
        ],
      },
      {
        title: 'Cancelling work',
        goal: 'Stop a long-running task early and recognize the cancellation.',
        code: swift(
          sw`func processBatches(_ count: Int) async throws -> Int {
    var done = 0
    for _ in 0..<count {
        try Task.checkCancellation()
        try await Task.sleep(for: .milliseconds(50))
        done += 1
    }
    return done
}

let job = Task { try await processBatches(100) }
job.cancel()
do {
    let finished = try await job.value
    print("finished \(finished)")
} catch is CancellationError {
    print("stopped early")
}`,
          'stopped early',
        ),
        steps: [
          '`cancel()` marks the task as cancelled.',
          'Whether the task notices at `checkCancellation()` or inside `Task.sleep`, it throws `CancellationError`.',
          'Awaiting `value` rethrows that error, which the caller matches with `catch is CancellationError`.',
        ],
      },
      {
        title: 'Handling reentrancy in an actor cache',
        goal: 'Make concurrent requests for the same image share a single download.',
        code: swift(
          sw`actor ThumbnailCache {
    private var cache: [String: Int] = [:]
    private var pending: [String: Task<Int, Never>] = [:]
    private(set) var downloads = 0

    func size(of name: String) async -> Int {
        if let cached = cache[name] { return cached }
        if let running = pending[name] { return await running.value }
        downloads += 1
        let task = Task { await Self.download(name) }
        pending[name] = task
        let value = await task.value
        cache[name] = value
        pending[name] = nil
        return value
    }

    static func download(_ name: String) async -> Int {
        try? await Task.sleep(for: .milliseconds(20))
        return name.count * 10
    }
}

func loadTwice() async {
    let thumbnails = ThumbnailCache()
    async let a = thumbnails.size(of: "beach")
    async let b = thumbnails.size(of: "beach")
    let sizes = await [a, b]
    print(sizes, await thumbnails.downloads)
}

await loadTwice()`,
          '[50, 50] 1',
        ),
        steps: [
          'While the first call awaits the download, the actor is free to run the second call.',
          'Without `pending`, the second call would also miss the cache and start a second download.',
          'Recording the task before the first `await` lets the second call find it and await the same result.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `async` code from a synchronous function',
        text: 'A synchronous function cannot suspend, so `await` is not allowed in it (“async call in a function that does not support concurrency”). Make the function `async`, or start a `Task { ... }` where an async context is not available, such as an event handler.',
      },
      {
        title: 'Expecting sequential awaits to run in parallel',
        text: 'Two `let x = await ...` lines run one after the other. Use `async let` or a task group when the operations are independent.',
      },
      {
        title: 'Mutating actor state from outside',
        text: 'Assigning an actor’s property from outside is rejected even with `await`. Add a method that performs the change inside the actor.',
        wrong: fragment('swift', 'await counter.remaining -= 1'),
        right: fragment('swift', 'let ok = await counter.buy(for: name)'),
      },
      {
        title: 'Assuming state is unchanged after an `await` in an actor',
        text: 'Checking a cache, awaiting a download and then storing the result lets a second caller start the same download. Re-check after the `await`, or store an in-progress task as in the cache example.',
      },
      {
        title: 'Shared mutable globals and non-`Sendable` classes',
        text: 'Swift 6 reports a `static var` or global `var` as unsafe shared state, and a class with `var` properties that is marked `Sendable`. Prefer `let`, value types or actors; isolate UI state to `@MainActor`.',
        wrong: fragment('swift', 'enum Config {\n    static var retries = 3\n}'),
        right: fragment('swift', 'enum Config {\n    static let retries = 3\n}'),
      },
    ],
    api: [
      {
        name: 'async / await',
        signature: 'func load() async throws -> Data; try await load()',
        summary: 'Declare and call suspending functions.',
      },
      {
        name: 'async let',
        signature: 'async let a = f(); let x = await a',
        summary: 'Start a child task and await its result later.',
      },
      {
        name: 'withTaskGroup / withThrowingTaskGroup',
        signature: 'await withTaskGroup(of: T.self) { group in ... }',
        summary: 'A dynamic number of child tasks; iterate results with `for await`.',
      },
      {
        name: 'Task',
        signature: 'let t = Task { await work() }; await t.value',
        summary: 'Start a new top-level task; `cancel()` requests cancellation.',
      },
      {
        name: 'Task.isCancelled / Task.checkCancellation()',
        signature: 'try Task.checkCancellation()',
        summary: 'Observe cancellation in your own loops.',
      },
      {
        name: 'actor',
        signature: 'actor Store { var items: [Item] = [] }',
        summary: 'Reference type with isolated, serialized state.',
      },
      {
        name: 'Sendable / @MainActor',
        signature: 'struct Event: Sendable { ... }',
        summary: 'Safe to share across concurrency domains; main-actor isolation.',
      },
    ],
    patterns: [
      {
        title: 'Fan out, then gather',
        text: 'Server code and apps often start several independent requests with `async let` or a group, then combine the results. Because the scope waits for all children, there are no forgotten background tasks.',
      },
      {
        title: 'One owner for shared state',
        text: 'Put state that many tasks update (caches, counters, connection pools) inside an actor, and keep the data that flows between tasks as immutable `Sendable` values.',
      },
    ],
    docs: [
      doc(
        'The Swift Programming Language: Concurrency',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/concurrency/',
      ),
      doc(
        'Swift 6 Migration Guide: Data Race Safety',
        'https://www.swift.org/migration/documentation/swift-6-concurrency-migration-guide/dataracesafety/',
      ),
      doc('Swift standard library: Task', 'https://developer.apple.com/documentation/swift/task'),
    ],
  },
  {
    skillId: 'swift-testing-debugging',
    version: 1,
    versions:
      'Swift 6.4 (Swift Testing ships with the Swift 6 toolchain; XCTest is also available)',
    summary:
      'Designing logic that is easy to test, injecting dependencies through protocols, choosing between runtime checks and thrown errors, reading common compiler diagnostics, and writing tests with Swift Testing or XCTest.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A function whose output is determined entirely by its arguments, with no side effects, needs no setup to test. Business rules written as pure functions can be checked with a table of inputs and expected outputs. Code that reads the clock, the network, random numbers or a database directly is hard to test, because a test cannot control those inputs; pass them in as parameters or as protocol-typed dependencies instead.',
      },
      {
        kind: 'code',
        caption: 'A table of boundary cases for a pure function.',
        code: swift(
          sw`func lateFee(daysOverdue days: Int) -> Int {
    precondition(days >= 0, "days cannot be negative")
    switch days {
    case 0: return 0
    case 1...30: return 5
    default: return 5 + (days - 30)
    }
}

let cases: [(days: Int, expected: Int)] = [(0, 0), (1, 5), (30, 5), (31, 6), (45, 20)]
for (days, expected) in cases {
    let actual = lateFee(daysOverdue: days)
    print(days, actual == expected ? "ok" : "FAIL (got \(actual))")
}`,
          '0 ok\n1 ok\n30 ok\n31 ok\n45 ok',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Good test cases sit on and next to each boundary (0 and 1, 30 and 31 above), because that is where `>` versus `>=` mistakes hide. Adding many inputs from the middle of the same range adds little. Code coverage shows which lines ran, not whether their results were checked.',
      },
      {
        kind: 'paragraph',
        text: 'In a package, tests live in a test target and run with `swift test`, on macOS and Linux alike. Swift Testing uses the `@Test` macro and `#expect`; XCTest uses `XCTestCase` subclasses, methods whose names start with `test`, and `XCTAssert` functions.',
      },
      {
        kind: 'code',
        caption: 'The same checks in Swift Testing and in XCTest (in a test target).',
        code: fragment(
          'swift',
          `import Testing
@testable import Billing

@Test func noFeeOnTime() {
    #expect(lateFee(daysOverdue: 0) == 0)
}

@Test(arguments: [1, 30])
func flatFeeInFirstMonth(days: Int) {
    #expect(lateFee(daysOverdue: days) == 5)
}

@Test func parsesInvoiceLine() throws {
    let invoice = try #require(Invoice(line: "A-7;120"))
    #expect(invoice.total == 120)
}

// XCTest
import XCTest
final class LateFeeTests: XCTestCase {
    func testFeeGrowsAfterThirtyDays() {
        XCTAssertEqual(lateFee(daysOverdue: 31), 6)
    }
}`,
        ),
      },
    ],
    concepts: [
      {
        term: '`#expect` and `#require`',
        text: '`#expect(condition)` records a failure and lets the test continue, so one run reports every broken expectation. `try #require(...)` stops the test when it fails and also unwraps Optionals, which suits preconditions of the test such as “this value must parse”.',
      },
      {
        term: '`assert`, `precondition` and `fatalError`',
        text: '`assert` checks internal assumptions in debug builds only; optimized builds skip it. `precondition` checks a caller’s contract in debug and optimized builds alike (only `-Ounchecked` removes it). `fatalError` always stops the program and marks code that must be unreachable. None of them can be caught.',
      },
      {
        term: 'Programmer errors versus expected failures',
        text: 'Runtime checks are for bugs: a broken contract or an impossible state. Invalid user input, missing files and failed network calls are normal events; handle them with Optionals, thrown errors or defaults so the program can recover.',
      },
      {
        term: 'Reading diagnostics',
        text: 'Common compiler errors point at real logic gaps: “value of optional type must be unwrapped” (decide what `nil` means), “cannot assign to property: self is immutable” (add `mutating`), “missing return” (some path returns nothing), and “used before being initialized” (some path never assigns the constant or variable). Swift has no implicit zero for local variables, and it checks every path, not just the one a particular run takes.',
      },
      {
        term: 'Print debugging',
        text: '`print` takes `separator:` and `terminator:` arguments; `debugPrint` shows strings with quotes and escapes; conforming to `CustomStringConvertible` controls how your types appear. `dump(value)` prints a value’s nested structure.',
      },
    ],
    examples: [
      {
        title: 'Injecting the clock',
        goal: 'Make a rate limiter testable by passing time in through a protocol.',
        code: swift(
          sw`protocol TimeSource {
    var now: Int { get }
}

struct FixedTime: TimeSource {
    let now: Int
}

struct RateLimiter {
    let windowSeconds: Int
    let maxRequests: Int
    let time: any TimeSource

    func allows(previousRequests: [Int]) -> Bool {
        let recent = previousRequests.filter { time.now - $0 < windowSeconds }
        return recent.count < maxRequests
    }
}

let history = [100, 130, 150]
let limiter = RateLimiter(windowSeconds: 60, maxRequests: 3, time: FixedTime(now: 155))
let later = RateLimiter(windowSeconds: 60, maxRequests: 3, time: FixedTime(now: 175))
print(limiter.allows(previousRequests: history))
print(later.allows(previousRequests: history))`,
          'false\ntrue',
        ),
        steps: [
          'The limiter never reads the system clock; it asks the injected `TimeSource`.',
          'At time 155 all three requests are within the 60-second window, so a fourth is refused.',
          'At time 175 the request at 100 has expired, so a new one is allowed.',
          'Production code passes a real clock conforming to the same protocol.',
        ],
      },
      {
        title: 'A spy for side effects',
        goal: 'Check that a password reset sends exactly one message, and none for invalid input.',
        code: swift(
          sw`protocol MessageSender {
    func send(to address: String, text: String)
}

final class RecordingSender: MessageSender {
    private(set) var sent: [String] = []
    func send(to address: String, text: String) {
        sent.append(address)
    }
}

struct PasswordReset {
    let sender: any MessageSender
    func request(for email: String) -> Bool {
        guard email.contains("@") else { return false }
        sender.send(to: email, text: "Reset link")
        return true
    }
}

let spy = RecordingSender()
let reset = PasswordReset(sender: spy)
print(reset.request(for: "kai@example.com"), reset.request(for: "not-an-email"))
print(spy.sent)`,
          'true false\n["kai@example.com"]',
        ),
        steps: [
          '`PasswordReset` depends on the `MessageSender` protocol, not on a real mail service.',
          'The spy is a class, so the test and the reset share one recorded list.',
          'The test can assert both the return values and exactly which messages were sent.',
        ],
      },
      {
        title: 'Formatting debug output',
        goal: 'Control how values appear in logs.',
        code: swift(
          sw`struct Money: CustomStringConvertible {
    let cents: Int
    var description: String {
        let rest = cents % 100
        return "$\(cents / 100).\(rest < 10 ? "0" : "")\(rest)"
    }
}

print("step", 3, separator: "-", terminator: " | ")
print("next")
debugPrint("quoted")
print(["x", "y"])
print(Money(cents: 1205))`,
          'step-3 | next\n"quoted"\n["x", "y"]\n$12.05',
        ),
        steps: [
          '`separator:` replaces the space between items and `terminator:` replaces the newline.',
          '`debugPrint` shows the string literal form, and arrays always print their elements that way.',
          '`description` decides how `Money` appears in `print` and interpolation.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading the clock or network inside business logic',
        text: 'A function that calls the current time directly behaves differently depending on when the test runs, and some branches may never be exercised. Pass the time, or a time source, in.',
      },
      {
        title: 'Using `assert` to validate input',
        text: '`assert` disappears in release builds, and every runtime check stops the program instead of reporting a problem. Validate user and network data with `guard` and thrown errors.',
      },
      {
        title: 'Changing the type annotation to silence an Optional error',
        text: 'When `stock["pens"] + 1` fails because the lookup is optional, annotating the result as `Int?` does not help: the addition is the problem. Unwrap with `??`, `if let` or `guard let`.',
      },
      {
        title: 'Leaving a path without a value',
        text: '“Constant used before being initialized” and “missing return” mean some branch does not assign or return. Add the missing `else`, make the `switch` exhaustive, or give a variable an initial value.',
        wrong: fragment(
          'swift',
          'let rate: Int\nif premium { rate = 2 }\nprint(rate)   // error on the non-premium path',
        ),
        right: fragment(
          'swift',
          'let rate: Int\nif premium { rate = 2 } else { rate = 5 }\nprint(rate)',
        ),
      },
      {
        title: 'Stopping at the first failed check',
        text: 'Using `#require` (or an early `return`) for every check hides later failures. Use `#expect` for the things being verified and `#require` only for what the rest of the test depends on.',
      },
    ],
    api: [
      {
        name: '@Test / #expect / #require',
        signature: '@Test func f() throws { #expect(a == b) }',
        summary: 'Swift Testing: declare tests, check values, unwrap or stop.',
      },
      {
        name: 'XCTestCase / XCTAssertEqual',
        signature: 'func testSomething() { XCTAssertEqual(a, b) }',
        summary: 'XCTest: subclass-based tests with assertion functions.',
      },
      {
        name: 'assert / precondition / fatalError',
        signature: 'precondition(index >= 0, "negative index")',
        summary: 'Debug-only check, always-on check, unconditional stop.',
      },
      {
        name: 'print / debugPrint / dump',
        signature: 'print(a, b, separator: ", ", terminator: "")',
        summary: 'Console output for debugging.',
      },
      {
        name: 'swift test',
        signature: 'swift test --filter LateFee',
        summary: 'Builds and runs a package’s tests.',
      },
    ],
    patterns: [
      {
        title: 'Functional core, imperative shell',
        text: 'Keep decisions in pure functions and value types, and push side effects (network, storage, time) to a thin outer layer behind protocols. Most tests then need no mocks at all.',
      },
      {
        title: 'Parameterized tests for tables',
        text: '`@Test(arguments:)` runs one test function for each input, and each failure is reported with the argument that caused it, which fits boundary tables like the late-fee cases.',
      },
    ],
    docs: [
      doc('Swift Testing', 'https://developer.apple.com/documentation/testing'),
      doc('XCTest', 'https://developer.apple.com/documentation/xctest'),
      doc(
        'The Swift Programming Language: Assertions and Preconditions',
        'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/thebasics/',
      ),
    ],
  },
];
