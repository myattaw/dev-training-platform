import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, java } from '../helpers';

export const javaLessons: readonly LessonSource[] = [
  {
    skillId: 'java-types-operators',
    version: 1,
    versions: 'Java 21 (the rules are unchanged since Java 8)',
    summary:
      'How Java decides the type of an arithmetic expression, what happens when a value does not fit, and how to convert between numeric types without silent surprises.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Java has eight primitive types: `byte`, `short`, `int` and `long` for whole numbers (8, 16, 32 and 64 bits, all signed), `float` and `double` for binary floating point, `char` for a 16-bit UTF-16 code unit, and `boolean`. Integer literals such as `42` are `int`; floating-point literals such as `1.5` are `double`.',
      },
      {
        kind: 'paragraph',
        text: 'The most important rule in this skill: the compiler picks the type of an expression from its operands, never from the variable that receives the result. Two `int` operands produce `int` arithmetic, even when the result is stored in a `double` or a `long`.',
      },
      {
        kind: 'code',
        caption: 'The same two numbers, divided three ways.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        int pages = 11;
        int perDay = 4;
        double days = pages / perDay;
        System.out.println(days);
        System.out.println((double) pages / perDay);
        System.out.println(pages % perDay);
    }
}`,
          '2.0\n2.75\n3',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Before an operator runs, both operands are promoted to a common type: if either is `double` the operation is `double`; otherwise `float`; otherwise `long`; otherwise `int`. That last step means `byte`, `short` and `char` never take part in arithmetic as themselves: `someByte + 1` is an `int`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Integer arithmetic never throws on overflow. A result that does not fit wraps around silently. Only division (and remainder) by integer zero throws `ArithmeticException`.',
      },
    ],
    concepts: [
      {
        term: 'Integer division and remainder',
        text: 'With two integer operands, `/` drops the fraction by truncating toward zero, so `-9 / 4` is `-2`. The remainder `%` has the sign of the left operand: `-9 % 4` is `-1`. When you need floor semantics (for example to bucket negative timestamps), use `Math.floorDiv` and `Math.floorMod`.',
      },
      {
        term: 'Overflow',
        text: 'An `int` holds `-2147483648` to `2147483647`. One past the maximum wraps to the minimum, and `Math.abs(Integer.MIN_VALUE)` is still negative because the positive value does not exist. `Math.addExact`, `Math.multiplyExact` and `Math.toIntExact` throw `ArithmeticException` instead of wrapping. Put an `L` on the first literal (`1000L * ...`) to make the whole calculation `long`.',
      },
      {
        term: 'Widening and narrowing',
        text: 'Converting to a wider type (`int` to `long`, `long` to `double`) is implicit. Converting to a narrower type needs a cast, because information can be lost. Widening is not always exact: `int` to `float` and `long` to `double` can round large values, because a `float` has 24 bits of precision and a `double` 53.',
      },
      {
        term: 'What a cast does',
        text: 'Casting a floating-point value to an integer type truncates toward zero and saturates at the target range (a huge `double` becomes `Integer.MAX_VALUE`). Casting between integer types keeps only the low-order bits, so `(byte) 300` is `44`. Neither kind of cast rounds or throws.',
      },
      {
        term: 'Compound assignment hides a cast',
        text: '`x += y` means `x = (T) (x + y)`, where `T` is the type of `x`. That is why `b += 1` compiles for a `byte b` while `b = b + 1` does not, and why `int total` silently drops the fraction in `total += 0.9`. The same implicit cast applies to `++` and `--`.',
      },
      {
        term: 'Floating point and decimals',
        text: '`double` stores binary fractions, so values such as `0.1` are approximations, and `0.0 / 0` is `NaN`, which is not equal to itself. For money use `BigDecimal` created from a `String` (or `BigDecimal.valueOf`), and compare amounts with `compareTo`, because `equals` also compares the scale (`1.5` and `1.50` are not `equals`).',
      },
      {
        term: 'String concatenation and `char`',
        text: '`+` is evaluated left to right and only becomes concatenation once one operand is a `String`: `1 + 2 + "x"` is `"3x"`, while `"x" + 1 + 2` is `"x12"`. A `char` is a number in arithmetic, so `\'A\' + 1` is the `int` `66`.',
      },
    ],
    syntax: [
      {
        title: 'Forcing the arithmetic you want',
        code: fragment(
          'java',
          `double ratio = (double) done / total;   // cast one operand, not the result
long micros = 1_000L * 1_000 * seconds;  // long from the first multiplication
int exact = Math.toIntExact(someLong);   // throws instead of wrapping
long rounded = Math.round(value);        // nearest, ties toward positive infinity`,
        ),
      },
    ],
    examples: [
      {
        title: 'A percentage in integers',
        goal: 'Report a pass rate as a whole-number percentage without floating point.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        int passed = 17;
        int total = 20;
        System.out.println(passed / total * 100);
        System.out.println(passed * 100 / total);
        System.out.println(100.0 * passed / total);
    }
}`,
          '0\n85\n85.0',
        ),
        steps: [
          '`*` and `/` have the same precedence and run left to right.',
          'In the first line `17 / 20` is evaluated first and truncates to `0`, so the result is `0`.',
          'Multiplying first keeps the information: `1700 / 20` is `85`.',
          'Starting with the `double` literal `100.0` makes every later step `double`, so the last line prints `85.0`.',
        ],
      },
      {
        title: 'A duration that overflows',
        goal: 'Compute the number of milliseconds in 30 days, and detect overflow instead of hiding it.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        int wrong = 30 * 24 * 60 * 60 * 1000;
        long right = 30L * 24 * 60 * 60 * 1000;
        System.out.println(wrong);
        System.out.println(right);
        try {
            Math.multiplyExact(30 * 24 * 60 * 60, 1000);
        } catch (ArithmeticException e) {
            System.out.println("caught: " + e.getMessage());
        }
    }
}`,
          '-1702967296\n2592000000\ncaught: integer overflow',
        ),
        steps: [
          'All literals in the first line are `int`, so the product `2592000000` is computed in 32 bits and wraps to a negative number.',
          'The compiler accepts it: a wrapped constant is still a valid `int`.',
          '`30L` makes the first operand a `long`, so every multiplication after it is done in 64 bits.',
          '`Math.multiplyExact(int, int)` refuses to wrap and throws `ArithmeticException` with the message `integer overflow`.',
        ],
      },
      {
        title: 'Casting versus rounding',
        goal: 'See how casts and `Math.round` treat the same values.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        double reading = 7.6;
        double drop = -7.6;
        System.out.println((int) reading + " " + (int) drop);
        System.out.println(Math.round(reading) + " " + Math.round(drop));
        System.out.println(Math.round(-7.5) + " " + Math.floor(drop));
        System.out.println((byte) 300 + " " + (int) 3e9);
    }
}`,
          '7 -7\n8 -8\n-7 -8.0\n44 2147483647',
        ),
        steps: [
          'A cast to `int` truncates toward zero: `7` and `-7`.',
          '`Math.round` goes to the nearest whole number and returns a `long`: `8` and `-8`.',
          'Ties go toward positive infinity, so `-7.5` rounds to `-7`. `Math.floor` returns a `double`.',
          '`(byte) 300` keeps the low 8 bits (`300 - 256 = 44`), while `(int) 3e9` saturates at `Integer.MAX_VALUE`.',
        ],
      },
      {
        title: 'Money with `BigDecimal`',
        goal: 'Add prices exactly and compare amounts correctly.',
        code: java(
          `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] args) {
        System.out.println(1.1 + 2.2);
        BigDecimal sum = new BigDecimal("1.10").add(new BigDecimal("2.2"));
        System.out.println(sum);
        System.out.println(sum.equals(new BigDecimal("3.3")));
        System.out.println(sum.compareTo(new BigDecimal("3.3")) == 0);
        System.out.println(new BigDecimal("10").divide(new BigDecimal("3"), 2, RoundingMode.HALF_UP));
    }
}`,
          '3.3000000000000003\n3.30\nfalse\ntrue\n3.33',
        ),
        steps: [
          'The `double` sum shows the binary approximation error.',
          '`BigDecimal` built from strings is exact; the sum keeps the larger scale, two digits, so it prints `3.30`.',
          '`equals` compares value and scale, so `3.30` is not `equals` to `3.3`; `compareTo` compares only the value.',
          'Division that does not terminate needs a scale and a `RoundingMode`; without them `divide` throws.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting the target variable to change the arithmetic',
        text: 'Writing `double avg = sum / count;` with two `int` values still performs integer division; the truncated result is only converted afterwards. Cast one operand (`(double) sum / count`), not the whole result: `(double) (sum / count)` casts too late.',
      },
      {
        title: 'Forgetting the `L` in large constants',
        text: 'A product of `int` literals overflows before it is widened to `long`, and the compiler does not complain. Make the first operand a `long` (`7L * 24 * 3600 * 1000`) or use `java.time.Duration` for time arithmetic.',
      },
      {
        title: 'Testing for odd numbers with `% 2 == 1`',
        text: 'For a negative odd number the remainder is `-1`, so the test fails. Use `n % 2 != 0`, or `Math.floorMod(n, 2) == 1` when you want a non-negative remainder.',
      },
      {
        title: 'Silent truncation through `+=`',
        text: 'Because compound assignment casts implicitly, adding a `double` to an `int` or a large value to a `byte` compiles and quietly loses information. Keep amounts in a type that can hold the result, or write the plain assignment so the compiler flags the lossy conversion.',
        wrong: fragment(
          'java',
          `int cents = 0;
