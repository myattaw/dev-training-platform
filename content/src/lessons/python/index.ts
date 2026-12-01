import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, python } from '../helpers';

export const pythonLessons: readonly LessonSource[] = [
  {
    skillId: 'py-types-operators',
    version: 1,
    versions: 'Python 3.14 (the behavior shown is the same in all of Python 3)',
    summary:
      'How Python names relate to typed objects, how its numeric operators and conversions behave, and where floats and precedence surprise people coming from other languages.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In Python a variable is a name bound to an object. The object has a type; the name does not. Assigning again simply binds the name to another object, possibly of another type, and `type(x)` tells you the type of whatever `x` refers to right now.',
      },
      {
        kind: 'list',
        items: [
          '`int`: whole numbers of any size; there is no overflow.',
          '`float`: 64-bit binary floating point, the same as `double` in Java or C#.',
          '`bool`: `True` and `False`, a subclass of `int` where `True == 1` and `False == 0`.',
          '`str`: immutable text. Python never converts between `str` and numbers on its own.',
        ],
      },
      {
        kind: 'code',
        caption: 'Splitting a duration with the division operators.',
        code: python(
          `total = 7385
hours, rest = divmod(total, 3600)
minutes, seconds = divmod(rest, 60)
print(hours, minutes, seconds)
print(total / 3600 > 2, type(total / 5).__name__)
print(-total // 3600, -total % 3600)`,
          '2 3 5\nTrue float\n-3 3415',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Python has three division-related operators. `/` is true division and always returns a `float`, even for `10 / 5`. `//` is floor division: it rounds toward negative infinity. `%` is the remainder that matches it, so the result always has the sign of the divisor and `a == (a // n) * n + a % n` holds.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Because `%` follows the divisor, `index % len(items)` is always a valid index for a non-empty list, even when `index` is negative. That makes wrap-around arithmetic (days of the week, circular buffers) simple.',
      },
    ],
    concepts: [
      {
        term: 'Mixed arithmetic',
        text: 'When an `int` meets a `float`, the result is a `float`: `3 * 1.5` is `4.5` and `2 * 2.0` is `4.0`. Floor division keeps that rule, so `9.0 // 2` is `4.0`, not `4`. `bool` takes part in arithmetic as `0` or `1`, which is why `sum(flags)` counts the `True` values.',
      },
      {
        term: 'Explicit conversion',
        text: '`int()`, `float()` and `str()` convert explicitly. `int(9.99)` truncates toward zero, while `int("9.99")` raises `ValueError` because the text is not an integer literal. `int()` and `float()` accept surrounding whitespace and underscores between digits, but not thousands separators such as `1,000`.',
      },
      {
        term: 'Comparisons',
        text: 'Comparisons chain: `0 <= x < 10` means `0 <= x and x < 10`, with `x` evaluated once. `==` between unrelated types returns `False` rather than raising (`"5" == 5` is `False`), and numbers compare by value across types (`5 == 5.0`). Ordering comparisons between unrelated types such as `"5" < 5` raise `TypeError`. Strings order by code point, so `"20" < "3"`.',
      },
      {
        term: 'Precedence',
        text: '`**` binds tighter than a unary minus on its left and groups right to left: `-3 ** 2` is `-9` and `2 ** 2 ** 3` is `256`. Comparisons bind tighter than `not`, which binds tighter than `and`, which binds tighter than `or`. Add parentheses whenever a reader might hesitate.',
      },
      {
        term: 'Float rounding',
        text: 'Most decimal fractions have no exact binary form, so `0.7 + 0.1` is not exactly `0.8`. `round()` rounds exact halves to the nearest even number (`round(0.5)` is `0`, `round(1.5)` is `2`), and a value such as `2.675` is stored slightly below the half, so `round(2.675, 2)` gives `2.67`. Use `math.isclose` to compare floats and `decimal.Decimal` for money.',
      },
      {
        term: 'Equal values are the same key',
        text: 'Dictionaries and sets use equality plus hashing. Because `1 == 1.0 == True` and all three hash alike, they count as one key: `{1: "a", True: "b"}` has a single entry. Falsy is not the same as equal, though: `0` and `""` are different keys.',
      },
      {
        term: 'Unpacking evaluates the right side first',
        text: 'In `a, b = b, a + b` the whole right-hand tuple is built from the old values before any name is rebound, which is what makes swaps and running sums work without a temporary variable. A starred target such as `first, *rest = items` collects the remainder into a list.',
      },
    ],
    syntax: [
      {
        title: 'Division, remainder and power',
        code: fragment(
          'python',
          `a / b        # true division, always float
a // b       # floor division (toward negative infinity)
a % b        # remainder, sign of b
divmod(a, b) # (a // b, a % b)
a ** b       # power, right-associative`,
        ),
      },
    ],
    examples: [
      {
        title: 'Converting form input',
        goal: 'Turn text from a form into numbers, and see which conversions fail.',
        code: python(
          `raw_quantity = "  12 "
raw_price = "4.50"
quantity = int(raw_quantity)
price = float(raw_price)
print(quantity * price)
print("Qty: " + str(quantity))
print(int(float("3.99")))
try:
    int("3.99")
except ValueError as error:
    print(type(error).__name__)`,
          '54.0\nQty: 12\n3\nValueError',
        ),
        steps: [
          '`int()` ignores the surrounding spaces, and multiplying an `int` by a `float` gives a `float`.',
          'Concatenating text and a number needs an explicit `str()`; `"Qty: " + quantity` would raise `TypeError`.',
          'Going through `float` first lets `int()` truncate a decimal value to `3`.',
          'Passing decimal text straight to `int()` raises `ValueError`: the type is right, the value is not a valid integer.',
        ],
      },
      {
        title: 'Reading an expression the way Python does',
        goal: 'Predict results that depend on precedence, chaining and cross-type comparison.',
        code: python(
          `x = 4
print(-x ** 2)
print(2 ** -1)
print(1 < x <= 4)
print(not x > 5)
print(x == 4.0, "4" == x)
print("20" < "3", 20 < 3)`,
          '-16\n0.5\nTrue\nTrue\nTrue False\nTrue False',
        ),
        steps: [
          '`-x ** 2` is `-(x ** 2)`, so the result is `-16`. Write `(-x) ** 2` to square a negative number.',
          'A negative exponent produces a `float`: `0.5`.',
          '`1 < x <= 4` is checked as two comparisons joined by `and`.',
          '`not` applies to the whole comparison `x > 5`.',
          '`4 == 4.0` compares numbers by value; a string never equals a number.',
          'Strings compare character by character: `"2"` sorts before `"3"`, so `"20" < "3"`.',
        ],
      },
      {
        title: 'Floats, rounding and `Decimal`',
        goal: 'See float error and banker’s rounding, and the tools that avoid surprises.',
        code: python(
          `import math
from decimal import Decimal

total = 0.7 + 0.1
print(total, total == 0.8)
print(math.isclose(total, 0.8))
print(round(0.5), round(1.5), round(2.675, 2))
print(Decimal("0.7") + Decimal("0.1"))
print(int(-2.5), -5 // 2, round(-2.5))`,
          '0.7999999999999999 False\nTrue\n0 2 2.67\n0.8\n-2 -3 -2',
        ),
        steps: [
          'The sum of two binary approximations is not the float closest to `0.8`, so `==` fails.',
          '`math.isclose` uses a relative tolerance and is the right comparison for computed floats.',
          '`round` sends exact halves to the even neighbor; `2.675` is really slightly less than the half, so it rounds down.',
          '`Decimal` built from strings stores decimal digits exactly.',
          'For negative numbers `int()` truncates (`-2`), `//` floors (`-3`) and `round` goes to the even neighbor (`-2`).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `/` to return an integer',
        text: 'In Python 3, `/` always returns a `float`, so `len(items) / 2` cannot be used as an index. Use `//` when you need a whole number, and remember that it floors rather than truncates for negative values.',
      },
      {
        title: 'Mixing text and numbers',
        text: 'Python never converts implicitly: `"Total: " + 5` raises `TypeError`, and `"3" * 2` is the string `"33"`, not `6`. Convert input with `int()` or `float()` as soon as you read it, and format output with f-strings.',
        wrong: fragment('python', 'print("Items: " + count + 1)'),
        right: fragment('python', 'print(f"Items: {count + 1}")'),
      },
      {
        title: 'Porting `%` from Java or C',
        text: 'In those languages the remainder takes the sign of the dividend, so `-1 % 7` is `-1`; in Python it is `6`. Code that adds a correction for negative remainders is unnecessary in Python, and code ported the other way breaks.',
      },
      {
        title: 'Comparing floats with `==`',
        text: 'Computed floats rarely land on the exact value you wrote as a literal. Use `math.isclose`, compare rounded values for display only, and keep money in `Decimal` or in integer cents.',
      },
      {
        title: 'Forgetting that `**` beats unary minus',
        text: '`-2 ** 2` is `-4`. The minus is applied after the power, so parenthesize negative bases: `(-2) ** 2`.',
      },
    ],
    api: [
      {
        name: 'divmod',
        signature: 'divmod(a, b)',
        summary: 'Returns the pair `(a // b, a % b)`.',
      },
      {
        name: 'round',
        signature: 'round(number, ndigits=None)',
        summary: 'Rounds to the nearest value; exact halves go to the even neighbor.',
      },
      {
        name: 'math.isclose',
        signature: 'math.isclose(a, b, *, rel_tol=1e-09, abs_tol=0.0)',
        summary: 'Compares floats with a tolerance.',
      },
      {
        name: 'decimal.Decimal',
        signature: 'Decimal("19.99")',
        summary: 'Exact decimal arithmetic; create it from strings, not floats.',
      },
      {
        name: 'int / float / str',
        signature: 'int(x), float(x), str(x)',
        summary:
          'Explicit conversions; `int()` truncates floats and raises `ValueError` for invalid text.',
      },
    ],
    patterns: [
      {
        title: 'Parse at the edge',
        text: 'Convert user input, environment variables and CSV cells to proper numbers right where they enter the program, and handle `ValueError` there. The rest of the code can then rely on real `int` and `Decimal` values.',
      },
      {
        title: 'Wrap-around with `%`',
        text: 'Calendars, rotating schedules and ring buffers use `(position + step) % size`. In Python this stays in range for negative steps too, so moving backward needs no special case.',
      },
    ],
    docs: [
      doc(
        'Python: Numeric Types',
        'https://docs.python.org/3/library/stdtypes.html#numeric-types-int-float-complex',
      ),
      doc(
        'Python: Operator precedence',
        'https://docs.python.org/3/reference/expressions.html#operator-precedence',
      ),
      doc(
        'Python tutorial: Floating-Point Arithmetic',
        'https://docs.python.org/3/tutorial/floatingpoint.html',
      ),
      doc('Python: decimal', 'https://docs.python.org/3/library/decimal.html'),
    ],
  },
  {
    skillId: 'py-conditionals-truthiness',
    version: 1,
    versions: 'Python 3.14 (`match` needs Python 3.10 or later)',
    summary:
      'How Python decides which branch runs: `if`/`elif` order, truthiness, the values that `and` and `or` return, `match` patterns, and the difference between `is` and `==`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An `if` statement does not need a `bool`. Python asks any object whether it is true, and most objects answer `True`. The exceptions, called falsy values, are worth memorizing:',
      },
      {
        kind: 'list',
        items: [
          '`None` and `False`.',
          'Zero of any numeric type: `0`, `0.0`, `0j`.',
          'Empty containers and strings: `""`, `[]`, `()`, `{}`, `set()`, `range(0)`.',
          'Objects whose `__bool__` returns `False` or whose `__len__` returns `0`.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Everything else is truthy, including the strings `"0"`, `"False"` and `" "`, and a list that contains only falsy items such as `[0]`.',
      },
      {
        kind: 'code',
        caption: 'Only the first true branch of an `if`/`elif` chain runs.',
        code: python(
          `def shipping(total):
    if total >= 100:
        return "free"
    elif total >= 50:
        return "reduced"
    else:
        return "standard"

for amount in [120, 75, 20]:
    print(amount, shipping(amount))`,
          '120 free\n75 reduced\n20 standard',
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Order threshold checks from the most restrictive to the least. If `total >= 50` came first, an order of 120 would stop there and never reach the `free` branch.',
      },
    ],
    concepts: [
      {
        term: 'Conditional expression',
        text: 'Python’s inline choice reads `value_if_true if condition else value_if_false`, with the condition in the middle. There is no `?:` operator. Use it for simple values; a multi-line `if` is clearer for anything with side effects.',
      },
      {
        term: '`and` and `or` return operands',
        text: '`or` returns the first truthy operand, or the last operand if none is truthy. `and` returns the first falsy operand, or the last operand if all are truthy. So `"" or "anonymous"` is `"anonymous"`, `[] or 0` is `0`, and `5 and "ok"` is `"ok"`. `not` always returns a real `bool`.',
      },
      {
        term: 'Short-circuiting',
        text: 'Evaluation stops as soon as the result is known: in `a and b`, `b` is not evaluated when `a` is falsy; in `a or b`, `b` is skipped when `a` is truthy. `any()` and `all()` also stop early. For an empty iterable `all()` is `True` and `any()` is `False`, so validating an empty list with `all` passes.',
        code: python(
          `def probe(label, value):
    print("probe", label)
    return value

result = probe("a", []) and probe("b", True)
print(result)
print(all([]), any([]))
print(any(probe(n, n > 2) for n in [1, 3, 5]))`,
          'probe a\n[]\nTrue False\nprobe 1\nprobe 3\nTrue',
        ),
      },
      {
        term: '`is` versus `==`',
        text: '`==` compares values (it calls `__eq__`). `is` checks identity: are both names bound to the very same object? Use `is` only for singletons, above all `x is None` and `x is not None`. Comparing numbers or strings with `is` can appear to work because of interning, but it is not guaranteed.',
      },
      {
        term: 'The `match` statement',
        text: '`match` compares a subject against patterns from top to bottom and runs the first case that matches. Literals compare by value, a bare name captures the value, `_` matches anything, `|` gives alternatives, sequence and mapping patterns look inside lists and dicts, and `if` after a pattern adds a guard. A dotted name such as `Status.OPEN` is compared as a constant, while a bare name never is.',
      },
    ],
    syntax: [
      {
        title: 'Conditional expression and default checks',
        code: fragment(
          'python',
          `label = "even" if n % 2 == 0 else "odd"
name = name if name is not None else "guest"   # only None replaced
name = name or "guest"                          # every falsy value replaced`,
        ),
      },
      {
        title: 'Common `match` patterns',
        code: fragment(
          'python',
          `match value:
    case 0 | 1:                 # literal alternatives
    case [first, *rest]:        # sequence, captures
    case {"type": "error"}:     # mapping, extra keys allowed
    case Point(x=0):            # class pattern
    case int() if value < 0:    # type check with a guard
    case _:                     # anything else`,
        ),
      },
    ],
    examples: [
      {
        title: 'Defaults that respect zero',
        goal: 'Fill in a page size only when none was given, without replacing a deliberate `0`.',
        code: python(
          `def page_size(requested):
    loose = requested or 25
    strict = 25 if requested is None else requested
    return loose, strict

print(page_size(None))
print(page_size(0))
print(page_size(10))`,
          '(25, 25)\n(25, 0)\n(10, 10)',
        ),
        steps: [
          '`requested or 25` returns `25` whenever `requested` is falsy, and `0` is falsy.',
          'The `is None` check replaces only a missing value, so an explicit `0` survives.',
          'For a truthy value such as `10` both versions agree, which is why this bug survives casual testing.',
        ],
      },
      {
        title: 'Parsing commands with `match`',
        goal: 'Dispatch on the words of a command line, with alternatives, captures and a guard.',
        code: python(
          `def run(command):
    match command.split():
        case ["quit" | "exit"]:
            return "bye"
        case ["add", item]:
            return f"adding {item}"
        case ["add", *items] if len(items) > 1:
            return f"adding {len(items)} items"
        case []:
            return "empty"
        case _:
            return "unknown"

for line in ["exit", "add milk", "add eggs flour", "", "add"]:
    print(repr(line), run(line))`,
          "'exit' bye\n'add milk' adding milk\n'add eggs flour' adding 2 items\n'' empty\n'add' unknown",
        ),
        steps: [
          '`["quit" | "exit"]` matches a one-word list whose word is either alternative.',
          '`["add", item]` matches exactly two words and binds the second to `item`.',
          'With more words, `*items` collects the rest and the guard confirms there is more than one.',
          'Splitting an empty string gives `[]`, which matches the empty sequence pattern.',
          '`["add"]` alone fails the second case (too short) and the guard of the third, so it reaches `_`.',
        ],
      },
      {
        title: 'Identity, equality and `None`',
        goal: 'Tell equal objects from the same object, and recognize a method that returns `None`.',
        code: python(
          `cart = ["pen"]
alias = cart
snapshot = list(cart)
print(cart == snapshot, cart is snapshot, cart is alias)
outcome = cart.append("ink")
print(outcome is None, alias, snapshot)`,
          "True False True\nTrue ['pen', 'ink'] ['pen']",
        ),
        steps: [
          '`list(cart)` creates a new list with equal contents: equal by `==`, not identical by `is`.',
          '`alias = cart` copies nothing; both names refer to one list.',
          '`append` changes the list in place and returns `None`, so storing its result is a bug.',
          'The change is visible through `alias` but not in the separate `snapshot`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `or` for defaults when falsy values are valid',
        text: '`x or default` replaces `0`, `""`, `[]` and `False` along with `None`. When those are meaningful inputs, test `x is None` explicitly, or use `dict.get(key, default)`, which applies the default only for a missing key.',
      },
      {
        title: 'Writing `== True` or `== None`',
        text: '`if flag == True:` is redundant at best and wrong for truthy non-bool values; write `if flag:`. For `None`, write `is None`: it cannot be fooled by a class that overrides `__eq__`, and it states the intent.',
      },
      {
        title: 'Assuming `not items` means “missing”',
        text: '`not items` is true both for `None` and for an empty list. If the two cases need different handling, check `items is None` first.',
      },
      {
        title: 'Treating text flags as booleans',
        text: 'Every non-empty string is truthy, so a setting read as `"false"` or `"0"` enables a feature. Compare the text explicitly, for example `value.strip().lower() in {"1", "true", "yes"}`.',
      },
      {
        title: 'Expecting a bare name in `case` to compare',
        text: 'In `case limit:` the name `limit` is a capture pattern: it matches anything and rebinds `limit`. Compare against a constant with a dotted name (`case Limits.MAX:`) or a guard (`case n if n == limit:`).',
      },
    ],
    api: [
      {
        name: 'bool',
        signature: 'bool(x)',
        summary: 'The truth value Python would use for `x` in an `if`.',
      },
      {
        name: 'all / any',
        signature: 'all(iterable), any(iterable)',
        summary: 'Short-circuiting checks; `all([])` is `True`, `any([])` is `False`.',
      },
      {
        name: 'is / is not',
        signature: 'x is None, x is not None',
        summary: 'Identity tests, used for singletons such as `None`.',
      },
      {
        name: 'dict.get',
        signature: 'd.get(key, default=None)',
        summary: 'The value for `key`, or `default` only when the key is missing.',
      },
    ],
    patterns: [
      {
        title: 'Guard clauses',
        text: 'Handle the unusual cases first and return early (`if order is None: return ...`), so the main logic is not nested inside several `if` levels.',
      },
      {
        title: '`match` for structured data',
        text: 'Commands, parsed JSON messages and events are natural `match` subjects: mapping patterns pick out the keys you need, ignore the rest, and a final `case _` handles anything unexpected.',
      },
    ],
    docs: [
      doc(
        'Python: Truth Value Testing',
        'https://docs.python.org/3/library/stdtypes.html#truth-value-testing',
      ),
      doc(
        'Python: Boolean operations',
        'https://docs.python.org/3/reference/expressions.html#boolean-operations',
      ),
      doc(
        'Python tutorial: match Statements',
        'https://docs.python.org/3/tutorial/controlflow.html#match-statements',
      ),
      doc(
        'Python: The match statement',
        'https://docs.python.org/3/reference/compound_stmts.html#the-match-statement',
      ),
    ],
  },
];
