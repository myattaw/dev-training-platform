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
  {
    skillId: 'py-strings',
    version: 1,
    versions: 'Python 3.14 (`removeprefix` and `removesuffix` need Python 3.9 or later)',
    summary:
      'Working with Python text: slicing, immutability, splitting and joining, f-string format specs, the `strip` character-set trap and Unicode-aware comparison.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `str` is an immutable sequence of Unicode code points. You read it with an index or a slice, `s[start:stop:step]`, where `stop` is excluded and negative positions count from the end (`-1` is the last character). A single index outside the string raises `IndexError`, but slice bounds are clamped, so an oversized slice simply returns what exists, possibly an empty string.',
      },
      {
        kind: 'code',
        caption: 'Indexes and slices on a product code.',
        code: python(
          `code = "INV-2041-EU"
print(code[0], code[-1])
print(code[:3], code[4:8], code[-2:])
print(code[::-1])
print(code[1:9:3])
print(repr(code[20:]), len(code[5:50]))`,
          "I U\nINV 2041 EU\nUE-1402-VNI\nN21\n'' 6",
        ),
      },
      {
        kind: 'paragraph',
        text: 'Because a string can never change, every method that seems to modify one (`upper`, `replace`, `strip`) builds and returns a new string. The original stays as it was, so the result must be assigned to a name or it is lost.',
      },
      {
        kind: 'list',
        items: [
          'Cleaning: `strip`, `lstrip`, `rstrip`, `removeprefix`, `removesuffix`.',
          'Splitting and joining: `split`, `rsplit`, `partition`, `splitlines`, `sep.join(parts)`.',
          'Searching: `in`, `startswith`, `endswith`, `find` (returns `-1`), `index` (raises), `count`.',
          'Case: `lower`, `upper`, `title`, and `casefold` for caseless comparison.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When you need to remove a known prefix or suffix, use `removeprefix` and `removesuffix`. They remove an exact substring once, which is almost always what was meant.',
      },
    ],
    concepts: [
      {
        term: 'Immutability',
        text: 'Item assignment such as `s[0] = "X"` raises `TypeError`, and a string has no `append`. To change text, build a new string with slicing, `replace` or an f-string and rebind the name. `s += "x"` works because it rebinds `s` to a new object. To assemble many pieces, collect them in a list and call `"".join(pieces)` once.',
      },
      {
        term: 'split and join',
        text: 'Without an argument, `split()` splits on runs of any whitespace and ignores leading and trailing whitespace. With an explicit separator every occurrence counts, so neighboring separators produce empty strings, which keeps positional fields intact. `maxsplit` limits the number of cuts. `join` is a method of the separator and accepts only strings.',
        code: python(
          `line = "  north   12  east "
print(line.split())
print("a;;b;".split(";"))
print("key=value=more".split("=", 1))
print(" | ".join(["x", "y", "z"]))
print("-".join(str(n) for n in [3, 1, 4]))`,
          "['north', '12', 'east']\n['a', '', 'b', '']\n['key', 'value=more']\nx | y | z\n3-1-4",
        ),
      },
      {
        term: 'The strip family takes a set of characters',
        text: 'The argument of `strip`, `lstrip` and `rstrip` is not a substring. It is a set of characters, and Python keeps removing characters from that set until it meets one that is not in it. That is fine for whitespace or punctuation, and wrong for removing an extension or a URL scheme.',
      },
      {
        term: 'Format specs',
        text: 'Inside an f-string, `{value:spec}` controls formatting: alignment and width (`<10`, `>6`, `^8`), a fill character, zero padding (`05d`), precision (`.2f`), a thousands separator (`,` or `_`) and percentages (`.1%`, which multiplies by 100). `!r` uses `repr()` and a trailing `=` prints the expression with its value, which is handy for debugging.',
        code: python(
          `item, qty, price = "lamp", 3, 1249.5
print(f"{item:<6}|{qty:>3}|{price:>10,.2f}")
print(f"{0.075:.1%}  {7:03d}  {item!r}")
print(f"{qty * price=}")`,
          "lamp  |  3|  1,249.50\n7.5%  007  'lamp'\nqty * price=3748.5",
        ),
      },
      {
        term: 'Unicode',
        text: '`len` counts code points, not bytes; `encode("utf-8")` gives the bytes, where non-ASCII characters take more than one. Strings compare by code point, so every uppercase ASCII letter sorts before every lowercase one. Use `key=str.lower` for human ordering and `casefold()` for caseless equality, because some characters change length when their case changes.',
      },
    ],
    examples: [
      {
        title: 'A fixed-width report',
        goal: 'Align text and numbers into columns with format specs.',
        code: python(
          `rows = [("Keyboard", 2, 49.9), ("Monitor", 1, 219.0), ("Cable", 12, 3.25)]
print(f"{'Item':<10}{'Qty':>4}{'Total':>10}")
for name, qty, unit in rows:
    print(f"{name:<10}{qty:>4}{qty * unit:>10.2f}")
print("-" * 24)
grand = sum(q * u for _, q, u in rows)
print(f"{'Sum':<10}{grand:>14,.2f}")`,
          `Item       Qty     Total
Keyboard     2     99.80
Monitor      1    219.00
Cable       12     39.00
------------------------
Sum               357.80`,
        ),
        steps: [
          '`<10` pads text on the right to 10 characters, `>4` and `>10` pad numbers on the left so their digits line up.',
          '`.2f` always shows two decimals, so `219.0` prints as `219.00`.',
          'The header uses the same widths as the rows, with the labels written as string literals inside the f-string.',
          '`"-" * 24` repeats a string, and `,` in the last spec would insert thousands separators for larger totals.',
        ],
      },
      {
        title: 'Taking a line apart',
        goal: 'Split a log line into a fixed number of fields and split a host name from its port.',
        code: python(
          `entry = "2026-03-14 09:30:05 WARN disk usage at 91 percent"
date, time, level, message = entry.split(maxsplit=3)
print(level, "|", message)
host = "db01.internal:8080"
name, sep, port = host.rpartition(":")
print(name, int(port) + 1)
print("no-colon".partition(":"))`,
          "WARN | disk usage at 91 percent\ndb01.internal 8081\n('no-colon', '', '')",
        ),
        steps: [
          '`maxsplit=3` makes at most three cuts, so the free-text message keeps its spaces and the unpacking always gets four values.',
          '`rpartition` splits at the last colon and always returns three parts, so unpacking never fails.',
          'When the separator is missing, `partition` returns the whole string followed by two empty strings; test `sep` to detect that case.',
          'The port is text until `int()` converts it.',
        ],
      },
      {
        title: 'Unicode-aware comparison',
        goal: 'See the difference between characters and bytes, and sort and compare text the way people expect.',
        code: python(
          `word = "naïve"
data = word.encode("utf-8")
print(len(word), len(data), data.decode("utf-8") == word)
names = ["delta", "Bravo", "alpha", "Charlie"]
print(sorted(names))
print(sorted(names, key=str.lower))
print("ﬁle".lower() == "file", "ﬁle".casefold() == "file")`,
          "5 6 True\n['Bravo', 'Charlie', 'alpha', 'delta']\n['alpha', 'Bravo', 'Charlie', 'delta']\nFalse True",
        ),
        steps: [
          '`ï` is one code point but two bytes in UTF-8, so the lengths differ by one.',
          'The default sort compares code points: `B` and `C` come before every lowercase letter.',
          '`key=str.lower` compares lowercased copies while keeping the original strings in the result.',
          'The `ﬁ` ligature has no lowercase form of its own, so `lower()` leaves it; `casefold()` expands it to `fi`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling a method and ignoring its result',
        text: 'Writing `title.strip()` on its own line does nothing useful: the cleaned string is created and thrown away. Assign it, as in `title = title.strip()`.',
      },
      {
        title: 'Removing an extension with `rstrip`',
        text: 'The argument is a character set, so `rstrip(".json")` keeps eating any of `.`, `j`, `s`, `o` and `n` from the right, including letters that belong to the name. Use `removesuffix`, or `pathlib.Path(name).stem` for file names.',
        wrong: python(
          `files = ["notes.json", "data.json", "sessions.json"]
print([f.rstrip(".json") for f in files])`,
          "['note', 'data', 'sessi']",
        ),
        right: python(
          `files = ["notes.json", "data.json", "sessions.json"]
print([f.removesuffix(".json") for f in files])`,
          "['notes', 'data', 'sessions']",
        ),
      },
      {
        title: 'Splitting words with `split(" ")`',
        text: 'With a single space as the separator, two spaces in a row produce an empty string and leading spaces produce more. To split into words, call `split()` with no argument. Keep an explicit separator for data where empty fields matter, and use the `csv` module for real CSV.',
      },
      {
        title: 'Joining numbers or `None`',
        text: '`join` never converts its items, so a list containing an `int` or `None` raises `TypeError`. Convert explicitly, for example `", ".join(str(x) for x in values)`, and decide what a missing value should look like.',
      },
      {
        title: 'Backslashes in ordinary strings',
        text: 'In a normal literal, `\\t`, `\\n` and `\\b` are escape sequences, so a Windows path or a regular expression can silently change. Use a raw string such as `r"\\d+\\b"` for regular expressions and `pathlib` (or forward slashes) for paths.',
      },
    ],
    api: [
      {
        name: 'str.split / str.rsplit',
        signature: 's.split(sep=None, maxsplit=-1)',
        summary:
          'Whitespace splitting without `sep`; exact splitting, keeping empty fields, with it.',
      },
      {
        name: 'str.join',
        signature: 'sep.join(iterable_of_str)',
        summary: 'Concatenates strings with `sep` between them; items must already be strings.',
      },
      {
        name: 'str.partition / str.rpartition',
        signature: 's.partition(sep)',
        summary: 'Always returns `(before, sep, after)`; `sep` is empty when not found.',
      },
      {
        name: 'str.removeprefix / str.removesuffix',
        signature: 's.removesuffix(suffix)',
        summary:
          'Removes an exact substring once if present, otherwise returns the string unchanged.',
      },
      {
        name: 'str.replace',
        signature: 's.replace(old, new, count=-1)',
        summary:
          'Returns a copy with occurrences replaced; `count` limits how many, from the left.',
      },
      {
        name: 'str.casefold',
        signature: 's.casefold()',
        summary: 'An aggressive lowercase form for caseless matching.',
      },
      {
        name: 'Format spec',
        signature: '{value:[fill][align][width][,][.precision][type]}',
        summary: 'The mini-language used by f-strings, `format()` and `str.format`.',
      },
    ],
    patterns: [
      {
        title: 'Normalize at the boundary',
        text: 'Strip and casefold identifiers such as e-mail addresses or tags when they enter the system, so the rest of the code can compare them with plain `==` and use them as dictionary keys.',
      },
      {
        title: 'Collect, then join',
        text: 'Build reports, CSV lines and messages as a list of parts and join once at the end. It reads clearly and avoids creating a new string on every `+=`.',
      },
      {
        title: 'Self-documenting debug output',
        text: '`print(f"{total=} {user_id=}")` prints names with values, which makes temporary debug lines readable without extra labels.',
      },
    ],
    docs: [
      doc(
        'Python: String Methods',
        'https://docs.python.org/3/library/stdtypes.html#string-methods',
      ),
      doc(
        'Python: Format Specification Mini-Language',
        'https://docs.python.org/3/library/string.html#format-specification-mini-language',
      ),
      doc(
        'Python tutorial: Formatted String Literals',
        'https://docs.python.org/3/tutorial/inputoutput.html#formatted-string-literals',
      ),
      doc('Python: Unicode HOWTO', 'https://docs.python.org/3/howto/unicode.html'),
    ],
  },
  {
    skillId: 'py-collections',
    version: 1,
    versions: 'Python 3.14 (dict `|` needs Python 3.9 or later)',
    summary:
      'Choosing between lists, tuples, dicts and sets, predicting what their methods do and return, and using `Counter`, `defaultdict` and `deque` from the `collections` module.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Python’s four built-in collections each answer a different question:',
      },
      {
        kind: 'list',
        items: [
          '`list`: an ordered, changeable sequence. Use it for items you add, remove and reorder.',
          '`tuple`: an ordered, unchangeable sequence. Use it for fixed records such as a coordinate, and as a dict key when its items are hashable.',
          '`dict`: keys mapped to values, with fast lookup by key. Keys keep insertion order.',
          '`set`: unique, unordered, hashable items with fast membership tests and set algebra.',
        ],
      },
      {
        kind: 'code',
        caption: 'List methods change the list in place.',
        code: python(
          `tags = ["red", "blue"]
tags.append(["green", "teal"])
tags.extend(("cyan", "pink"))
print(len(tags), tags[2])
first = tags.pop(0)
tags.insert(1, "gold")
print(first, tags)`,
          "5 ['green', 'teal']\nred ['blue', 'gold', ['green', 'teal'], 'cyan', 'pink']",
        ),
      },
      {
        kind: 'paragraph',
        text: '`append` adds its argument as one element, even if it is a list. `extend` (and `+=` on a list) iterates its argument and adds each item, so extending with a string adds its characters one by one. `pop()` removes and returns the last item, `pop(0)` the first.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Methods that change a list in place (`sort`, `reverse`, `append`, `extend`, `insert`) return `None`. Use `sorted(x)` or `reversed(x)` when you want a new result and want to keep the original.',
      },
    ],
    concepts: [
      {
        term: 'Tuples are made by commas',
        text: 'Parentheses only group: `(5)` is the integer `5`, while `5,` and `(5,)` are one-element tuples. That is why a stray trailing comma in `limit = 10,` turns a number into a tuple. Unpacking (`x, y = point`) needs exactly as many names as items, unless one name is starred.',
      },
      {
        term: 'Set algebra',
        text: '`a | b` is the union, `a & b` the intersection, `a - b` the items only in `a`, and `a ^ b` the items in exactly one of them. `a <= b` tests for a subset and `a.isdisjoint(b)` for no overlap. Sets of strings have no reliable order, so sort them before printing.',
      },
      {
        term: 'Dict lookups and updates',
        text: '`d[key]` raises `KeyError` for a missing key, even if other keys exist with falsy values. `d.get(key, default)` returns a default instead, `d.setdefault(key, default)` inserts the default and returns the stored value, and `d1 | d2` builds a merged copy where the right side wins. Updating an existing key keeps its position. Two dicts are equal when they hold the same pairs, in any order.',
      },
      {
        term: 'Hashability',
        text: 'Dict keys and set members must be hashable, which means their value can never change. Numbers, strings, `frozenset` and tuples of hashable items qualify. Lists, dicts and sets do not, and neither does a tuple that contains a list. `frozenset` is the hashable version of `set`.',
      },
      {
        term: 'The collections module',
        text: '`Counter` counts hashable items and returns `0` for missing ones without inserting them. `defaultdict(factory)` calls the factory for a missing key, so even a read inserts the key. `deque` supports fast appends and pops at both ends, and `deque(maxlen=n)` discards from the opposite end when full.',
      },
      {
        term: 'Views are live',
        text: '`keys()`, `values()` and `items()` return views that reflect later changes to the dict. Key views also support set operations such as `d.keys() & other_set`.',
      },
    ],
    examples: [
      {
        title: 'Grouping and counting',
        goal: 'Group orders by customer and find the most popular item.',
        code: python(
          `from collections import Counter, defaultdict

orders = [("ivy", "tea"), ("raj", "coffee"), ("ivy", "cake"), ("lee", "tea"), ("raj", "tea")]
by_customer = defaultdict(list)
for customer, item in orders:
    by_customer[customer].append(item)
print(dict(by_customer))
popular = Counter(item for _, item in orders)
print(popular.most_common(1), popular["juice"])
print("juice" in popular)`,
          "{'ivy': ['tea', 'cake'], 'raj': ['coffee', 'tea'], 'lee': ['tea']}\n[('tea', 3)] 0\nFalse",
        ),
        steps: [
          '`defaultdict(list)` creates an empty list the first time a customer appears, so no key check is needed.',
          'The groups keep the order in which customers first appeared.',
          '`most_common(1)` returns a list with the top `(item, count)` pair.',
          'Reading a missing key from a `Counter` gives `0` and does not insert it, so the membership test is still `False`.',
        ],
      },
      {
        title: 'Permissions with sets',
        goal: 'Find what is missing, shared and different between two permission sets.',
        code: python(
          `granted = {"read", "write", "share"}
required = {"read", "delete"}
print(sorted(required - granted))
print(sorted(granted & required), sorted(granted ^ required))
print({"read"} <= granted, granted.isdisjoint({"admin"}))`,
          "['delete']\n['read'] ['delete', 'share', 'write']\nTrue True",
        ),
        steps: [
          '`required - granted` lists the permissions that block the user.',
          '`&` keeps what both have; `^` keeps what only one side has.',
          'Each result is sorted because the iteration order of a set of strings can change between runs.',
        ],
      },
      {
        title: 'Merging settings',
        goal: 'Combine default and user settings and read optional values safely.',
        code: python(
          `defaults = {"theme": "light", "page": 20, "lang": "en"}
user = {"page": 50, "beta": True}
merged = defaults | user
print(merged)
print(defaults == {"lang": "en", "page": 20, "theme": "light"})
keys = merged.keys()
merged["debug"] = False
print(list(keys))
print(merged.get("timezone", "UTC"))`,
          "{'theme': 'light', 'page': 50, 'lang': 'en', 'beta': True}\nTrue\n['theme', 'page', 'lang', 'beta', 'debug']\nUTC",
        ),
        steps: [
          '`|` creates a new dict. `"page"` keeps its original position with the user’s value; `"beta"` is appended.',
          'Dict equality ignores order.',
          'The `keys` view was taken before `"debug"` was added and still shows it.',
          '`get` supplies a default for a missing key without raising.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning the result of `sort`',
        text: '`names = names.sort()` sorts the list and then replaces it with `None`. Either call `names.sort()` on its own line or write `names = sorted(names)`.',
      },
      {
        title: 'Counting with `d[key] += 1`',
        text: 'The first time a key appears, `d[key] += 1` reads a missing key and raises `KeyError`. Use `d[key] = d.get(key, 0) + 1`, a `defaultdict(int)`, or simply `Counter(items)`.',
      },
      {
        title: 'Removing items while iterating',
        text: 'A `for` loop over a list walks by position. Removing the current item shifts the next one into its slot, and the loop skips it. For a dict, changing its size during iteration raises `RuntimeError`. Build a new collection instead, or iterate over a copy such as `list(d)`.',
        wrong: python(
          `values = [3, 8, 8, 5]
for v in values:
    if v == 8:
        values.remove(v)
print(values)`,
          '[3, 8, 5]',
        ),
        right: python(
          `values = [3, 8, 8, 5]
values = [v for v in values if v != 8]
print(values)`,
          '[3, 5]',
        ),
      },
      {
        title: 'Using a list as a key',
        text: 'A list cannot be a dict key or a set member, because its contents could change and break the lookup. Convert it to a tuple (or a `frozenset` when order does not matter) before using it as a key.',
      },
      {
        title: 'Writing `{}` for an empty set',
        text: '`{}` is an empty dict. An empty set is written `set()`.',
      },
    ],
    api: [
      {
        name: 'list methods',
        signature:
          'append(x), extend(it), insert(i, x), pop(i=-1), remove(x), sort(key=, reverse=)',
        summary: 'Change the list in place; only `pop` returns something useful.',
      },
      {
        name: 'sorted',
        signature: 'sorted(iterable, *, key=None, reverse=False)',
        summary: 'Returns a new sorted list; the sort is stable.',
      },
      {
        name: 'dict.get / dict.setdefault',
        signature: 'd.get(k, default), d.setdefault(k, default)',
        summary: '`get` reads with a fallback; `setdefault` also stores the fallback.',
      },
      {
        name: 'dict merge',
        signature: 'd1 | d2, d1 |= d2',
        summary: 'Merged copy or in-place update; values from the right win.',
      },
      {
        name: 'collections.Counter',
        signature: 'Counter(iterable).most_common(n)',
        summary: 'Counts items; missing items count as `0`.',
      },
      {
        name: 'collections.defaultdict',
        signature: 'defaultdict(list)',
        summary: 'Calls the factory to create a value for any missing key.',
      },
      {
        name: 'collections.deque',
        signature: 'deque(iterable, maxlen=None)',
        summary: 'Fast appends and pops at both ends; optionally bounded.',
      },
    ],
    patterns: [
      {
        title: 'Sets for fast membership',
        text: 'Checking `x in some_list` scans the list. When you test membership many times (a block list, already-seen IDs), build a set once; lookups then take constant time on average.',
      },
      {
        title: 'Deduplicate but keep order',
        text: '`list(dict.fromkeys(items))` removes duplicates and keeps the first occurrence of each, which a plain `set` cannot promise.',
      },
      {
        title: 'Recent history',
        text: 'A `deque(maxlen=50)` keeps the last 50 events or log lines without any manual trimming.',
      },
    ],
    docs: [
      doc(
        'Python tutorial: Data Structures',
        'https://docs.python.org/3/tutorial/datastructures.html',
      ),
      doc(
        'Python: Mapping Types, dict',
        'https://docs.python.org/3/library/stdtypes.html#mapping-types-dict',
      ),
      doc(
        'Python: Set Types',
        'https://docs.python.org/3/library/stdtypes.html#set-types-set-frozenset',
      ),
      doc('Python: collections', 'https://docs.python.org/3/library/collections.html'),
    ],
  },
  {
    skillId: 'py-mutability-copying',
    version: 1,
    versions: 'Python 3.14 (the behavior shown is the same in all of Python 3)',
    summary:
      'How names, objects and mutation interact in Python: aliasing, what functions can change, shallow versus deep copies, and the traps hidden in `* n` and `+=`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Assignment never copies. `b = a` makes `b` a second name for the object `a` already refers to. Whether that matters depends on the object: if it is mutable (a list, dict, set or most custom objects), a change made through one name is visible through every other name for it. Immutable objects (numbers, strings, tuples, frozensets) cannot change, so operations on them create new objects instead.',
      },
      {
        kind: 'code',
        caption: 'An alias sees every change; a shallow copy shares what is nested inside.',
        code: python(
          `original = {"plan": "basic", "seats": [1, 2]}
alias = original
shallow = dict(original)
alias["plan"] = "pro"
shallow["seats"].append(3)
print(original)
print(shallow["plan"], shallow is original, shallow["seats"] is original["seats"])`,
          "{'plan': 'pro', 'seats': [1, 2, 3]}\nbasic False True",
        ),
      },
      {
        kind: 'paragraph',
        text: 'There are two different operations that look similar. Mutation changes an object (`items.append(x)`, `d[k] = v`, `obj.attr = v`) and is seen by every name for it. Rebinding points one name at a different object (`items = items + [x]`) and affects only that name.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Use `is` to ask whether two names refer to the same object and `==` to ask whether two objects have equal values. When debugging aliasing, `a is b` answers the question directly.',
      },
    ],
    concepts: [
      {
        term: 'Arguments are passed as references',
        text: 'A function parameter is a new name for the caller’s object. Mutating it inside the function changes the caller’s object; rebinding the parameter (including `+=` on an immutable value) only changes the local name. This is sometimes called pass by object reference.',
      },
      {
        term: 'Shallow copies',
        text: '`list(x)`, `x.copy()`, `x[:]`, `dict(d)`, `d.copy()` and `copy.copy(obj)` create a new outer container that holds the same inner objects. Replacing an element of the copy is independent; mutating a nested list or dict is visible in both.',
      },
      {
        term: 'Deep copies',
        text: '`copy.deepcopy(obj)` copies recursively, so nested containers become independent too. It also remembers what it has already copied: if the same inner object appears twice in the original, both places in the copy point to one new object, preserving the structure.',
      },
      {
        term: 'Augmented assignment depends on the type',
        text: 'For a list, `a += [x]` extends the same list in place, so aliases see the change; `a = a + [x]` builds a new list. For immutable types such as `int`, `str` and `tuple`, `+=` always creates a new object and rebinds the name.',
      },
      {
        term: 'Immutability is shallow',
        text: 'A tuple cannot change which objects it holds, but a list inside it is still a list and can be mutated. Such a tuple is also unhashable, because hashing needs every item to be hashable.',
      },
    ],
    examples: [
      {
        title: 'Building a grid',
        goal: 'See why repeating a list of lists shares rows, and build independent rows instead.',
        code: python(
          `grid = [[" "] * 3] * 2
grid[0][1] = "X"
print(grid)
safe = [[" "] * 3 for _ in range(2)]
safe[0][1] = "X"
print(safe)
print(grid[0] is grid[1], safe[0] is safe[1])`,
          "[[' ', 'X', ' '], [' ', 'X', ' ']]\n[[' ', 'X', ' '], [' ', ' ', ' ']]\nTrue False",
        ),
        steps: [
          'The inner `[" "] * 3` is fine: it repeats references to an immutable string.',
          'The outer `* 2` repeats a reference to one row object, so both rows are the same list.',
          'The comprehension evaluates `[" "] * 3` once per iteration, creating a new row each time.',
        ],
      },
      {
        title: 'Changing data versus returning new data',
        goal: 'Compare a function that mutates its argument with one that returns a new list.',
        code: python(
          `def add_tax_in_place(prices):
    for i, p in enumerate(prices):
        prices[i] = round(p * 1.1, 2)

def with_tax(prices):
    return [round(p * 1.1, 2) for p in prices]

cart = [10.0, 20.0]
fresh = with_tax(cart)
print(cart, fresh)
add_tax_in_place(cart)
print(cart)`,
          '[10.0, 20.0] [11.0, 22.0]\n[11.0, 22.0]',
        ),
        steps: [
          '`with_tax` builds a new list and leaves the caller’s list untouched.',
          '`add_tax_in_place` assigns through an index, which mutates the list the caller passed.',
          'If a function mutates its input, make that obvious in its name and return `None`, like `list.sort` does.',
        ],
      },
      {
        title: 'Copying nested configuration',
        goal: 'Derive a new configuration from a template without touching the template.',
        code: python(
          `import copy

base = {"name": "staging", "hosts": ["a1", "a2"], "limits": {"cpu": 2}}
shallow = copy.copy(base)
deep = copy.deepcopy(base)
shallow["name"] = "preview"
deep["hosts"].append("a3")
deep["limits"]["cpu"] = 4
shallow["limits"]["cpu"] = 3
print(base)
print(deep)`,
          "{'name': 'staging', 'hosts': ['a1', 'a2'], 'limits': {'cpu': 3}}\n{'name': 'staging', 'hosts': ['a1', 'a2', 'a3'], 'limits': {'cpu': 4}}",
        ),
        steps: [
          'Rebinding `shallow["name"]` replaces a slot in the copy only.',
          '`shallow["limits"]` is the same dict as `base["limits"]`, so setting `cpu` to `3` changes the template.',
          'Every nested object in `deep` is new, so its changes never reach `base`.',
        ],
      },
      {
        title: '`+=` on a list and on a tuple',
        goal: 'Predict what aliases see after augmented assignment.',
        code: python(
          `nums = [1]
same = nums
nums += [2]
nums = nums + [3]
print(same, nums)
pair = ([1], "x")
try:
    pair[0] += [2]
except TypeError:
    print("TypeError")
print(pair)`,
          "[1, 2] [1, 2, 3]\nTypeError\n([1, 2], 'x')",
        ),
        steps: [
          '`nums += [2]` extends the shared list, so `same` sees it.',
          '`nums = nums + [3]` builds a new list; `same` keeps the old one.',
          '`pair[0] += [2]` first extends the inner list (that works), then tries to store the result back into the tuple, which raises.',
          'The tuple ends up containing the extended list even though an exception was raised.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking assignment makes a copy',
        text: '`backup = settings` does not protect anything: both names refer to one dict. Take a copy explicitly (`settings.copy()` or `copy.deepcopy(settings)` for nested data) when you need a snapshot.',
      },
      {
        title: 'Sharing one object across slots',
        text: '`[[]] * n` and `dict.fromkeys(keys, [])` put the same list in every slot, so appending to one appends to all. Use a comprehension (`[[] for _ in range(n)]`, `{k: [] for k in keys}`) or a `defaultdict(list)`.',
      },
      {
        title: 'Using a shallow copy for nested data',
        text: 'A shallow copy of a list of dicts still shares the dicts. If you will change nested values, use `copy.deepcopy`, or copy exactly the levels you modify.',
      },
      {
        title: 'Functions that quietly change their input',
        text: 'Calling `items.sort()` or assigning `items[i] = ...` inside a helper changes the caller’s data. Prefer returning a new value (`sorted(items)`, a comprehension), or copy the argument at the start of the function.',
      },
      {
        title: 'Trusting the error from `tuple_item += ...`',
        text: 'When `t[0] += [x]` raises `TypeError`, the list inside the tuple has already been extended. Mutate the inner list directly with `t[0].extend([x])`, which does not try to assign into the tuple.',
      },
    ],
    api: [
      {
        name: 'copy.copy',
        signature: 'copy.copy(obj)',
        summary: 'A shallow copy: a new outer object holding the same inner objects.',
      },
      {
        name: 'copy.deepcopy',
        signature: 'copy.deepcopy(obj)',
        summary: 'A recursive copy that also preserves shared references inside the structure.',
      },
      {
        name: 'list.copy / dict.copy',
        signature: 'items.copy(), d.copy()',
        summary: 'Shallow copies, equivalent to `items[:]` and `dict(d)`.',
      },
      {
        name: 'is / id',
        signature: 'a is b, id(a)',
        summary: 'Identity: whether two names refer to the same object.',
      },
    ],
    patterns: [
      {
        title: 'Treat inputs as read-only',
        text: 'Functions that transform data and return a new result are easier to test and safe to call twice. Reserve in-place mutation for clearly named methods and for performance-sensitive loops.',
      },
      {
        title: 'Templates and per-request state',
        text: 'When a module-level dict serves as a template for each request or test, hand out `copy.deepcopy(TEMPLATE)` so one caller’s changes never leak into the next.',
      },
    ],
    docs: [
      doc('Python: copy', 'https://docs.python.org/3/library/copy.html'),
      doc(
        'Python FAQ: Why did changing list y also change list x?',
        'https://docs.python.org/3/faq/programming.html#why-did-changing-list-y-also-change-list-x',
      ),
      doc(
        'Python FAQ: Why does a_tuple[i] += [item] raise an exception when the addition works?',
        'https://docs.python.org/3/faq/programming.html#why-does-a-tuple-i-item-raise-an-exception-when-the-addition-works',
      ),
      doc(
        'Python: Objects, values and types',
        'https://docs.python.org/3/reference/datamodel.html#objects-values-and-types',
      ),
    ],
  },
  {
    skillId: 'py-control-flow',
    version: 1,
    versions: 'Python 3.14 (`zip(strict=True)` needs 3.10, the walrus operator 3.8)',
    summary:
      'Writing loops the Python way: `range`, `enumerate` and `zip`, `break` and `continue`, the loop `else` clause, the walrus operator, and the off-by-one and endless-loop bugs to avoid.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Python `for` loop always iterates over something: a list, a string, a dict, a file or a `range`. There is no C-style counter loop. When you need numbers, `range(start, stop, step)` produces them lazily, starting at `start` (default `0`) and stopping before `stop`.',
      },
      {
        kind: 'code',
        caption: '`stop` is never included, and the default step is `+1`.',
        code: python(
          `print(list(range(3)))
print(list(range(5, 0, -2)), list(range(2, 12, 4)), list(range(4, 1)))`,
          '[0, 1, 2]\n[5, 3, 1] [2, 6, 10] []',
        ),
      },
      {
        kind: 'list',
        items: [
          '`enumerate(items, start=0)` gives `(index, item)` pairs, so you rarely need `range(len(items))`.',
          '`zip(a, b)` gives pairs of items and stops at the shortest input; `zip(*rows)` transposes rows into columns.',
          '`break` leaves the innermost loop; `continue` skips to its next iteration.',
          '`while condition:` repeats while the condition is true; `while True:` with a `break` is Python’s do-while.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A loop variable is an ordinary name. Assigning to it inside the body does not change the list being iterated, and it keeps its last value after the loop ends.',
      },
    ],
    concepts: [
      {
        term: 'The loop else clause',
        text: 'Both `for` and `while` accept an `else` block that runs only when the loop ends without `break`. Read it as “no break”. It fits searches: break when found, handle “not found” in `else`. An empty loop never breaks, so its `else` runs.',
      },
      {
        term: 'Rebinding versus mutating in a loop',
        text: 'In `for p in prices: p = p * 2`, `p` is rebound to a new number and the list is unchanged. If the items are mutable objects (dicts, lists), mutating them through the loop variable does change the collection’s contents. To replace list items, assign through an index from `enumerate` or build a new list.',
      },
      {
        term: 'zip and strictness',
        text: 'Plain `zip` silently drops the leftovers of longer inputs. `zip(a, b, strict=True)` raises `ValueError` if the lengths differ, which turns a data bug into a visible error. Use `itertools.zip_longest` when you want padding instead.',
      },
      {
        term: 'The walrus operator',
        text: '`name := expression` assigns and returns the value in one expression. It shines in `while` loops that read until an empty result, and in comprehensions that would otherwise compute the same value twice.',
      },
      {
        term: 'Nested loops',
        text: '`break` only exits the loop it is in. To stop several levels at once, move the loops into a function and `return`, or use a flag. An inner `for ... else: continue` followed by `break` is a compact alternative that experienced readers recognize.',
      },
    ],
    syntax: [
      {
        title: 'Loop shapes',
        code: fragment(
          'python',
          `for i, item in enumerate(items, start=1): ...
for a, b in zip(xs, ys, strict=True): ...
for item in items:
    if found(item):
        break
else:
    not_found()
while (line := read_line()):
    handle(line)`,
        ),
      },
    ],
    examples: [
      {
        title: 'Searching with for/else',
        goal: 'Report the first overdue invoice, or say that all are current.',
        code: python(
          `def first_overdue(invoices):
    for number, days in invoices:
        if days > 30:
            print("overdue:", number)
            break
    else:
        print("all current")

first_overdue([("A-7", 12), ("A-9", 45), ("A-11", 60)])
first_overdue([("B-1", 3)])
first_overdue([])`,
          'overdue: A-9\nall current\nall current',
        ),
        steps: [
          'The first call breaks at `A-9`, so the `else` block is skipped and `A-11` is never examined.',
          'The second call finishes the loop without `break`, so `else` runs.',
          'The empty list runs the body zero times and also reaches `else`.',
        ],
      },
      {
        title: 'Counting and pairing',
        goal: 'Number paired values and catch inputs of different lengths.',
        code: python(
          `cities = ["Lima", "Oslo", "Pune"]
temps = [19, -3, 31, 25]
for rank, (city, t) in enumerate(zip(cities, temps), start=1):
    print(rank, city, t)
try:
    list(zip(cities, temps, strict=True))
except ValueError as e:
    print("ValueError:", e)`,
          '1 Lima 19\n2 Oslo -3\n3 Pune 31\nValueError: zip() argument 2 is longer than argument 1',
        ),
        steps: [
          '`zip` stops after three pairs; the fourth temperature is ignored without a word.',
          '`enumerate(..., start=1)` numbers the pairs from 1, and the nested parentheses unpack each pair.',
          'With `strict=True` the same mismatch raises `ValueError` instead.',
        ],
      },
      {
        title: 'Reading until there is nothing left',
        goal: 'Process lines from a stream with the walrus operator, skipping blank ones.',
        code: python(
          `import io

feed = io.StringIO("alpha\\nbeta\\n\\ngamma\\n")
count = 0
while line := feed.readline():
    if not line.strip():
        continue
    count += 1
    print(count, line.strip())
print("lines read:", count)`,
          '1 alpha\n2 beta\n3 gamma\nlines read: 3',
        ),
        steps: [
          '`readline()` returns `""` only at the end; a blank line is `"\\n"`, which is truthy and keeps the loop going.',
          'The walrus reads and tests in one step, so there is no duplicated read before and inside the loop.',
          '`continue` skips blank lines without counting them.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Off-by-one with range',
        text: '`range(1, n)` stops at `n - 1`. To include `n`, write `range(1, n + 1)`. When comparing neighbors, `range(len(items) - 1)` is right because the last index has no successor, and `itertools.pairwise` avoids the arithmetic entirely.',
      },
      {
        title: 'Expecting the loop variable to update the list',
        text: 'Changing the loop variable has no effect on the list. Build the new values with a comprehension, or write them back with `for i, v in enumerate(items): items[i] = ...`.',
      },
      {
        title: 'Losing data to zip',
        text: 'If two lists should have the same length, say so with `strict=True`. Plain `zip` hides the mismatch and your report quietly has fewer rows.',
      },
      {
        title: 'Endless while loops',
        text: 'Make sure something in the body moves the condition toward false, and that the update is indented inside the loop. For loops that combine conditions, such as retrying until success or out of attempts, both must hold: `while not done and attempts < limit`.',
      },
      {
        title: 'Reading the loop variable after an empty loop',
        text: 'If the iterable is empty, the loop variable is never assigned and reading it afterwards raises `NameError`. Initialize a result variable before the loop instead.',
      },
    ],
    api: [
      {
        name: 'range',
        signature: 'range(stop), range(start, stop, step=1)',
        summary: 'A lazy sequence of integers; `stop` is excluded.',
      },
      {
        name: 'enumerate',
        signature: 'enumerate(iterable, start=0)',
        summary: 'Yields `(index, item)` pairs.',
      },
      {
        name: 'zip',
        signature: 'zip(*iterables, strict=False)',
        summary: 'Yields tuples of corresponding items; stops at the shortest unless strict.',
      },
      {
        name: 'reversed',
        signature: 'reversed(sequence)',
        summary: 'Iterates backward without copying.',
      },
      {
        name: 'Assignment expression',
        signature: '(name := expression)',
        summary: 'Assigns and returns a value inside an expression.',
      },
    ],
    patterns: [
      {
        title: 'Retry loops',
        text: 'A bounded retry is a `for attempt in range(max_attempts):` loop that `break`s on success, with an `else` that raises or logs when every attempt failed.',
      },
      {
        title: 'Parallel columns',
        text: 'When data arrives as separate lists of names, prices and quantities, `for name, price, qty in zip(names, prices, qtys, strict=True)` processes them as records and fails loudly if a column is short.',
      },
    ],
    docs: [
      doc(
        'Python tutorial: More Control Flow Tools',
        'https://docs.python.org/3/tutorial/controlflow.html',
      ),
      doc(
        'Python: The for statement',
        'https://docs.python.org/3/reference/compound_stmts.html#the-for-statement',
      ),
      doc('Python: zip', 'https://docs.python.org/3/library/functions.html#zip'),
      doc('PEP 572: Assignment Expressions', 'https://peps.python.org/pep-0572/'),
    ],
  },
  {
    skillId: 'py-functions',
    version: 1,
    versions: 'Python 3.14 (positional-only parameters need Python 3.8 or later)',
    summary:
      'Defining and calling functions: return values, how arguments bind to parameters, defaults and the mutable default trap, `*args` and `**kwargs`, scope rules with `global` and `nonlocal`, and `lambda`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A function gives back a value with `return`. If execution reaches the end of the body, or a bare `return`, the call evaluates to `None`. Printing inside a function is output for a person; it is not a result the caller can use.',
      },
      {
        kind: 'paragraph',
        text: 'A signature can mix several kinds of parameters, always in this order: positional-only (before `/`), ordinary, `*args` (or a bare `*`), keyword-only, and `**kwargs`.',
      },
      {
        kind: 'code',
        caption: 'Every kind of parameter in one signature.',
        code: python(
          `def describe(name, size="M", *extras, gift=False, **notes):
    return f"{name}/{size} extras={extras} gift={gift} notes={notes}"

print(describe("tee"))
print(describe("hoodie", "L", "zip", "hood", gift=True, color="navy"))`,
          "tee/M extras=() gift=False notes={}\nhoodie/L extras=('zip', 'hood') gift=True notes={'color': 'navy'}",
        ),
      },
      {
        kind: 'list',
        items: [
          'Positional arguments fill parameters left to right.',
          'Keyword arguments fill parameters by name, in any order, after all positional arguments.',
          'Leftover positional arguments go into the `*args` tuple; unknown keywords go into the `**kwargs` dict.',
          'Parameters after `*args` or a bare `*` can only be passed by keyword.',
          'Filling one parameter both positionally and by keyword is a `TypeError` (“got multiple values”).',
        ],
      },
    ],
    concepts: [
      {
        term: 'Defaults are evaluated once',
        text: 'A default value is computed when the `def` statement runs, not on each call. Every call that omits the argument shares that one object. For immutable defaults this is invisible; for a list or dict default, changes accumulate across calls. A function call in a default, such as a timestamp or an ID generator, also runs only once.',
      },
      {
        term: 'The None sentinel',
        text: 'Use `None` as the default and create the mutable object inside the body when the argument is missing. Test with `is None`, not truthiness: an empty list passed by the caller should be used, not replaced.',
      },
      {
        term: 'Scope: local, enclosing, global, built-in',
        text: 'Python decides at compile time which names are local: any assignment to a name anywhere in a function makes it local for the whole function, even if that line never runs. Reading it before the assignment raises `UnboundLocalError`. `global name` makes assignments target the module, and `nonlocal name` targets the nearest enclosing function. Neither keyword is needed just to read a name or to mutate the object it refers to.',
      },
      {
        term: 'Keyword-only and positional-only parameters',
        text: 'A bare `*` forces the following parameters to be named at the call site, which prevents mixing up arguments of the same type. A `/` makes the preceding parameters positional-only, so the function can rename them later without breaking callers.',
      },
      {
        term: 'Unpacking at the call site',
        text: '`f(*seq)` passes the items of a sequence as positional arguments and `f(**mapping)` passes key-value pairs as keyword arguments. A wrapper that accepts `*args, **kwargs` and calls `target(*args, **kwargs)` forwards any call unchanged.',
      },
      {
        term: 'lambda',
        text: '`lambda x: x * 2` is a small anonymous function limited to one expression. It is most useful as a `key=` argument or a value in a dict of handlers; give anything longer a proper `def` and a name.',
      },
    ],
    examples: [
      {
        title: 'The mutable default trap',
        goal: 'See shared state build up in a default list and fix it with a sentinel.',
        code: python(
          `def tag_bad(label, seen=[]):
    seen.append(label)
    return seen

def tag_good(label, seen=None):
    if seen is None:
        seen = []
    seen.append(label)
    return seen

print(tag_bad("a"), tag_bad("b"))
print(tag_good("a"), tag_good("b"))
mine = []
tag_good("c", mine)
print(mine)`,
          "['a', 'b'] ['a', 'b']\n['a'] ['b']\n['c']",
        ),
        steps: [
          'Both calls to `tag_bad` append to the single list created when `def` ran, and both return that same list.',
          '`tag_good` creates a new list per call when none is passed.',
          'A caller who passes their own empty list still gets it filled, because the check is `is None` and not `not seen`.',
        ],
      },
      {
        title: 'Scope errors and nonlocal',
        goal: 'Recognize `UnboundLocalError` and keep state in an enclosing function.',
        code: python(
          `limit = 3

def check(n):
    if n > limit:
        limit = n
    return limit

try:
    check(5)
except UnboundLocalError as e:
    print(type(e).__name__)

def make_tally():
    total = 0
    def add(amount):
        nonlocal total
        total += amount
        return total
    return add

tally = make_tally()
tally(4)
print(tally(6))`,
          'UnboundLocalError\n10',
        ),
        steps: [
          'The assignment `limit = n` makes `limit` local to `check`, so the comparison reads a local that has no value yet.',
          'Returning a new value (or passing `limit` as a parameter) is usually better than `global`.',
          '`nonlocal total` lets `add` rebind the `total` of the `make_tally` call that created it; each tally keeps its own total.',
        ],
      },
      {
        title: 'Designing a safer signature',
        goal: 'Use `/` and `*` so callers cannot pass flags positionally.',
        code: python(
          `def resize(width, height, /, *, keep_ratio=True):
    return f"{width}x{height} ratio={keep_ratio}"

print(resize(800, 600))
print(resize(800, 600, keep_ratio=False))
for call in (lambda: resize(800, 600, False), lambda: resize(width=800, height=600)):
    try:
        call()
    except TypeError:
        print("TypeError")`,
          '800x600 ratio=True\n800x600 ratio=False\nTypeError\nTypeError',
        ),
        steps: [
          '`resize(800, 600, False)` fails: after `*`, `keep_ratio` must be named, so a bare `False` cannot sneak in.',
          '`width` and `height` are positional-only, so naming them fails too.',
          'The call sites that work are the readable ones.',
        ],
      },
      {
        title: 'Forwarding arguments',
        goal: 'Write a helper that logs a call and passes every argument through.',
        code: python(
          `def log_call(func, *args, **kwargs):
    print("calling", func.__name__, args, kwargs)
    return func(*args, **kwargs)

def area(w, h, unit="cm"):
    return f"{w * h} {unit}2"

dims = (3, 4)
opts = {"unit": "mm"}
print(log_call(area, *dims, **opts))`,
          "calling area (3, 4) {'unit': 'mm'}\n12 mm2",
        ),
        steps: [
          '`*dims` spreads the tuple into two positional arguments, and `**opts` turns the dict into `unit="mm"`.',
          'Inside `log_call`, they arrive packed again as `args` and `kwargs`.',
          'Unpacking them in the inner call reproduces the original call exactly; this is the core of every decorator.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Printing instead of returning',
        text: 'A function that prints its result returns `None`, so `total = add(2, 3)` stores `None`. Return the value and let the caller decide whether to print it. Also make sure every branch returns: an `if` without an `else` can fall off the end.',
      },
      {
        title: 'Mutable default arguments',
        text: '`def f(items=[])` or `def f(options={})` shares one object between calls. Use `None` and create the object inside the function.',
        wrong: fragment('python', 'def add_item(item, cart=[]):'),
        right: fragment(
          'python',
          `def add_item(item, cart=None):
    if cart is None:
        cart = []`,
        ),
      },
      {
        title: 'Assigning to a global by accident',
        text: 'Assigning to a module-level name inside a function creates a new local instead, and reading it first raises `UnboundLocalError`. Return the new value or keep the state in an object; use `global` only when you really mean module state.',
      },
      {
        title: 'Passing the same argument twice',
        text: 'In `connect("db", 1, host="x")` the first positional argument already filled `host`, so the keyword is a duplicate and raises `TypeError`. Use either position or name for each parameter.',
      },
      {
        title: 'Forgetting that methods receive self',
        text: 'Calling `obj.method(a)` passes `obj` as the first argument, so a method defined as `def method(self, a, b)` is still missing `b`. Count `self` when reading a “missing positional argument” error.',
      },
    ],
    api: [
      {
        name: 'def',
        summary:
          'Parameters go in this order: `def f(pos_only, /, normal, *args, kw_only, **kwargs):`.',
      },
      {
        name: 'return',
        signature: 'return value',
        summary: 'Ends the call with a value; a missing or bare `return` gives `None`.',
      },
      {
        name: 'global / nonlocal',
        signature: 'global name; nonlocal name',
        summary: 'Let assignments rebind a module-level or enclosing-function name.',
      },
      {
        name: 'lambda',
        signature: 'lambda params: expression',
        summary: 'An anonymous single-expression function.',
      },
    ],
    patterns: [
      {
        title: 'Keyword-only options',
        text: 'Library functions often take one or two positional inputs and then options after `*` (`def export(rows, *, delimiter=",", header=True)`). Call sites stay readable and options can be added later without breaking anyone.',
      },
      {
        title: 'Dispatch tables',
        text: 'A dict that maps command names to functions (`handlers[command](payload)`) replaces long `if`/`elif` chains and makes adding a command a one-line change.',
      },
    ],
    docs: [
      doc(
        'Python tutorial: Defining Functions',
        'https://docs.python.org/3/tutorial/controlflow.html#defining-functions',
      ),
      doc(
        'Python tutorial: More on Defining Functions',
        'https://docs.python.org/3/tutorial/controlflow.html#more-on-defining-functions',
      ),
      doc(
        'Python FAQ: Why am I getting an UnboundLocalError?',
        'https://docs.python.org/3/faq/programming.html#why-am-i-getting-an-unboundlocalerror-when-the-variable-has-a-value',
      ),
      doc('PEP 570: Positional-Only Parameters', 'https://peps.python.org/pep-0570/'),
    ],
  },
  {
    skillId: 'py-comprehensions',
    version: 1,
    versions: 'Python 3.14 (comprehension scope as in Python 3; inlined since 3.12)',
    summary:
      'Building lists, dicts and sets with comprehensions, telling filtering from transforming, reading nested clauses, and choosing a lazy generator expression when you do not need a list.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A comprehension builds a new collection from an iterable in one expression: `[expression for item in iterable if condition]`. It is equivalent to a loop that appends `expression` for each `item` that passes the optional filter, but shorter and clearly about producing data.',
      },
      {
        kind: 'code',
        caption: 'Transforming, filtering, and transforming with a choice.',
        code: python(
          `temps_c = [12, -4, 30, 21]
print([t * 9 / 5 + 32 for t in temps_c])
print([t for t in temps_c if t > 15])
print(["warm" if t > 15 else "cold" for t in temps_c])`,
          "[53.6, 24.8, 86.0, 69.8]\n[30, 21]\n['cold', 'cold', 'warm', 'warm']",
        ),
      },
      {
        kind: 'paragraph',
        text: 'The position of `if` changes its meaning. A trailing `if` filters: items that fail are left out, so the result can be shorter. A conditional expression `a if cond else b` at the front chooses a value for every item, so the result has the same length as the input.',
      },
      {
        kind: 'list',
        items: [
          'List: `[x * 2 for x in xs]`',
          'Set: `{x % 3 for x in xs}` (duplicates collapse)',
          'Dict: `{k: v for k, v in pairs}` (a later duplicate key overwrites)',
          'Generator expression: `(x * 2 for x in xs)`, lazy and single-use',
        ],
      },
    ],
    concepts: [
      {
        term: 'Nested clauses read like nested loops',
        text: 'With several `for` clauses, the first is the outer loop and the last varies fastest, exactly as if you wrote the loops on separate lines in the same order. An `if` applies to the combination produced by the clauses before it. A comprehension inside the output expression creates an inner list per item, which is how you build or transpose matrices.',
      },
      {
        term: 'Generator expressions are lazy',
        text: 'Parentheses instead of brackets give a generator: nothing is computed until something iterates it, and each value is produced on demand. That saves memory for large inputs and lets `any`, `all`, `sum`, `min` and `max` stop early or stream. A generator can be consumed only once; a second pass sees nothing.',
      },
      {
        term: 'Comprehension scope',
        text: 'The loop variable of a comprehension is local to it and does not overwrite a variable with the same name outside. Names from the surrounding function are read when the comprehension runs. In a class body, however, class-level names are not visible inside the comprehension (except in its first iterable), so referring to another class attribute raises `NameError`.',
      },
      {
        term: 'When a loop is better',
        text: 'Comprehensions are for building collections. If the goal is a side effect (printing, sending, writing), use a `for` loop. If the expression needs several statements, or the nesting goes beyond two levels, a loop or a helper function reads better.',
      },
    ],
    examples: [
      {
        title: 'Dict and set comprehensions',
        goal: 'Compute restock amounts, invert a mapping and collect distinct values.',
        code: python(
          `stock = {"pen": 12, "ink": 0, "pad": 5}
restock = {item: 20 - qty for item, qty in stock.items() if qty < 10}
print(restock)
colors = {"sky": "blue", "sea": "blue", "leaf": "green"}
print({v: k for k, v in colors.items()})
print({len(w) for w in ["ox", "cat", "dog", "emu"]})`,
          "{'ink': 20, 'pad': 15}\n{'blue': 'sea', 'green': 'leaf'}\n{2, 3}",
        ),
        steps: [
          'Iterating `items()` gives key-value pairs; the filter keeps low stock and the value expression computes the shortfall.',
          'Inverting maps each value to its key. Two keys share `"blue"`, so the later one wins and `"sky"` is lost.',
          'The set comprehension keeps each distinct length once.',
        ],
      },
      {
        title: 'Nested comprehensions',
        goal: 'Combine two lists, flatten a matrix and transpose it.',
        code: python(
          `sizes = ["S", "M"]
colors = ["red", "blue"]
print([f"{s}-{c}" for s in sizes for c in colors])
board = [[1, 2, 3], [4, 5, 6]]
print([n for row in board for n in row if n % 2])
print([[row[i] for row in board] for i in range(3)])`,
          "['S-red', 'S-blue', 'M-red', 'M-blue']\n[1, 3, 5]\n[[1, 4], [2, 5], [3, 6]]",
        ),
        steps: [
          '`for s in sizes` is the outer loop, so all colors are paired with `"S"` before `"M"`.',
          'Flattening reads “for each row, for each number in that row”, keeping odd numbers.',
          'In the transpose, the inner comprehension is the output expression: for each column index it collects that column from every row.',
        ],
      },
      {
        title: 'Lazy evaluation',
        goal: 'See when a generator expression does its work, and what happens on a second pass.',
        code: python(
          `def parse(text):
    print("parsing", text)
    return int(text)

values = (parse(t) for t in ["4", "9", "16"])
print("ready")
print(next(values))
print(sum(values))
print(sum(values))`,
          'ready\nparsing 4\n4\nparsing 9\nparsing 16\n25\n0',
        ),
        steps: [
          'Creating the generator parses nothing, so `"ready"` prints first.',
          '`next` produces exactly one value.',
          '`sum` consumes the remaining two values.',
          'The generator is now exhausted, so the second `sum` adds nothing and quietly returns `0`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Putting if/else at the end',
        text: '`[x for x in xs if x > 0 else 0]` is a syntax error. A filter has no `else`; to choose a value for every item, move the conditional expression to the front: `[x if x > 0 else 0 for x in xs]`.',
      },
      {
        title: 'Comprehensions for side effects',
        text: '`[print(x) for x in items]` builds a throwaway list of `None` values. Use a plain `for` loop when you only want the effect.',
      },
      {
        title: 'Iterating a generator twice',
        text: 'A generator expression assigned to a name can be consumed once. If you need several passes (a total and then each item’s share, for example), build a list.',
      },
      {
        title: 'Referring to class attributes in a class-body comprehension',
        text: 'Inside a class body, a comprehension cannot see the other class attributes. Compute the value at module level, in a method, or after the class is defined.',
        wrong: python(
          `try:
    class Units:
        factor = 10
        scaled = [factor * n for n in range(3)]
except NameError as e:
    print(e)`,
          "name 'factor' is not defined",
        ),
        right: python(
          `FACTOR = 10

class Units:
    factor = FACTOR
    scaled = [FACTOR * n for n in range(3)]

print(Units.scaled)`,
          '[0, 10, 20]',
        ),
      },
      {
        title: 'Expecting a list from parentheses',
        text: '`(x for x in xs)` is a generator, not a tuple. Use `tuple(x for x in xs)` if you want a tuple, and `[...]` for a list you can index and reuse.',
      },
    ],
    api: [
      {
        name: 'List comprehension',
        signature: '[expr for x in it if cond]',
        summary: 'Builds a list; the trailing `if` filters.',
      },
      {
        name: 'Dict comprehension',
        signature: '{key: value for x in it}',
        summary: 'Builds a dict; later duplicate keys overwrite earlier ones.',
      },
      {
        name: 'Set comprehension',
        signature: '{expr for x in it}',
        summary: 'Builds a set of distinct values.',
      },
      {
        name: 'Generator expression',
        signature: '(expr for x in it)',
        summary: 'Lazy, single-pass; parentheses can be dropped when it is the only argument.',
      },
    ],
    patterns: [
      {
        title: 'Streaming aggregates',
        text: '`sum(line.count(",") for line in file)` and `any(user.is_admin for user in users)` process one item at a time without building an intermediate list.',
      },
      {
        title: 'Index by key',
        text: '`{user.id: user for user in users}` turns a list into a lookup table in one line, replacing repeated linear searches.',
      },
    ],
    docs: [
      doc(
        'Python tutorial: List Comprehensions',
        'https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions',
      ),
      doc(
        'Python: Displays for lists, sets and dictionaries',
        'https://docs.python.org/3/reference/expressions.html#displays-for-lists-sets-and-dictionaries',
      ),
      doc(
        'Python: Generator expressions',
        'https://docs.python.org/3/reference/expressions.html#generator-expressions',
      ),
      doc('PEP 289: Generator Expressions', 'https://peps.python.org/pep-0289/'),
    ],
  },
  {
    skillId: 'py-classes',
    version: 1,
    versions: 'Python 3.14 (the behavior shown is the same in all of Python 3)',
    summary:
      'Defining classes in Python: `__init__` and `self`, instance versus class attributes, the three kinds of methods, inheritance with `super()`, properties, composition and the method resolution order.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Calling a class creates an instance and runs `__init__` with that instance as `self`. Python has no implicit `this`: every instance method receives the instance as its first parameter, and the method stores state by assigning attributes on `self`. A call such as `w.add(5)` is shorthand for `Wallet.add(w, 5)`.',
      },
      {
        kind: 'code',
        caption: 'A small class with a class attribute and a chainable method.',
        code: python(
          `class Wallet:
    currency = "EUR"

    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def add(self, amount):
        self.balance += amount
        return self

w = Wallet("kim")
w.add(5).add(10)
print(w.owner, w.balance, w.currency)
print(Wallet.add(w, 1).balance)`,
          'kim 15 EUR\n16',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Attribute lookup on an instance checks the instance first, then its class, then the base classes in order. Assigning to `obj.name` always writes to the instance, which can shadow a class attribute of the same name for that one instance.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A mutable class attribute such as `items = []` is shared by every instance. Create per-instance state in `__init__`.',
      },
    ],
    concepts: [
      {
        term: 'Instance, class and static methods',
        text: 'An instance method receives `self`. A `@classmethod` receives the class as `cls`, which makes it the right tool for alternative constructors: called on a subclass, `cls(...)` builds the subclass. A `@staticmethod` receives nothing automatically; it is a plain function grouped with the class.',
      },
      {
        term: 'Inheritance and overriding',
        text: 'A subclass inherits methods and can override them. Method calls on `self` are resolved on the actual object, so a base-class method that calls `self.helper()` uses the subclass’s override. `super().method(...)` calls the next implementation and lets an override extend rather than duplicate its parent.',
      },
      {
        term: 'Initializers do not chain automatically',
        text: 'If a subclass defines `__init__`, the parent’s `__init__` runs only when you call `super().__init__(...)`. Forgetting it leaves the attributes the parent would have set missing, and the error appears later as an `AttributeError`.',
      },
      {
        term: 'Properties',
        text: 'Decorating a getter method with `@property` lets callers write `obj.size` as if it were a stored attribute, while the value is computed on every access. A second method decorated with `@size.setter` runs whenever someone assigns to it, which is the place for validation, and it also runs for assignments made in `__init__`. If you define only the getter, assignments fail with `AttributeError`. Properties take precedence over the instance’s own attributes.',
      },
      {
        term: 'Method resolution order',
        text: 'With multiple inheritance, Python linearizes the class hierarchy into the MRO (`Class.__mro__`). `super()` means “the next class in the MRO of this object”, not “my parent”, which is what lets cooperative classes each run once.',
      },
      {
        term: 'Privacy conventions and slots',
        text: 'A leading underscore (`_cache`) marks an attribute as internal by convention. Two leading underscores trigger name mangling to `_ClassName__attr`, which avoids clashes in subclasses but is not access control. `__slots__` replaces the per-instance `__dict__`, saving memory and rejecting attributes that were not declared.',
      },
    ],
    examples: [
      {
        title: 'Alternative constructors and helpers',
        goal: 'Use a class method that respects subclasses and a static method that needs no state.',
        code: python(
          `class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius

    @classmethod
    def from_fahrenheit(cls, f):
        return cls((f - 32) * 5 / 9)

    @staticmethod
    def is_freezing(celsius):
        return celsius <= 0

class LabTemperature(Temperature):
    pass

t = LabTemperature.from_fahrenheit(212)
print(type(t).__name__, t.celsius)
print(Temperature.is_freezing(-2), t.is_freezing(t.celsius))`,
          'LabTemperature 100.0\nTrue False',
        ),
        steps: [
          'Called on `LabTemperature`, the class method receives that class as `cls`, so the result is a `LabTemperature`.',
          'Hard-coding `Temperature(...)` inside a static method would have lost the subclass.',
          'Static methods can be called on the class or an instance; no `self` or `cls` is passed either way.',
        ],
      },
      {
        title: 'Extending a parent class',
        goal: 'Override a hook method and chain to the parent initializer.',
        code: python(
          `class Notifier:
    def __init__(self, target):
        self.target = target

    def channel(self):
        return "generic"

    def send(self, text):
        return f"[{self.channel()}] {self.target}: {text}"

class SmsNotifier(Notifier):
    def __init__(self, target, country):
        super().__init__(target)
        self.country = country

    def channel(self):
        return "sms/" + self.country

n = SmsNotifier("555-0100", "NZ")
print(n.send("ready"))
print(isinstance(n, Notifier), SmsNotifier.__mro__[1].__name__)`,
          '[sms/NZ] 555-0100: ready\nTrue Notifier',
        ),
        steps: [
          '`super().__init__(target)` lets the parent set `target`; the subclass adds `country`.',
          '`send` is inherited, but its call to `self.channel()` finds the subclass override.',
          'A subclass instance is also an instance of the parent.',
        ],
      },
      {
        title: 'Validating with a property',
        goal: 'Reject invalid prices both at construction and on later assignment.',
        code: python(
          `class Product:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < 0:
            raise ValueError("price cannot be negative")
        self._price = value

    @property
    def label(self):
        return f"{self.name} ({self._price:.2f})"

p = Product("mug", 8)
p.price = 9.5
print(p.label)
for bad in (lambda: Product("cup", -1), lambda: setattr(p, "label", "x")):
    try:
        bad()
    except (ValueError, AttributeError) as e:
        print(type(e).__name__)
print(p.price)`,
          'mug (9.50)\nValueError\nAttributeError\n9.5',
        ),
        steps: [
          '`self.price = price` in `__init__` already goes through the setter, so a negative price fails at construction.',
          'The value is stored under `_price`; the public name stays the property.',
          '`label` has no setter, so assigning to it raises `AttributeError`.',
        ],
      },
      {
        title: 'Cooperative super() and the MRO',
        goal: 'See every class in a diamond run exactly once.',
        code: python(
          `class Document:
    def render(self):
        return ["doc"]

class Timestamped(Document):
    def render(self):
        return ["time"] + super().render()

class Signed(Document):
    def render(self):
        return ["sign"] + super().render()

class Report(Timestamped, Signed):
    def render(self):
        return ["report"] + super().render()

print(Report().render())
print([c.__name__ for c in Report.__mro__])`,
          "['report', 'time', 'sign', 'doc']\n['Report', 'Timestamped', 'Signed', 'Document', 'object']",
        ),
        steps: [
          'The MRO lists `Report`, then its bases left to right, then their shared base once.',
          'Inside `Timestamped`, `super()` continues with `Signed`, the next class in the MRO of a `Report`, not with `Document`.',
          'For a plain `Timestamped` object the same `super()` call would go straight to `Document`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting self',
        text: '`def total():` inside a class fails when called on an instance with “takes 0 positional arguments but 1 was given”, because the instance is always passed. Add `self`, or make it a `@staticmethod` if it truly needs no instance.',
      },
      {
        title: 'Storing values in locals instead of attributes',
        text: 'Parameters of `__init__` disappear when it returns. Only what you assign to `self.something` survives on the object.',
      },
      {
        title: 'Shared mutable class attributes',
        text: 'A list defined in the class body is one list for all instances; appending through `self.items` changes it for everyone. Assign `self.items = []` in `__init__`.',
      },
      {
        title: 'Skipping `super().__init__`',
        text: 'A subclass `__init__` replaces the parent’s. Call `super().__init__(...)` with the arguments the parent expects, without passing `self` again.',
      },
      {
        title: 'Calling a property',
        text: 'Reading `obj.area` already runs the getter and returns the value. Writing `obj.area()` then tries to call that value and raises `TypeError` (for example, “float object is not callable”).',
      },
      {
        title: 'Inheriting to reuse a few methods',
        text: 'Subclassing `list` to build a stack exposes `insert`, `sort` and every other list method, which can break the stack’s rules. Hold a list in an attribute and expose only the operations you mean to support. Prefer “has a” (composition) unless the subclass really “is a” parent.',
      },
    ],
    api: [
      {
        name: 'Initializer',
        summary: '`def __init__(self, ...):` sets up a new instance and returns nothing.',
      },
      {
        name: 'super',
        signature: 'super().method(...)',
        summary: 'Calls the next implementation in the object’s MRO.',
      },
      {
        name: '@classmethod / @staticmethod',
        signature: 'def f(cls, ...) / def f(...)',
        summary: 'Receive the class, or nothing, instead of the instance.',
      },
      {
        name: '@property',
        signature: '@property / @name.setter',
        summary: 'Computed attribute with optional validation on assignment.',
      },
      {
        name: 'isinstance / issubclass',
        signature: 'isinstance(obj, Cls)',
        summary: 'Type checks that respect inheritance.',
      },
    ],
    patterns: [
      {
        title: 'Inject collaborators',
        text: 'Pass objects such as a mail sender or repository into `__init__` and store them on `self`. Production code passes the real one, tests pass a fake with the same methods: duck typing makes the class easy to test without inheritance.',
      },
      {
        title: 'Factory class methods',
        text: '`from_dict`, `from_json` and `from_row` class methods keep parsing next to the class they build and work correctly for subclasses.',
      },
    ],
    docs: [
      doc('Python tutorial: Classes', 'https://docs.python.org/3/tutorial/classes.html'),
      doc('Python: property', 'https://docs.python.org/3/library/functions.html#property'),
      doc(
        'Python: The Python 2.3 Method Resolution Order',
        'https://docs.python.org/3/howto/mro.html',
      ),
      doc('Python: Descriptor Guide', 'https://docs.python.org/3/howto/descriptor.html'),
    ],
  },
  {
    skillId: 'py-dataclasses-dunders',
    version: 1,
    versions: 'Python 3.14 (`kw_only` needs Python 3.10 or later)',
    summary:
      'Defining value types with `@dataclass` and its options, and implementing the special methods behind printing, equality, hashing, ordering and operators.',
    introduction: [
      {
        kind: 'paragraph',
        text: '`@dataclass` reads the annotated class attributes and generates `__init__`, `__repr__` and `__eq__` for you. Fields without defaults must come first; a field whose default is mutable must use `field(default_factory=...)` so every instance gets its own object.',
      },
      {
        kind: 'code',
        caption: 'Generated `__init__`, `__repr__` and field-based `__eq__`.',
        code: python(
          `from dataclasses import dataclass, field

@dataclass
class Ticket:
    title: str
    priority: int = 3
    labels: list[str] = field(default_factory=list)

a = Ticket("Login fails")
b = Ticket("Login fails")
print(a == b)
a.labels.append("auth")
print(a)
print(a == b, b.labels)`,
          "True\nTicket(title='Login fails', priority=3, labels=['auth'])\nFalse []",
        ),
      },
      {
        kind: 'list',
        items: [
          '`frozen=True`: assignments raise `FrozenInstanceError`, and a field-based `__hash__` is generated.',
          '`order=True`: `<`, `<=`, `>`, `>=` compare instances like tuples of their fields, in definition order.',
          '`kw_only=True`: fields must be passed by keyword, which also lifts the default-ordering rule.',
          '`slots=True`: generates `__slots__` for smaller instances.',
          '`field(compare=False, repr=False, init=False)`: exclude a field from comparison, the repr or the constructor.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'If you write one special method for a class, make it `__repr__`. It is used by the debugger, by containers when they print, and by `str()` when there is no `__str__`.',
      },
    ],
    concepts: [
      {
        term: 'repr versus str',
        text: '`__repr__` is the unambiguous developer view, ideally looking like the constructor call. `__str__` is the friendly view used by `print` and `str()`. A list or dict prints its items with `repr`, and `f"{x!r}"` asks for `repr` explicitly.',
      },
      {
        term: 'Equality and hashing must agree',
        text: 'Objects that compare equal must have the same hash, or sets and dicts misbehave. Defining `__eq__` without `__hash__` makes Python set `__hash__` to `None`, so instances become unhashable. A regular dataclass is unhashable for the same reason; `frozen=True` (or `unsafe_hash=True`, with care) generates a hash from the fields.',
      },
      {
        term: 'NotImplemented',
        text: 'A binary special method that does not know how to handle the other operand should return `NotImplemented` (not raise, not return `False`). Python then tries the reflected method on the other operand, such as `__radd__`, and for `==` finally falls back to identity. Implementing `__radd__` is what makes `sum()` work, because it starts from `0`.',
      },
      {
        term: 'Truthiness and ordering helpers',
        text: 'Without `__bool__`, truth testing uses `__len__`, so an object with length `0` is falsy. `functools.total_ordering` fills in the remaining comparison methods from `__eq__` and one of `__lt__`, `__le__`, `__gt__` or `__ge__`.',
      },
      {
        term: '`__post_init__`',
        text: 'The generated `__init__` calls `__post_init__` at the end, which is the place for validation and derived fields (often declared with `field(init=False)`). A value computed there is a snapshot; it does not update when other fields change later. Use a `@property` for live values.',
      },
    ],
    examples: [
      {
        title: 'An immutable, sortable value',
        goal: 'Use `frozen` and `order` for a value that can be sorted, hashed and safely shared.',
        code: python(
          `from dataclasses import dataclass, replace, FrozenInstanceError

@dataclass(frozen=True, order=True)
class Release:
    year: int
    month: int

r = Release(2025, 9)
print(sorted([Release(2026, 1), r, Release(2025, 11)]))
print(r < Release(2025, 10), hash(r) == hash(Release(2025, 9)))
try:
    r.month = 10
except FrozenInstanceError:
    print("frozen")
print(replace(r, month=12), r)
print(len({r, Release(2025, 9)}))`,
          '[Release(year=2025, month=9), Release(year=2025, month=11), Release(year=2026, month=1)]\nTrue True\nfrozen\nRelease(year=2025, month=12) Release(year=2025, month=9)\n1',
        ),
        steps: [
          '`order=True` compares `(year, month)` as a tuple, numerically, so month 11 sorts after month 9.',
          'Equal frozen instances hash alike, so a set keeps only one of them.',
          'Assigning to a field of a frozen instance raises; `replace` returns a modified copy instead.',
        ],
      },
      {
        title: 'Operators on a value type',
        goal: 'Give a plain class `repr`, `str`, addition, equality and hashing that play well with built-ins.',
        code: python(
          `class Duration:
    def __init__(self, minutes):
        self.minutes = minutes

    def __repr__(self):
        return f"Duration({self.minutes})"

    def __str__(self):
        h, m = divmod(self.minutes, 60)
        return f"{h}h{m:02d}m"

    def __add__(self, other):
        if isinstance(other, Duration):
            return Duration(self.minutes + other.minutes)
        if isinstance(other, int):
            return Duration(self.minutes + other)
        return NotImplemented

    __radd__ = __add__

    def __eq__(self, other):
        if not isinstance(other, Duration):
            return NotImplemented
        return self.minutes == other.minutes

    def __hash__(self):
        return hash(self.minutes)

legs = [Duration(50), Duration(95)]
total = sum(legs)
print(total, repr(total), legs)
print(total == Duration(145), total == 145, len({Duration(5), Duration(5)}))`,
          '2h25m Duration(145) [Duration(50), Duration(95)]\nTrue False 1',
        ),
        steps: [
          '`sum` starts with `0 + Duration(50)`. `int` cannot add a `Duration`, so Python calls `Duration.__radd__(0)`.',
          '`print(total)` uses `__str__`; the list shows its items with `__repr__`.',
          'Comparing with an `int` returns `NotImplemented` on both sides, so Python falls back to identity and gets `False`.',
          '`__hash__` uses the same field as `__eq__`, so equal durations collapse in a set.',
        ],
      },
      {
        title: 'Derived fields and validation',
        goal: 'Validate input and compute a field after construction, and keep a note out of equality.',
        code: python(
          `from dataclasses import dataclass, field

@dataclass
class Shipment:
    weight_kg: float
    express: bool = False
    cost: float = field(init=False)
    note: str = field(default="", compare=False)

    def __post_init__(self):
        if self.weight_kg <= 0:
            raise ValueError("weight must be positive")
        rate = 2.5 if self.express else 1.2
        self.cost = round(4 + self.weight_kg * rate, 2)

s = Shipment(3)
print(s)
print(s == Shipment(3, note="fragile"))
try:
    Shipment(0)
except ValueError as e:
    print(e)`,
          "Shipment(weight_kg=3, express=False, cost=7.6, note='')\nTrue\nweight must be positive",
        ),
        steps: [
          '`init=False` keeps `cost` out of the constructor; `__post_init__` fills it in.',
          '`compare=False` excludes `note` from the generated `__eq__`.',
          'Raising in `__post_init__` stops invalid objects from ever existing.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A mutable default in a dataclass',
        text: 'Writing `tags: list = []` makes the decorator raise `ValueError` when the class is defined, to protect you from a shared list. Use `field(default_factory=list)`, and pass the callable itself, not `list()`.',
      },
      {
        title: 'A required field after a defaulted one',
        text: 'Fields become `__init__` parameters in order, and a parameter without a default cannot follow one with a default, so the class definition raises `TypeError`. Reorder the fields, or use `kw_only=True` (on the class or with `field(kw_only=True)`).',
      },
      {
        title: 'Defining `__eq__` and losing hashability',
        text: 'After adding `__eq__`, instances can no longer be dict keys or set members. Add a `__hash__` based on the same fields that `__eq__` compares, and only for objects whose fields will not change.',
      },
      {
        title: 'Returning False for an unknown operand',
        text: 'Returning `False` from `__eq__` or raising `TypeError` from `__add__` for an unknown type blocks the other operand’s reflected method. Return `NotImplemented` and let Python decide.',
      },
      {
        title: 'Expecting a `__post_init__` value to stay current',
        text: 'A total computed in `__post_init__` is not recalculated when a field changes later. Use a `@property` for values that must follow the fields, or make the class frozen.',
      },
    ],
    api: [
      {
        name: '@dataclass',
        signature: '@dataclass(frozen=False, order=False, kw_only=False, slots=False)',
        summary: 'Generates `__init__`, `__repr__`, `__eq__` and more from annotated fields.',
      },
      {
        name: 'dataclasses.field',
        signature: 'field(default=..., default_factory=..., init=, repr=, compare=, kw_only=)',
        summary: 'Per-field options.',
      },
      {
        name: 'dataclasses.replace',
        signature: 'replace(obj, field=value, ...)',
        summary: 'A new instance with some fields changed; the way to “modify” frozen objects.',
      },
      {
        name: 'repr and str',
        summary: '`__repr__` and `__str__` return the developer and the user string forms.',
      },
      {
        name: 'Equality and hashing',
        summary:
          '`__eq__` defines value equality and `__hash__` must give equal objects equal hashes.',
      },
      {
        name: 'Arithmetic operators',
        summary:
          '`__add__` and the reflected `__radd__` implement `+`; return `NotImplemented` for unsupported operands.',
      },
      {
        name: 'functools.total_ordering',
        signature: '@total_ordering',
        summary: 'Derives the missing comparison methods.',
      },
    ],
    patterns: [
      {
        title: 'Frozen value objects',
        text: 'Money amounts, coordinates, version numbers and IDs are good candidates for `@dataclass(frozen=True)`: they can be dict keys, are safe to share between threads, and changes go through `replace`.',
      },
      {
        title: 'Sorting by a priority field',
        text: 'With `order=True` and `field(compare=False)` on everything except the sort key, instances can go straight into `sorted` or a `heapq` priority queue.',
      },
    ],
    docs: [
      doc('Python: dataclasses', 'https://docs.python.org/3/library/dataclasses.html'),
      doc(
        'Python: Special method names',
        'https://docs.python.org/3/reference/datamodel.html#special-method-names',
      ),
      doc(
        'Python: object.__hash__',
        'https://docs.python.org/3/reference/datamodel.html#object.__hash__',
      ),
      doc(
        'Python: functools.total_ordering',
        'https://docs.python.org/3/library/functools.html#functools.total_ordering',
      ),
    ],
  },
  {
    skillId: 'py-exceptions',
    version: 1,
    versions: 'Python 3.14 (exception groups and `except*` need Python 3.11 or later)',
    summary:
      'Handling failures deliberately: the order of `try`, `except`, `else` and `finally`, specific handlers, custom exception hierarchies, chaining with `from`, exception groups, and context managers that always clean up.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `try` statement can have four parts. The `try` block runs first. If it raises, the first matching `except` handler runs. If it does not raise, the `else` block runs. Either way, `finally` runs last, even when a handler returns or re-raises.',
      },
      {
        kind: 'code',
        caption: 'One success and one failure through the same function.',
        code: python(
          `def load(text):
    try:
        value = float(text)
    except ValueError:
        print("bad input:", text)
        return None
    else:
        print("parsed", value)
        return value
    finally:
        print("done with", text)

load("2.5")
load("abc")`,
          'parsed 2.5\ndone with 2.5\nbad input: abc\ndone with abc',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Keep the `try` block as small as possible: only the call that can fail in the way you expect. Code that should run only on success goes in `else`, so an unrelated error inside it is not caught by mistake.',
      },
      {
        kind: 'list',
        items: [
          'Handlers are tested top to bottom and match by `isinstance`, so a base class also catches its subclasses.',
          'A tuple catches several types: `except (KeyError, IndexError) as e:`.',
          '`raise` on its own inside a handler re-raises the current exception unchanged.',
          'Python uses `raise`, not `throw`, and exceptions should derive from `Exception`.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A bare `except:` or a broad `except Exception:` around a large block also catches typos and programming errors, and turns them into silent wrong results. Catch the specific exceptions you expect and let everything else propagate.',
      },
    ],
    concepts: [
      {
        term: 'Handler order',
        text: 'Because a handler for a base class matches all its subclasses, put the most specific handlers first. `LookupError` covers both `KeyError` and `IndexError`; `ArithmeticError` covers `ZeroDivisionError`. A handler placed after a broader one for the same family is dead code.',
      },
      {
        term: 'Custom exceptions',
        text: 'Define a base exception for your application or library and subclass it for specific failures. Callers can then catch one precise error or the whole family. Store useful data as attributes and pass a readable message to `super().__init__` so `str(e)` shows it. Raising an exception is better than returning magic values such as `-1` or `None` that callers can mistake for real results.',
      },
      {
        term: 'Chaining',
        text: 'When a handler raises a new exception, Python records the original as `__context__` and shows both tracebacks. `raise NewError(...) from original` marks the original as the direct cause (`__cause__`), which is the right way to translate a low-level error into a domain error. `raise ... from None` hides the original when it adds nothing.',
      },
      {
        term: 'Context managers',
        text: 'A `with` statement calls `__enter__` on entry and `__exit__` on exit, including exit by exception. `__exit__` receives the exception details and can suppress the exception by returning a true value. `contextlib.contextmanager` turns a generator into a context manager: the code before `yield` is setup, after it is teardown, and an exception from the block is raised at the `yield`, so teardown belongs in `finally`.',
      },
      {
        term: 'Exception groups',
        text: '`ExceptionGroup` bundles several exceptions, for example all validation failures or all failed tasks. `except*` handles the matching part of a group; unlike `except`, several `except*` clauses can run for one group.',
      },
    ],
    examples: [
      {
        title: 'A small exception hierarchy with chaining',
        goal: 'Raise domain errors with data, and keep the low-level cause.',
        code: python(
          `class StorageError(Exception):
    pass

class QuotaExceeded(StorageError):
    def __init__(self, used, limit):
        super().__init__(f"used {used} of {limit} MB")
        self.used = used

def parse_limit(raw):
    try:
        return int(raw)
    except ValueError as e:
        raise StorageError(f"invalid limit {raw!r}") from e

try:
    raise QuotaExceeded(130, 100)
except StorageError as e:
    print(type(e).__name__, "-", e, e.used)

try:
    parse_limit("lots")
except StorageError as e:
    print(e, "| cause:", type(e.__cause__).__name__)`,
          "QuotaExceeded - used 130 of 100 MB 130\ninvalid limit 'lots' | cause: ValueError",
        ),
        steps: [
          'Catching the base class `StorageError` also catches `QuotaExceeded`, and the handler still sees the real type and its attributes.',
          'Passing the message to `super().__init__` is what `str(e)` prints.',
          '`from e` keeps the `ValueError` as `__cause__`, so a traceback shows both the domain error and what triggered it.',
        ],
      },
      {
        title: 'A class-based context manager',
        goal: 'Clean up on every exit and suppress one kind of error only.',
        code: python(
          `class Resource:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print("open", self.name)
        return self

    def __exit__(self, exc_type, exc, tb):
        print("close", self.name, exc_type.__name__ if exc_type else None)
        return exc_type is KeyError

with Resource("cache"):
    {}["missing"]
print("KeyError suppressed")
try:
    with Resource("db"):
        1 / 0
except ZeroDivisionError:
    print("ZeroDivisionError propagated")`,
          'open cache\nclose cache KeyError\nKeyError suppressed\nopen db\nclose db ZeroDivisionError\nZeroDivisionError propagated',
        ),
        steps: [
          '`__exit__` runs before the exception reaches any outer handler and receives its type.',
          'Returning `True` for `KeyError` tells Python the exception was handled, so execution continues after the `with` block.',
          'For any other exception it returns `False`, and the exception propagates after cleanup.',
        ],
      },
      {
        title: 'A generator-based context manager',
        goal: 'Temporarily change a setting and always restore it.',
        code: python(
          `from contextlib import contextmanager

settings = {"mode": "normal"}

@contextmanager
def override(key, value):
    old = settings[key]
    settings[key] = value
    try:
        yield settings
    finally:
        settings[key] = old

with override("mode", "maintenance") as s:
    print("inside:", s["mode"])
try:
    with override("mode", "test"):
        raise RuntimeError("boom")
except RuntimeError as e:
    print("caught", e, "->", settings["mode"])`,
          'inside: maintenance\ncaught boom -> normal',
        ),
        steps: [
          'The value after `yield` is what `as s` receives.',
          'When the block raises, the exception appears at the `yield`; `finally` restores the old value before it propagates.',
          'Without `try`/`finally`, the restore line would be skipped on errors.',
        ],
      },
      {
        title: 'Reporting several problems at once',
        goal: 'Raise an exception group and handle each kind of error separately.',
        code: python(
          `def validate(record):
    problems = []
    if not record.get("email"):
        problems.append(ValueError("email missing"))
    if not isinstance(record.get("age"), int):
        problems.append(TypeError("age must be int"))
    if problems:
        raise ExceptionGroup("invalid record", problems)

try:
    validate({"age": "x"})
except* ValueError as group:
    print("values:", [str(e) for e in group.exceptions])
except* TypeError as group:
    print("types:", [str(e) for e in group.exceptions])`,
          "values: ['email missing']\ntypes: ['age must be int']",
        ),
        steps: [
          'Both checks run, and both failures travel together in one `ExceptionGroup`.',
          'Each `except*` clause receives a group containing only the exceptions it matches.',
          'Both clauses run, which a plain `except` chain never does.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Catching too much',
        text: '`except Exception: return None` around a whole function hides `AttributeError` from a typo just as well as the `KeyError` you expected. Catch the specific exception around the specific call.',
        wrong: fragment(
          'python',
          `try:
    user = users[user_id]
    return user.display_name()
except Exception:
    return None`,
        ),
        right: fragment(
          'python',
          `try:
    user = users[user_id]
except KeyError:
    return None
return user.display_name()`,
        ),
      },
      {
        title: 'Putting a broad handler first',
        text: 'With `except LookupError:` above `except KeyError:`, the second handler never runs. Order handlers from specific to general.',
      },
      {
        title: 'Assuming one handler catches unrelated errors',
        text: '`except ValueError` does not catch `ZeroDivisionError` or `TypeError`. Check the hierarchy in the documentation, or better, prevent the predictable case (an empty list before dividing by its length) with a normal check.',
      },
      {
        title: 'Losing the original error',
        text: 'Raising a new exception inside a handler without `from` still shows the original, but as “during handling of the above exception”, which suggests a bug in the handler. Use `raise NewError(...) from e` to state that one caused the other.',
      },
      {
        title: 'Cleanup after yield without finally',
        text: 'In a `@contextmanager` function, code after a bare `yield` does not run if the block raises, so locks stay held and files stay open. Wrap the `yield` in `try`/`finally`.',
      },
    ],
    api: [
      {
        name: 'try statement',
        signature: 'try: ... except E as e: ... else: ... finally: ...',
        summary: 'Handle, run on success, and always clean up.',
      },
      {
        name: 'raise',
        signature: 'raise Error(msg) from cause',
        summary: 'Raises an exception, optionally recording its direct cause.',
      },
      {
        name: 'contextlib.contextmanager',
        signature: '@contextmanager',
        summary: 'Builds a context manager from a generator with one `yield`.',
      },
      {
        name: 'contextlib.suppress',
        signature: 'with suppress(FileNotFoundError):',
        summary: 'Ignores the listed exceptions inside the block.',
      },
      {
        name: 'contextlib.ExitStack',
        signature: 'with ExitStack() as stack: stack.enter_context(cm)',
        summary: 'Manages a dynamic number of context managers, exited in reverse order.',
      },
      {
        name: 'ExceptionGroup',
        signature: 'ExceptionGroup(message, [errors])',
        summary: 'Several exceptions raised together; handled with `except*`.',
      },
    ],
    patterns: [
      {
        title: 'Translate at layer boundaries',
        text: 'A repository catches the database driver’s errors and raises `RecordNotFound` or `StorageError` with `from`, so the rest of the application depends on your exceptions, not on a driver.',
      },
      {
        title: 'Keep going in batch jobs',
        text: 'When processing many records, handle the expected error per record inside the loop, log it and continue, so one bad row does not stop the whole import.',
      },
      {
        title: 'Resources always in with',
        text: 'Files, locks, network connections and database transactions should be opened in a `with` statement so cleanup happens on every path, including exceptions and early returns.',
      },
    ],
    docs: [
      doc(
        'Python tutorial: Errors and Exceptions',
        'https://docs.python.org/3/tutorial/errors.html',
      ),
      doc(
        'Python: Exception hierarchy',
        'https://docs.python.org/3/library/exceptions.html#exception-hierarchy',
      ),
      doc('Python: contextlib', 'https://docs.python.org/3/library/contextlib.html'),
      doc(
        'Python: The with statement',
        'https://docs.python.org/3/reference/compound_stmts.html#the-with-statement',
      ),
    ],
  },
  {
    skillId: 'py-iterators-generators',
    version: 1,
    versions: 'Python 3.14 (`itertools.batched` needs Python 3.12 or later)',
    summary:
      'How Python produces values one at a time: iterables and iterators, generator functions with `yield`, lazy and single-pass behavior, custom iterables, and the `itertools` toolbox.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An iterable is anything you can loop over: lists, strings, dicts, files, ranges. An iterator is the object that does the looping: `iter(iterable)` creates one, and `next(iterator)` returns the next value or raises `StopIteration` when there are none left. A `for` loop does exactly this for you and stops quietly at `StopIteration`.',
      },
      {
        kind: 'paragraph',
        text: 'A function that contains `yield` is a generator function. Calling it runs none of its body; it returns a generator, which is an iterator. Each `next` runs the body until the next `yield`, hands out that value and pauses with all local state intact.',
      },
      {
        kind: 'code',
        caption: 'The body runs only when values are requested.',
        code: python(
          `def countdown(start):
    print("starting")
    while start > 0:
        yield start
        start -= 1
    print("finished")

gen = countdown(3)
print("created")
print(next(gen), next(gen))
print(list(gen))
print(next(gen, "empty"))`,
          'created\nstarting\n3 2\nfinished\n[1]\nempty',
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Iterators are single-pass. Generators, `map`, `filter`, `zip`, `enumerate`, open files and `csv.reader` all run out after one traversal and have no reset. If you need the values twice, store them in a list once.',
      },
    ],
    concepts: [
      {
        term: 'Iterable versus iterator',
        text: 'Calling `iter()` on a list creates a new, independent iterator each time. Calling `iter()` on an iterator returns the same object. That is why two loops over a list both see every item, while two loops over one iterator share its position, and why `next()` on a list raises `TypeError` until you call `iter()` first.',
      },
      {
        term: 'Laziness',
        text: 'Generators compute values on demand. They can describe huge or infinite sequences, as long as the consumer asks for a finite number of values (`islice`, a `break`, `next`). Work happens only as items are pulled, so side effects such as printing or validation inside a generator are delayed until iteration starts.',
      },
      {
        term: 'yield from',
        text: '`yield from inner` yields every value of `inner` in turn. It makes recursive generators (walking trees, flattening nested lists) and pipelines of generators short. Its value is the inner generator’s `return` value, if it has one.',
      },
      {
        term: 'Reusable iterables',
        text: 'A class becomes iterable by defining `__iter__`. Writing `__iter__` as a generator method means every loop gets a fresh generator, so the object can be iterated any number of times. A class that defines `__next__` and returns `self` from `__iter__` is an iterator instead, and is single-pass; it signals the end by raising `StopIteration`.',
      },
      {
        term: 'Cleanup in generators',
        text: 'A generator paused at `yield` can hold a resource. Leaving a loop with `break` only stops pulling values; calling `close()` (or letting the generator be garbage collected) raises `GeneratorExit` at the `yield`, which runs any `finally` block.',
      },
    ],
    examples: [
      {
        title: 'The iterator protocol by hand',
        goal: 'Watch an iterator keep its position across `next` and a `for` loop.',
        code: python(
          `letters = ["x", "y", "z"]
it = iter(letters)
print(next(it))
for ch in it:
    print("loop", ch)
print(iter(it) is it, iter(letters) is iter(letters))
try:
    next(it)
except StopIteration:
    print("StopIteration")`,
          'x\nloop y\nloop z\nTrue False\nStopIteration',
        ),
        steps: [
          'The first `next` takes `"x"`, so the loop continues from `"y"`.',
          'An iterator is its own iterator; each `iter(list)` call creates a new one.',
          'After the loop, the iterator is exhausted and a direct `next` raises `StopIteration`.',
        ],
      },
      {
        title: 'A reusable iterable class',
        goal: 'Describe pages of results with a generator method that can be looped over repeatedly.',
        code: python(
          `class Pages:
    def __init__(self, total, size):
        self.total = total
        self.size = size

    def __iter__(self):
        for start in range(0, self.total, self.size):
            yield (start, min(start + self.size, self.total))

pages = Pages(25, 10)
print(list(pages))
print(sum(1 for _ in pages))`,
          '[(0, 10), (10, 20), (20, 25)]\n3',
        ),
        steps: [
          '`__iter__` is a generator function, so each loop calls it and gets a fresh generator.',
          'The second pass counts all three pages again, which a single generator object could not do.',
        ],
      },
      {
        title: 'A tour of itertools',
        goal: 'Slice infinite streams, chain, accumulate, batch, pair and group values.',
        code: python(
          `from itertools import accumulate, batched, chain, count, groupby, islice, pairwise

print(list(islice(count(100, 5), 4)))
print(list(chain("ab", [1, 2])))
print(list(accumulate([3, 1, 4])))
print(list(batched("abcdefg", 3)))
print(list(pairwise([10, 13, 19])))
words = ["apple", "avocado", "banana", "apricot"]
print([(k, len(list(g))) for k, g in groupby(words, key=lambda w: w[0])])
print([(k, len(list(g))) for k, g in groupby(sorted(words), key=lambda w: w[0])])`,
          "[100, 105, 110, 115]\n['a', 'b', 1, 2]\n[3, 4, 8]\n[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]\n[(10, 13), (13, 19)]\n[('a', 2), ('b', 1), ('a', 1)]\n[('a', 3), ('b', 1)]",
        ),
        steps: [
          '`count` never ends; `islice` takes the first four values lazily.',
          '`chain` walks one iterable after another without building a combined list; `accumulate` yields running totals.',
          '`batched` yields tuples of up to three items, with a shorter final batch; `pairwise` yields overlapping neighbors.',
          '`groupby` groups consecutive items only, so unsorted input yields `"a"` twice. Sorting by the same key first gives one group per key.',
        ],
      },
      {
        title: 'A generator pipeline',
        goal: 'Chain small generators that each do one step, processing one line at a time.',
        code: python(
          `def read_lines(text):
    yield from text.splitlines()

def cleaned(lines):
    for line in lines:
        line = line.strip()
        if line and not line.startswith("#"):
            yield line

def parsed(lines):
    for line in lines:
        key, _, value = line.partition("=")
        yield key.strip(), value.strip()

config = """
# server settings
host = example.local
port = 8443

debug = off
"""
print(dict(parsed(cleaned(read_lines(config)))))`,
          "{'host': 'example.local', 'port': '8443', 'debug': 'off'}",
        ),
        steps: [
          '`yield from` hands out every line produced by `splitlines`.',
          'Each stage pulls one item from the previous stage, so no intermediate list is built.',
          '`dict` drives the whole pipeline by consuming the final generator.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Consuming an iterator twice',
        text: 'After `total = sum(values)` on a `map` or generator, a second loop over `values` sees nothing and raises no error. Convert to a list once when you need several passes.',
      },
      {
        title: 'Calling next on a list',
        text: '`next(items)` raises `TypeError` because a list is iterable but not an iterator. Use `next(iter(items))`, and pass a default (`next(it, None)`) when the sequence may be empty.',
      },
      {
        title: 'Grouping unsorted data',
        text: '`groupby` starts a new group whenever the key changes. Sort by the same key first, or use a dict or `Counter` when you want one group per key regardless of order.',
      },
      {
        title: 'Keeping groupby groups for later',
        text: 'Each group shares the underlying iterator; moving to the next key makes the previous group empty. Convert each group with `list(g)` while you are on it.',
      },
      {
        title: 'Expecting errors at call time',
        text: 'A generator function that validates its arguments does so only when iteration starts, possibly far from the call. Validate in an ordinary function that then returns the generator.',
      },
    ],
    api: [
      {
        name: 'iter / next',
        signature: 'iter(iterable), next(iterator, default)',
        summary: 'Create an iterator and pull its next value, with an optional default at the end.',
      },
      {
        name: 'yield / yield from',
        signature: 'yield value; yield from iterable',
        summary: 'Produce one value, or every value of another iterable.',
      },
      {
        name: 'itertools.islice / count',
        signature: 'islice(it, stop), count(start, step)',
        summary: 'Lazy slicing and an endless counter.',
      },
      {
        name: 'itertools.chain / accumulate',
        signature: 'chain(*its), accumulate(it, func=operator.add)',
        summary: 'Concatenate iterables lazily; running totals or reductions.',
      },
      {
        name: 'itertools.batched / pairwise',
        signature: 'batched(it, n), pairwise(it)',
        summary: 'Fixed-size tuples; overlapping consecutive pairs.',
      },
      {
        name: 'itertools.groupby',
        signature: 'groupby(it, key=None)',
        summary: 'Groups of consecutive items with equal keys.',
      },
    ],
    patterns: [
      {
        title: 'Streaming large files',
        text: 'Iterating a file object reads one line at a time. A generator that parses lines and yields records keeps memory flat even for files much larger than RAM.',
      },
      {
        title: 'Paging through an API',
        text: 'A generator that fetches page after page and yields individual items hides pagination from callers; they just loop, and stop early with `break` or `islice` when they have enough.',
      },
    ],
    docs: [
      doc('Python glossary: iterator', 'https://docs.python.org/3/glossary.html#term-iterator'),
      doc(
        'Python tutorial: Generators',
        'https://docs.python.org/3/tutorial/classes.html#generators',
      ),
      doc('Python: itertools', 'https://docs.python.org/3/library/itertools.html'),
      doc(
        'Python: Functional Programming HOWTO, Iterators',
        'https://docs.python.org/3/howto/functional.html#iterators',
      ),
    ],
  },
  {
    skillId: 'py-modules-packages',
    version: 1,
    versions: 'Python 3.14 (the import system shown is the same in all of Python 3)',
    summary:
      'How Python finds, runs and caches modules, how packages and relative imports work, why `from module import name` copies a binding, and how virtual environments, pinning and entry points keep installs reproducible.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A module is a `.py` file. The first `import` of a module finds it on `sys.path`, runs its top-level code once, and stores the resulting module object in `sys.modules`. Every later import, in any file, reuses that cached object. Inside the module, `__name__` holds its import name; in the file you run directly it is `"__main__"`.',
      },
      {
        kind: 'code',
        caption: 'The sample writes a module to a temporary folder, then imports it three ways.',
        code: python(
          `import sys, tempfile
from pathlib import Path

workdir = Path(tempfile.mkdtemp())
sys.path.insert(0, str(workdir))
(workdir / "units.py").write_text("""
print("loading units as", __name__)
FACTOR = 1000

def to_grams(kg):
    return kg * FACTOR
""")

import units
import units as u
from units import to_grams
print(units is u, units is sys.modules["units"])
print(to_grams(2.5), __name__)`,
          'loading units as units\nTrue True\n2500.0 __main__',
        ),
      },
      {
        kind: 'list',
        items: [
          '`import package.module` binds the top-level name `package`; reach the module as `package.module`.',
          '`import module as alias` binds the module object under another name.',
          '`from module import name` loads the whole module but binds only `name` in your namespace.',
          '`from module import *` binds every public name and hides where they came from; avoid it outside interactive sessions.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Put script behavior under `if __name__ == "__main__":` (usually a call to `main()`). The file can then be imported for its functions without starting the program.',
      },
    ],
    concepts: [
      {
        term: 'Import errors',
        text: '`ModuleNotFoundError` (a subclass of `ImportError`) means no module of that name exists on this interpreter’s `sys.path`: usually a package installed into a different environment, or a typo. A plain `ImportError` such as “cannot import name” means the module was found and run, but the requested name is not in it.',
      },
      {
        term: 'Packages and relative imports',
        text: 'A package is a directory of modules, usually with an `__init__.py` that runs when the package is first imported. Inside a package, `from . import sibling` and `from .sibling import name` import relative to the current package. Submodules are not loaded automatically: `import package` gives you only what `__init__.py` imports, and importing a submodule also sets it as an attribute of the package.',
      },
      {
        term: 'from-imports copy a binding',
        text: '`from config import LEVEL` creates a new name in your module bound to the object `LEVEL` referred to at that moment. If `config` later rebinds `LEVEL`, your name still points to the old object. Read values that change as `config.LEVEL`. The same rule explains why tests patch a function where it is looked up, not where it was defined.',
      },
      {
        term: 'Circular imports',
        text: 'If module A imports B while B imports A, one of them sees the other half-initialized, and names defined further down are missing. Break the cycle by moving shared code into a third module, importing the module instead of names (`import a` and using `a.thing` at call time), or importing inside the function that needs it.',
      },
      {
        term: 'Environments and dependencies',
        text: 'A virtual environment (`python -m venv .venv`) is an isolated set of installed packages tied to one interpreter. Install with `python -m pip` so packages go to the interpreter you run. Pin exact versions with a lock file or fully specified requirements so every install is the same, and declare command-line tools as console-script entry points in `pyproject.toml`.',
      },
    ],
    examples: [
      {
        title: 'A package with a relative import',
        goal: 'Build a small package and see when submodules become attributes.',
        code: python(
          `import sys, tempfile
from pathlib import Path

workdir = Path(tempfile.mkdtemp())
sys.path.insert(0, str(workdir))
pkg = workdir / "billing"
pkg.mkdir()
(pkg / "__init__.py").write_text("from .tax import rate\\n")
(pkg / "tax.py").write_text("""
RATES = {"NZ": 0.15, "DE": 0.19}

def rate(code):
    return RATES.get(code, 0.0)
""")
(pkg / "export.py").write_text("""
from . import tax

def render(amount):
    return f"{amount} + {amount * tax.rate('DE'):.2f}"
""")

import billing
print(billing.rate("NZ"), hasattr(billing, "tax"), hasattr(billing, "export"))
import billing.export
print(billing.export.render(10))`,
          '0.15 True False\n10 + 1.90',
        ),
        steps: [
          'Importing `billing` runs `__init__.py`, whose relative import loads `billing.tax`; loading a submodule also sets `billing.tax`.',
          'Nothing imported `billing.export` yet, so the package has no such attribute.',
          '`import billing.export` loads it, and its own `from . import tax` reuses the cached module.',
        ],
      },
      {
        title: 'A copied binding',
        goal: 'See that a from-import does not follow later changes in the source module.',
        code: python(
          `import sys, tempfile
from pathlib import Path

workdir = Path(tempfile.mkdtemp())
sys.path.insert(0, str(workdir))
(workdir / "flags.py").write_text("""
VERBOSE = False

def turn_on():
    global VERBOSE
    VERBOSE = True
""")

import flags
from flags import VERBOSE
flags.turn_on()
print(VERBOSE, flags.VERBOSE)`,
          'False True',
        ),
        steps: [
          '`from flags import VERBOSE` bound a local name to `False` at import time.',
          '`turn_on` rebinds the module’s global, which only the attribute access `flags.VERBOSE` sees.',
        ],
      },
      {
        title: 'Telling import errors apart',
        goal: 'Distinguish a missing module from a missing name.',
        code: python(
          `try:
    import reporting_toolkit_xyz
except ModuleNotFoundError as e:
    print(type(e).__name__, e.name)
try:
    from json import parse
except ImportError as e:
    print(type(e).__name__, "-", str(e).split(" (")[0])
print(issubclass(ModuleNotFoundError, ImportError))`,
          "ModuleNotFoundError reporting_toolkit_xyz\nImportError - cannot import name 'parse' from 'json'\nTrue",
        ),
        steps: [
          'No module of that name exists, so the error is `ModuleNotFoundError` and `e.name` says which one.',
          '`json` exists and was imported, but it has no `parse` (the function is `loads`), so the error is a plain `ImportError`.',
          'Catching `ImportError` covers both cases.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Shadowing a standard module',
        text: 'A file named `random.py`, `json.py` or `email.py` in your project directory is found before the standard library, so `import random` loads your file and breaks code that expects the real module. Choose names that do not clash.',
      },
      {
        title: 'Doing work at import time',
        text: 'Top-level code that connects to databases, reads files or prints runs on every first import, including from tests and tools. Keep top-level code to definitions and put actions in functions called from the `__main__` guard.',
      },
      {
        title: 'Running a package module by path',
        text: '`python tool/cli.py` runs the file as a top-level script with no package, so relative imports in it fail. Run it as a module from the project root: `python -m tool.cli`.',
      },
      {
        title: 'Installing into the wrong interpreter',
        text: 'If `pip install` succeeds but `import` fails with `ModuleNotFoundError`, the package went to another environment. Activate the virtual environment or call `python -m pip install ...` with the interpreter you actually run.',
      },
      {
        title: 'Unpinned dependencies',
        text: 'A requirement without a version, or an open range like `>=2.0`, installs whatever is newest today, so two builds of the same commit can differ. Pin versions or use a lock file and upgrade deliberately.',
      },
    ],
    api: [
      {
        name: 'sys.path',
        signature: 'sys.path',
        summary: 'The directories searched for modules, in order.',
      },
      {
        name: 'sys.modules',
        signature: 'sys.modules["name"]',
        summary: 'The cache of already imported modules.',
      },
      {
        name: 'importlib.import_module',
        signature: 'import_module("package.module")',
        summary: 'Imports a module whose name is only known at run time.',
      },
      {
        name: 'python -m',
        signature: 'python -m package.module',
        summary: 'Runs a module as a script while keeping its package context.',
      },
      {
        name: 'venv',
        signature: 'python -m venv .venv',
        summary: 'Creates an isolated environment for installed packages.',
      },
    ],
    patterns: [
      {
        title: 'A command-line entry point',
        text: 'Declare console scripts in `pyproject.toml`. On install, a small executable is generated that imports your module and calls the function, so the module itself needs no `__main__` block for that path.',
        code: fragment(
          'text',
          `[project.scripts]
inventory = "inventory.cli:main"`,
        ),
      },
      {
        title: 'Plugin registries',
        text: 'Because a module runs once and is shared, a registry module that holds a dict can collect handlers: each plugin module registers itself at import time, and the application imports the plugins it wants.',
      },
      {
        title: 'A small public API',
        text: 'Re-export the names users need from the package’s `__init__.py` and list them in `__all__`. Internal modules can then be reorganized without breaking imports.',
      },
    ],
    docs: [
      doc('Python tutorial: Modules', 'https://docs.python.org/3/tutorial/modules.html'),
      doc('Python: The import system', 'https://docs.python.org/3/reference/import.html'),
      doc('Python: __main__', 'https://docs.python.org/3/library/__main__.html'),
      doc('Python: venv', 'https://docs.python.org/3/library/venv.html'),
    ],
  },
  {
    skillId: 'py-type-hints',
    version: 1,
    versions:
      'Python 3.14 (type parameter syntax needs 3.12; deferred annotations are new in 3.14)',
    summary:
      'Annotating Python code for readers and static type checkers: collection and optional types, narrowing, generics with the type parameter syntax, `type` aliases, deferred annotations in 3.14, and what the interpreter does not check.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Type hints describe what a function expects and returns. Tools such as mypy, Pyright and IDEs read them to find bugs before the code runs. The interpreter itself does not enforce them: a call with the wrong types runs anyway and either works by accident or fails later.',
      },
      {
        kind: 'code',
        caption: 'Hints are stored, not enforced.',
        code: python(
          `def scale(values: list[float], factor: float = 2.0) -> list[float]:
    return [v * factor for v in values]

print(scale([1.5, 2]))
print(scale("ab", 3))
print(scale.__annotations__["return"])`,
          "[3.0, 4.0]\n['aaa', 'bbb']\nlist[float]",
        ),
      },
      {
        kind: 'list',
        items: [
          'Built-in collections are generic: `list[str]`, `dict[str, int]`, `set[int]`.',
          '`tuple[int, str]` is exactly two items; `tuple[int, ...]` is any number of ints.',
          '`str | None` means “a string or `None`” (the older spelling is `Optional[str]`).',
          'Abstract types from `collections.abc` (`Iterable`, `Sequence`, `Mapping`, `Callable`) accept more argument types than concrete ones.',
          'Checkers accept an `int` where a `float` is expected.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Annotate parameters with the most general type you need (`Iterable[str]`) and return values with the most specific type you produce (`list[str]`). Callers get flexibility in and precision out.',
      },
    ],
    concepts: [
      {
        term: 'Narrowing',
        text: 'After `if value is None: return`, a checker knows that `value` is no longer `None` in the rest of the function. `isinstance` checks, early returns and `assert` narrow types the same way. Without narrowing, calling a method on an optional value is flagged, and at run time it can raise `AttributeError`.',
      },
      {
        term: 'Any versus object',
        text: '`Any` switches checking off: every operation on it is allowed. `object` accepts every value too, but only operations valid for all objects are allowed, so the checker makes you narrow first. Prefer `object` (or a precise type) and keep `Any` for genuinely untyped boundaries.',
      },
      {
        term: 'Generics with type parameters',
        text: 'Since Python 3.12, `def first[T](items: Sequence[T]) -> T:` declares a type parameter scoped to the function, and `class Box[T]:` does the same for a class. It ties types together for the checker, such as “returns the element type”. At run time `Box[int]()` creates an ordinary `Box`, with no checking.',
      },
      {
        term: 'Type aliases',
        text: 'The `type` statement names a type: `type UserId = int` or `type Pair[K] = tuple[K, K]`. The alias value is evaluated lazily, when first needed. An alias is for readability; using it never converts or validates values.',
      },
      {
        term: 'Deferred annotations in 3.14',
        text: 'Python 3.14 no longer evaluates annotations when a function or class is defined. A method can therefore refer to its own class, or to a class defined later, without quotes. The annotations are evaluated only when something asks for them, such as `__annotations__` or `annotationlib.get_annotations`, and a name that is still undefined then raises `NameError`.',
      },
      {
        term: 'Who reads hints at run time',
        text: 'CPython ignores hints for speed and correctness, but libraries can read them: `dataclasses` uses them to find fields, and validation and web frameworks use them to parse input. `TypedDict` describes dict shapes for checkers only; creating one builds a plain dict without checking.',
      },
    ],
    examples: [
      {
        title: 'Narrowing an optional value',
        goal: 'Handle `None` first so the rest of the function works with a plain string.',
        code: python(
          `def initials(full_name: str | None) -> str:
    if full_name is None:
        return "?"
    return "".join(part[0].upper() for part in full_name.split())

print(initials("grace brewster hopper"), initials(None))`,
          'GBH ?',
        ),
        steps: [
          'The parameter type admits `None`, so a checker would reject `full_name.split()` before the check.',
          'After the early return, the checker treats `full_name` as `str`.',
          'At run time the check is what prevents `AttributeError` for `None`.',
        ],
      },
      {
        title: 'Generic functions, classes and aliases',
        goal: 'Use the type parameter syntax and see what exists at run time.',
        code: python(
          `from collections.abc import Sequence

def last_or[T](items: Sequence[T], fallback: T) -> T:
    return items[-1] if items else fallback

class Box[T]:
    def __init__(self, item: T) -> None:
        self.item = item

    def get(self) -> T:
        return self.item

type Pair[K] = tuple[K, K]

print(last_or([3, 7], 0), last_or("", "-"))
b = Box[int]("not checked")
print(b.get(), type(b).__name__)
print(Pair.__value__, last_or.__type_params__)`,
          '7 -\nnot checked Box\ntuple[K, K] (T,)',
        ),
        steps: [
          '`T` links the element type to the return type: for a list of ints, a checker knows the result is an `int`.',
          '`Box[int]` documents intent, but the string is accepted at run time; a checker would report it.',
          'The alias and the function keep their type parameters as run-time objects for tools to inspect.',
        ],
      },
      {
        title: 'Deferred annotations',
        goal: 'Refer to a class inside its own body, and see when annotations are evaluated.',
        code: python(
          `import annotationlib

class TreeNode:
    def __init__(self, value: int) -> None:
        self.value = value
        self.children: list[TreeNode] = []

    def add(self, child: TreeNode) -> TreeNode:
        self.children.append(child)
        return self

root = TreeNode(1).add(TreeNode(2))
print(len(root.children))

def report(data: UndefinedThing) -> None:
    pass

print(annotationlib.get_annotations(report, format=annotationlib.Format.STRING))
try:
    report.__annotations__
except NameError as e:
    print("NameError:", e)`,
          "1\n{'data': 'UndefinedThing', 'return': 'None'}\nNameError: name 'UndefinedThing' is not defined",
        ),
        steps: [
          '`TreeNode` is used in its own method signatures without quotes; nothing is evaluated while the class is being built.',
          'Defining `report` succeeds even though `UndefinedThing` does not exist.',
          'Asking for the annotations as strings works, while asking for their values evaluates them and raises `NameError`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting hints to validate input',
        text: 'Annotating `def charge(amount: Decimal)` does not stop a caller from passing a string. Validate data from users, files and networks explicitly, or with a library designed for that, and run a type checker in CI for internal calls.',
      },
      {
        title: 'Forgetting None in the return type',
        text: 'A function that can return `None` (for example, a lookup built on `dict.get`) should say `-> User | None`. Then the checker makes every caller handle the missing case.',
      },
      {
        title: 'Using tuple[int] for a list-like tuple',
        text: '`tuple[int]` means a tuple of exactly one int. For a tuple of any length, write `tuple[int, ...]`.',
      },
      {
        title: 'isinstance with a parameterized type',
        text: '`isinstance(x, list[int])` raises `TypeError`, because element types are not tracked at run time. Check `isinstance(x, list)` and then the elements, if you need to.',
      },
      {
        title: 'Reaching for Any too quickly',
        text: '`Any` silences the checker for everything that touches the value, so errors spread unnoticed. Use `object`, a union, a protocol or a type parameter instead.',
      },
    ],
    api: [
      {
        name: 'Union with None',
        signature: 'str | None',
        summary: 'A value that may be missing; narrow with `is None` before use.',
      },
      {
        name: 'Type parameters',
        signature: 'class Box[T]: ...',
        summary:
          'Generic classes, and functions such as `def first[T](items: list[T]) -> T` (Python 3.12 and later).',
      },
      {
        name: 'type statement',
        signature: 'type Name[T] = expression',
        summary: 'A lazily evaluated type alias.',
      },
      {
        name: 'typing.Any',
        signature: 'Any',
        summary: 'Opts a value out of static checking.',
      },
      {
        name: 'typing.TypedDict',
        signature: 'class Point(TypedDict): x: int',
        summary: 'Describes the keys and value types of a dict for checkers.',
      },
      {
        name: 'annotationlib.get_annotations',
        signature: 'get_annotations(obj, format=Format.VALUE)',
        summary: 'Reads annotations as values, forward references or strings (3.14).',
      },
    ],
    patterns: [
      {
        title: 'Check in CI',
        text: 'Run mypy or Pyright as part of the test suite. Hints pay off when every change is checked, not only when someone remembers to run the tool.',
      },
      {
        title: 'Typed boundaries',
        text: 'Parse external data once into well-typed objects (dataclasses, validated models). The rest of the code then works with precise types instead of `dict[str, Any]`.',
      },
    ],
    docs: [
      doc('Python: typing', 'https://docs.python.org/3/library/typing.html'),
      doc('Python: annotationlib', 'https://docs.python.org/3/library/annotationlib.html'),
      doc('PEP 695: Type Parameter Syntax', 'https://peps.python.org/pep-0695/'),
      doc(
        'PEP 649: Deferred Evaluation Of Annotations Using Descriptors',
        'https://peps.python.org/pep-0649/',
      ),
    ],
  },
  {
    skillId: 'py-functional',
    version: 1,
    versions: 'Python 3.14 (the behavior shown is the same in all of Python 3)',
    summary:
      'Treating functions as values: `map` and `filter`, sort keys, closures and late binding, decorators with `functools.wraps` and arguments, and the `functools` helpers `partial`, `reduce` and `lru_cache`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In Python a function is an object like any other. You can store it in a variable, a list or a dict, pass it to another function and return it from one. A function that takes or returns functions is called a higher-order function; `sorted(key=...)`, `map` and decorators are everyday examples.',
      },
      {
        kind: 'code',
        caption: 'Functions in a dict, and built-ins that take functions.',
        code: python(
          `def shout(text):
    return text.upper() + "!"

def whisper(text):
    return text.lower() + "..."

styles = {"loud": shout, "soft": whisper}
for name in ["soft", "loud"]:
    print(styles[name]("Hello"))
print(list(map(len, ["a", "bcd"])), list(filter(str.isdigit, ["4", "x", "12"])))`,
          "hello...\nHELLO!\n[1, 3] ['4', '12']",
        ),
      },
      {
        kind: 'list',
        items: [
          '`map(func, it)` lazily applies `func` to each item; with several iterables it stops at the shortest.',
          '`filter(pred, it)` lazily keeps the original items for which `pred` is truthy; `filter(None, it)` keeps truthy items.',
          'Both return single-use iterators. A comprehension is often clearer, especially when you would need a `lambda`.',
        ],
      },
    ],
    concepts: [
      {
        term: 'Sort keys',
        text: 'A `key` function maps each item to the value that is compared. Returning a tuple sorts by several fields in order. To sort one numeric field descending and another ascending, negate the number in the key instead of using `reverse=True`, which reverses everything. Python’s sort is stable, so items with equal keys keep their input order. `operator.itemgetter` and `attrgetter` are fast, readable keys.',
      },
      {
        term: 'Closures',
        text: 'A nested function remembers the variables of the enclosing call it was created in, even after that call has returned. Each call of the outer function creates new variables, so each returned function has its own state. To rebind such a variable from the inner function, declare it `nonlocal`.',
      },
      {
        term: 'Late binding',
        text: 'A closure looks up the variable when it runs, not when it is created. Functions created in a loop or comprehension therefore all see the variable’s final value. Capture the current value with a default argument (`lambda x, n=n: ...`) or with `functools.partial`.',
      },
      {
        term: 'Decorators',
        text: '`@decorator` above `def f` means `f = decorator(f)`, executed once when the `def` runs. A decorator usually returns a wrapper that accepts `*args, **kwargs`, does extra work, calls the original and returns its result. Stacked decorators apply bottom up. `functools.wraps(func)` copies the name, docstring and other metadata onto the wrapper.',
      },
      {
        term: 'Decorator factories',
        text: 'A decorator that takes arguments, such as `@retry(3)`, is a function that returns the real decorator. That makes three levels: the factory receives the options, the decorator receives the function, and the wrapper receives the call’s arguments.',
      },
      {
        term: 'functools',
        text: '`partial(func, *args, **kwargs)` pre-fills arguments, which callers can still override by keyword. `reduce(func, iterable, initial)` folds a sequence into one value from left to right. `lru_cache` and `cache` memoize results by arguments, which turns slow recursive functions fast; the arguments must be hashable.',
      },
    ],
    examples: [
      {
        title: 'Sorting by several keys',
        goal: 'Sort staff by department, then by years of service, longest first.',
        code: python(
          `from operator import itemgetter

staff = [
    {"name": "Noor", "dept": "ops", "years": 4},
    {"name": "Eli", "dept": "dev", "years": 7},
    {"name": "Zoe", "dept": "dev", "years": 2},
    {"name": "Max", "dept": "ops", "years": 4},
]
by_dept = sorted(staff, key=lambda p: (p["dept"], -p["years"]))
print([p["name"] for p in by_dept])
print([p["name"] for p in sorted(staff, key=itemgetter("years"), reverse=True)])`,
          "['Eli', 'Zoe', 'Noor', 'Max']\n['Eli', 'Noor', 'Max', 'Zoe']",
        ),
        steps: [
          'The tuple key compares the department first and the negated years second, so each department lists its most senior person first.',
          '`Noor` and `Max` have equal keys and keep their input order because the sort is stable.',
          '`reverse=True` also keeps equal items in input order, which is why `Noor` still precedes `Max`.',
        ],
      },
      {
        title: 'Closures and late binding',
        goal: 'Create functions with their own captured state, and fix the loop capture trap.',
        code: python(
          `def make_multiplier(k):
    def apply(x):
        return x * k
    return apply

triple = make_multiplier(3)
print(triple(7), triple.__closure__[0].cell_contents)

late = [lambda x: x + n for n in range(3)]
bound = [lambda x, n=n: x + n for n in range(3)]
print([f(10) for f in late], [f(10) for f in bound])`,
          '21 3\n[12, 12, 12] [10, 11, 12]',
        ),
        steps: [
          '`apply` keeps `k` alive in a closure cell after `make_multiplier` returned.',
          'Every lambda in `late` reads the same `n`, which is `2` once the comprehension has finished.',
          'A default value is evaluated when each lambda is created, so `bound` captures `0`, `1` and `2`.',
        ],
      },
      {
        title: 'A decorator with arguments',
        goal: 'Log calls with a configurable prefix while keeping the function’s identity.',
        code: python(
          `import functools

def log_calls(prefix):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            result = func(*args, **kwargs)
            print(f"{prefix} {func.__name__}{args} -> {result}")
            return result
        return wrapper
    return decorator

@log_calls("[trace]")
def area(w, h):
    """Rectangle area."""
    return w * h

print(area(3, 5))
print(area.__name__, area.__doc__, area.__wrapped__(2, 2))`,
          '[trace] area(3, 5) -> 15\n15\narea Rectangle area. 4',
        ),
        steps: [
          '`log_calls("[trace]")` runs first and returns `decorator`, which then receives `area`.',
          'The wrapper forwards every argument and returns the result, so callers see no difference.',
          '`functools.wraps` keeps `__name__` and `__doc__`, and `__wrapped__` reaches the undecorated function.',
        ],
      },
      {
        title: 'partial, reduce and lru_cache',
        goal: 'Pre-fill arguments, fold a list and memoize a recursive function.',
        code: python(
          `import operator
from functools import lru_cache, partial, reduce

from_binary = partial(int, base=2)
print(from_binary("1011"), from_binary("11", base=10))
print(reduce(operator.mul, [2, 3, 4], 1))

@lru_cache(maxsize=None)
def ways(n):
    return 1 if n <= 1 else ways(n - 1) + ways(n - 2)

print(ways(40), ways.cache_info().misses)`,
          '11 11\n24\n165580141 41',
        ),
        steps: [
          '`partial` stores `base=2`; passing `base=10` in a call overrides it.',
          '`reduce` multiplies left to right starting from `1`.',
          'With the cache, each `n` from 0 to 40 is computed once (41 misses); without it, the recursion would make hundreds of millions of calls.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A wrapper that forgets to return',
        text: 'If the wrapper calls `func(*args, **kwargs)` without `return`, every decorated function returns `None`. Always return the result.',
      },
      {
        title: 'A wrapper with a fixed signature',
        text: 'A wrapper defined as `def wrapper():` breaks every decorated function that takes arguments. Accept and forward `*args, **kwargs`.',
      },
      {
        title: 'Using a decorator factory without calling it',
        text: 'Writing `@log_calls` instead of `@log_calls("[x]")` passes the function where the prefix was expected, and the name now refers to the inner `decorator`. The mistake shows up later as a confusing `TypeError`. Match the decorator’s shape: factories need parentheses.',
      },
      {
        title: 'Forgetting functools.wraps',
        text: 'Without it, every decorated function is named `wrapper` and loses its docstring, which confuses logs, debuggers, documentation tools and frameworks that register functions by name.',
      },
      {
        title: 'reverse=True for a mixed-direction sort',
        text: '`reverse=True` flips every field of a tuple key. Negate numeric fields that should be descending, or sort twice using stability: first by the secondary key, then by the primary.',
      },
    ],
    api: [
      {
        name: 'map / filter',
        signature: 'map(func, *iterables), filter(pred, iterable)',
        summary: 'Lazy transformation and selection.',
      },
      {
        name: 'operator.itemgetter / attrgetter',
        signature: 'itemgetter("a", "b"), attrgetter("name")',
        summary: 'Ready-made key functions returning a field or a tuple of fields.',
      },
      {
        name: 'functools.wraps',
        signature: '@functools.wraps(func)',
        summary: 'Copies metadata from the wrapped function onto a wrapper.',
      },
      {
        name: 'functools.partial',
        signature: 'partial(func, *args, keyword=value)',
        summary: 'A new callable with some arguments pre-filled.',
      },
      {
        name: 'functools.reduce',
        signature: 'reduce(func, iterable, initial)',
        summary: 'Folds an iterable into a single value.',
      },
      {
        name: 'functools.lru_cache / cache',
        signature: '@lru_cache(maxsize=128), @cache',
        summary: 'Memoize results by (hashable) arguments; `cache_info()` reports hits and misses.',
      },
    ],
    patterns: [
      {
        title: 'Registration decorators',
        text: 'Web frameworks and command-line tools use decorators that record the function in a registry (route table, command list) and return it unchanged. The registration happens when the module is imported.',
      },
      {
        title: 'Cross-cutting concerns',
        text: 'Timing, logging, retries, permission checks and caching are written once as decorators and applied to many functions, keeping business code free of plumbing.',
      },
    ],
    docs: [
      doc('Python: functools', 'https://docs.python.org/3/library/functools.html'),
      doc('Python: Sorting Techniques', 'https://docs.python.org/3/howto/sorting.html'),
      doc('Python: operator', 'https://docs.python.org/3/library/operator.html'),
      doc('Python glossary: decorator', 'https://docs.python.org/3/glossary.html#term-decorator'),
    ],
  },
  {
    skillId: 'py-testing-debugging',
    version: 1,
    versions: 'Python 3.14 (`unittest` and `unittest.mock` from the standard library)',
    summary:
      'Verifying Python code with `assert` and `unittest`, keeping tests isolated with fixtures, replacing dependencies with `unittest.mock` and `patch`, and reading a traceback to find the real cause of a bug.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `unittest` test is a method whose name starts with `test` on a subclass of `unittest.TestCase`. Inside, assertion methods such as `assertEqual` compare actual and expected values and produce a clear message when they differ. A test that fails an assertion counts as a failure; a test that raises any other exception counts as an error.',
      },
      {
        kind: 'code',
        caption: 'Running a test case in-process and summarizing the result.',
        code: python(
          `import io
import unittest

def slugify(title):
    return "-".join(title.lower().split())

class SlugifyTest(unittest.TestCase):
    def test_spaces(self):
        self.assertEqual(slugify("Hello  Big World"), "hello-big-world")

    def test_underscore(self):
        self.assertEqual(slugify("A_B"), "a-b")

    def test_none(self):
        slugify(None)

    def check_empty(self):
        self.assertEqual(slugify(""), "nothing")

suite = unittest.defaultTestLoader.loadTestsFromTestCase(SlugifyTest)
result = unittest.TextTestRunner(stream=io.StringIO()).run(suite)
print(result.testsRun, len(result.failures), len(result.errors))`,
          '3 1 1',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Three tests ran: one passed, `test_underscore` failed its assertion, and `test_none` raised `AttributeError` inside the code under test, which is reported as an error. `check_empty` never ran, because the loader collects only methods whose names start with `test`, so its wrong expectation goes unnoticed.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Plain `assert` statements are removed when Python runs with `-O`. Use them for internal invariants and in tests, never to validate user input or permissions.',
      },
    ],
    concepts: [
      {
        term: 'Choosing assertions',
        text: 'Specific assertions explain failures: `assertIn(item, container)` shows both values, while `assertTrue(item in container)` only says `False is not true`. `assertRaises(SomeError)` used as a context manager passes only if the block raises that exception; `assertRaisesRegex` also checks the message. Use `assertAlmostEqual` for floats.',
      },
      {
        term: 'Fixtures and isolation',
        text: '`setUp` runs before every test, so each test gets fresh objects; `tearDown` and `addCleanup` undo side effects. `setUpClass` runs once per class and suits expensive, read-only resources. Never keep mutable state in class attributes: tests run in alphabetical order and would see each other’s leftovers. In pytest, fixtures provide the same thing through function parameters, with scopes and cleanup after `yield`.',
      },
      {
        term: 'Mocks',
        text: 'A `Mock` accepts any call and records it. Attributes of a mock are mocks too. Set `return_value` for a fixed result, or `side_effect` to a function (computed results), an iterable (one result per call) or an exception (raised). Verify interactions with `assert_called_once_with`, `call_count` and `call_args_list`.',
      },
      {
        term: 'Patch where the name is looked up',
        text: '`patch("module.name")` replaces an attribute for the duration of a `with` block or a test, then restores it. Patch the name in the module that uses it: if that module did `from os.path import basename`, it holds its own reference, and patching `os.path.basename` does not affect it. Stacked `@patch` decorators pass their mocks bottom up.',
      },
      {
        term: 'Autospec',
        text: 'A plain mock happily accepts misspelled methods and wrong argument lists, so tests can pass while the real code is broken. `create_autospec(cls, instance=True)` or `patch(..., autospec=True)` builds a mock with the real attributes and signatures, and rejects anything else.',
      },
      {
        term: 'Reading tracebacks',
        text: 'Read a traceback from the bottom. The last line names the exception type and message; the frame just above it is where it was raised; earlier frames show how execution got there. The message often names the type of the culprit: “NoneType object is not subscriptable” means a value was `None`, frequently the result of an in-place method such as `sort()`.',
      },
    ],
    examples: [
      {
        title: 'A mock with a side effect',
        goal: 'Test retry logic without a network by scripting a sequence of failures and a success.',
        code: python(
          `from unittest.mock import Mock, call

def fetch_with_retry(client, url, attempts=3):
    for n in range(attempts):
        try:
            return client.get(url)
        except TimeoutError:
            print("retry", n + 1)
    raise TimeoutError(url)

client = Mock()
client.get.side_effect = [TimeoutError(), TimeoutError(), "payload"]
print(fetch_with_retry(client, "/items"))
print(client.get.call_count, client.get.call_args_list == [call("/items")] * 3)
client.get.assert_called_with("/items")
print("ok")`,
          'retry 1\nretry 2\npayload\n3 True\nok',
        ),
        steps: [
          'Each call takes the next item of `side_effect`; exception instances in it are raised.',
          'The function under test sees two timeouts and then the payload, exactly like a flaky server.',
          'The mock recorded every call, so the test can verify both the count and the arguments.',
        ],
      },
      {
        title: 'Patching the right name',
        goal: 'See why the patch target must be the module that looks the name up.',
        code: python(
          `import json
from json import dumps
from unittest.mock import patch

def serialize_a(data):
    return json.dumps(data)

def serialize_b(data):
    return dumps(data)

with patch("json.dumps", return_value="patched"):
    print(serialize_a({}), serialize_b({}))
with patch(f"{__name__}.dumps", return_value="patched"):
    print(serialize_a({}), serialize_b({}))
print(serialize_a({}), serialize_b({}))`,
          'patched {}\n{} patched\n{} {}',
        ),
        steps: [
          '`serialize_a` looks up `dumps` on the `json` module at call time, so patching `json.dumps` affects it.',
          '`serialize_b` uses this module’s own `dumps` name, created by the from-import; only patching that name affects it.',
          'After each `with` block the original function is restored.',
        ],
      },
      {
        title: 'Catching mistakes with autospec',
        goal: 'Make a mock reject misspelled methods and wrong arguments.',
        code: python(
          `from unittest import mock

class PaymentGateway:
    def charge(self, account, amount):
        raise NotImplementedError

loose = mock.Mock()
loose.chrage("acct-1", 30)
strict = mock.create_autospec(PaymentGateway, instance=True)
strict.charge("acct-1", 30)
for attempt in (lambda: strict.chrage("acct-1", 30), lambda: strict.charge("acct-1")):
    try:
        attempt()
    except (AttributeError, TypeError) as e:
        print(type(e).__name__)
strict.charge.assert_called_once_with("acct-1", 30)
print("loose accepted a typo:", loose.chrage.called)`,
          'AttributeError\nTypeError\nloose accepted a typo: True',
        ),
        steps: [
          'The plain mock invents `chrage` on demand, so a test using it would pass against broken code.',
          'The autospecced mock only has the attributes of `PaymentGateway`, so the typo raises `AttributeError`.',
          'Calls are checked against the real signature: leaving out `amount` raises `TypeError`, as the real method would.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Parenthesizing assert',
        text: '`assert (total > 0, "must be positive")` asserts a two-item tuple, which is always truthy, so it never fails (Python warns about it). Write `assert total > 0, "must be positive"`.',
      },
      {
        title: 'Test methods without the test prefix',
        text: 'Methods named `check_...` or `verify_...` are silently skipped by the loader. Name every test `test_...` and watch the reported test count.',
      },
      {
        title: 'Sharing mutable state between tests',
        text: 'A list or dict stored as a class attribute is shared by every test, so results depend on test order. Create fresh objects in `setUp`.',
      },
      {
        title: 'Patching where the function is defined',
        text: 'If the module under test did `from billing import charge`, patching `billing.charge` changes nothing for it. Patch `module_under_test.charge` instead.',
      },
      {
        title: 'Mixing up stacked patch arguments',
        text: 'With several `@patch` decorators, the bottom one is applied first and its mock is the first parameter after `self`. Naming parameters top to bottom swaps the mocks and makes assertions check the wrong object.',
      },
    ],
    api: [
      {
        name: 'unittest.TestCase',
        signature: 'class MyTest(unittest.TestCase): def test_x(self): ...',
        summary: 'Groups tests; methods starting with `test` are collected.',
      },
      {
        name: 'Assertion methods',
        signature: 'assertEqual, assertIn, assertIs, assertAlmostEqual, assertRaises',
        summary: 'Compare and report both values on failure.',
      },
      {
        name: 'setUp / tearDown / setUpClass',
        signature: 'def setUp(self): ...',
        summary: 'Per-test and per-class fixtures.',
      },
      {
        name: 'unittest.mock.Mock',
        signature: 'Mock(return_value=..., side_effect=...)',
        summary: 'Records calls; returns or raises what you configure.',
      },
      {
        name: 'unittest.mock.patch',
        signature: 'patch("pkg.module.name", autospec=True)',
        summary: 'Temporarily replaces an attribute; usable as decorator or context manager.',
      },
      {
        name: 'create_autospec',
        signature: 'create_autospec(spec, instance=False)',
        summary: 'A mock that enforces the real attributes and signatures.',
      },
    ],
    patterns: [
      {
        title: 'Arrange, act, assert',
        text: 'Structure each test in three blocks: build the inputs, call one thing, check the outcome. A test that checks one behavior has a name that explains the failure on its own.',
      },
      {
        title: 'Inject dependencies, mock at the edges',
        text: 'Pass clients, clocks and repositories into the code under test. Tests then hand in an autospecced mock or a small fake, and `patch` is needed only for code you cannot change.',
      },
      {
        title: 'Debugging with a traceback',
        text: 'Find the bottom frame in your own code, inspect the values there (`breakpoint()` opens the debugger at that point), and ask where the unexpected value came from. Fix the source of the bad value, not just the line that tripped over it.',
      },
    ],
    docs: [
      doc('Python: unittest', 'https://docs.python.org/3/library/unittest.html'),
      doc('Python: unittest.mock', 'https://docs.python.org/3/library/unittest.mock.html'),
      doc(
        'Python: unittest.mock, Where to patch',
        'https://docs.python.org/3/library/unittest.mock.html#where-to-patch',
      ),
      doc('Python: pdb', 'https://docs.python.org/3/library/pdb.html'),
    ],
  },
  {
    skillId: 'py-async',
    version: 1,
    versions: 'Python 3.14 (`TaskGroup` and `asyncio.timeout` need Python 3.11 or later)',
    summary:
      'Running I/O-bound work concurrently with asyncio: coroutines and `await`, tasks, `gather` and `TaskGroup`, timeouts, semaphores, async generators, and keeping blocking calls off the event loop.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Calling an `async def` function does not run it; it returns a coroutine object. The body runs when the coroutine is awaited, or when it is wrapped in a task. `asyncio.run(main())` creates an event loop, runs the top-level coroutine to completion and closes the loop; call it once, at the program’s entry point.',
      },
      {
        kind: 'code',
        caption: 'Awaiting one coroutine at a time, then two concurrently.',
        code: python(
          `import asyncio

async def fetch(name, delay):
    print("start", name)
    await asyncio.sleep(delay)
    print("end", name)
    return name.upper()

async def main():
    one = await fetch("a", 0.02)
    results = await asyncio.gather(fetch("b", 0.05), fetch("c", 0.01))
    print(one, results)

asyncio.run(main())`,
          "start a\nend a\nstart b\nstart c\nend c\nend b\nA ['B', 'C']",
        ),
      },
      {
        kind: 'paragraph',
        text: 'asyncio is cooperative. One thread runs the event loop, and a coroutine gives up control only at an `await` that actually suspends, such as `asyncio.sleep` or waiting for network I/O. While it waits, other tasks run. That makes asyncio excellent for many simultaneous network calls, and useless for CPU-heavy work or blocking libraries unless you move them off the loop.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Awaiting coroutines one after another is sequential, even inside `async def`. Concurrency comes from tasks: `asyncio.gather`, `asyncio.create_task` or a `TaskGroup`.',
      },
    ],
    concepts: [
      {
        term: 'Tasks',
        text: '`asyncio.create_task(coro)` schedules a coroutine to run concurrently and returns a `Task`. It does not start immediately: it runs the next time the current coroutine suspends. Awaiting the task waits for it and returns its result. Keep a reference to tasks you create, or they may be garbage collected before they finish.',
      },
      {
        term: 'gather and TaskGroup',
        text: '`await asyncio.gather(a, b, c)` runs awaitables concurrently and returns results in argument order, not completion order. With `return_exceptions=True`, exceptions are placed in the results instead of raised. `async with asyncio.TaskGroup() as tg:` is the structured alternative: leaving the block waits for every task, and if one fails, the others are cancelled and the errors are raised together as an `ExceptionGroup`.',
      },
      {
        term: 'Timeouts and cancellation',
        text: '`async with asyncio.timeout(seconds):` cancels the work inside when the deadline passes and raises the built-in `TimeoutError`. `asyncio.wait_for(aw, timeout)` does the same for one awaitable. Cancellation is delivered as `CancelledError` at an `await`; clean up in `finally` and let it propagate.',
      },
      {
        term: 'Limiting concurrency',
        text: 'Starting a thousand requests at once can overload a server or hit rate limits. An `asyncio.Semaphore(n)` used with `async with` lets at most `n` coroutines into the guarded section at a time while the rest wait their turn.',
      },
      {
        term: 'Async iteration',
        text: 'A function with both `async def` and `yield` is an async generator. Consume it with `async for`, or in an async comprehension (`[x async for x in source()]`). It suits paginated APIs where getting each page is itself an awaitable operation.',
      },
      {
        term: 'Blocking calls',
        text: '`time.sleep`, `requests.get`, heavy file processing and long computations block the whole loop: no other task runs until they return. Use async libraries, `await asyncio.sleep(...)`, or `await asyncio.to_thread(func, *args)` to run blocking code in a worker thread.',
      },
    ],
    examples: [
      {
        title: 'When a task starts',
        goal: 'Watch a background task and the main coroutine take turns.',
        code: python(
          `import asyncio

async def worker(tag, steps):
    for i in range(steps):
        print(tag, i)
        await asyncio.sleep(0)
    return tag

async def main():
    t = asyncio.create_task(worker("bg", 2))
    print("task created")
    await worker("fg", 2)
    print("result", await t)

asyncio.run(main())`,
          'task created\nfg 0\nbg 0\nfg 1\nbg 1\nresult bg',
        ),
        steps: [
          'Creating the task only schedules it, so `"task created"` prints before the task does anything.',
          '`main` then runs `worker("fg", 2)` directly, which prints until its first `await`.',
          'Each `await asyncio.sleep(0)` hands control to the other ready coroutine, so the two alternate.',
          '`await t` collects the task’s return value.',
        ],
      },
      {
        title: 'Structured concurrency with TaskGroup',
        goal: 'Run tasks together, and see what happens when one of them fails.',
        code: python(
          `import asyncio

async def job(name, delay, fail=False):
    try:
        await asyncio.sleep(delay)
        if fail:
            raise ValueError(f"{name} failed")
        return name
    except asyncio.CancelledError:
        print("cancelled", name)
        raise

async def main():
    async with asyncio.TaskGroup() as tg:
        a = tg.create_task(job("a", 0.01))
        b = tg.create_task(job("b", 0.02))
    print(a.result(), b.result())
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(job("slow", 1))
            tg.create_task(job("bad", 0.01, fail=True))
    except* ValueError as eg:
        print("errors:", [str(e) for e in eg.exceptions])

asyncio.run(main())`,
          "a b\ncancelled slow\nerrors: ['bad failed']",
        ),
        steps: [
          'Leaving the first `async with` block waits for both tasks, so their results are ready.',
          'In the second group, `bad` fails after 0.01 seconds; the group cancels `slow`, which re-raises `CancelledError` after its cleanup.',
          'The failure arrives as an `ExceptionGroup`, handled with `except*`.',
        ],
      },
      {
        title: 'Timeouts and a semaphore',
        goal: 'Give up on slow work and cap how many operations run at once.',
        code: python(
          `import asyncio

async def query(seconds):
    await asyncio.sleep(seconds)
    return seconds

async def main():
    try:
        async with asyncio.timeout(0.02):
            await query(1)
    except TimeoutError:
        print("timed out")
    print(await asyncio.wait_for(query(0.01), timeout=1))

    gate = asyncio.Semaphore(3)
    active = peak = 0

    async def limited(i):
        nonlocal active, peak
        async with gate:
            active += 1
            peak = max(peak, active)
            await asyncio.sleep(0.01)
            active -= 1
            return i * i

    print(await asyncio.gather(*(limited(i) for i in range(6))), "peak", peak)

asyncio.run(main())`,
          'timed out\n0.01\n[0, 1, 4, 9, 16, 25] peak 3',
        ),
        steps: [
          'The one-second query is cancelled after 0.02 seconds and surfaces as `TimeoutError`.',
          '`wait_for` returns normally because the query finishes well within its limit.',
          'All six coroutines start, but the semaphore lets only three into the guarded block at once.',
        ],
      },
      {
        title: 'Async generators and threads',
        goal: 'Consume pages with `async for`, and run a blocking function without stalling the loop.',
        code: python(
          `import asyncio
import time

async def pages(count):
    for n in range(1, count + 1):
        await asyncio.sleep(0)
        yield [f"item{n}a", f"item{n}b"]

def blocking_checksum(data):
    time.sleep(0.01)
    return sum(data) % 256

async def main():
    async for page in pages(2):
        print(page)
    flat = [item async for page in pages(3) for item in page]
    print(len(flat))
    print(await asyncio.to_thread(blocking_checksum, [200, 100, 7]))

asyncio.run(main())`,
          "['item1a', 'item1b']\n['item2a', 'item2b']\n6\n51",
        ),
        steps: [
          '`async for` awaits each page as it is produced.',
          'An async comprehension can mix `async for` with ordinary `for` clauses.',
          '`to_thread` runs the blocking function in a worker thread, so other tasks could keep running meanwhile.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting await',
        text: 'Without `await`, a call to an `async def` function only creates a coroutine object; its body never runs and Python later warns that it was never awaited. A coroutine object is also truthy, so `if is_allowed(user):` without `await` always passes, which is dangerous in permission checks.',
        wrong: fragment('python', 'if check_access(user):  # a coroutine object, always truthy'),
        right: fragment('python', 'if await check_access(user):'),
      },
      {
        title: 'Calling asyncio.run inside async code',
        text: '`asyncio.run` starts a new event loop and raises `RuntimeError` when one is already running. Inside a coroutine, just `await` the other coroutine.',
      },
      {
        title: 'Blocking the event loop',
        text: '`time.sleep(1)` inside a coroutine freezes every task for a second, and declaring the function `async` does not change that. Use `await asyncio.sleep(1)`, an async client library, or `asyncio.to_thread`.',
      },
      {
        title: 'Sequential awaits when you wanted concurrency',
        text: 'Three `await` lines in a row take the sum of their durations. Start them together with `gather` or a `TaskGroup` to take roughly the longest one.',
      },
      {
        title: 'Swallowing cancellation',
        text: 'Catching `CancelledError` (or a bare `except BaseException`) without re-raising breaks timeouts and task groups, because the canceller never learns the task stopped. Clean up, then `raise`.',
      },
    ],
    api: [
      {
        name: 'asyncio.run',
        signature: 'asyncio.run(main())',
        summary: 'Runs the top-level coroutine in a new event loop.',
      },
      {
        name: 'asyncio.create_task',
        signature: 'task = asyncio.create_task(coro)',
        summary: 'Schedules a coroutine to run concurrently.',
      },
      {
        name: 'asyncio.gather',
        signature: 'await asyncio.gather(*aws, return_exceptions=False)',
        summary: 'Runs awaitables concurrently; results in argument order.',
      },
      {
        name: 'asyncio.TaskGroup',
        signature: 'async with asyncio.TaskGroup() as tg: tg.create_task(coro)',
        summary: 'Waits for all tasks; cancels the rest and raises an `ExceptionGroup` on failure.',
      },
      {
        name: 'asyncio.timeout / wait_for',
        signature: 'async with asyncio.timeout(5): ...',
        summary: 'Cancels work that exceeds a deadline and raises `TimeoutError`.',
      },
      {
        name: 'asyncio.Semaphore',
        signature: 'async with sem: ...',
        summary: 'Limits how many coroutines enter a section at once.',
      },
      {
        name: 'asyncio.to_thread',
        signature: 'await asyncio.to_thread(func, *args)',
        summary: 'Runs blocking code in a worker thread.',
      },
    ],
    patterns: [
      {
        title: 'Fan-out with a limit',
        text: 'To call an API for many IDs, create one coroutine per ID, guard the request with a semaphore sized to the API’s rate limit, and run them with `gather` or a `TaskGroup`.',
      },
      {
        title: 'Deadlines on every network call',
        text: 'Wrap outbound calls in `asyncio.timeout` so one unresponsive server cannot hold a request handler forever.',
      },
    ],
    docs: [
      doc('Python: asyncio', 'https://docs.python.org/3/library/asyncio.html'),
      doc('Python: Coroutines and Tasks', 'https://docs.python.org/3/library/asyncio-task.html'),
      doc('Python: Developing with asyncio', 'https://docs.python.org/3/library/asyncio-dev.html'),
      doc('PEP 492: Coroutines with async and await syntax', 'https://peps.python.org/pep-0492/'),
    ],
  },
  {
    skillId: 'py-practical-data',
    version: 1,
    versions: 'Python 3.14 (`json`, `csv` and `decimal` from the standard library)',
    summary:
      'Processing business data reliably in Python: converting between JSON, CSV and Python objects, reading text files, computing money with `Decimal`, grouping and aggregating records, and validating external input.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Real data arrives as text: JSON from APIs, CSV exports, log files. Converting it to Python objects is never fully automatic, and each format loses or changes something on the way. Knowing exactly what comes back is most of the work.',
      },
      {
        kind: 'code',
        caption: 'A JSON round trip changes some types.',
        code: python(
          `import json

record = {"id": 7, "tags": ("new", "sale"), "active": True, "note": None, 3: "three"}
text = json.dumps(record)
print(text)
back = json.loads(text)
print(back["tags"], back["active"], repr(list(back)[-1]))`,
          `{"id": 7, "tags": ["new", "sale"], "active": true, "note": null, "3": "three"}
['new', 'sale'] True '3'`,
        ),
      },
      {
        kind: 'list',
        items: [
          'JSON has objects, arrays, strings, numbers, `true`, `false` and `null`; they map to `dict`, `list`, `str`, `int` or `float`, `True`, `False` and `None`.',
          'Tuples are written as arrays and come back as lists.',
          'Object keys are always strings, so integer keys come back as strings.',
          '`Decimal`, `datetime`, `set` and custom objects are not serializable by default.',
          'CSV knows only text: every field from `csv.reader` or `csv.DictReader` is a `str`.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Always pass `encoding="utf-8"` when opening text files, and `newline=""` when the file is for the `csv` module. Otherwise the result depends on the platform’s defaults.',
      },
    ],
    concepts: [
      {
        term: 'Use the csv module',
        text: 'Splitting lines on commas breaks as soon as a field contains a comma or quotes. `csv.DictReader` handles quoting and gives each row as a dict keyed by the header; `csv.DictWriter` quotes fields when needed and doubles embedded quotes. Convert numeric fields explicitly after reading.',
      },
      {
        term: 'Money needs Decimal',
        text: 'Binary floats cannot represent most decimal fractions, so sums of prices drift. `Decimal` built from strings is exact and keeps trailing zeros. Never build it from a float: `Decimal(0.1)` captures the float’s binary error. Round with `quantize(Decimal("0.01"), rounding=...)`; the default rounding mode is half-to-even, and business rules often require `ROUND_HALF_UP`.',
      },
      {
        term: 'Where to round',
        text: 'Rounding each line and summing can differ from summing exact values and rounding once. Neither is wrong in general; the business rule (an invoice format, a tax regulation) decides, and the code must apply it consistently.',
      },
      {
        term: 'Grouping and aggregating',
        text: '`defaultdict(int)`, `defaultdict(Decimal)` and `defaultdict(list)` collect totals and groups in a single pass; `Counter` counts. To rank results, sort by a key such as `(-total, name)` so ties are broken deterministically.',
      },
      {
        term: 'Validating external input',
        text: 'Check every field and collect all problems instead of stopping at the first, so a user can fix everything in one go. Try the conversion and catch the specific error (`int()` raises `ValueError` for bad text and `TypeError` for `None`). Remember that a key can exist with a `null` value: `data.get("address", {})` returns `None` in that case, while `data.get("address") or {}` covers both.',
      },
    ],
    examples: [
      {
        title: 'Reading and writing CSV',
        goal: 'Parse quoted CSV, compute exact totals and write a new file.',
        code: python(
          `import csv
import io
from decimal import Decimal

raw = 'product,qty,unit_price\\nlamp,2,19.99\\n"desk, oak",1,149.50\\n'
rows = list(csv.DictReader(io.StringIO(raw)))
print(rows[1]["product"], type(rows[0]["qty"]).__name__)
total = sum(int(r["qty"]) * Decimal(r["unit_price"]) for r in rows)
print(total)
out = io.StringIO()
writer = csv.DictWriter(out, fieldnames=["product", "total"], lineterminator="\\n")
writer.writeheader()
for r in rows:
    writer.writerow({"product": r["product"], "total": int(r["qty"]) * Decimal(r["unit_price"])})
print(out.getvalue(), end="")`,
          `desk, oak str
189.48
product,total
lamp,39.98
"desk, oak",149.50`,
        ),
        steps: [
          'The quoted field keeps its comma, and every value arrives as a string.',
          '`int` and `Decimal` convert the fields; the sum is exact.',
          '`DictWriter` re-quotes the product that contains a comma; `lineterminator="\\n"` replaces the default `\\r\\n`.',
          'With real files, `io.StringIO` is replaced by `open(path, newline="", encoding="utf-8")`.',
        ],
      },
      {
        title: 'Rounding money',
        goal: 'Compare rounding modes and see where rounding happens matters.',
        code: python(
          `from decimal import ROUND_HALF_UP, Decimal

cents = Decimal("0.01")
price = Decimal("0.125")
print(price.quantize(cents), price.quantize(cents, rounding=ROUND_HALF_UP))
print(Decimal(0.1) == Decimal("0.1"), Decimal("1.10") + Decimal("2.205"))
lines = [Decimal("1.245"), Decimal("1.245")]
per_line = sum(x.quantize(cents, rounding=ROUND_HALF_UP) for x in lines)
on_total = sum(lines).quantize(cents, rounding=ROUND_HALF_UP)
print(per_line, on_total)`,
          '0.12 0.13\nFalse 3.305\n2.50 2.49',
        ),
        steps: [
          'The default mode sends an exact half to the even neighbor (`0.12`); `ROUND_HALF_UP` gives `0.13`.',
          'A `Decimal` built from the float `0.1` is not the decimal one tenth.',
          'Rounding each line gives `2.50`; rounding the exact total `2.490` gives `2.49`. Pick the rule your business requires.',
        ],
      },
      {
        title: 'A sales report',
        goal: 'Group amounts by region, count orders and rank regions with a deterministic tie-break.',
        code: python(
          `from collections import defaultdict
from decimal import Decimal

sales = [("west", "9.50"), ("east", "12.00"), ("west", "4.25"), ("south", "21.75"), ("east", "9.75")]
totals = defaultdict(Decimal)
counts = defaultdict(int)
for region, amount in sales:
    totals[region] += Decimal(amount)
    counts[region] += 1
ranking = sorted(totals.items(), key=lambda kv: (-kv[1], kv[0]))
for region, total in ranking:
    print(f"{region:<6}{total:>8}{counts[region]:>3}")`,
          'east     21.75  2\nsouth    21.75  1\nwest     13.75  2',
        ),
        steps: [
          '`defaultdict(Decimal)` starts each region at `Decimal("0")`, so amounts stay exact.',
          'The key sorts by total descending and breaks the tie between `east` and `south` by name.',
          'Format specs align the report columns.',
        ],
      },
      {
        title: 'Validating a JSON payload',
        goal: 'Parse untrusted JSON and report every problem at once.',
        code: python(
          `import json

class ValidationError(ValueError):
    def __init__(self, problems):
        super().__init__("; ".join(problems))
        self.problems = problems

def parse_signup(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValidationError([f"not JSON (line {e.lineno})"]) from e
    problems = []
    email = (data.get("email") or "").strip()
    if "@" not in email:
        problems.append("email is invalid")
    try:
        seats = int(data.get("seats"))
    except (TypeError, ValueError):
        problems.append("seats must be a whole number")
    else:
        if seats < 1:
            problems.append("seats must be at least 1")
    address = data.get("address") or {}
    if not address.get("country"):
        problems.append("country is required")
    if problems:
        raise ValidationError(problems)
    return email, seats

payloads = [
    '{"email": " kim@example.org ", "seats": "3", "address": {"country": "NZ"}}',
    '{"email": "nope", "seats": null, "address": null}',
    '{"email": ',
]
for payload in payloads:
    try:
        print(parse_signup(payload))
    except ValidationError as e:
        print("invalid:", e.problems)`,
          "('kim@example.org', 3)\ninvalid: ['email is invalid', 'seats must be a whole number', 'country is required']\ninvalid: ['not JSON (line 1)']",
        ),
        steps: [
          '`json.JSONDecodeError` is a `ValueError` subclass with the line and column of the problem; it is translated into the domain error with `from`.',
          '`int()` accepts `"3"` with no fuss, raises `TypeError` for `None` and `ValueError` for bad text; both become one message.',
          '`or {}` treats a `null` address like a missing one, so `.get` is never called on `None`.',
          'The exception carries the full list, so an API can return every problem in one response.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating CSV fields as numbers',
        text: 'Every CSV value is a string, so `row["qty"] * 2` repeats text and `row["a"] + row["b"]` concatenates. Convert fields right after reading, and let the conversion errors point at bad rows.',
      },
      {
        title: 'Building Decimal from floats',
        text: '`Decimal(19.99)` keeps the float’s long binary tail. Pass strings, straight from the file or JSON (`json.loads(text, parse_float=Decimal)` parses numbers that way).',
      },
      {
        title: 'Serializing types JSON does not know',
        text: '`json.dumps` raises `TypeError` for `Decimal`, `datetime` and `set`. Convert them deliberately: money as a string, timestamps with `isoformat()`, or a `default=` function that handles the types you expect and raises for the rest.',
      },
      {
        title: 'Losing integer keys',
        text: 'A dict keyed by integer IDs comes back from JSON with string keys, so lookups with the original integers miss. Convert keys back when loading, or store records as a list of objects with an `id` field.',
      },
      {
        title: 'Relying on the default encoding',
        text: '`open(path)` uses a platform-dependent encoding, so a file that works on one machine garbles accented names on another. Pass `encoding="utf-8"` explicitly, and use `splitlines()` or iterate the file instead of `split("\\n")`, which leaves an empty string after the final newline.',
      },
    ],
    api: [
      {
        name: 'json.dumps / json.loads',
        signature: 'dumps(obj, default=None, sort_keys=False, ensure_ascii=True, indent=None)',
        summary: 'Serialize and parse JSON; `default` converts unsupported objects.',
      },
      {
        name: 'json.JSONDecodeError',
        signature: 'except json.JSONDecodeError as e: e.lineno, e.colno',
        summary: 'Raised for invalid JSON; a subclass of `ValueError`.',
      },
      {
        name: 'csv.DictReader / DictWriter',
        signature: 'DictReader(f), DictWriter(f, fieldnames)',
        summary: 'Read and write CSV rows as dicts with correct quoting.',
      },
      {
        name: 'Decimal.quantize',
        signature: 'amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)',
        summary: 'Rounds to a fixed number of decimal places with an explicit mode.',
      },
      {
        name: 'collections.defaultdict / Counter',
        signature: 'defaultdict(Decimal), Counter(items)',
        summary: 'Single-pass totals, groups and counts.',
      },
    ],
    patterns: [
      {
        title: 'Parse, validate, then process',
        text: 'Turn raw input into validated, typed objects in one place, and reject or report bad records there. Report and export code downstream can then trust its inputs.',
      },
      {
        title: 'Deterministic output',
        text: 'Sort report rows with an explicit tie-breaker and write JSON with `sort_keys=True` when files are compared, cached or committed, so unchanged data produces identical files.',
      },
    ],
    docs: [
      doc('Python: json', 'https://docs.python.org/3/library/json.html'),
      doc('Python: csv', 'https://docs.python.org/3/library/csv.html'),
      doc('Python: decimal', 'https://docs.python.org/3/library/decimal.html'),
      doc(
        'Python tutorial: Reading and Writing Files',
        'https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files',
      ),
    ],
  },
];
