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
];