cents += price * 100;   // compiles, fraction silently dropped`,
        ),
        right: fragment(
          'java',
          `BigDecimal total = BigDecimal.ZERO;
total = total.add(price);   // exact decimal arithmetic`,
        ),
      },
      {
        title: 'Comparing computed doubles with `==`',
        text: 'Two calculations that should give the same decimal value often differ in the last bit. Compare with a tolerance (`Math.abs(a - b) < 1e-9`), use `BigDecimal.compareTo` for amounts, and check for `NaN` with `Double.isNaN`, since `NaN == NaN` is false.',
      },
    ],
    api: [
      {
        name: 'Math.addExact / multiplyExact / toIntExact',
        signature: 'Math.multiplyExact(int a, int b)',
        summary: 'Arithmetic and narrowing that throw `ArithmeticException` instead of wrapping.',
      },
      {
        name: 'Math.floorDiv / floorMod',
        signature: 'Math.floorMod(int x, int y)',
        summary: 'Division and remainder rounded toward negative infinity.',
      },
      {
        name: 'Math.round',
        signature: 'long Math.round(double a)',
        summary: 'Nearest whole number; ties round toward positive infinity.',
      },
      {
        name: 'Integer.MAX_VALUE / MIN_VALUE',
        summary: 'The limits of `int`; `Long`, `Short` and `Byte` have the same constants.',
      },
      {
        name: 'Integer.parseInt',
        signature: 'int Integer.parseInt(String s)',
        summary:
          'Parses an optional sign and digits; anything else throws `NumberFormatException`.',
      },
      {
        name: 'BigDecimal',
        signature: 'new BigDecimal("19.99"), BigDecimal.valueOf(double)',
        summary:
          'Exact decimal numbers with a scale; use `compareTo` for value comparison and pass a `RoundingMode` when dividing.',
      },
    ],
    patterns: [
      {
        title: 'Money as cents or `BigDecimal`',
        text: 'Business code stores amounts either as a `long` number of cents or as `BigDecimal`, never as `double`. Rounding happens once, at a defined point (for example when an invoice line is calculated), with an explicit `RoundingMode`.',
      },
      {
        title: 'Exact arithmetic at the boundaries',
        text: 'Where external input meets arithmetic, such as file sizes, quantities from an API or IDs from JSON, use `Math.toIntExact` and the other exact methods so a value that does not fit fails loudly instead of corrupting data.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Primitive Data Types',
        'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/datatypes.html',
      ),
      doc(
        'Java Language Specification: Conversions and Contexts',
        'https://docs.oracle.com/javase/specs/jls/se21/html/jls-5.html',
      ),
      doc(
        'Java 21 API: Math',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Math.html',
      ),
      doc(
        'Java 21 API: BigDecimal',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html',
      ),
    ],
  },
  {
    skillId: 'java-equality-control-flow',
    version: 1,
    versions: 'Java 21 (`case null` and pattern switches need Java 21)',
    summary:
      'How Java compares values and objects, where `null` causes exceptions, and how `switch`, loops and the logical operators decide what runs next.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Java has two kinds of values. Primitives (`int`, `double`, `boolean`...) hold the value itself. Everything else is a reference to an object, and a reference can be `null`. Equality, `null` handling and boxing all follow from this split.',
      },
      {
        kind: 'list',
        items: [
          '`==` on primitives compares values.',
          '`==` on references compares identity: are both references pointing to the same object?',
          '`equals` asks the object whether it considers the other one equal. `Object.equals` is identity; `String`, the wrapper classes, collections and records override it to compare contents.',
        ],
      },
      {
        kind: 'code',
        caption: 'Identity and equality for wrappers and strings.',
        code: java(
          `import java.util.Objects;

public class Main {
    public static void main(String[] args) {
        Integer small1 = 100, small2 = 100;
        Integer big1 = 5000, big2 = 5000;
        System.out.println(small1 == small2);
        System.out.println(big1 == big2);
        System.out.println(big1.equals(big2));
        String typed = new String("admin");
        System.out.println(typed == "admin");
        System.out.println("admin".equals(typed));
        String missing = null;
        System.out.println(Objects.equals(missing, "admin"));
    }
}`,
          'true\nfalse\ntrue\nfalse\ntrue\nfalse',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The first line is `true` only by accident of implementation: autoboxing calls `Integer.valueOf`, which reuses cached objects for `-128` to `127`. Larger values get new objects, so `==` fails. Treat `==` on wrapper objects as a bug, whatever the value.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Make comparisons null-safe by putting the known non-null value first (`"admin".equals(role)`) or by using `Objects.equals(a, b)`, which is true when both are `null`.',
      },
    ],
    concepts: [
      {
        term: 'Unboxing',
        text: 'When a wrapper meets a primitive (`Integer == int`, arithmetic, assignment to an `int`), Java unboxes the wrapper by calling `intValue()`. Unboxing `null` throws `NullPointerException`. This is why `int n = map.get(key);` fails for a missing key: `Map.get` returns `null`, it does not throw.',
      },
      {
        term: 'The conditional operator picks one type',
        text: '`cond ? a : b` has a single type. If one branch is `Integer` and the other is an `int`, the type is `int`, so the `Integer` branch is unboxed even when the result is stored in an `Integer`. Keep both branches the same wrapper type, or handle `null` first.',
      },
      {
        term: 'Wrapper `equals` checks the type',
        text: '`Long.equals` returns `false` for an `Integer` argument, even with the same number. `someLong.equals(7)` boxes `7` as an `Integer` and is always false; write `7L`. The same mismatch makes `map.get(7)` return `null` on a `Map<Long, ...>`.',
      },
      {
        term: 'Short-circuit operators',
        text: '`&&` skips its right side when the left is `false`; `||` skips it when the left is `true`. That is what makes `s != null && s.isEmpty()` safe. On `boolean` operands `&` and `|` evaluate both sides every time.',
        code: java(
          `public class Main {
    static boolean log(String step, boolean value) {
        System.out.println(step);
        return value;
    }

    public static void main(String[] args) {
        boolean a = log("left", true) || log("right", true);
        boolean b = log("left", true) | log("right", true);
        System.out.println(a + " " + b);
    }
}`,
          'left\nleft\nright\ntrue true',
        ),
      },
      {
        term: 'Two kinds of `switch` labels',
        text: 'With colon labels (`case 1:`) execution continues into the following cases until a `break`, and `default` can sit anywhere. Arrow labels (`case 1 ->`) run exactly one branch and never fall through. Switching on `null` throws `NullPointerException` unless there is an explicit `case null` (Java 21); `default` alone does not cover `null`.',
      },
      {
        term: 'Loops, `break` and `continue`',
        text: '`while` checks its condition before each pass, `do`/`while` after, so its body runs at least once. `continue` jumps to the next iteration and `break` leaves the innermost loop or `switch`. To leave or continue an outer loop, label it and write `break label;` or `continue label;`.',
      },
    ],
    syntax: [
      {
        title: 'Switch expression with arrow labels',
        code: fragment(
          'java',
          `String size = switch (code) {
    case null -> "missing";          // Java 21
    case "S", "M" -> "regular";      // several labels, no fall-through
    default -> "other";
};`,
        ),
      },
      {
        title: 'Labeled loops',
        code: fragment(
          'java',
          `outer:
for (int[] row : grid) {
    for (int cell : row) {
        if (cell < 0) break outer;   // leaves both loops
    }
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Reading a map without exceptions',
        goal: 'Look up quantities that may be missing, and see where `null` turns into an exception.',
        code: java(
          `import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> seats = new HashMap<>();
        seats.put("A1", 2);
        Integer maybe = seats.get("B7");
        System.out.println(maybe);
        System.out.println(seats.getOrDefault("B7", 0));
        try {
            int count = seats.get("B7");
            System.out.println(count);
        } catch (NullPointerException e) {
            System.out.println("unboxing null failed");
        }
        boolean premium = false;
        Integer bonus = premium ? Integer.valueOf(1) : seats.get("B7");
        System.out.println(bonus);
    }
}`,
          'null\n0\nunboxing null failed\nnull',
        ),
        steps: [
          'A missing key gives `null`, and printing a `null` reference is fine.',
          '`getOrDefault` returns the fallback only when the key is absent.',
          'Assigning the `null` result to an `int` unboxes it, which throws `NullPointerException`.',
          'Both branches of the conditional are `Integer`, so no unboxing happens and `bonus` is simply `null`.',
        ],
      },
      {
        title: 'Classic and modern `switch`',
        goal: 'Compare fall-through in a colon-label `switch` with a switch expression that handles `null`.',
        code: java(
          `public class Main {
    static String classic(int day) {
        String result = "";
        switch (day) {
            case 6:
            case 7:
                result += "weekend ";
            case 5:
                result += "almost ";
                break;
            default:
                result += "weekday ";
        }
        return result.trim();
    }

    static String modern(String code) {
        return switch (code) {
            case null -> "missing";
            case "S", "M" -> "small or medium";
            case "L" -> "large";
            default -> "unknown";
        };
    }

    public static void main(String[] args) {
        System.out.println(classic(6));
        System.out.println(classic(5));
        System.out.println(classic(2));
        System.out.println(modern("M"));
        System.out.println(modern(null));
    }
}`,
          'weekend almost\nalmost\nweekday\nsmall or medium\nmissing',
        ),
        steps: [
          'For `6`, execution enters at `case 6`, falls into `case 7`, adds `weekend`, then falls into `case 5` and stops at its `break`.',
          '`5` enters directly at `case 5`; `2` matches nothing and starts at `default`.',
          'The switch expression has arrow labels: exactly one branch runs and its value is the result.',
          '`case null` handles a `null` selector; without it, `modern(null)` would throw.',
        ],
      },
      {
        title: 'Stopping a nested search',
        goal: 'Find the first negative reading in a grid and stop both loops.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        int[][] readings = {{4, 9, 2}, {7, -1, 8}, {-5, 3, 6}};
        int checked = 0;
        String where = "none";
        scan:
        for (int row = 0; row < readings.length; row++) {
            for (int col = 0; col < readings[row].length; col++) {
                if (readings[row][col] < 0) {
                    where = row + "," + col;
                    break scan;
                }
                checked++;
            }
        }
        System.out.println(where + " after " + checked + " checks");
    }
}`,
          '1,1 after 4 checks',
        ),
        steps: [
          'The first row has no negative value, so three cells are checked.',
          'In the second row `7` is checked, then `-1` is found at row 1, column 1.',
          '`break scan` leaves the outer loop, so the third row is never visited. A plain `break` would only end the inner loop and continue with row 2.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Comparing strings or wrappers with `==`',
        text: 'Strings read from input, built at run time or wrappers outside the cache are separate objects, so `==` is false even when the contents match. Tests with small literals can hide the bug. Use `equals` (or unbox explicitly) for value comparison.',
      },
      {
        title: 'Calling `equals` on a value that can be `null`',
        text: '`status.equals("PAID")` throws when `status` is `null`; the receiver of a method call must not be `null`. Passing `null` as the argument is fine, so write `"PAID".equals(status)` or `Objects.equals(status, "PAID")`.',
      },
      {
        title: 'Unboxing a missing value',
        text: 'Assigning `map.get(key)` to an `int`, doing arithmetic on it, or mixing it with an `int` branch in `?:` unboxes a possible `null`. Use `getOrDefault`, keep the value as `Integer` and test for `null`, or make both conditional branches wrappers.',
        wrong: fragment('java', 'int stock = inventory.get(sku);  // NPE when sku is missing'),
        right: fragment('java', 'int stock = inventory.getOrDefault(sku, 0);'),
      },
      {
        title: 'Forgetting `break` in a colon-label `switch`',
        text: 'Without `break`, every case after the matching one also runs. Prefer arrow labels or a switch expression, which cannot fall through; when fall-through is intended in old code, mark it with a comment.',
      },
      {
        title: 'Expecting `default` to catch `null`',
        text: 'A `switch` evaluates its selector before checking any label and throws `NullPointerException` for `null`. Check for `null` first or, in Java 21, add `case null` (or `case null, default ->`).',
      },
    ],
    api: [
      {
        name: 'Objects.equals',
        signature: 'Objects.equals(Object a, Object b)',
        summary: 'Null-safe equality: true when both are `null`, otherwise `a.equals(b)`.',
      },
      {
        name: 'Objects.requireNonNullElse',
        signature: 'Objects.requireNonNullElse(T obj, T defaultObj)',
        summary: 'Returns `obj`, or the default when `obj` is `null`.',
      },
      {
        name: 'Map.getOrDefault',
        signature: 'map.getOrDefault(Object key, V defaultValue)',
        summary: 'The mapped value, or the default when the key is absent.',
      },
      {
        name: 'Integer.valueOf',
        signature: 'Integer.valueOf(int i)',
        summary: 'Boxing; returns cached instances for `-128` to `127`.',
      },
      {
        name: 'Arrays.equals',
        signature: 'Arrays.equals(int[] a, int[] b)',
        summary: 'Element-by-element comparison; arrays themselves only have identity `equals`.',
      },
    ],
    patterns: [
      {
        title: 'Constants and records for equality',
        text: 'Compare against constants with the constant first, and model value objects (money, IDs, coordinates) as records so `equals` and `hashCode` compare contents. That makes them safe as map keys and in sets.',
      },
      {
        title: 'Switch expressions for mapping',
        text: 'Mapping a status or code to a label, a price rule or a handler is a natural switch expression: each branch yields a value, nothing falls through, and with enums or sealed types the compiler checks that every case is covered.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Equality, Relational, and Conditional Operators',
        'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/op2.html',
      ),
      doc(
        'Java Tutorials: The switch Statement',
        'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/switch.html',
      ),
      doc(
        'Java 21 API: Objects',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Objects.html',
      ),
      doc(
        'Java Language Specification: switch Statements',
        'https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.11',
      ),
    ],
  },
];
