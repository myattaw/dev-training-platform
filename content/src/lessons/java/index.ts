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
  {
    skillId: 'java-strings-arrays',
    version: 1,
    versions: 'Java 21 (`String.repeat`, `strip` and `isBlank` need Java 11 or later)',
    summary:
      'How Java strings stay immutable, how to compare and build them correctly, and how arrays and the `Arrays` utilities behave when you copy, sort, search and nest them.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `String` never changes after it is created. Every method that seems to modify one, such as `trim`, `toUpperCase`, `replace` or `substring`, returns a new string and leaves the original alone. If you do not use the return value, the work is lost.',
      },
      {
        kind: 'code',
        caption:
          'String methods return new strings; indexes start at 0 and end indexes are exclusive.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        String city = " Lisbon ";
        city.trim();
        System.out.println("[" + city + "]");
        city = city.trim().toLowerCase();
        System.out.println("[" + city + "]");
        String code = "LIS-2031-B";
        System.out.println(code.substring(4, 8) + " " + code.indexOf('-') + " " + code.lastIndexOf('-'));
        System.out.println(code.indexOf('Z') + " " + code.contains("2031"));
    }
}`,
          '[ Lisbon ]\n[lisbon]\n2031 3 8\n-1 true',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Arrays are the opposite: they are fixed-length but mutable objects. A variable of array type holds a reference, so assigning it to another variable shares the same array, and `length` is a field, not a method.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read `substring(begin, end)` and the `Arrays` range methods as half-open ranges: `begin` is included, `end` is not, so the result has `end - begin` elements.',
      },
    ],
    concepts: [
      {
        term: 'Comparing strings',
        text: '`equals` compares characters; `==` compares object identity. Literals and compile-time constant expressions (such as `"tr" + "am"` or a `final` local initialized with a literal) are interned, so `==` can appear to work in small tests. Strings computed at run time are new objects. `equalsIgnoreCase` and `compareTo` cover the other common comparisons.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        String a = "tram";
        String b = "tr" + "am";
        String part = "tr";
        String c = part + "am";
        System.out.println((a == b) + " " + (a == c) + " " + a.equals(c));
        System.out.println((a == c.intern()) + " " + "TRAM".equalsIgnoreCase(a));
    }
}`,
          'true false true\ntrue true',
        ),
      },
      {
        term: 'StringBuilder',
        text: '`StringBuilder` is a mutable buffer. `append`, `insert`, `reverse` and `setLength` change the same object and return it, so calls chain. It does not override `equals`: two builders with the same text are not `equals`. Compare `toString()` results instead. For joining a known collection, `String.join` or `Collectors.joining` is simpler still.',
      },
      {
        term: '`split` takes a regular expression',
        text: '`split(".")` splits on every character, because `.` means any character in a regex, and `split("|")` matches the empty string everywhere. Escape them (`"\\\\."`, `"\\\\|"`) or use `Pattern.quote`. Trailing empty strings are dropped unless you pass a negative limit: `split(";", -1)`.',
      },
      {
        term: 'Array defaults and copies',
        text: 'New arrays are filled with defaults: `0`, `false`, or `null` for reference types, including `String`. `clone()`, `Arrays.copyOf` and `Arrays.copyOfRange` create a new array; `copyOf` pads with defaults when the new length is larger. Valid indexes run from `0` to `length - 1`; anything else throws `ArrayIndexOutOfBoundsException`, even on an empty array.',
      },
      {
        term: 'Multidimensional arrays',
        text: 'A two-dimensional array is an array of row references, and rows can have different lengths. `new int[3][]` creates only the outer array, with `null` rows. `clone()` copies only the outer array, so rows stay shared. `Arrays.equals` compares rows by identity; use `Arrays.deepEquals` and `Arrays.deepToString` for nested arrays.',
      },
      {
        term: 'Array covariance',
        text: 'A `String[]` is also an `Object[]`, so the compiler accepts storing any object through an `Object[]` variable. The array remembers its real element type and checks every store at run time, throwing `ArrayStoreException`. Generic lists do not have this hole, which is one reason to prefer them.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Object[] things = new String[2];
        things[0] = "fine";
        try {
            things[1] = 7;
        } catch (ArrayStoreException e) {
            System.out.println("rejected " + e.getMessage());
        }
    }
}`,
          'rejected java.lang.Integer',
        ),
      },
    ],
    examples: [
      {
        title: 'Splitting text safely',
        goal: 'Split a version number and a line with empty fields without losing data.',
        code: java(
          `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        String version = "21.0.4";
        System.out.println(version.split(".").length);
        System.out.println(Arrays.toString(version.split("\\\\.")));
        String row = "oak;;maple;;";
        System.out.println(row.split(";").length);
        System.out.println(row.split(";", -1).length);
    }
}`,
          '0\n[21, 0, 4]\n3\n5',
        ),
        steps: [
          'An unescaped `.` matches every character, so every piece is empty and all trailing empties are removed, leaving zero elements.',
          'The escaped pattern `\\\\.` matches a literal dot and gives three parts.',
          'With the default limit, the two trailing empty fields of `row` disappear, but the empty field in the middle stays: three elements.',
          'A negative limit keeps every field, which is what you want for CSV-like data with optional columns.',
        ],
      },
      {
        title: 'Building a route string',
        goal: 'Join stops with a separator, then decorate the result, using one builder.',
        code: java(
          `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> stops = List.of("Porto", "Coimbra", "Lisbon");
        StringBuilder route = new StringBuilder();
        for (String stop : stops) {
            route.append(stop).append(" > ");
        }
        route.setLength(route.length() - 3);
        System.out.println(route);
        System.out.println(String.join(" > ", stops));
        route.insert(0, "Route: ").append('.');
        System.out.println(route);
        StringBuilder copy = new StringBuilder(route.toString());
        System.out.println(route.equals(copy) + " " + route.toString().equals(copy.toString()));
    }
}`,
          'Porto > Coimbra > Lisbon\nPorto > Coimbra > Lisbon\nRoute: Porto > Coimbra > Lisbon.\nfalse true',
        ),
        steps: [
          'The loop appends a separator after every stop, including the last one.',
          '`setLength` trims the final three characters in place.',
          '`String.join` produces the same text without the cleanup step, because it only puts the separator between elements.',
          '`insert` and `append` modify the same builder. Builders compare by identity, so compare their strings.',
        ],
      },
      {
        title: 'Copying, sorting and searching arrays',
        goal: 'See which operations share an array and which create a new one.',
        code: java(
          `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] scores = {72, 95, 61};
        int[] alias = scores;
        int[] copy = Arrays.copyOf(scores, 5);
        alias[0] = 80;
        Arrays.sort(copy);
        System.out.println(Arrays.toString(scores));
        System.out.println(Arrays.toString(copy));
        System.out.println(Arrays.binarySearch(copy, 95) + " " + Arrays.binarySearch(copy, 70));
        String[] labels = new String[2];
        System.out.println(Arrays.toString(labels) + " " + scores.length);
    }
}`,
          '[80, 95, 61]\n[0, 0, 61, 72, 95]\n4 -4\n[null, null] 3',
        ),
        steps: [
          '`alias` refers to the same array as `scores`, so writing through it changes `scores`.',
          '`copyOf` was taken before that write, and its two extra slots are padded with `0`. Sorting the copy moves the zeros to the front and leaves `scores` unsorted.',
          '`binarySearch` on a sorted array returns the index when found. For a missing value it returns `-(insertion point) - 1`: `70` would go at index 3, so the result is `-4`.',
          'A new `String[]` holds `null` references, not empty strings.',
        ],
      },
      {
        title: 'Jagged arrays and shallow copies',
        goal: 'Create rows of different lengths and compare nested arrays correctly.',
        code: java(
          `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[][] seats = new int[3][];
        seats[0] = new int[] {1, 2};
        seats[2] = new int[4];
        System.out.println(Arrays.deepToString(seats));
        int[][] backup = seats.clone();
        backup[0][1] = 9;
        System.out.println(seats[0][1]);
        int[][] left = {{1, 2}, {3}};
        int[][] right = {{1, 2}, {3}};
        System.out.println(Arrays.equals(left, right) + " " + Arrays.deepEquals(left, right));
    }
}`,
          '[[1, 2], null, [0, 0, 0, 0]]\n9\nfalse true',
        ),
        steps: [
          'Only rows 0 and 2 were created; row 1 is still `null`.',
          '`clone()` copied the outer array, but both outer arrays point to the same row objects, so the change through `backup` shows in `seats`.',
          '`Arrays.equals` compares the rows with `equals`, which for arrays is identity. `deepEquals` recurses into the rows.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Ignoring the result of a string method',
        text: 'Calling `name.trim()` or `name.replace(...)` on its own line does nothing visible, because strings are immutable. Assign the result, usually back to the same variable.',
        wrong: fragment('java', 'input.strip();          // result discarded'),
        right: fragment('java', 'input = input.strip();'),
      },
      {
        title: 'Comparing strings with `==`',
        text: 'Tests that use literals often pass because literals are interned, while strings read from input, parsed or concatenated at run time are distinct objects. Always compare text with `equals` (or `equalsIgnoreCase`), with the literal first when the other side can be `null`.',
      },
      {
        title: 'Concatenating in a loop',
        text: 'Each `+=` on a `String` creates a new string and copies everything built so far, which becomes quadratic for long loops. Append to one `StringBuilder` declared outside the loop, or use `String.join` or `Collectors.joining`.',
      },
      {
        title: 'Splitting on a regex metacharacter',
        text: '`.`, `|`, `*`, `+`, `?`, `(` and `$` have special meanings in `split`. Escape them with a double backslash in Java source, or wrap the separator in `Pattern.quote`.',
      },
      {
        title: 'Assuming `=` or `clone()` makes an independent copy',
        text: 'Assigning an array copies the reference, and `clone()` on a 2D array copies only the outer level. Copy each row (for example with `row.clone()` in a loop) when you need a deep copy.',
      },
    ],
    api: [
      {
        name: 'substring / indexOf / lastIndexOf',
        signature: 's.substring(begin, end), s.indexOf(ch)',
        summary: 'Half-open slices; `indexOf` returns `-1` when the text is absent.',
      },
      {
        name: 'strip / isBlank / repeat',
        signature: 's.strip(), s.isBlank(), s.repeat(n)',
        summary:
          'Unicode-aware trimming, a whitespace-only check, and repetition (Java 11 and later).',
      },
      {
        name: 'String.join',
        signature: 'String.join(", ", parts)',
        summary: 'Joins elements with a separator between them, not after the last.',
      },
      {
        name: 'split',
        signature: 's.split(regex), s.split(regex, -1)',
        summary: 'Splits on a regular expression; a negative limit keeps trailing empty strings.',
      },
      {
        name: 'StringBuilder',
        signature: 'append, insert, reverse, setLength, toString',
        summary: 'A mutable character buffer whose methods return the same builder for chaining.',
      },
      {
        name: 'Arrays',
        signature: 'toString, sort, copyOf, copyOfRange, fill, binarySearch, deepEquals',
        summary:
          'Utilities for arrays; range arguments are half-open and `binarySearch` needs sorted input.',
      },
    ],
    patterns: [
      {
        title: 'Normalize input once',
        text: 'Applications normalize user-entered text at the boundary, for example `email.strip().toLowerCase(Locale.ROOT)`, and store the normalized value. Comparisons later in the code can then use plain `equals`.',
      },
      {
        title: 'Prefer collections in APIs',
        text: 'Arrays are common for fixed-size, performance-sensitive data and in low-level APIs, but business code usually returns `List` values, which have content-based `equals`, readable `toString` and no covariance hole.',
      },
    ],
    docs: [
      doc(
        'Java 21 API: String',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html',
      ),
      doc(
        'Java 21 API: StringBuilder',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StringBuilder.html',
      ),
      doc(
        'Java 21 API: Arrays',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html',
      ),
      doc(
        'Java Tutorials: Arrays',
        'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/arrays.html',
      ),
    ],
  },
  {
    skillId: 'java-classes-objects',
    version: 1,
    versions: 'Java 21 (unchanged since Java 8)',
    summary:
      'How classes define state and behavior, how constructors, `this` and `static` work, why Java passes everything by value, and how encapsulation keeps objects valid.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A class describes the fields each object has and the methods that operate on them. Every `new` creates a separate object with its own copy of the instance fields. A `static` field, in contrast, belongs to the class and is shared by all instances.',
      },
      {
        kind: 'code',
        caption: 'Constructor chaining, `final` fields and a class-wide counter.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Ticket first = new Ticket("Hamlet");
        Ticket second = new Ticket("Macbeth", 3);
        System.out.println(first.describe());
        System.out.println(second.describe());
        System.out.println("issued: " + Ticket.issued());
    }
}

class Ticket {
    private static int issued = 0;

    private final int number;
    private final String play;
    private final int row;

    Ticket(String play) {
        this(play, 1);
    }

    Ticket(String play, int row) {
        this.play = play;
        this.row = row;
        issued++;
        this.number = issued;
    }

    static int issued() {
        return issued;
    }

    String describe() {
        return "#" + number + " " + play + " row " + row;
    }
}`,
          '#1 Hamlet row 1\n#2 Macbeth row 3\nissued: 2',
        ),
      },
      {
        kind: 'list',
        items: [
          'The one-argument constructor delegates with `this(play, 1)`, so all initialization lives in one place.',
          '`this.play = play` assigns the field from the parameter of the same name.',
          'Every `final` field must be assigned exactly once by the end of each constructor.',
          '`issued` is shared, so each ticket sees the count left by the previous one.',
        ],
      },
    ],
    concepts: [
      {
        term: 'References and objects',
        text: 'A variable of class type holds a reference. `b = a` copies the reference, so both names point to one object and changes through either are visible through both. Use `==` to ask whether two references point to the same object.',
      },
      {
        term: 'Constructor rules',
        text: 'If a class declares no constructor, the compiler adds a no-argument one. As soon as you declare any constructor, that default disappears. A call to `this(...)` or `super(...)` must be the first statement of a constructor in Java 21.',
      },
      {
        term: 'Shadowing and `this`',
        text: 'A parameter or local variable with the same name as a field hides the field inside its scope. `name = name` assigns the parameter to itself and leaves the field untouched; `this.name = name` is what you meant.',
      },
      {
        term: 'Static members and static context',
        text: 'Static methods run without an instance, so they cannot use `this` or instance fields directly; create an object first. A non-static nested class needs an enclosing instance, while a `static` nested class does not. Access static members through the class name: going through an instance compiles but misleads readers.',
      },
      {
        term: 'Java is always pass-by-value',
        text: "A method receives copies of its arguments. For a primitive that is a copy of the value. For an object it is a copy of the reference: the method can change the object it points to, but reassigning the parameter never changes the caller's variable.",
      },
      {
        term: 'Access modifiers and encapsulation',
        text: '`private` members are visible only inside the class (including on other instances of the same class), no modifier means package-private, `protected` adds subclasses, and `public` is visible everywhere. Encapsulation means callers change state only through methods that keep it valid, so never hand out references to mutable internals.',
      },
      {
        term: 'Initialization order',
        text: 'Static initializers run once, when the class is first used, in source order. For each new object, field initializers and instance initializer blocks run in source order, then the rest of the constructor body. A static field read before its initializer has run still has its default value.',
      },
    ],
    examples: [
      {
        title: 'What a method can and cannot change',
        goal: 'Pass a primitive and an object to a method and observe the caller afterwards.',
        code: java(
          `public class Main {
    static void bump(Meter meter, int amount) {
        meter.reading += amount;
        amount = 0;
        meter = new Meter();
        meter.reading = 999;
    }

    public static void main(String[] args) {
        Meter gas = new Meter();
        int step = 5;
        bump(gas, step);
        bump(gas, step);
        System.out.println(gas.reading + " " + step);
    }
}

class Meter {
    int reading;
}`,
          '10 5',
        ),
        steps: [
          "`meter` is a copy of the reference in `gas`, so `meter.reading += amount` changes the caller's object.",
          "Setting `amount` to `0` changes only the method's copy of the number.",
          "Assigning a new `Meter` to the parameter redirects the local copy; the caller's `gas` still refers to the original object.",
          'Two calls add 5 twice, and `step` is still 5.',
        ],
      },
      {
        title: 'Defensive copies',
        goal: 'Keep a class in control of its list, even when the caller keeps changing theirs.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>(List.of("Rui", "Ines"));
        LeakyCrew leaky = new LeakyCrew(names);
        Crew safe = new Crew(names);
        names.add("Tiago");
        System.out.println(leaky.members().size() + " " + safe.members().size());
        try {
            safe.members().add("Joana");
        } catch (UnsupportedOperationException e) {
            System.out.println("read-only");
        }
    }
}

class LeakyCrew {
    private final List<String> members;

    LeakyCrew(List<String> members) {
        this.members = members;
    }

    List<String> members() {
        return members;
    }
}

class Crew {
    private final List<String> members;

    Crew(List<String> members) {
        this.members = List.copyOf(members);
    }

    List<String> members() {
        return members;
    }
}`,
          '3 2\nread-only',
        ),
        steps: [
          "`LeakyCrew` stores the caller's list, so the caller's later `add` changes the crew. `final` prevents reassigning the field, not changing the list.",
          '`Crew` stores an unmodifiable copy, so it is independent of the caller.',
          'Returning the unmodifiable list is safe: callers that try to modify it get `UnsupportedOperationException`.',
          '`Collections.unmodifiableList` would only be a read-only view; changes to the source would still show through it.',
        ],
      },
      {
        title: 'Initialization order',
        goal: 'Trace exactly when static blocks, field initializers and constructors run.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        System.out.println("main starts");
        new Gauge("a");
        new Gauge("b");
    }
}

class Gauge {
    static {
        System.out.println("static block");
    }

    private final String id;
    private final String state = log("field initializer");

    {
        System.out.println("instance block");
    }

    Gauge(String id) {
        this.id = id;
        System.out.println("constructor " + id + " " + state.length());
    }

    private static String log(String step) {
        System.out.println(step);
        return step;
    }
}`,
          'main starts\nstatic block\nfield initializer\ninstance block\nconstructor a 17\nfield initializer\ninstance block\nconstructor b 17',
        ),
        steps: [
          'The class is initialized the first time it is used, so the static block runs after `main starts`, and only once.',
          'For each object, the field initializer and the instance block run in source order before the constructor body.',
          'By the time the constructor body runs, `state` already holds its value.',
        ],
      },
      {
        title: 'Static utilities and instances',
        goal: 'Call instance members from `main` and keep a utility class non-instantiable.',
        code: java(
          `public class Main {
    private int handled;

    static final class Units {
        private Units() {
        }

        static String kilometers(int meters) {
            return meters / 1000 + "." + meters % 1000 / 100 + " km";
        }
    }

    void handle() {
        handled++;
    }

    public static void main(String[] args) {
        Main app = new Main();
        app.handle();
        app.handle();
        System.out.println(app.handled);
        System.out.println(Units.kilometers(4250));
    }
}`,
          '2\n4.2 km',
        ),
        steps: [
          '`main` is static, so it creates an instance before using the instance field `handled`.',
          '`Units` is a static nested class, so it needs no `Main` instance; its private constructor stops anyone from creating `Units` objects.',
          'Integer arithmetic gives `4` kilometers and `2` hundreds of meters.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning a parameter to itself',
        text: 'When a parameter has the same name as a field, a plain assignment writes the parameter back to itself, and the field keeps its default value. The compiler accepts it. Use `this.field = field`, and make fields `final` so a forgotten assignment becomes a compile error.',
        wrong: fragment('java', 'Account(String owner) { owner = owner; }'),
        right: fragment('java', 'Account(String owner) { this.owner = owner; }'),
      },
      {
        title: 'Expecting the default constructor to still exist',
        text: 'Adding a constructor with parameters removes the implicit no-argument constructor, so `new Thing()` stops compiling. Declare the no-argument constructor explicitly (delegating with `this(...)`) if you still need it.',
      },
      {
        title: 'Storing per-object data in a static field',
        text: 'A `static` field is shared by every instance, so setting it for one object changes it for all of them. Use instance fields for anything that describes a single object.',
      },
      {
        title: 'Returning mutable internals',
        text: 'A getter that returns an internal `ArrayList`, array or `Date` lets callers bypass every check in the class. Copy on the way in (`List.copyOf`), and return unmodifiable or copied values on the way out.',
      },
      {
        title: "Expecting a method to replace the caller's object",
        text: 'Reassigning a parameter inside a method has no effect outside. Return the new value or object and let the caller assign it: `total = applyFee(total);`.',
      },
    ],
    api: [
      {
        name: 'this(...)',
        signature: 'this(arg1, arg2);',
        summary: 'Delegates to another constructor of the same class; must be the first statement.',
      },
      {
        name: 'this.field',
        summary: "Refers explicitly to the current object's field when a local name hides it.",
      },
      {
        name: 'static',
        summary: 'Makes a field, method, initializer or nested class belong to the class itself.',
      },
      {
        name: 'List.copyOf',
        signature: 'List.copyOf(collection)',
        summary: 'An unmodifiable copy; rejects `null` elements.',
      },
      {
        name: 'Collections.unmodifiableList',
        signature: 'Collections.unmodifiableList(list)',
        summary: 'A read-only view that still reflects changes to the underlying list.',
      },
    ],
    patterns: [
      {
        title: 'Constructors that guarantee valid objects',
        text: 'Business classes validate their arguments in one primary constructor (other constructors delegate to it), assign `final` fields, and expose methods that describe intent, such as `deposit` and `close`, instead of setters for every field.',
      },
      {
        title: 'Utility classes',
        text: 'Groups of stateless helpers are written as `final` classes with a private constructor and `static` methods, like `java.util.Objects` and `java.util.Collections`.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Classes',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/classes.html',
      ),
      doc(
        'Java Tutorials: Understanding Class Members',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/classvars.html',
      ),
      doc(
        'Java Tutorials: Controlling Access to Members of a Class',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/accesscontrol.html',
      ),
      doc(
        'Java Tutorials: Providing Constructors for Your Classes',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/constructors.html',
      ),
    ],
  },
  {
    skillId: 'java-inheritance-interfaces',
    version: 1,
    versions: 'Java 21 (private interface methods need Java 9 or later)',
    summary:
      'How subclasses are constructed, what abstract classes and interfaces can contain, how default method conflicts are resolved, and when composition is the better tool.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A class extends at most one class but may implement any number of interfaces. A subclass inherits the accessible fields and methods of its superclass, but not its constructors: every constructor starts by running a superclass constructor, either one you call with `super(...)` or the implicit `super()`.',
      },
      {
        kind: 'code',
        caption: 'Construction runs from the top of the hierarchy down.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Device device = new Thermostat("hall", 21);
        System.out.println(device.status());
    }
}

class Device {
    protected final String room;

    Device(String room) {
        this.room = room;
        System.out.println("Device(" + room + ")");
    }

    String status() {
        return room + ": online";
    }
}

class Thermostat extends Device {
    private final int target;

    Thermostat(String room, int target) {
        super(room);
        this.target = target;
        System.out.println("Thermostat(" + target + ")");
    }

    @Override
    String status() {
        return super.status() + ", target " + target;
    }
}`,
          'Device(hall)\nThermostat(21)\nhall: online, target 21',
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'If the superclass has no no-argument constructor, the implicit `super()` does not compile. The subclass must call an existing constructor explicitly.',
      },
    ],
    concepts: [
      {
        term: 'Abstract classes',
        text: 'An `abstract` class cannot be instantiated. It can have fields, constructors (called by subclasses), concrete methods and abstract methods. A concrete subclass must implement every inherited abstract method, or be declared `abstract` itself. An anonymous class (`new Base() { ... }`) is a concrete subclass too.',
      },
      {
        term: 'Template method',
        text: 'A base class can define the fixed steps of an algorithm in a `final` method and leave some steps abstract, or provide hook methods with a default that subclasses may override. The overall flow stays in one place.',
      },
      {
        term: 'What interfaces can contain',
        text: 'Abstract methods, `default` methods with a body, `static` methods, `private` helper methods (Java 9), and constants: every field is implicitly `public static final`. Interfaces have no instance state and no constructors. Static interface methods are not inherited: call them as `InterfaceName.method()`.',
      },
      {
        term: 'Default method conflicts',
        text: 'A method inherited from a class always wins over an interface default with the same signature. If a class inherits the same default from two unrelated interfaces, it must override the method; inside the override it can call a specific one with `InterfaceName.super.method()`. An interface cannot declare a default for `equals`, `hashCode` or `toString`.',
      },
      {
        term: 'Composition over inheritance',
        text: "Inheritance couples a subclass to the internal behavior of its superclass: if the superclass calls its own overridable methods, the subclass's overrides change that behavior (the fragile base class problem). Holding the other object in a private field and delegating to it exposes only the operations you choose.",
      },
      {
        term: 'Casting in a hierarchy',
        text: 'An upcast (to a supertype) is implicit. A downcast compiles when it might succeed and is checked at run time, throwing `ClassCastException` when the object is not of that class. A cast never converts an object; it only changes how the reference is viewed. Check with `instanceof` first.',
      },
    ],
    examples: [
      {
        title: 'Template method with a hook',
        goal: 'Fix the order of steps in a base class and let subclasses fill in the details.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Brew tea = new Tea();
        Brew coffee = new Coffee();
        System.out.println(tea.prepare());
        System.out.println(coffee.prepare());
    }
}

abstract class Brew {
    final String prepare() {
        String steps = "boil, " + steep();
        if (wantsMilk()) {
            steps += ", add milk";
        }
        return steps;
    }

    abstract String steep();

    boolean wantsMilk() {
        return false;
    }
}

class Tea extends Brew {
    @Override
    String steep() {
        return "steep 3 min";
    }
}

class Coffee extends Brew {
    @Override
    String steep() {
        return "drip";
    }

    @Override
    boolean wantsMilk() {
        return true;
    }
}`,
          'boil, steep 3 min\nboil, drip, add milk',
        ),
        steps: [
          '`prepare` is `final`, so no subclass can change the sequence.',
          '`steep` is abstract: every concrete subclass must provide it.',
          '`wantsMilk` is a hook with a default; only `Coffee` overrides it.',
        ],
      },
      {
        title: 'Resolving two defaults',
        goal: 'Implement two interfaces that both provide `greeting()`, and call an interface static method.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        System.out.println(new Kiosk().greeting());
        System.out.println(Greeter.formal("Ms. Rivera"));
    }
}

interface Greeter {
    default String greeting() {
        return "hello";
    }

    static String formal(String name) {
        return "Good evening, " + name;
    }
}

interface Welcomer {
    default String greeting() {
        return "welcome";
    }
}

class Kiosk implements Greeter, Welcomer {
    @Override
    public String greeting() {
        return Greeter.super.greeting() + " and " + Welcomer.super.greeting();
    }
}`,
          'hello and welcome\nGood evening, Ms. Rivera',
        ),
        steps: [
          'Without the override, `Kiosk` would not compile: it inherits unrelated defaults for the same method.',
          '`Greeter.super.greeting()` calls one specific default implementation.',
          'Interface methods are implicitly `public`, so the override must be `public` too.',
          'The static method is called through the interface name; `Kiosk.formal(...)` would not compile.',
        ],
      },
      {
        title: 'A fragile subclass versus a wrapper',
        goal: 'Count added tracks, first by overriding, then by delegating.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        CountingPlaylist inherited = new CountingPlaylist();
        inherited.addAll(List.of("intro", "verse", "outro"));
        TrackLog wrapped = new TrackLog();
        wrapped.addAll(List.of("intro", "verse", "outro"));
        System.out.println(inherited.count + " " + wrapped.count);
    }
}

class Playlist {
    protected final List<String> tracks = new ArrayList<>();

    void add(String track) {
        tracks.add(track);
    }

    void addAll(List<String> more) {
        for (String track : more) {
            add(track);
        }
    }
}

class CountingPlaylist extends Playlist {
    int count;

    @Override
    void add(String track) {
        count++;
        super.add(track);
    }

    @Override
    void addAll(List<String> more) {
        count += more.size();
        super.addAll(more);
    }
}

class TrackLog {
    private final Playlist inner = new Playlist();
    int count;

    void add(String track) {
        count++;
        inner.add(track);
    }

    void addAll(List<String> more) {
        count += more.size();
        inner.addAll(more);
    }
}`,
          '6 3',
        ),
        steps: [
          '`Playlist.addAll` calls `add` for each track. In the subclass, that call dispatches to the overriding `add`, which counts again: 3 + 3.',
          'The subclass silently depends on how the superclass is implemented internally.',
          "`TrackLog` holds a `Playlist` and delegates. The inner `addAll` calls the inner `add`, not the wrapper's, so each track is counted once.",
        ],
      },
      {
        title: 'Safe downcasts',
        goal: 'Use subtype-specific methods only when the object really is that subtype.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Appliance[] appliances = {new Lamp(), new Speaker()};
        for (Appliance a : appliances) {
            if (a instanceof Speaker speaker) {
                System.out.println("volume " + speaker.volume());
            }
        }
        try {
            Lamp lamp = (Lamp) appliances[1];
            System.out.println(lamp);
        } catch (ClassCastException e) {
            System.out.println("not a lamp");
        }
    }
}

interface Appliance {
}

class Lamp implements Appliance {
}

class Speaker implements Appliance {
    int volume() {
        return 7;
    }
}`,
          'volume 7\nnot a lamp',
        ),
        steps: [
          'The pattern `instanceof Speaker speaker` tests the type and gives a typed variable in one step.',
          'The cast `(Lamp) appliances[1]` compiles, because an `Appliance` could be a `Lamp`.',
          'At run time the object is a `Speaker`, so the cast throws `ClassCastException`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting the explicit `super(...)` call',
        text: 'When the superclass only has constructors with parameters, the implicit `super()` has nothing to call, and the subclass constructor fails to compile. Call the right superclass constructor as the first statement.',
      },
      {
        title: 'Extending a class just to reuse code',
        text: 'Extending `ArrayList` or a framework class to borrow a few methods makes your class a list forever, exposes every inherited method, and ties you to the parent\'s internals. If the "is a" test fails, use a private field and delegate.',
      },
      {
        title: 'Leaving an abstract method unimplemented',
        text: 'A concrete class must implement every abstract method it inherits, from classes and interfaces. Either implement it or mark the class `abstract`.',
      },
      {
        title: 'Calling a static interface method through an implementing class',
        text: 'Unlike static class methods, static interface methods are not inherited. Call them through the interface: `Validator.standard()`, not `MyValidator.standard()`.',
      },
      {
        title: 'Downcasting without checking',
        text: 'A cast is a promise the compiler cannot verify. Use `instanceof` with a pattern variable, or better, put the behavior in an overridden method so no cast is needed.',
      },
    ],
    api: [
      {
        name: 'super(...)',
        signature: 'super(arg1, arg2);',
        summary: 'Calls a superclass constructor; must be the first statement.',
      },
      {
        name: 'super.method()',
        summary: 'Calls the superclass version of an overridden method.',
      },
      {
        name: 'X.super.method()',
        signature: 'Greeter.super.greeting()',
        summary: "Calls a specific interface's default implementation from an implementing class.",
      },
      {
        name: 'abstract',
        summary: 'Marks a class that cannot be instantiated or a method without a body.',
      },
      {
        name: 'default / static / private (in interfaces)',
        summary:
          'Interface methods with a body: inherited defaults, non-inherited statics and private helpers.',
      },
    ],
    patterns: [
      {
        title: 'Interfaces at service boundaries',
        text: 'Services depend on interfaces such as `PaymentGateway` or `UserRepository`. Implementations stay free to extend whatever they need, and tests can pass a simple fake. Spring injects the implementation through the constructor.',
      },
      {
        title: 'Abstract base classes for shared workflows',
        text: 'Frameworks use abstract classes when implementations share state and a fixed workflow: a base class implements the algorithm, and subclasses override narrowly defined steps.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Inheritance',
        'https://docs.oracle.com/javase/tutorial/java/IandI/subclasses.html',
      ),
      doc(
        'Java Tutorials: Default Methods',
        'https://docs.oracle.com/javase/tutorial/java/IandI/defaultmethods.html',
      ),
      doc(
        'Java Tutorials: Abstract Methods and Classes',
        'https://docs.oracle.com/javase/tutorial/java/IandI/abstract.html',
      ),
      doc(
        'Java Tutorials: Defining an Interface',
        'https://docs.oracle.com/javase/tutorial/java/IandI/createinterface.html',
      ),
    ],
  },
  {
    skillId: 'java-polymorphism',
    version: 1,
    versions: 'Java 21 (unchanged since Java 8)',
    summary:
      'How Java decides which method runs: overloads are chosen by the compiler from declared types, overrides are chosen at run time from the actual object.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Two separate decisions happen whenever you call a method. At compile time, the compiler looks at the declared (static) types of the receiver and the arguments and picks a method signature among the overloads. At run time, the JVM looks at the actual class of the receiver and runs the most specific override of that signature. That second step is dynamic dispatch, the heart of polymorphism.',
      },
      {
        kind: 'code',
        caption: 'Overriding depends on the object; overloading depends on the declared type.',
        code: java(
          `public class Main {
    static String label(Object o) {
        return "object";
    }

    static String label(String s) {
        return "string";
    }

    public static void main(String[] args) {
        Instrument instrument = new Violin();
        System.out.println(instrument.play());
        Object text = "do re mi";
        System.out.println(label(text) + " " + label("fa"));
    }
}

class Instrument {
    String play() {
        return "generic sound";
    }
}

class Violin extends Instrument {
    @Override
    String play() {
        return "bowed strings";
    }
}`,
          'bowed strings\nobject string',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The variable `instrument` is declared as `Instrument`, but the object is a `Violin`, so its override runs. `text` holds a `String` at run time, but it is declared as `Object`, so the compiler binds the call to `label(Object)`.',
      },
    ],
    concepts: [
      {
        term: 'Declared type versus run-time class',
        text: 'The declared type decides which methods you may call and which overload is selected. The run-time class decides which override of the selected method runs. To call a subclass-only method you need a reference of that type.',
      },
      {
        term: 'Overload resolution phases',
        text: 'The compiler looks for applicable overloads in three phases: first without boxing or varargs (widening such as `int` to `long` is allowed), then with boxing and unboxing, then with varargs. Within a phase it picks the most specific signature; if none is more specific, the call is ambiguous and does not compile. `null` matches any reference parameter, so the most specific one wins.',
      },
      {
        term: 'Rules for a valid override',
        text: 'Same name and parameter types. The return type may be a subtype (covariant return). Access may be widened but not reduced. The override may not declare new or broader checked exceptions. Annotate with `@Override` so the compiler rejects anything that is not really an override.',
      },
      {
        term: 'Hiding is not overriding',
        text: 'Fields are never polymorphic: a subclass field with the same name hides the superclass field, and the declared type decides which one you read. Static methods are hidden too and are bound at compile time. Private methods are not inherited, so a subclass method with the same name is unrelated.',
      },
      {
        term: 'Overridable calls in constructors',
        text: "A superclass constructor runs before the subclass's field initializers and constructor body. If it calls an overridable method, dynamic dispatch runs the subclass override on a half-built object, which sees `null`, `0` and `false` for its own fields, even `final` ones.",
      },
      {
        term: 'Double dispatch',
        text: 'Overloads ignore run-time types. When behavior must depend on the run-time types of two objects, the visitor pattern calls a method on the first object, whose override then calls an overload with `this`, now statically typed as the concrete class. With sealed types, a pattern-matching `switch` is usually simpler.',
      },
    ],
    examples: [
      {
        title: 'The three overload phases',
        goal: 'Predict which overload the compiler picks for different arguments.',
        code: java(
          `public class Main {
    static String pick(long x) {
        return "long";
    }

    static String pick(Integer x) {
        return "Integer";
    }

    static String pick(int... xs) {
        return "varargs";
    }

    static String pick(Object o) {
        return "Object";
    }

    public static void main(String[] args) {
        int n = 3;
        System.out.println(pick(n));
        System.out.println(pick(Integer.valueOf(n)));
        System.out.println(pick());
        System.out.println(pick("x"));
    }
}`,
          'long\nInteger\nvarargs\nObject',
        ),
        steps: [
          'For an `int`, phase one already finds `pick(long)` by widening, so boxing to `Integer` or `Object` is never considered.',
          'For an `Integer`, both `Integer` and `Object` apply without conversion; `Integer` is more specific.',
          'With no arguments, only the varargs overload applies.',
          'A `String` matches only `Object`.',
        ],
      },
      {
        title: 'An `equals` that overloads instead of overriding',
        goal: 'See why collections ignore an `equals` method with the wrong parameter type.',
        code: java(
          `import java.util.List;

public class Main {
    public static void main(String[] args) {
        System.out.println(new BadgeId(4).equals(new BadgeId(4)));
        System.out.println(List.of(new BadgeId(4)).contains(new BadgeId(4)));
        System.out.println(List.of(new SafeBadgeId(4)).contains(new SafeBadgeId(4)));
    }
}

class BadgeId {
    private final int value;

    BadgeId(int value) {
        this.value = value;
    }

    public boolean equals(BadgeId other) {
        return other != null && value == other.value;
    }

    @Override
    public int hashCode() {
        return value;
    }
}

class SafeBadgeId {
    private final int value;

    SafeBadgeId(int value) {
        this.value = value;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof SafeBadgeId other && value == other.value;
    }

    @Override
    public int hashCode() {
        return Integer.hashCode(value);
    }
}`,
          'true\nfalse\ntrue',
        ),
        steps: [
          'The direct call has a `BadgeId` argument, so the compiler picks the overload `equals(BadgeId)`.',
          '`List.contains` calls `equals(Object)`, which `BadgeId` never overrode, so it falls back to identity.',
          '`SafeBadgeId` overrides `equals(Object)`. With `@Override` on the broken version, the compiler would have reported the mistake.',
        ],
      },
      {
        title: 'Hidden fields and static methods',
        goal: 'Compare what is bound at compile time with what is dispatched at run time.',
        code: java(
          `public class Main {
    @SuppressWarnings("static-access")
    public static void main(String[] args) {
        Lantern lantern = new SmartLantern();
        System.out.println(lantern.kind + " " + lantern.describe() + " " + lantern.maker());
    }
}

class Lantern {
    String kind = "lantern";

    String describe() {
        return "plain";
    }

    static String maker() {
        return "LanternWorks";
    }
}

class SmartLantern extends Lantern {
    String kind = "smart lantern";

    @Override
    String describe() {
        return "dimmable";
    }

    static String maker() {
        return "BrightCo";
    }
}`,
          'lantern dimmable LanternWorks',
        ),
        steps: [
          'The object has two `kind` fields. Field access uses the declared type, `Lantern`.',
          '`describe` is overridden, so the `SmartLantern` version runs.',
          '`maker` is static: calling it through an instance is legal but is resolved from the declared type. Call static methods through the class name to avoid this confusion.',
        ],
      },
      {
        title: 'An override called too early',
        goal: 'Watch a superclass constructor run a subclass method before the subclass is initialized.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        new Banner("sale");
    }
}

class Panel {
    Panel() {
        render();
    }

    void render() {
        System.out.println("panel");
    }
}

class Banner extends Panel {
    private final String text;
    private int width = 40;

    Banner(String text) {
        super();
        this.text = text;
        render();
    }

    @Override
    void render() {
        System.out.println(text + " / " + width);
    }
}`,
          'null / 0\nsale / 40',
        ),
        steps: [
          '`super()` runs first, and `Panel()` calls `render()`, which dispatches to `Banner.render`.',
          'At that moment neither `text` nor `width` has been initialized: they still hold `null` and `0`.',
          'After `super()` returns, field initializers run, then the constructor body; the second `render()` sees the real values.',
          'Fix: never call overridable methods from a constructor; make such helpers `private` or `final`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting overloads to follow the run-time type',
        text: 'Passing an `Object` variable that happens to hold a `String` still calls the `Object` overload. If behavior must vary with the run-time type, override a method on the object itself, use pattern matching, or use double dispatch.',
      },
      {
        title: 'Changing the parameter type in a subclass',
        text: 'A subclass method with a different parameter type, for example `export(Object)` instead of `export(String)`, is a new overload, so calls through the superclass type never reach it. `@Override` turns this silent bug into a compile error.',
      },
      {
        title: 'Writing `equals(MyType)`',
        text: 'The overriding signature is `public boolean equals(Object o)`. Anything else is an overload that collections never call. Override `hashCode` alongside it.',
      },
      {
        title: 'Narrowing access or adding checked exceptions',
        text: 'An override cannot be less visible than the method it overrides (overriding `public String toString()` with package access fails), and it cannot throw checked exceptions the original does not declare, because callers using the supertype would not be prepared for them.',
      },
      {
        title: 'Relying on field hiding',
        text: 'Declaring a field with the same name in a subclass does not override it; the object simply has two fields. Use methods for anything that should vary by subclass, and keep fields `private`.',
      },
    ],
    api: [
      {
        name: '@Override',
        summary:
          'Asks the compiler to verify that the method overrides or implements a supertype method.',
      },
      {
        name: 'equals / hashCode',
        signature: 'public boolean equals(Object o)',
        summary: 'Override both together with these exact signatures.',
      },
      {
        name: 'getClass()',
        signature: 'obj.getClass().getSimpleName()',
        summary: 'The run-time class of an object, useful when debugging dispatch.',
      },
      {
        name: 'final (method)',
        summary: 'Prevents overriding, which makes the method safe to call from constructors.',
      },
    ],
    patterns: [
      {
        title: 'Strategy objects',
        text: 'Pricing rules, exporters and notification channels are modeled as an interface with several implementations. The caller holds the interface type and dynamic dispatch picks the behavior, so adding a variant needs no change to the caller.',
      },
      {
        title: 'Factories instead of constructors that call hooks',
        text: 'When an object needs subclass-specific setup, a static factory or a separate `init` step after construction avoids calling overridable methods from a constructor.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Polymorphism',
        'https://docs.oracle.com/javase/tutorial/java/IandI/polymorphism.html',
      ),
      doc(
        'Java Tutorials: Overriding and Hiding Methods',
        'https://docs.oracle.com/javase/tutorial/java/IandI/override.html',
      ),
      doc(
        'Java Tutorials: Defining Methods (overloading)',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/methods.html',
      ),
      doc(
        'Java 21 API: Object',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Object.html',
      ),
    ],
  },
  {
    skillId: 'java-collections',
    version: 1,
    versions:
      'Java 21 (sequenced collection methods such as `getFirst` and `reversed` are new in Java 21)',
    summary:
      'How to pick a list, set, map or queue by the order, uniqueness and access pattern you need, and how to avoid the classic collection bugs: broken `hashCode`, mutable keys, fail-fast iterators and unmodifiable collections.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The collections framework has four main shapes. A `List` keeps elements in positions and allows duplicates. A `Set` rejects duplicates. A `Map` stores one value per key. A `Queue` or `Deque` hands out elements from its ends. Each shape has implementations that differ in ordering and speed.',
      },
      {
        kind: 'list',
        items: [
          '`ArrayList`: fast index access; inserting or removing at the front shifts every element.',
          '`HashSet` / `HashMap`: no ordering promise; fast lookups through `hashCode` and `equals`.',
          '`LinkedHashSet` / `LinkedHashMap`: hash-based, iterate in insertion order.',
          '`TreeSet` / `TreeMap`: sorted by natural order or a comparator, with navigation methods.',
          '`ArrayDeque`: a fast stack or queue; `PriorityQueue`: always hands out the smallest element first.',
        ],
      },
      {
        kind: 'code',
        caption:
          'Positions, replacement, Java 21 sequenced methods and the two `remove` overloads.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> genres = new ArrayList<>(List.of("jazz", "folk"));
        genres.add(1, "blues");
        genres.set(0, "soul");
        System.out.println(genres);
        System.out.println(genres.getFirst() + " " + genres.getLast() + " " + genres.reversed());
        List<Integer> plays = new ArrayList<>(List.of(5, 9, 2));
        plays.remove(1);
        plays.remove(Integer.valueOf(2));
        System.out.println(plays);
    }
}`,
          '[soul, blues, folk]\nsoul folk [folk, blues, soul]\n[5]',
        ),
      },
      {
        kind: 'paragraph',
        text: 'On a `List<Integer>`, `remove(1)` removes the element at index 1, because an `int` argument matches `remove(int index)` without boxing. Pass an `Integer` to remove by value.',
      },
    ],
    concepts: [
      {
        term: 'Map operations that replace boilerplate',
        text: '`put` returns the previous value (or `null`). `getOrDefault` gives a fallback for absent keys. `merge(key, value, fn)` stores the value for a new key or combines it with the old one, ideal for counting. `computeIfAbsent(key, k -> new ArrayList<>())` creates a missing entry and returns the existing or new value, ideal for grouping.',
      },
      {
        term: 'Sorted navigation',
        text: '`TreeMap` and `TreeSet` answer range questions in logarithmic time: `floorKey`/`floorEntry` (greatest at or below), `ceilingKey` (smallest at or above), `headMap` (strictly below), `tailMap` (at or above). A `TreeSet` decides duplicates with its comparator, not with `equals`.',
      },
      {
        term: 'Queues and deques',
        text: 'As a stack, `ArrayDeque` uses `push`/`pop`/`peek` at the head. As a queue, `offer` adds at the tail and `poll` removes from the head. `poll` and `peek` return `null` on an empty queue; `remove` and `element` throw `NoSuchElementException`. A `PriorityQueue` only guarantees that the head is the smallest; its `toString` is not sorted.',
      },
      {
        term: 'The equals and hashCode contract',
        text: 'Hash-based collections first find a bucket with `hashCode`, then compare with `equals`. Equal objects must have equal hash codes, so override both together, using the same fields. Records do this for you, which makes them ideal composite keys.',
      },
      {
        term: 'Fail-fast iterators',
        text: 'Changing a collection structurally while iterating over it (other than through the iterator) makes the next iteration step throw `ConcurrentModificationException`, even in a single thread. Use `removeIf`, `Iterator.remove`, or collect the changes and apply them afterwards. Map views such as `keySet()` are live and support `removeIf` too.',
      },
      {
        term: 'Unmodifiable collections',
        text: '`List.of`, `Set.of`, `Map.of`, `List.copyOf` and `Stream.toList()` are unmodifiable: mutators throw `UnsupportedOperationException`, and `List.of` rejects `null` elements (even in `contains`). `Arrays.asList` is a fixed-size view of an array: `set` works and writes through, `add` throws. `Collections.unmodifiableList` is a read-only view of a list that can still change underneath.',
      },
    ],
    examples: [
      {
        title: 'Counting and grouping',
        goal: 'Count sightings per bird in sorted order, then group the names by length.',
        code: java(
          `import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        String[] sightings = {"heron", "robin", "heron", "owl", "robin", "heron"};
        Map<String, Integer> counts = new TreeMap<>();
        for (String bird : sightings) {
            counts.merge(bird, 1, Integer::sum);
        }
        System.out.println(counts);
        Map<Integer, List<String>> byLength = new LinkedHashMap<>();
        for (String bird : counts.keySet()) {
            byLength.computeIfAbsent(bird.length(), k -> new ArrayList<>()).add(bird);
        }
        System.out.println(byLength);
    }
}`,
          '{heron=3, owl=1, robin=2}\n{5=[heron, robin], 3=[owl]}',
        ),
        steps: [
          '`merge` stores `1` the first time a bird appears and adds `1` to the old count afterwards.',
          'The `TreeMap` keeps the keys sorted, so the output is deterministic.',
          '`computeIfAbsent` creates the list for a new length and returns the existing list for a known one, so `add` always has a list to work on.',
          '`LinkedHashMap` keeps the keys in the order they were first inserted: 5, then 3.',
        ],
      },
      {
        title: 'Looking up tiers with a `TreeMap`',
        goal: 'Find the shipping class for a weight and compare set orderings.',
        code: java(
          `import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

public class Main {
    public static void main(String[] args) {
        TreeMap<Integer, String> byGrams = new TreeMap<>(
            Map.of(0, "letter", 500, "small parcel", 2000, "parcel", 10000, "freight"));
        System.out.println(byGrams.floorEntry(1200).getValue());
        System.out.println(byGrams.ceilingKey(1200));
        System.out.println(byGrams.headMap(2000));
        Set<String> tags = new LinkedHashSet<>(List.of("red", "blue", "red", "green"));
        System.out.println(tags + " " + new TreeSet<>(tags));
    }
}`,
          'small parcel\n2000\n{0=letter, 500=small parcel}\n[red, blue, green] [blue, green, red]',
        ),
        steps: [
          '`floorEntry(1200)` finds the greatest key not above 1200: `500`.',
          '`ceilingKey(1200)` is the smallest key not below it: `2000`.',
          '`headMap(2000)` is a view of the keys strictly below 2000.',
          'Both sets drop the duplicate `red`; the linked set keeps first-insertion order, the tree set sorts.',
        ],
      },
      {
        title: 'Stacks, queues and priorities',
        goal: 'Use one `ArrayDeque` as a stack, another as a queue, and drain a `PriorityQueue`.',
        code: java(
          `import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.PriorityQueue;
import java.util.Queue;

public class Main {
    public static void main(String[] args) {
        Deque<String> history = new ArrayDeque<>();
        history.push("home");
        history.push("search");
        history.push("results");
        System.out.println(history.pop() + " " + history.peek());
        Queue<String> line = new ArrayDeque<>(List.of("first", "second"));
        line.offer("third");
        System.out.println(line.poll() + " " + line);
        PriorityQueue<Integer> urgent = new PriorityQueue<>(List.of(40, 10, 30, 20));
        StringBuilder order = new StringBuilder();
        while (!urgent.isEmpty()) {
            order.append(urgent.poll()).append(' ');
        }
        System.out.println(order.toString().trim());
        System.out.println(new ArrayDeque<String>().poll());
    }
}`,
          'results search\nfirst [second, third]\n10 20 30 40\nnull',
        ),
        steps: [
          '`push` adds at the head, so `pop` returns the last page pushed (last in, first out) and `peek` shows the next one.',
          '`offer` adds at the tail and `poll` takes from the head (first in, first out).',
          'Repeated `poll` on a `PriorityQueue` yields ascending order, even though its internal order is a heap.',
          '`poll` on an empty deque returns `null` instead of throwing.',
        ],
      },
      {
        title: 'Keys that keep working',
        goal: 'Compare a record key with a key that is mutated after insertion.',
        code: java(
          `import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class Main {
    record Cell(int row, int col) {
    }

    public static void main(String[] args) {
        Set<Cell> visited = new HashSet<>();
        visited.add(new Cell(2, 3));
        System.out.println(visited.contains(new Cell(2, 3)));

        List<Integer> combo = new ArrayList<>(List.of(1, 2));
        Set<List<Integer>> seen = new HashSet<>();
        seen.add(combo);
        combo.add(3);
        System.out.println(seen.contains(combo) + " " + seen.size());
    }
}`,
          'true\nfalse 1',
        ),
        steps: [
          'The record generates `equals` and `hashCode` from both components, so a new, equal `Cell` is found.',
          "A list's hash code depends on its elements. After `add(3)` the list hashes to a different bucket than the one it was stored in.",
          'The set still holds the object, but cannot find it: never mutate an object while it is a key or set element.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Removing inside a for-each loop',
        text: "The enhanced `for` loop uses an iterator, and removing through the list makes it throw `ConcurrentModificationException`. Use `removeIf` or the iterator's own `remove`.",
        wrong: fragment(
          'java',
          `for (String tag : tags) {
    if (tag.isBlank()) tags.remove(tag);   // ConcurrentModificationException
}`,
        ),
        right: fragment('java', 'tags.removeIf(String::isBlank);'),
      },
      {
        title: 'Overriding `equals` without `hashCode`',
        text: 'Two equal objects with different identity hash codes land in different buckets, so `contains`, `get` and duplicate detection silently fail. Override both, from the same fields, or use a record.',
      },
      {
        title: 'Modifying an unmodifiable collection',
        text: '`List.of(...)`, `Stream.toList()` and `Collections.unmodifiableList` throw `UnsupportedOperationException` on `add`, and `Arrays.asList` cannot grow. Copy into a new `ArrayList` when you need to modify.',
      },
      {
        title: 'Calling `remove(i)` on a list of integers',
        text: 'With an `int` argument, `List<Integer>.remove` removes by index. Use `remove(Integer.valueOf(x))` or `removeIf(v -> v == x)` to remove by value; a `Set` only has `remove(Object)`.',
      },
      {
        title: 'Expecting order from `HashSet` or `HashMap`',
        text: 'Hash-based collections make no ordering promise, and the order can change as they grow. Use `LinkedHashSet`/`LinkedHashMap` for insertion order or `TreeSet`/`TreeMap` for sorted order.',
      },
    ],
    api: [
      {
        name: 'Map.merge',
        signature: 'map.merge(key, 1, Integer::sum)',
        summary: 'Inserts the value or combines it with the existing one.',
      },
      {
        name: 'Map.computeIfAbsent',
        signature: 'map.computeIfAbsent(key, k -> new ArrayList<>())',
        summary: 'Returns the existing value or creates, stores and returns a new one.',
      },
      {
        name: 'TreeMap navigation',
        signature: 'floorEntry, ceilingKey, headMap, tailMap',
        summary: 'Nearest-key lookups and range views on a sorted map.',
      },
      {
        name: 'Deque',
        signature: 'push, pop, peek, offer, poll',
        summary: 'Stack and queue operations; `poll` and `peek` return `null` when empty.',
      },
      {
        name: 'Collection.removeIf',
        signature: 'list.removeIf(predicate)',
        summary: 'Removes matching elements safely, without a manual iterator.',
      },
      {
        name: 'List.of / List.copyOf',
        summary: 'Unmodifiable lists that reject `null` elements.',
      },
    ],
    patterns: [
      {
        title: 'Index by key',
        text: 'Services often turn a list of records into a `Map` keyed by id for fast lookups, or group them with `computeIfAbsent` (or `Collectors.groupingBy`). Using records or immutable ids as keys keeps the maps correct.',
      },
      {
        title: 'Return unmodifiable collections',
        text: 'A method that returns `List.copyOf(internal)` or a `Stream.toList()` result lets callers read freely but forces all changes through the owning object.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Collections',
        'https://docs.oracle.com/javase/tutorial/collections/index.html',
      ),
      doc(
        'Java 21 API: Map',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html',
      ),
      doc(
        'Java 21 API: TreeMap',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html',
      ),
      doc(
        'Java 21 API: Object.hashCode',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Object.html#hashCode()',
      ),
    ],
  },
  {
    skillId: 'java-generics',
    version: 1,
    versions: 'Java 21 (generic records need Java 16 or later)',
    summary:
      'How to write type-safe generic classes and methods, constrain them with bounds, accept flexible arguments with wildcards, and work around type erasure.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Generics let one class or method work with many types while the compiler still checks every use. A type parameter such as `T` is declared on a class (`class Slot<T>`), a record, or a method (`static <T> T lastOf(List<T> items)`), and is replaced by a real type at each use. Method type arguments are usually inferred from the arguments.',
      },
      {
        kind: 'code',
        caption: 'A generic class, a generic record and a generic method: no casts needed.',
        code: java(
          `import java.util.List;

public class Main {
    static <T> T lastOf(List<T> items) {
        return items.get(items.size() - 1);
    }

    public static void main(String[] args) {
        Slot<String> parking = new Slot<>("B12");
        String code = parking.get();
        System.out.println(code.toLowerCase());
        Integer last = lastOf(List.of(4, 8, 15));
        System.out.println(last + 1);
        Tagged<Double> reading = new Tagged<>("temp", 21.5);
        System.out.println(reading.value() * 2);
    }
}

class Slot<T> {
    private final T content;

    Slot(T content) {
        this.content = content;
    }

    T get() {
        return content;
    }
}

record Tagged<V>(String tag, V value) {
}`,
          'b12\n16\n43.0',
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Generics exist only at compile time. The compiled class has no idea what `T` is (type erasure), which explains most of the restrictions in this lesson.',
      },
    ],
    concepts: [
      {
        term: 'Bounded type parameters',
        text: 'An unbounded `T` only has the methods of `Object`. A bound such as `<T extends Comparable<T>>` promises more, so `compareTo` becomes available, and the compiler rejects type arguments that do not satisfy it. The flexible form `<T extends Comparable<? super T>>` also accepts types whose `compareTo` is inherited from a supertype. Several bounds are joined with `&`, a class first: `<T extends Number & Comparable<T>>`.',
      },
      {
        term: 'Invariance',
        text: '`List<Integer>` is not a subtype of `List<Number>`, even though `Integer` is a `Number`. If it were, you could add a `Double` through the `List<Number>` reference and corrupt the list of integers. Arrays are covariant and pay for it with run-time `ArrayStoreException` checks; generics refuse at compile time.',
      },
      {
        term: 'Wildcards and PECS',
        text: '"Producer extends, consumer super." A parameter you only read from is `List<? extends Number>`: it accepts lists of any `Number` subtype, but you cannot add to it (except `null`). A parameter you only write to is `List<? super Integer>`: you can add integers, but reading gives `Object`. `List<?>` accepts any list when you need neither.',
      },
      {
        term: 'Type erasure',
        text: 'After compilation, `T` becomes its bound (`Object` if unbounded). So you cannot write `new T()`, `new T[n]`, `instanceof List<String>` or overloads that differ only in type arguments (`total(List<String>)` and `total(List<Integer>)` erase to the same signature). There is one class at run time, shared by all parameterizations, including its static fields. Pass a `Supplier<T>` or `Class<T>` when you need to create instances.',
      },
      {
        term: 'Raw types',
        text: 'Using a generic type without type arguments (`List` instead of `List<String>`) turns off the checks and produces only warnings. Wrong elements get in silently, and the failure appears later as a `ClassCastException` at a compiler-inserted cast, far from the real bug. Raw types exist only for compatibility with pre-Java 5 code.',
      },
    ],
    examples: [
      {
        title: 'A bounded maximum',
        goal: 'Write one method that finds the largest element of any comparable type.',
        code: java(
          `import java.util.List;

public class Main {
    static <T extends Comparable<? super T>> T largest(List<? extends T> values) {
        T best = values.get(0);
        for (T v : values) {
            if (v.compareTo(best) > 0) {
                best = v;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(largest(List.of(3, 11, 7)));
        System.out.println(largest(List.of("kiwi", "apple", "mango")));
    }
}`,
          '11\nmango',
        ),
        steps: [
          'The bound makes `compareTo` available inside the method.',
          '`T` is inferred as `Integer` for the first call and `String` for the second; both implement `Comparable` of themselves.',
          'Strings compare alphabetically, so `mango` wins.',
          'A class that does not implement `Comparable` would be rejected at the call site, not at run time.',
        ],
      },
      {
        title: 'Producers and consumers',
        goal: 'Sum any numbers, fill a list of a supertype, and copy between lists with PECS.',
        code: java(
          `import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

public class Main {
    static double total(Collection<? extends Number> values) {
        double sum = 0;
        for (Number n : values) {
            sum += n.doubleValue();
        }
        return sum;
    }

    static void fillWithZeros(List<? super Integer> target, int count) {
        for (int i = 0; i < count; i++) {
            target.add(0);
        }
    }

    static <T> void transfer(List<? extends T> from, List<? super T> to) {
        to.addAll(from);
    }

    public static void main(String[] args) {
        List<Integer> ints = List.of(2, 3);
        List<Double> doubles = List.of(0.5, 1.25);
        System.out.println(total(ints) + total(doubles));
        List<Number> numbers = new ArrayList<>();
        fillWithZeros(numbers, 2);
        transfer(doubles, numbers);
        List<Object> everything = new ArrayList<>();
        transfer(ints, everything);
        System.out.println(numbers + " " + everything);
    }
}`,
          '6.75\n[0, 0, 0.5, 1.25] [2, 3]',
        ),
        steps: [
          '`total` only reads, so `? extends Number` lets it accept both `List<Integer>` and `List<Double>`.',
          '`fillWithZeros` only writes integers, so `? super Integer` accepts a `List<Number>` (or `List<Object>`).',
          '`transfer` reads from a producer and writes to a consumer; `T` is inferred so that both fit, such as `Double` into `Number`.',
          'With plain `List<T>` parameters, none of these mixed calls would compile.',
        ],
      },
      {
        title: 'Living with erasure',
        goal: 'Create instances without `new T()`, and see what run-time checks are possible.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

public class Main {
    static <T> List<T> filled(int n, Supplier<T> factory) {
        List<T> out = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            out.add(factory.get());
        }
        return out;
    }

    public static void main(String[] args) {
        List<StringBuilder> buffers = filled(2, StringBuilder::new);
        System.out.println(buffers.size() + " " + (buffers.get(0) != buffers.get(1)));
        List<String> words = new ArrayList<>();
        List<Integer> counts = new ArrayList<>();
        System.out.println(words.getClass() == counts.getClass());
        Object unknown = words;
        if (unknown instanceof List<?> list) {
            System.out.println("a list of " + list.size());
        }
    }
}`,
          '2 true\ntrue\na list of 0',
        ),
        steps: [
          'The caller passes a constructor reference, so the generic method can create objects without knowing `T` at run time.',
          'Both lists are plain `ArrayList` objects at run time; the type arguments are gone.',
          '`instanceof List<?>` is allowed because it checks only what the JVM can know. `instanceof List<String>` on an `Object` would not compile.',
        ],
      },
      {
        title: 'How raw types fail late',
        goal: 'Watch a raw-typed helper corrupt a typed list.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;

public class Main {
    @SuppressWarnings({"rawtypes", "unchecked"})
    static void addLegacy(List target) {
        target.add(42);
    }

    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        addLegacy(names);
        System.out.println(names.size());
        try {
            String first = names.get(0);
            System.out.println(first);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException when reading");
        }
    }
}`,
          '1\nClassCastException when reading',
        ),
        steps: [
          'Through the raw `List`, the compiler cannot reject an `Integer`, and the `ArrayList` cannot either, because of erasure.',
          'The bad element sits quietly in the list.',
          'The failure appears only when typed code reads it: the compiler inserted a cast to `String` at `names.get(0)`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Passing `List<Integer>` where `List<Number>` is expected',
        text: 'Invariance makes this a compile error. If the method only reads, change its parameter to `List<? extends Number>`; if it only adds integers, to `List<? super Integer>`.',
      },
      {
        title: 'Adding to a `? extends` list',
        text: 'The compiler only knows the list holds some unknown subtype, which might be `Double`, so adding an `Integer` is rejected. A parameter you write to needs `? super`.',
      },
      {
        title: 'Calling methods an unbounded `T` does not have',
        text: '`a.compareTo(b)` on a plain `T` does not compile. Add a bound (`<T extends Comparable<? super T>>`) or accept a `Comparator<? super T>` parameter.',
      },
      {
        title: 'Trying `new T()` or `new T[]`',
        text: 'Erasure removes `T` at run time. Accept a `Supplier<T>` or `Class<T>`, and use a `List<T>` instead of a generic array.',
      },
      {
        title: 'Ignoring raw-type warnings',
        text: 'Raw types and unchecked casts compile with warnings, and the resulting `ClassCastException` appears far away. Treat `rawtypes` and `unchecked` warnings as bugs in new code.',
      },
    ],
    api: [
      {
        name: 'Generic method',
        signature: 'static <T> T first(List<T> list)',
        summary: 'Declare type parameters before the return type; they are inferred at each call.',
      },
      {
        name: 'Bound',
        signature: '<T extends Comparable<? super T>>',
        summary: "Restricts the type argument and makes the bound's methods available.",
      },
      {
        name: 'Upper-bounded wildcard',
        signature: 'List<? extends Number>',
        summary: 'Read as `Number`; cannot add.',
      },
      {
        name: 'Lower-bounded wildcard',
        signature: 'List<? super Integer>',
        summary: 'Add `Integer` values; reading gives `Object`.',
      },
      {
        name: 'Explicit type argument',
        signature: 'Main.<String>lastOf(list)',
        summary: 'Overrides inference when the compiler cannot infer what you want.',
      },
    ],
    patterns: [
      {
        title: 'Generic results and wrappers',
        text: 'APIs return generic wrappers such as `Optional<User>`, `Page<Order>` or `ResponseEntity<OrderDto>`. Writing your own small generic record (for example a paged result) keeps callers free of casts.',
      },
      {
        title: 'PECS in library signatures',
        text: 'The JDK follows PECS everywhere: `Collections.addAll(Collection<? super T>, T...)`, `List.sort(Comparator<? super E>)`, `Stream.map(Function<? super T, ? extends R>)`. Following the same rule makes your own utilities as flexible.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Generics',
        'https://docs.oracle.com/javase/tutorial/java/generics/index.html',
      ),
      doc(
        'Java Tutorials: Wildcards',
        'https://docs.oracle.com/javase/tutorial/java/generics/wildcards.html',
      ),
      doc(
        'Java Tutorials: Type Erasure',
        'https://docs.oracle.com/javase/tutorial/java/generics/erasure.html',
      ),
      doc(
        'Java Tutorials: Restrictions on Generics',
        'https://docs.oracle.com/javase/tutorial/java/generics/restrictions.html',
      ),
    ],
  },
  {
    skillId: 'java-exceptions',
    version: 1,
    versions:
      'Java 21 (try-with-resources on an existing effectively final variable needs Java 9 or later)',
    summary:
      'How Java reports and handles failures: checked versus unchecked exceptions, the control flow of `try`/`catch`/`finally`, wrapping with causes, and closing resources reliably with try-with-resources.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'When code throws, Java unwinds the call stack until a matching `catch` handles the exception. A `finally` block runs whether the `try` block completes normally, returns, or throws, which makes it the place for cleanup. Execution then continues after the whole statement.',
      },
      {
        kind: 'code',
        caption: 'The same method, once completing normally and once through the `catch`.',
        code: java(
          `public class Main {
    static int parsePercent(String text) {
        try {
            int value = Integer.parseInt(text);
            System.out.println("parsed " + value);
            return value;
        } catch (NumberFormatException e) {
            System.out.println("not a number: " + text);
            return -1;
        } finally {
            System.out.println("checked " + text);
        }
    }

    public static void main(String[] args) {
        System.out.println(parsePercent("45"));
        System.out.println(parsePercent("4x"));
    }
}`,
          'parsed 45\nchecked 45\n45\nnot a number: 4x\nchecked 4x\n-1',
        ),
      },
      {
        kind: 'paragraph',
        text: 'In both calls, `finally` runs after the return value has been computed but before the caller receives it, which is why its line appears before the printed result.',
      },
    ],
    concepts: [
      {
        term: 'Checked and unchecked',
        text: '`Exception` subclasses are checked, except `RuntimeException` and its subclasses. A method that can throw a checked exception must catch it or declare it with `throws`, and its callers inherit that obligation. Unchecked exceptions (`IllegalArgumentException`, `NullPointerException`, `NumberFormatException`) need neither. `Error` signals JVM problems you normally do not catch.',
      },
      {
        term: 'Catch order and multi-catch',
        text: 'Catch clauses are tried top to bottom and only the first match runs. A clause for a subclass after one for its superclass is unreachable and does not compile. `catch (A | B e)` handles unrelated types in one block; alternatives that are subclasses of each other are rejected. Catching a specific checked exception, such as `IOException`, that the `try` block cannot throw is also a compile error (`Exception` itself is always allowed).',
      },
      {
        term: 'Custom exceptions and causes',
        text: 'Domain exceptions usually extend `RuntimeException` and pass a clear message to `super`. When you translate a low-level exception, pass it as the cause (`super(message, cause)`), so logs show a `Caused by:` section with the original type, message and stack trace.',
      },
      {
        term: 'How `finally` interacts with `return`',
        text: 'A `return` value is computed and saved before `finally` runs; reassigning the local variable in `finally` does not change it, but mutating a returned object does. A `return` inside `finally` replaces the pending result and silently discards a pending exception, so never return or throw from `finally`.',
      },
      {
        term: 'try-with-resources',
        text: 'Any `AutoCloseable` declared in `try (...)` is closed automatically, in reverse order of opening, before any `catch` or `finally` of the same statement runs. Only resources that were successfully created are closed, and a `null` resource is simply skipped.',
      },
      {
        term: 'Suppressed exceptions',
        text: "If the body throws and `close()` throws too, the body's exception stays the primary one and the close failure is attached with `addSuppressed`, visible through `getSuppressed()` and in stack traces. A hand-written `finally` that closes resources would instead let the close failure replace the original.",
      },
    ],
    examples: [
      {
        title: 'Translating a checked exception',
        goal: 'Wrap a low-level `IOException` in a domain exception without losing the cause.',
        code: java(
          `import java.io.IOException;

public class Main {
    static String readTemplate(String name) throws IOException {
        if (name.isBlank()) {
            throw new IOException("template name is empty");
        }
        return "<h1>" + name + "</h1>";
    }

    static String render(String name) {
        try {
            return readTemplate(name);
        } catch (IOException e) {
            throw new TemplateException("cannot render '" + name + "'", e);
        }
    }

    public static void main(String[] args) {
        System.out.println(render("welcome"));
        try {
            render(" ");
        } catch (TemplateException e) {
            System.out.println(e.getMessage());
            System.out.println("cause: " + e.getCause().getMessage());
        }
    }
}

class TemplateException extends RuntimeException {
    TemplateException(String message, Throwable cause) {
        super(message, cause);
    }
}`,
          "<h1>welcome</h1>\ncannot render ' '\ncause: template name is empty",
        ),
        steps: [
          '`readTemplate` declares the checked `IOException`, so `render` must catch it (or declare it).',
          '`render` translates it into an unchecked `TemplateException`, so its callers are free of `throws` clauses.',
          'The original exception is passed to `super(message, cause)` and is still available through `getCause()`.',
        ],
      },
      {
        title: 'Resources, close order and suppression',
        goal: 'Trace what happens when the body fails and closing a resource fails too.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        try (Channel audio = new Channel("audio", false);
             Channel video = new Channel("video", true)) {
            System.out.println("streaming");
            throw new IllegalStateException("stream dropped");
        } catch (IllegalStateException e) {
            System.out.println("caught: " + e.getMessage());
            for (Throwable s : e.getSuppressed()) {
                System.out.println("suppressed: " + s.getMessage());
            }
        } finally {
            System.out.println("finally");
        }
    }
}

class Channel implements AutoCloseable {
    private final String name;
    private final boolean failOnClose;

    Channel(String name, boolean failOnClose) {
        this.name = name;
        this.failOnClose = failOnClose;
        System.out.println("open " + name);
    }

    @Override
    public void close() {
        System.out.println("close " + name);
        if (failOnClose) {
            throw new IllegalStateException("cannot close " + name);
        }
    }
}`,
          'open audio\nopen video\nstreaming\nclose video\nclose audio\ncaught: stream dropped\nsuppressed: cannot close video\nfinally',
        ),
        steps: [
          'Resources open in declaration order and close in reverse, before the `catch` runs.',
          'Closing `video` throws, but the body already threw, so that exception is attached as suppressed.',
          '`audio` is still closed: one failing `close()` does not skip the others.',
          'The `catch` sees the original `stream dropped` exception, then `finally` runs last.',
        ],
      },
      {
        title: '`finally` versus the return value',
        goal: 'See why changing a variable in `finally` does nothing, and why returning from it is dangerous.',
        code: java(
          `public class Main {
    static int attempts() {
        int count = 1;
        try {
            return count;
        } finally {
            count = 99;
            System.out.println("finally sets " + count);
        }
    }

    @SuppressWarnings("finally")
    static String swallow() {
        try {
            throw new IllegalArgumentException("lost forever");
        } finally {
            return "finally won";
        }
    }

    public static void main(String[] args) {
        System.out.println(attempts());
        System.out.println(swallow());
    }
}`,
          'finally sets 99\n1\nfinally won',
        ),
        steps: [
          '`return count` saves the value `1` before `finally` runs; the later assignment changes only the local variable.',
          'In `swallow`, the `return` in `finally` completes the method normally, and the exception disappears without a trace.',
          'The compiler warns about this pattern; the annotation only silences the warning for the demonstration.',
        ],
      },
      {
        title: 'Choosing the right handler',
        goal: 'Handle two expected failures together and leave a fallback for anything else.',
        code: java(
          `public class Main {
    static String classify(Object input) {
        try {
            String s = (String) input;
            return "length " + s.length() + ", value " + Integer.parseInt(s);
        } catch (ClassCastException | NumberFormatException e) {
            return "bad input: " + e.getClass().getSimpleName();
        } catch (RuntimeException e) {
            return "other: " + e.getClass().getSimpleName();
        }
    }

    public static void main(String[] args) {
        System.out.println(classify("12"));
        System.out.println(classify(12));
        System.out.println(classify("twelve"));
        System.out.println(classify(null));
    }
}`,
          'length 2, value 12\nbad input: ClassCastException\nbad input: NumberFormatException\nother: NullPointerException',
        ),
        steps: [
          'An `Integer` cannot be cast to `String`, so the multi-catch handles it.',
          '`"twelve"` passes the cast and fails in `parseInt`, also handled by the multi-catch.',
          'Casting `null` succeeds, and `s.length()` throws `NullPointerException`, which only the general clause matches.',
          'The specific clause must come first; reversing them would not compile.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Swallowing exceptions',
        text: 'An empty `catch`, or one that returns `null` or a default, hides the real failure, which then reappears elsewhere as a confusing `NullPointerException`. Handle the exception meaningfully, or let it propagate.',
      },
      {
        title: 'Wrapping without the cause',
        text: '`throw new ServiceException("failed")` inside a `catch` discards the original stack trace. Always pass the caught exception: `new ServiceException("failed", e)`.',
      },
      {
        title: 'Catching `Exception` everywhere',
        text: 'A broad catch treats expected situations (bad input, a missing record) and programming bugs the same way. Catch the specific exceptions you can handle, model expected absence with `Optional` or return values, and let unexpected failures reach a central handler.',
      },
      {
        title: 'Closing resources in a hand-written `finally`',
        text: 'Manual cleanup is easy to get wrong: a `close()` that throws replaces the original exception, and a resource that failed to open may be closed anyway. Use try-with-resources.',
      },
      {
        title: 'Returning from `finally`',
        text: 'A `return` (or `throw`) in `finally` overrides whatever the `try` block did, including exceptions. Keep `finally` blocks to cleanup only.',
      },
    ],
    api: [
      {
        name: 'try-with-resources',
        signature: 'try (var in = open(); var out = create()) { ... }',
        summary:
          'Closes `AutoCloseable` resources in reverse order, recording close failures as suppressed.',
      },
      {
        name: 'Throwable.getCause',
        signature: 'e.getCause()',
        summary: 'The wrapped exception, or `null`; follow it in a loop to find the root cause.',
      },
      {
        name: 'Throwable.getSuppressed',
        signature: 'e.getSuppressed()',
        summary: 'Exceptions attached while closing resources after `e` was thrown.',
      },
      {
        name: 'RuntimeException(String, Throwable)',
        signature: 'super(message, cause)',
        summary: 'The constructor custom exceptions use to keep the cause.',
      },
      {
        name: 'multi-catch',
        signature: 'catch (IOException | SQLException e)',
        summary: 'One handler for several unrelated exception types.',
      },
    ],
    patterns: [
      {
        title: 'Exception translation at layer boundaries',
        text: 'A repository catches driver or I/O exceptions and throws a domain exception with the original as cause; a service throws business exceptions such as `OrderNotFoundException`; a web layer maps those to HTTP status codes in one central place.',
      },
      {
        title: 'Validate early, fail loudly',
        text: 'Constructors and public methods check their arguments and throw `IllegalArgumentException` or `NullPointerException` (via `Objects.requireNonNull`) with a message that names the bad value, so failures surface where they start.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Exceptions',
        'https://docs.oracle.com/javase/tutorial/essential/exceptions/index.html',
      ),
      doc(
        'Java Tutorials: The try-with-resources Statement',
        'https://docs.oracle.com/javase/tutorial/essential/exceptions/tryResourceClose.html',
      ),
      doc(
        'Java 21 API: Throwable',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Throwable.html',
      ),
      doc(
        'Java Tutorials: The finally Block',
        'https://docs.oracle.com/javase/tutorial/essential/exceptions/finally.html',
      ),
    ],
  },
  {
    skillId: 'java-records-enums',
    version: 1,
    versions: 'Java 21 (records: Java 16; text blocks: Java 15; `var`: Java 10)',
    summary:
      'How to model immutable data with records and fixed sets of values with enums, and how `var` and text blocks make everyday code shorter without losing type safety.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A record declares its state in the header. From that, the compiler generates `private final` fields, a canonical constructor, accessors named after the components (`degrees()`, not `getDegrees()`), and `equals`, `hashCode` and `toString` based on all components.',
      },
      {
        kind: 'code',
        caption: 'A record compares by value and can declare its own methods.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Temperature a = new Temperature(25.0, "C");
        Temperature b = new Temperature(25.0, "C");
        System.out.println(a);
        System.out.println(a.equals(b) + " " + (a == b) + " " + a.degrees());
        System.out.println(a.toFahrenheit());
    }
}

record Temperature(double degrees, String unit) {
    Temperature toFahrenheit() {
        return new Temperature(degrees * 9 / 5 + 32, "F");
    }
}`,
          'Temperature[degrees=25.0, unit=C]\ntrue false 25.0\nTemperature[degrees=77.0, unit=F]',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Records are immutable: there are no setters, and the fields are `final`. A method that "changes" a record, such as `toFahrenheit`, returns a new one. An enum, by contrast, declares a fixed set of named instances, each a singleton, so comparing enum values with `==` is correct.',
      },
    ],
    concepts: [
      {
        term: 'What records may contain',
        text: 'Records can implement interfaces and declare static fields, static methods, instance methods and nested types. They cannot extend a class (they implicitly extend `java.lang.Record`), cannot declare extra instance fields, and their component fields cannot be reassigned.',
      },
      {
        term: 'Compact constructors',
        text: 'A compact constructor (`Booking { ... }`, without a parameter list) runs before the fields are assigned. Its parameters are ordinary local variables: validate them, throw for invalid input, or reassign them to normalize values and make defensive copies. Every other constructor must delegate with `this(...)` to the canonical one, so all objects pass through the same checks.',
      },
      {
        term: 'Records are shallowly immutable',
        text: 'A component of type `List` or array keeps whatever reference was passed in, so the caller can still change it. Copy in the compact constructor (`List.copyOf`). Arrays also break value equality, because the generated `equals` compares array components by identity. Overriding an accessor changes what callers see, but not what `equals` compares.',
      },
      {
        term: 'Enums with state and behavior',
        text: 'Enum constants can pass arguments to a (private) constructor, store them in fields, and expose methods. An enum may declare an abstract method that each constant implements in its own body. `values()` lists the constants in declaration order, `ordinal()` is the zero-based position, and `EnumMap`/`EnumSet` are compact collections keyed by enum.',
      },
      {
        term: 'Parsing enums',
        text: '`valueOf(name)` matches the exact constant name. An unknown or differently cased name throws `IllegalArgumentException`, and `null` throws `NullPointerException`; it never returns `null`. Normalize and validate external input before calling it.',
      },
      {
        term: '`var`',
        text: '`var` infers the static type of a local variable from its initializer, once, at compile time; it is not dynamic typing. It needs an initializer, cannot be `null`-initialized, and is not allowed for fields or method parameters. Watch the diamond: `var list = new ArrayList<>()` infers `ArrayList<Object>`.',
      },
      {
        term: 'Text blocks',
        text: 'A text block starts with `"""` and a line break. The common leading indentation, measured over the content lines and the closing delimiter, is removed. If the closing `"""` is on its own line, the string ends with a newline. A backslash at the end of a line joins it with the next line.',
      },
    ],
    examples: [
      {
        title: 'Validating and normalizing a record',
        goal: "Make every booking valid and independent of the caller's list.",
        code: java(
          `import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public class Main {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>(List.of("Mira", "Joel"));
        Booking booking = new Booking("  room-7 ", names);
        names.add("Extra");
        System.out.println(booking);
        System.out.println(new Booking("suite-2", "Lena"));
        try {
            new Booking("room-8", List.of());
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}

record Booking(String room, List<String> guests) {
    Booking {
        Objects.requireNonNull(room, "room");
        room = room.strip().toUpperCase();
        if (guests.isEmpty()) {
            throw new IllegalArgumentException("a booking needs at least one guest");
        }
        guests = List.copyOf(guests);
    }

    Booking(String room, String guest) {
        this(room, List.of(guest));
    }
}`,
          'Booking[room=ROOM-7, guests=[Mira, Joel]]\nBooking[room=SUITE-2, guests=[Lena]]\na booking needs at least one guest',
        ),
        steps: [
          'The compact constructor reassigns its parameters; the fields are assigned from them after the body.',
          "`List.copyOf` breaks the link to the caller's list, so adding `Extra` later has no effect.",
          'The extra constructor delegates with `this(...)`, so it passes the same checks.',
          'Invalid data never produces a record: the constructor throws instead.',
        ],
      },
      {
        title: 'An enum with data',
        goal: 'Attach a volume to each cup size, parse names safely and count sales per size.',
        code: java(
          `import java.util.EnumMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        for (CupSize s : CupSize.values()) {
            System.out.println(s + " " + s.ordinal() + " " + s.milliliters());
        }
        System.out.println(CupSize.valueOf("LARGE").milliliters());
        try {
            CupSize.valueOf("large");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
        Map<CupSize, Integer> sold = new EnumMap<>(CupSize.class);
        sold.put(CupSize.LARGE, 3);
        sold.put(CupSize.SMALL, 5);
        System.out.println(sold);
    }
}

enum CupSize {
    SMALL(250), MEDIUM(350), LARGE(500);

    private final int milliliters;

    CupSize(int milliliters) {
        this.milliliters = milliliters;
    }

    int milliliters() {
        return milliliters;
    }
}`,
          'SMALL 0 250\nMEDIUM 1 350\nLARGE 2 500\n500\nNo enum constant CupSize.large\n{SMALL=5, LARGE=3}',
        ),
        steps: [
          'Each constant calls the constructor with its own volume.',
          '`valueOf` is case-sensitive: `large` is not a constant name, so it throws with a descriptive message.',
          '`EnumMap` iterates in declaration order, whatever the insertion order.',
        ],
      },
      {
        title: 'Constant-specific behavior',
        goal: 'Give each traffic light state its own successor and map states to advice.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        for (Light light : Light.values()) {
            System.out.println(light + " -> " + light.next() + ", " + advice(light));
        }
    }

    static String advice(Light light) {
        return switch (light) {
            case GREEN -> "go";
            case YELLOW -> "prepare to stop";
            case RED -> "stop";
        };
    }
}

enum Light {
    GREEN {
        Light next() {
            return YELLOW;
        }
    },
    YELLOW {
        Light next() {
            return RED;
        }
    },
    RED {
        Light next() {
            return GREEN;
        }
    };

    abstract Light next();
}`,
          'GREEN -> YELLOW, go\nYELLOW -> RED, prepare to stop\nRED -> GREEN, stop',
        ),
        steps: [
          '`next` is abstract in the enum, so every constant must implement it.',
          'The switch expression lists every constant, so it needs no `default`; adding a constant later makes it a compile error until handled.',
          'Inside a `switch` over an enum, the bare constant names are used.',
        ],
      },
      {
        title: '`var` and text blocks',
        goal: 'Use inferred local types and build multi-line text without escapes.',
        code: java(
          `import java.util.ArrayList;

public class Main {
    public static void main(String[] args) {
        var visitors = new ArrayList<String>();
        visitors.add("Noor");
        for (var name : visitors) {
            System.out.println(name.length());
        }
        var receipt = """
            Thanks for visiting!
              Table: 4
            Total: 38.50""";
        System.out.println(receipt);
        String joined = """
            one \\
            line
            """;
        System.out.print(joined);
    }
}`,
          '4\nThanks for visiting!\n  Table: 4\nTotal: 38.50\none line',
        ),
        steps: [
          'The type argument is written on the right, so `var` infers `ArrayList<String>`.',
          'The least-indented lines set the margin; `Table` keeps its two extra spaces.',
          'Because the closing delimiter follows the last content line, `receipt` has no trailing newline.',
          'The backslash at the end of `one` joins it with the next line.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `getX()` on a record',
        text: 'Record accessors use the component name: `booking.room()`. Frameworks such as Jackson and Spring understand this convention.',
      },
      {
        title: 'Putting arrays or mutable lists in records unchanged',
        text: 'An array component breaks `equals`, and a caller-owned list can change after construction. Use `List` components and copy them with `List.copyOf` in the compact constructor.',
      },
      {
        title: 'Passing raw user input to `valueOf`',
        text: 'Input such as `"large"`, `" LARGE"` or `null` makes `valueOf` throw. Normalize (`strip().toUpperCase(Locale.ROOT)`) and handle the failure, or look the value up in a map of accepted names.',
      },
      {
        title: 'Persisting `ordinal()`',
        text: 'Ordinals change when constants are reordered or inserted. Store the `name()` or an explicit code field instead.',
      },
      {
        title: 'Expecting `var` to infer a type from later code',
        text: '`var` uses only the initializer. `var count = 0` is an `int` forever, so assigning `2.5` later fails, and `var items = new ArrayList<>()` holds `Object`.',
      },
    ],
    api: [
      {
        name: 'record',
        signature: 'record Point(int x, int y) { }',
        summary:
          'Immutable data carrier with generated constructor, accessors, `equals`, `hashCode`, `toString`.',
      },
      {
        name: 'Compact constructor',
        signature: 'Point { if (x < 0) throw ...; }',
        summary: 'Validates and normalizes parameters before the fields are assigned.',
      },
      {
        name: 'Enum.values / valueOf / ordinal / name',
        summary: 'All constants, lookup by exact name, position, and declared name.',
      },
      {
        name: 'EnumMap / EnumSet',
        signature: 'new EnumMap<>(Light.class), EnumSet.of(...)',
        summary: 'Fast, compact collections keyed by enum, iterating in declaration order.',
      },
      {
        name: 'var',
        signature: 'var total = 0L;',
        summary: 'Local variable type inference from the initializer.',
      },
      {
        name: 'Text block',
        signature: 'String sql = """ (line break) SELECT ... """;',
        summary: 'Multi-line string literal with incidental indentation removed.',
      },
    ],
    patterns: [
      {
        title: 'Records for DTOs and value objects',
        text: 'API requests and responses, query results, configuration values and composite keys are natural records: immutable, value-based, and understood by Jackson, Bean Validation and Spring.',
      },
      {
        title: 'Enums for states and rules',
        text: 'Order states, roles and plan tiers are enums. Behavior such as allowed transitions or per-tier limits lives on the enum, and exhaustive switch expressions make the compiler report every place a new constant must be handled.',
      },
    ],
    docs: [
      doc(
        'Java 21 Language Guide: Record Classes',
        'https://docs.oracle.com/en/java/javase/21/language/records.html',
      ),
      doc(
        'Java Tutorials: Enum Types',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/enum.html',
      ),
      doc(
        'Java 21 Language Guide: Local Variable Type Inference',
        'https://docs.oracle.com/en/java/javase/21/language/local-variable-type-inference.html',
      ),
      doc(
        "Java 21: Programmer's Guide to Text Blocks",
        'https://docs.oracle.com/en/java/javase/21/text-blocks/index.html',
      ),
    ],
  },
  {
    skillId: 'java-pattern-matching',
    version: 1,
    versions: 'Java 21 (record patterns and pattern matching for `switch` are final in Java 21)',
    summary:
      'How switch expressions, type and record patterns, guards and sealed hierarchies let the compiler check that every case of your data is handled.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Modern Java lets you describe "one of these shapes of data" with a sealed interface and records, and then take it apart with a `switch` that matches on type and deconstructs components. Because the hierarchy is sealed, the compiler knows every possible case and can tell you when one is missing.',
      },
      {
        kind: 'code',
        caption: 'A sealed hierarchy, a type pattern, record patterns and a guard.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        Media[] library = {new Song("Blue", 215), new Podcast("Tech Talk", 41), new Audiobook("Dune", 21)};
        for (Media m : library) {
            System.out.println(describe(m));
        }
    }

    static String describe(Media media) {
        return switch (media) {
            case Song s -> "song " + s.title() + " (" + s.seconds() / 60 + " min)";
            case Podcast(String show, int episode) -> show + " #" + episode;
            case Audiobook(var title, var hours) when hours > 20 -> title + " (long listen)";
            case Audiobook a -> a.title();
        };
    }
}

sealed interface Media permits Song, Podcast, Audiobook {
}

record Song(String title, int seconds) implements Media {
}

record Podcast(String show, int episode) implements Media {
}

record Audiobook(String title, int hours) implements Media {
}`,
          'song Blue (3 min)\nTech Talk #41\nDune (long listen)',
        ),
      },
      {
        kind: 'list',
        items: [
          '`case Song s` is a type pattern: it tests the type and binds a typed variable.',
          "`case Podcast(String show, int episode)` is a record pattern: it also extracts the components (names need not match the record's).",
          '`when hours > 20` is a guard; the unguarded `case Audiobook a` catches the remaining audiobooks.',
          'No `default` is needed: the sealed interface permits exactly three types and all are covered.',
        ],
      },
    ],
    concepts: [
      {
        term: 'Switch expressions',
        text: 'A switch with arrow labels runs exactly one branch and never falls through. Used as an expression, it produces a value, so it must be exhaustive. `case "A", "B" ->` combines labels. A branch that needs several statements is a block that ends with `yield value;` (a `return` there would leave the enclosing method). A branch may also `throw`.',
      },
      {
        term: '`instanceof` patterns',
        text: '`obj instanceof String s` binds `s` only where the test is known to be true: on the right of `&&`, in the `if` body, or after an `if (!(obj instanceof String s)) return;`. `instanceof` is always false for `null`, so a pattern variable is never `null`.',
      },
      {
        term: 'Sealed types',
        text: 'A `sealed` class or interface lists its permitted subtypes with `permits` (or has them in the same file). Each permitted subtype must be `final`, `sealed` or `non-sealed`; records and enums are implicitly final. `non-sealed` reopens one branch for extension while the switch over the sealed parent stays exhaustive.',
      },
      {
        term: 'Exhaustiveness',
        text: 'A switch expression, and any switch that uses patterns, must cover every possible value. For an enum that means every constant; for a sealed type, every permitted subtype. Leaving out `default` is what lets the compiler flag new constants and subtypes. The compiler does not analyze guard conditions, so guarded cases alone never count as complete coverage.',
      },
      {
        term: 'Order and dominance',
        text: 'Cases are tried top to bottom, and the first match wins. A case that can never match because an earlier one covers it is a compile error: `case Object o` before `case String s`, or an unguarded `case String s` before a guarded `case String s when ...`. Put specific and guarded cases first.',
      },
      {
        term: 'Handling `null`',
        text: 'A switch throws `NullPointerException` for a `null` selector unless it has `case null`. `default` does not match `null`. Write `case null ->` on its own, or combine it as `case null, default ->`.',
      },
    ],
    examples: [
      {
        title: 'Labels, blocks and `yield`',
        goal: 'Return the number of days in a month with a switch expression.',
        code: java(
          `public class Main {
    static int daysIn(String month, boolean leapYear) {
        return switch (month) {
            case "APR", "JUN", "SEP", "NOV" -> 30;
            case "FEB" -> {
                int days = leapYear ? 29 : 28;
                yield days;
            }
            default -> 31;
        };
    }

    public static void main(String[] args) {
        System.out.println(daysIn("JUN", false) + " " + daysIn("FEB", true) + " " + daysIn("JAN", false));
    }
}`,
          '30 29 31',
        ),
        steps: [
          'Several labels share one arrow branch.',
          'The `FEB` branch is a block and hands its value back with `yield`.',
          'A `String` switch cannot list every possible value, so the expression needs `default` to be exhaustive.',
        ],
      },
      {
        title: 'Flow-scoped pattern variables',
        goal: 'Summarize values of unknown type without explicit casts.',
        code: java(
          `public class Main {
    static String summarize(Object value) {
        if (value instanceof String text && !text.isBlank()) {
            return "text of " + text.length();
        }
        if (!(value instanceof int[] numbers)) {
            return "unsupported";
        }
        return "array of " + numbers.length;
    }

    public static void main(String[] args) {
        System.out.println(summarize("hello"));
        System.out.println(summarize("  "));
        System.out.println(summarize(new int[] {1, 2, 3}));
        System.out.println(summarize(null));
    }
}`,
          'text of 5\nunsupported\narray of 3\nunsupported',
        ),
        steps: [
          '`text` can be used on the right of `&&` because that side only runs when the test succeeded.',
          'The blank string fails the condition and is not an `int[]` either.',
          'After the negated test returns early, `numbers` is in scope for the rest of the method.',
          '`null` is not an instance of anything.',
        ],
      },
      {
        title: 'Nested record patterns with guards',
        goal: 'Classify geometric values, deconstructing nested records in one step.',
        code: java(
          `public class Main {
    record Point(int x, int y) {
    }

    record Segment(Point from, Point to) {
    }

    static String kindOf(Object shape) {
        return switch (shape) {
            case null -> "nothing";
            case Segment(Point(var x1, var y1), Point(var x2, var y2)) when x1 == x2 && y1 == y2 -> "degenerate";
            case Segment(Point a, Point(var x2, var y2)) when a.y() == y2 -> "horizontal";
            case Segment s -> "sloped";
            case Point(int x, int y) when x == 0 && y == 0 -> "origin";
            case Point p -> "point";
            default -> "unknown";
        };
    }

    public static void main(String[] args) {
        System.out.println(kindOf(new Segment(new Point(1, 1), new Point(1, 1))));
        System.out.println(kindOf(new Segment(new Point(0, 2), new Point(5, 2))));
        System.out.println(kindOf(new Segment(new Point(0, 0), new Point(3, 4))));
        System.out.println(kindOf(new Point(0, 0)));
        System.out.println(kindOf("square"));
        System.out.println(kindOf(null));
    }
}`,
          'degenerate\nhorizontal\nsloped\norigin\nunknown\nnothing',
        ),
        steps: [
          'Record patterns nest, so the coordinates of both points are bound at once; `var` infers `int`.',
          'Guarded cases come before the unguarded `case Segment s` for the same type, otherwise they would be dominated.',
          'The selector type is `Object`, so `default` is required for exhaustiveness.',
          '`case null` handles a `null` argument instead of throwing.',
        ],
      },
      {
        title: 'Exhaustive switches over an enum and a sealed type',
        goal: 'Write switches with no `default`, so new cases become compile errors.',
        code: java(
          `public class Main {
    enum Level { LOW, MEDIUM, HIGH }

    sealed interface Delivery permits Standard, Express, Pickup {
    }

    record Standard(int days) implements Delivery {
    }

    record Express(boolean overnight) implements Delivery {
    }

    record Pickup(String store) implements Delivery {
    }

    static int weight(Level level) {
        return switch (level) {
            case LOW -> 1;
            case MEDIUM -> 5;
            case HIGH -> 10;
        };
    }

    static String eta(Delivery delivery) {
        return switch (delivery) {
            case Standard(int days) -> days + " days";
            case Express(boolean overnight) -> overnight ? "tomorrow" : "2 days";
            case Pickup(String store) -> "ready at " + store;
        };
    }

    public static void main(String[] args) {
        System.out.println(weight(Level.MEDIUM) + weight(Level.HIGH));
        System.out.println(eta(new Express(true)) + ", " + eta(new Pickup("Main St")));
    }
}`,
          '15\ntomorrow, ready at Main St',
        ),
        steps: [
          'Every enum constant is listed, so `weight` compiles without `default`.',
          'Every permitted subtype of the sealed interface is matched, so `eta` is exhaustive too.',
          'Adding a fourth `Delivery` record to `permits` makes `eta` fail to compile until it handles the new type, which is exactly the help you want.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Adding `default` to an enum or sealed switch',
        text: 'A `default` branch makes the switch "complete" forever, so a new constant or subtype silently falls into it at run time. Leave `default` out when you cover every case, and let the compiler find the switches to update.',
      },
      {
        title: 'Putting the general case first',
        text: 'An unguarded type pattern before a guarded one of the same type, or `case Object` before anything else, dominates the later cases and does not compile. Order cases from specific to general.',
        wrong: fragment(
          'java',
          `case Integer i -> "number";
case Integer i when i > 100 -> "big";   // error: dominated`,
        ),
        right: fragment(
          'java',
          `case Integer i when i > 100 -> "big";
case Integer i -> "number";`,
        ),
      },
      {
        title: 'Assuming guards cover all values',
        text: '`case Integer i when i > 0` and `case Integer i when i <= 0` cover every integer logically, but the compiler does not reason about guards. End with an unguarded case for the type.',
      },
      {
        title: 'Forgetting `case null`',
        text: 'Even a pattern switch with `default` throws `NullPointerException` for a `null` selector. Handle `null` explicitly when it can occur.',
      },
      {
        title: 'Using `return` instead of `yield` in a switch expression block',
        text: "Inside a block branch of a switch expression, `return` is not allowed; `yield` provides the branch's value.",
      },
    ],
    api: [
      {
        name: 'Switch expression',
        signature: 'var r = switch (x) { case A, B -> 1; default -> 0; };',
        summary: 'Produces a value; must be exhaustive.',
      },
      {
        name: 'yield',
        signature: 'case X -> { ...; yield value; }',
        summary: 'Returns a value from a block branch of a switch expression.',
      },
      {
        name: 'Type pattern',
        signature: 'obj instanceof String s, case String s ->',
        summary: 'Tests a type and binds a variable of that type.',
      },
      {
        name: 'Record pattern',
        signature: 'case Point(int x, var y) ->',
        summary: 'Matches a record type and binds its components; patterns can nest.',
      },
      {
        name: 'Guard',
        signature: 'case Point p when p.x() > 0 ->',
        summary: 'An extra boolean condition for a pattern case.',
      },
      {
        name: 'sealed / permits / non-sealed',
        signature: 'sealed interface Shape permits Circle, Square',
        summary: 'Restricts which classes may extend or implement a type.',
      },
    ],
    patterns: [
      {
        title: 'Results and events as sealed hierarchies',
        text: 'Operations that end in one of several outcomes (`Approved`, `Declined`, `NeedsReview`) or messages of several kinds are modeled as a sealed interface with record implementations, and handled with exhaustive switches instead of `instanceof` chains or flags.',
      },
      {
        title: 'Replacing visitor boilerplate',
        text: 'Where older code used the visitor pattern to dispatch on the type of a node, a sealed hierarchy plus a pattern switch keeps the logic in one readable method, and the compiler still checks completeness.',
      },
    ],
    docs: [
      doc(
        'Java 21 Language Guide: Pattern Matching',
        'https://docs.oracle.com/en/java/javase/21/language/pattern-matching.html',
      ),
      doc(
        'Java 21 Language Guide: Sealed Classes and Interfaces',
        'https://docs.oracle.com/en/java/javase/21/language/sealed-classes-and-interfaces.html',
      ),
      doc(
        'Java 21 Language Guide: Switch Expressions and Statements',
        'https://docs.oracle.com/en/java/javase/21/language/switch-expressions-and-statements.html',
      ),
      doc(
        'Java 21 Language Guide: Record Patterns',
        'https://docs.oracle.com/en/java/javase/21/language/record-patterns.html',
      ),
    ],
  },
  {
    skillId: 'java-lambdas',
    version: 1,
    versions: 'Java 21 (unchanged since Java 8)',
    summary:
      'How lambdas and method references implement functional interfaces, how to compose them, what they may capture, and how to build comparators that sort correctly.',
    introduction: [
      {
        kind: 'paragraph',
        text: "A lambda is a compact implementation of a functional interface: an interface with exactly one abstract method. The lambda's parameters and result must match that method, and you call the lambda through the method's name, which differs per interface.",
      },
      {
        kind: 'code',
        caption: 'The core functional interfaces from `java.util.function`.',
        code: java(
          `import java.util.function.BiFunction;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.function.Supplier;
import java.util.function.UnaryOperator;

public class Main {
    public static void main(String[] args) {
        Predicate<String> isShort = s -> s.length() <= 4;
        Function<String, Integer> length = String::length;
        Consumer<String> shout = s -> System.out.println(s.toUpperCase() + "!");
        Supplier<String> greeting = () -> "hi";
        BiFunction<Integer, Integer, Integer> area = (w, h) -> w * h;
        UnaryOperator<String> twice = s -> s + s;
        System.out.println(isShort.test("kite") + " " + length.apply("glider"));
        shout.accept(greeting.get());
        System.out.println(area.apply(3, 7) + " " + twice.apply("ab"));
    }
}`,
          'true 6\nHI!\n21 abab',
        ),
      },
      {
        kind: 'list',
        items: [
          '`Predicate<T>`: one input, `boolean` result, called with `test`.',
          '`Function<T, R>`: one input, one result, `apply`. `UnaryOperator<T>` is a `Function<T, T>`.',
          '`Consumer<T>`: one input, no result, `accept`. `Supplier<T>`: no input, one result, `get`.',
          '`BiFunction<T, U, R>` takes two inputs; `BinaryOperator<T>` is a `BiFunction<T, T, T>`.',
          'Primitive versions such as `IntPredicate` and `ToIntFunction<T>` avoid boxing.',
        ],
      },
    ],
    concepts: [
      {
        term: 'Method references',
        text: 'Four forms: a static method (`Integer::parseInt` is `s -> Integer.parseInt(s)`), a method on a particular object (`journal::add` is `x -> journal.add(x)`), a method on the argument (`String::strip` is `s -> s.strip()`; with two parameters the first becomes the receiver), and a constructor (`StringBuilder::new`). Which overload or constructor is used depends on the target interface.',
      },
      {
        term: 'Captured variables',
        text: 'A lambda may use local variables of the enclosing method only if they are final or effectively final, meaning never reassigned anywhere, before or after the lambda. The value is captured when the lambda is created. Fields are different: the lambda captures `this` and reads the field when it runs. The variable of an enhanced `for` loop is a fresh variable per iteration and can be captured.',
      },
      {
        term: 'Composition',
        text: '`f.andThen(g)` applies `f` first, then `g`; `f.compose(g)` applies `g` first. `Predicate` has `and`, `or` and `negate`, plus `Predicate.not(...)` for method references. `Function.identity()` is a convenient starting point for building a chain step by step.',
      },
      {
        term: 'Comparators',
        text: "Build comparators from key extractors: `Comparator.comparing(Person::name)`, `comparingInt`, then `thenComparing` for tie-breakers. `reversed()` reverses the whole comparator built so far; to reverse one key only, pass `Comparator.reverseOrder()` as that key's comparator. `nullsFirst`/`nullsLast` wrap a comparator to tolerate `null`. Never compare by subtraction: `a - b` overflows for large values.",
      },
      {
        term: '`this` in lambdas',
        text: 'A lambda does not create a new scope for `this`: inside it, `this` is the enclosing object, exactly as in the surrounding method. An anonymous class is a new object, so `this` inside it refers to that anonymous instance.',
      },
      {
        term: 'Checked exceptions',
        text: 'The standard interfaces declare no checked exceptions, so a lambda passed to `forEach` or `map` cannot throw `IOException`. Catch it inside the lambda and rethrow an unchecked exception that keeps the cause (`UncheckedIOException`), or declare your own functional interface whose method `throws` the exception.',
      },
    ],
    examples: [
      {
        title: 'Four kinds of method references',
        goal: 'Replace small lambdas with method references of each kind.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Consumer;
import java.util.function.Function;

public class Main {
    public static void main(String[] args) {
        Function<String, Integer> parse = Integer::parseInt;
        BiFunction<String, String, Boolean> startsWith = String::startsWith;
        List<String> journal = new ArrayList<>();
        Consumer<String> record = journal::add;
        Function<String, StringBuilder> newBuffer = StringBuilder::new;

        record.accept("km " + (parse.apply("12") + 3));
        record.accept("trail " + startsWith.apply("trailhead", "trail"));
        System.out.println(journal);
        System.out.println(newBuffer.apply("ridge").reverse());
    }
}`,
          '[km 15, trail true]\negdir',
        ),
        steps: [
          '`Integer::parseInt` is a static reference: the argument is passed straight through.',
          '`String::startsWith` used as a `BiFunction` calls the method on the first argument with the second as parameter.',
          '`journal::add` is bound to that list object; each call adds to it.',
          '`StringBuilder::new` picks the constructor taking a `String`, because that is what the `Function` provides.',
        ],
      },
      {
        title: 'Composing functions and predicates',
        goal: 'Combine small rules into bigger ones and see the order of composition.',
        code: java(
          `import java.util.List;
import java.util.function.Function;
import java.util.function.Predicate;

public class Main {
    public static void main(String[] args) {
        Function<Integer, Integer> half = n -> n / 2;
        Function<Integer, Integer> plusThree = n -> n + 3;
        System.out.println(half.andThen(plusThree).apply(10) + " " + half.compose(plusThree).apply(10));

        Predicate<String> hasDigit = s -> s.chars().anyMatch(Character::isDigit);
        Predicate<String> longEnough = s -> s.length() >= 8;
        Predicate<String> strong = hasDigit.and(longEnough);
        for (String pw : List.of("sunflower", "tulip42", "meadow2024")) {
            System.out.println(pw + " " + strong.test(pw) + " " + strong.negate().test(pw));
        }
    }
}`,
          '8 6\nsunflower false true\ntulip42 false true\nmeadow2024 true false',
        ),
        steps: [
          '`andThen`: `10 / 2 = 5`, then `5 + 3 = 8`.',
          '`compose`: `10 + 3 = 13` first, then `13 / 2 = 6` in integer division.',
          '`and` requires both rules: `sunflower` has no digit and `tulip42` is too short.',
          '`negate` flips the combined predicate.',
        ],
      },
      {
        title: 'Multi-key sorting',
        goal: 'Sort race results by club and time, and reverse only one key.',
        code: java(
          `import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class Main {
    record Runner(String name, String club, int seconds) {
    }

    public static void main(String[] args) {
        List<Runner> results = new ArrayList<>(List.of(
            new Runner("Lea", "North", 1310),
            new Runner("Sam", "South", 1290),
            new Runner("Ivo", "North", 1275),
            new Runner("Kai", "South", 1302)));

        Comparator<Runner> byClubThenTime = Comparator.comparing(Runner::club).thenComparingInt(Runner::seconds);
        results.sort(byClubThenTime);
        System.out.println(names(results));
        results.sort(byClubThenTime.reversed());
        System.out.println(names(results));
        results.sort(Comparator.comparing(Runner::club)
            .thenComparing(Runner::seconds, Comparator.reverseOrder()));
        System.out.println(names(results));
    }

    static List<String> names(List<Runner> runners) {
        List<String> out = new ArrayList<>();
        runners.forEach(r -> out.add(r.name()));
        return out;
    }
}`,
          '[Ivo, Lea, Sam, Kai]\n[Kai, Sam, Lea, Ivo]\n[Lea, Ivo, Kai, Sam]',
        ),
        steps: [
          'Clubs sort alphabetically, and within a club the faster time comes first.',
          '`reversed()` reverses the entire chain: clubs descending and times descending.',
          'Passing `reverseOrder()` for the time key reverses only that key; clubs stay ascending.',
        ],
      },
      {
        title: 'Checked exceptions inside a lambda',
        goal: 'Call a method that throws `IOException` from `forEach`.',
        code: java(
          `import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;

public class Main {
    static String fetch(String path) throws IOException {
        if (path.endsWith(".tmp")) {
            throw new IOException("refusing " + path);
        }
        return path.toUpperCase();
    }

    public static void main(String[] args) {
        String prefix = "file:";
        List<String> paths = List.of("a.txt", "b.tmp");
        try {
            paths.forEach(p -> {
                try {
                    System.out.println(prefix + fetch(p));
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                }
            });
        } catch (UncheckedIOException e) {
            System.out.println("failed: " + e.getCause().getMessage());
        }
    }
}`,
          'file:A.TXT\nfailed: refusing b.tmp',
        ),
        steps: [
          '`Consumer.accept` does not declare `IOException`, so it must be handled inside the lambda.',
          'Wrapping in `UncheckedIOException` keeps the original as the cause.',
          '`prefix` is captured: it is effectively final because it is never reassigned.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Updating a local variable from a lambda',
        text: '`count++` on a captured local does not compile, because the variable would no longer be effectively final. Express the calculation as a result instead (`stream().filter(...).count()`), or, when you really need shared mutable state, use an `AtomicInteger`.',
        wrong: fragment(
          'java',
          `int matches = 0;
words.forEach(w -> { if (w.isBlank()) matches++; });   // does not compile`,
        ),
        right: fragment('java', 'long matches = words.stream().filter(String::isBlank).count();'),
      },
      {
        title: 'Comparing with subtraction',
        text: '`(a, b) -> a.value() - b.value()` overflows when the values are far apart, producing an inconsistent order. Use `Comparator.comparingInt(...)` or `Integer.compare(a, b)`.',
      },
      {
        title: 'Reversing the whole chain by accident',
        text: 'Appending `.reversed()` after `thenComparing` flips every key, not just the last. Reverse a single key with the two-argument `thenComparing(key, Comparator.reverseOrder())`.',
      },
      {
        title: 'Mixing up `andThen` and `compose`',
        text: '`f.andThen(g)` means g(f(x)); `f.compose(g)` means f(g(x)). When the order matters, write the chain so it reads in execution order with `andThen`.',
      },
      {
        title: 'Letting `null` flow through a function chain',
        text: '`andThen` passes whatever the first function returns, including `null`, to the next one. Handle missing values before the chain, or use `Optional.map`, which stops at the first `null`.',
      },
    ],
    api: [
      {
        name: 'Predicate',
        signature: 'test, and, or, negate, Predicate.not',
        summary: 'A boolean-valued function and its combinators.',
      },
      {
        name: 'Function',
        signature: 'apply, andThen, compose, Function.identity()',
        summary: 'A one-argument function and its composition methods.',
      },
      {
        name: 'Supplier / Consumer',
        signature: 'get(), accept(t)',
        summary: 'Produce a value without input; consume a value without output.',
      },
      {
        name: 'Comparator',
        signature: 'comparing, comparingInt, thenComparing, reversed, nullsLast',
        summary: 'Build, chain and reverse orderings from key extractors.',
      },
      {
        name: '@FunctionalInterface',
        summary: 'Makes the compiler check that an interface has exactly one abstract method.',
      },
    ],
    patterns: [
      {
        title: 'Passing behavior',
        text: 'Instead of a family of nearly identical methods, accept the varying part as a `Predicate` or `Function`: `List<Order> find(Predicate<Order> rule)`. The JDK does the same in `removeIf`, `sort`, `computeIfAbsent` and the stream API.',
      },
      {
        title: 'Validation and mapping pipelines',
        text: 'Small, named functions (`trim`, `normalize`, `validate`) combined with `andThen` or `Predicate.and` keep input processing readable and individually testable.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Lambda Expressions',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/lambdaexpressions.html',
      ),
      doc(
        'Java Tutorials: Method References',
        'https://docs.oracle.com/javase/tutorial/java/javaOO/methodreferences.html',
      ),
      doc(
        'Java 21 API: java.util.function',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/function/package-summary.html',
      ),
      doc(
        'Java 21 API: Comparator',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html',
      ),
    ],
  },
  {
    skillId: 'java-streams',
    version: 1,
    versions: 'Java 21 (`Stream.toList()` needs Java 16 or later)',
    summary:
      'How to express filtering, transforming, sorting and aggregating as stream pipelines, how collectors group and summarize data, and why laziness and single use matter.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A stream pipeline has three parts: a source (a collection, an array, `Stream.of`), zero or more intermediate operations (`filter`, `map`, `sorted`...), and one terminal operation (`toList`, `count`, `collect`, `forEach`...). Intermediate operations only describe the work; nothing runs until the terminal operation pulls elements through.',
      },
      {
        kind: 'code',
        caption: 'Filter, transform and aggregate without loops or temporary lists.',
        code: java(
          `import java.util.List;

public class Main {
    record Book(String title, String genre, int pages) {
    }

    public static void main(String[] args) {
        List<Book> shelf = List.of(
            new Book("Dune", "sci-fi", 412),
            new Book("Emma", "classic", 474),
            new Book("Neuromancer", "sci-fi", 271),
            new Book("Ulysses", "classic", 730));
        List<String> longSciFi = shelf.stream()
            .filter(b -> b.genre().equals("sci-fi"))
            .filter(b -> b.pages() > 300)
            .map(Book::title)
            .toList();
        System.out.println(longSciFi);
        System.out.println(shelf.stream().mapToInt(Book::pages).sum());
        System.out.println(shelf.stream().anyMatch(b -> b.pages() > 700));
    }
}`,
          '[Dune]\n1887\ntrue',
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Each statement starts a new stream from the list. A stream itself can be consumed only once; the collection can be streamed as often as you like.',
      },
    ],
    concepts: [
      {
        term: 'Transforming',
        text: '`map` turns each element into exactly one new element. `flatMap` turns each element into a stream and concatenates them, so empty inner collections contribute nothing. `mapToInt`, `mapToLong` and `mapToDouble` produce primitive streams with `sum`, `average`, `min` and `max`.',
      },
      {
        term: 'Reducing',
        text: '`reduce(identity, op)` returns the identity for an empty stream; `reduce(op)` returns an `Optional`. `count()` returns a `long`, and `average()` an `OptionalDouble`. `anyMatch`, `allMatch` and `noneMatch` short-circuit; `allMatch` on an empty stream is `true`. For strings, prefer `Collectors.joining` over `reduce`.',
      },
      {
        term: 'Grouping collectors',
        text: '`groupingBy(classifier)` builds a map from key to list. A downstream collector changes each group\'s value: `counting()`, `summingInt(...)`, `mapping(f, joining(","))`, `toSet()`. Pass `TreeMap::new` as the map factory for sorted keys. `partitioningBy(predicate)` always produces both `false` and `true` keys, even when a side is empty.',
      },
      {
        term: '`toMap` and duplicates',
        text: '`Collectors.toMap(key, value)` throws `IllegalStateException` on a duplicate key, unlike `Map.put`. Pass a merge function to decide which value wins, and a map factory to pick the implementation. `toMap` also rejects `null` values with a `NullPointerException`.',
      },
      {
        term: 'Laziness and order',
        text: 'Elements travel through the whole pipeline one at a time, not stage by stage. Short-circuiting operations such as `findFirst`, `anyMatch` and `limit` stop pulling elements as soon as they have an answer, which even makes infinite streams (`Stream.iterate`) usable. Stateful operations such as `sorted` and `distinct` must see earlier elements (`sorted` needs all of them) before passing any on.',
      },
      {
        term: 'Side effects and results',
        text: 'Lambdas in a pipeline should not modify shared state such as an outside list or counter: it breaks with parallel streams and hides the real result. Produce the result with a terminal operation instead. `Stream.toList()` returns an unmodifiable list; use `Collectors.toCollection(ArrayList::new)` when you need a mutable one.',
      },
    ],
    examples: [
      {
        title: 'Grouping and partitioning',
        goal: 'Summarize library loans per genre and per member.',
        code: java(
          `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class Main {
    record Loan(String member, String genre, int days) {
    }

    public static void main(String[] args) {
        List<Loan> loans = List.of(
            new Loan("rui", "poetry", 7),
            new Loan("li", "travel", 14),
            new Loan("rui", "travel", 3),
            new Loan("zoe", "poetry", 21),
            new Loan("li", "poetry", 5));
        Map<String, Long> perGenre = loans.stream()
            .collect(Collectors.groupingBy(Loan::genre, TreeMap::new, Collectors.counting()));
        Map<String, Integer> daysPerMember = loans.stream()
            .collect(Collectors.groupingBy(Loan::member, TreeMap::new, Collectors.summingInt(Loan::days)));
        Map<String, String> readers = loans.stream()
            .collect(Collectors.groupingBy(Loan::genre, TreeMap::new,
                Collectors.mapping(Loan::member, Collectors.joining("/"))));
        Map<Boolean, Long> overdue = loans.stream()
            .collect(Collectors.partitioningBy(l -> l.days() > 30, Collectors.counting()));
        System.out.println(perGenre);
        System.out.println(daysPerMember);
        System.out.println(readers);
        System.out.println(overdue);
    }
}`,
          '{poetry=3, travel=2}\n{li=19, rui=10, zoe=21}\n{poetry=rui/zoe/li, travel=li/rui}\n{false=5, true=0}',
        ),
        steps: [
          '`counting()` turns each group into its size, as a `Long`.',
          '`summingInt` adds a value per group; the `TreeMap` factory sorts the keys.',
          '`mapping` transforms each loan to its member before `joining` concatenates them, in encounter order.',
          'No loan is longer than 30 days, but `partitioningBy` still reports the empty `true` side.',
        ],
      },
      {
        title: 'Building a map with duplicate keys',
        goal: 'Index contacts by email when the same email appears twice.',
        code: java(
          `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class Main {
    record Contact(String email, String name) {
    }

    public static void main(String[] args) {
        List<Contact> contacts = List.of(
            new Contact("kim@mail.test", "Kim"),
            new Contact("bo@mail.test", "Bo"),
            new Contact("kim@mail.test", "Kimberly"));
        try {
            contacts.stream().collect(Collectors.toMap(Contact::email, Contact::name));
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
        Map<String, String> latest = contacts.stream()
            .collect(Collectors.toMap(Contact::email, Contact::name, (first, second) -> second, TreeMap::new));
        System.out.println(latest);
    }
}`,
          'Duplicate key kim@mail.test (attempted merging values Kim and Kimberly)\n{bo@mail.test=Bo, kim@mail.test=Kimberly}',
        ),
        steps: [
          'The two-argument `toMap` refuses the second `kim@mail.test` and names both values in the message.',
          'The merge function receives the existing and the new value; returning `second` keeps the latest.',
          'The fourth argument chooses a `TreeMap`, so the keys print in sorted order.',
        ],
      },
      {
        title: 'Watching laziness',
        goal: 'See when pipeline stages actually run, and stop early on an infinite stream.',
        code: java(
          `import java.util.stream.Stream;

public class Main {
    public static void main(String[] args) {
        Stream<String> pipeline = Stream.of("north", "east", "south", "west")
            .peek(d -> System.out.println("visit " + d))
            .filter(d -> d.startsWith("s"));
        System.out.println("pipeline built");
        System.out.println(pipeline.findFirst().orElse("none"));
        int firstLarge = Stream.iterate(1, n -> n * 2)
            .filter(n -> n > 20)
            .findFirst()
            .orElseThrow();
        System.out.println(firstLarge);
    }
}`,
          'pipeline built\nvisit north\nvisit east\nvisit south\nsouth\n32',
        ),
        steps: [
          'Creating the pipeline runs nothing, so `pipeline built` is printed first.',
          '`findFirst` pulls elements one by one and stops at `south`; `west` is never visited.',
          '`Stream.iterate` is infinite, but `findFirst` stops after the first power of two above 20.',
        ],
      },
      {
        title: 'Flattening, de-duplicating and joining',
        goal: 'Build a shopping list from recipes, sorted by length and then alphabetically.',
        code: java(
          `import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

public class Main {
    record Recipe(String name, List<String> ingredients) {
    }

    public static void main(String[] args) {
        List<Recipe> recipes = List.of(
            new Recipe("pancakes", List.of("flour", "egg", "milk")),
            new Recipe("omelet", List.of("egg", "cheese")),
            new Recipe("toast", List.of()));
        List<String> shopping = recipes.stream()
            .flatMap(r -> r.ingredients().stream())
            .distinct()
            .sorted(Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder()))
            .toList();
        System.out.println(shopping);
        System.out.println(recipes.stream().map(Recipe::name).collect(Collectors.joining(", ", "[", "]")));
        int total = recipes.stream().mapToInt(r -> r.ingredients().size()).reduce(0, Integer::sum);
        System.out.println(total + " " + IntStream.empty().average().isPresent());
    }
}`,
          '[egg, milk, flour, cheese]\n[pancakes, omelet, toast]\n5 false',
        ),
        steps: [
          '`flatMap` merges the three ingredient lists into one stream; `toast` adds nothing.',
          '`distinct` drops the second `egg`, then `sorted` orders by length with an alphabetical tie-breaker.',
          '`joining` takes a separator, a prefix and a suffix.',
          '`reduce` with identity `0` sums the sizes; the average of an empty stream is an empty `OptionalDouble`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reusing a stream',
        text: 'A stream can be consumed once; a second terminal operation, or linking another operation to an already-linked stream, throws `IllegalStateException`. Keep the source collection (or a `Supplier<Stream<T>>`) and create a new stream each time.',
      },
      {
        title: 'Collecting into a shared list',
        text: 'Calling `results.add(...)` from `forEach` or `map` works by accident in a sequential stream and breaks in parallel. Let the stream build the result.',
        wrong: fragment(
          'java',
          `List<String> names = new ArrayList<>();
users.stream().filter(User::active).forEach(u -> names.add(u.name()));`,
        ),
        right: fragment(
          'java',
          'List<String> names = users.stream().filter(User::active).map(User::name).toList();',
        ),
      },
      {
        title: 'Using `toMap` without a merge function',
        text: 'Real data usually contains duplicates sooner or later. Decide explicitly which value wins (or use `groupingBy`), and filter or replace `null` values first.',
      },
      {
        title: 'Expecting `peek` or `map` to run without a terminal operation',
        text: 'A pipeline without a terminal operation does nothing. And `peek` is meant for debugging, not for real work.',
      },
      {
        title: 'Modifying the result of `toList()`',
        text: '`Stream.toList()` returns an unmodifiable list, so a later `add` throws `UnsupportedOperationException`. Collect with `Collectors.toCollection(ArrayList::new)` if you need to modify it.',
      },
    ],
    api: [
      {
        name: 'filter / map / flatMap',
        summary: 'Keep matching elements, transform each one, or expand each into several.',
      },
      {
        name: 'sorted / distinct / limit',
        signature: 'sorted(Comparator), distinct(), limit(n)',
        summary: 'Order, de-duplicate (with `equals`) and truncate a stream.',
      },
      {
        name: 'toList / collect',
        signature: 'stream.toList(), collect(Collectors.toSet())',
        summary: 'Terminal operations that gather the elements.',
      },
      {
        name: 'Collectors.groupingBy',
        signature: 'groupingBy(classifier, mapFactory, downstream)',
        summary: 'Groups elements into a map; the downstream collector summarizes each group.',
      },
      {
        name: 'Collectors.toMap',
        signature: 'toMap(keyFn, valueFn, mergeFn, mapFactory)',
        summary: 'Builds a map; throws on duplicate keys unless given a merge function.',
      },
      {
        name: 'anyMatch / allMatch / findFirst',
        summary: 'Short-circuiting terminal operations.',
      },
    ],
    patterns: [
      {
        title: 'Turning entities into DTOs',
        text: 'Services typically end with `entities.stream().map(Mapper::toDto).toList()`. Keeping the mapping in a named method makes the pipeline read like a sentence.',
      },
      {
        title: 'Reports and dashboards',
        text: 'Aggregations such as totals per customer, counts per status or top-N lists are `groupingBy` with a downstream collector, often followed by sorting the map entries. For large data sets, the same aggregation usually belongs in a database query instead.',
      },
    ],
    docs: [
      doc(
        'Java 21 API: Stream',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/Stream.html',
      ),
      doc(
        'Java 21 API: Collectors',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/Collectors.html',
      ),
      doc(
        'Java 21 API: java.util.stream package',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/package-summary.html',
      ),
      doc(
        'Java Tutorials: Aggregate Operations',
        'https://docs.oracle.com/javase/tutorial/collections/streams/index.html',
      ),
    ],
  },
  {
    skillId: 'java-optional',
    version: 1,
    versions: 'Java 21 (`or`, `ifPresentOrElse` and `stream` need Java 9; `isEmpty` Java 11)',
    summary:
      'How `Optional` makes "maybe no value" explicit in a method\'s return type, and how to create, transform and unwrap it without `null` checks or `get()`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A method that may not find anything can return `Optional<T>` instead of a possibly-`null` `T`. The signature then tells callers that absence is a normal outcome, and the compiler forces them to decide what to do about it, because an `Optional<String>` is not a `String`.',
      },
      {
        kind: 'code',
        caption: 'Return an optional, then transform and unwrap it.',
        code: java(
          `import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<String, String> AIRPORTS = Map.of("LIS", "Lisbon", "OPO", "Porto");

    static Optional<String> cityFor(String code) {
        return Optional.ofNullable(AIRPORTS.get(code));
    }

    public static void main(String[] args) {
        System.out.println(cityFor("OPO"));
        System.out.println(cityFor("XYZ"));
        System.out.println(cityFor("LIS").map(String::toUpperCase).orElse("unknown"));
        System.out.println(cityFor("XYZ").map(String::toUpperCase).orElse("unknown"));
        cityFor("OPO").ifPresent(city -> System.out.println("Flying to " + city));
    }
}`,
          'Optional[Porto]\nOptional.empty\nLISBON\nunknown\nFlying to Porto',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Notice how an optional prints: `Optional[Porto]` or `Optional.empty`. If that text ever shows up in a log line or an API response, someone forgot to unwrap the value.',
      },
    ],
    concepts: [
      {
        term: 'Creating optionals',
        text: '`Optional.of(value)` is for values you know are present and throws `NullPointerException` for `null`. `Optional.ofNullable(value)` maps `null` to an empty optional. `Optional.empty()` is the explicit "nothing". An `Optional` variable itself should never be `null`.',
      },
      {
        term: 'Transforming',
        text: '`map(f)` applies `f` to a present value and wraps the result; if the optional is empty, or `f` returns `null`, the result is empty. `flatMap(f)` is for functions that already return an `Optional`, so the result is not nested. `filter(p)` keeps the value only if it matches.',
      },
      {
        term: 'Unwrapping',
        text: '`orElse(fallback)`, `orElseGet(supplier)`, `orElseThrow(exceptionSupplier)`, `ifPresent(action)` and `ifPresentOrElse(action, emptyAction)` all force you to handle both cases. `get()` and the no-argument `orElseThrow()` throw `NoSuchElementException` when empty, so use them only after a check, if at all.',
      },
      {
        term: '`orElse` is eager',
        text: 'The argument of `orElse` is an ordinary method argument, so it is evaluated before `orElse` runs, even when the optional has a value. If the fallback is expensive or has side effects (a database call, generating an id), use `orElseGet` with a supplier, which runs only when needed. `or(supplier)` similarly provides a lazy fallback `Optional`.',
      },
      {
        term: 'Where `Optional` belongs',
        text: 'Use it as a method return type. Avoid it for fields (not serializable, awkward for frameworks), for method parameters (callers can still pass `null`, and overloads or defaults are clearer), and around collections: return an empty list instead of `Optional<List<T>>`.',
      },
      {
        term: 'Primitive optionals and streams',
        text: '`IntStream.max()` returns `OptionalInt`, read with `getAsInt()` or `orElse(int)`. `Optional.stream()` gives zero or one element, so `flatMap(Optional::stream)` drops empty results from a stream. `findFirst` on a stream whose first element is `null` throws `NullPointerException`, because an optional cannot hold `null`.',
      },
    ],
    examples: [
      {
        title: '`orElse` versus `orElseGet`',
        goal: 'Count how often an expensive default is computed.',
        code: java(
          `import java.util.Optional;

public class Main {
    static int lookups = 0;

    static String expensiveDefault() {
        lookups++;
        return "default-theme";
    }

    public static void main(String[] args) {
        Optional<String> chosen = Optional.of("dark");
        System.out.println(chosen.orElse(expensiveDefault()) + " " + lookups);
        System.out.println(chosen.orElseGet(Main::expensiveDefault) + " " + lookups);
        System.out.println(Optional.<String>empty().orElseGet(Main::expensiveDefault) + " " + lookups);
    }
}`,
          'dark 1\ndark 1\ndefault-theme 2',
        ),
        steps: [
          '`orElse(expensiveDefault())` calls the method first, even though `chosen` has a value, and then ignores its result.',
          '`orElseGet` receives a supplier and does not call it for a present value.',
          'For an empty optional, the supplier runs, and the counter reaches 2.',
        ],
      },
      {
        title: 'Chaining lookups with `flatMap`',
        goal: "Find the mentor of a member's mentor without a single `null` check.",
        code: java(
          `import java.util.Map;
import java.util.Optional;

public class Main {
    record Member(String name, String mentorName) {
    }

    static final Map<String, Member> MEMBERS = Map.of(
        "rae", new Member("rae", "lin"),
        "lin", new Member("lin", "omar"),
        "omar", new Member("omar", null),
        "kat", new Member("kat", "zed"));

    static Optional<Member> find(String name) {
        return Optional.ofNullable(MEMBERS.get(name));
    }

    static Optional<String> mentorOfMentor(String name) {
        return find(name)
            .map(Member::mentorName)
            .flatMap(Main::find)
            .map(Member::mentorName);
    }

    public static void main(String[] args) {
        for (String n : new String[] {"rae", "lin", "kat", "nobody"}) {
            System.out.println(n + " -> " + mentorOfMentor(n).orElse("none"));
        }
    }
}`,
          'rae -> omar\nlin -> none\nkat -> none\nnobody -> none',
        ),
        steps: [
          '`find` returns an `Optional`, so it is chained with `flatMap`; with `map` the result would be `Optional<Optional<Member>>`.',
          'For `lin`, the mentor `omar` has a `null` mentor, and `map` turns that `null` into an empty optional.',
          'For `kat`, `zed` is not a member, so `find` is empty and the rest of the chain is skipped.',
          'Every way of failing ends in the same `orElse` fallback.',
        ],
      },
      {
        title: 'Lazy fallbacks and meaningful failures',
        goal: 'Read a setting from a cache, then from disk, and fail with a clear message.',
        code: java(
          `import java.util.NoSuchElementException;
import java.util.Optional;

public class Main {
    static Optional<Integer> fromCache(String key) {
        return key.equals("speed") ? Optional.of(88) : Optional.empty();
    }

    static Optional<Integer> fromDisk(String key) {
        System.out.println("disk read for " + key);
        return key.equals("depth") ? Optional.of(12) : Optional.empty();
    }

    static int setting(String key) {
        return fromCache(key)
            .or(() -> fromDisk(key))
            .orElseThrow(() -> new NoSuchElementException("no setting " + key));
    }

    public static void main(String[] args) {
        System.out.println(setting("speed"));
        System.out.println(setting("depth"));
        try {
            setting("color");
        } catch (NoSuchElementException e) {
            System.out.println(e.getMessage());
        }
    }
}`,
          '88\ndisk read for depth\n12\ndisk read for color\nno setting color',
        ),
        steps: [
          'For `speed` the cache answers and the disk is never read, because `or` is lazy.',
          'For `depth` the cache is empty, so the supplier reads from disk.',
          'For `color` both are empty, and `orElseThrow` throws the exception the caller chose, with a useful message.',
        ],
      },
      {
        title: 'Optionals in streams',
        goal: 'Sum the stock of the parts that exist, and work with primitive optionals.',
        code: java(
          `import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.stream.IntStream;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> stock = Map.of("bolt", 40, "washer", 25);
        List<String> wanted = List.of("bolt", "gear", "washer");
        int available = wanted.stream()
            .map(part -> Optional.ofNullable(stock.get(part)))
            .flatMap(Optional::stream)
            .mapToInt(Integer::intValue)
            .sum();
        System.out.println(available);
        OptionalInt smallest = IntStream.of(9, 4, 7).min();
        System.out.println(smallest.getAsInt() + " " + IntStream.empty().max().orElse(-1));
        Optional.<String>empty().ifPresentOrElse(
            System.out::println,
            () -> System.out.println("nothing to show"));
    }
}`,
          '65\n4 -1\nnothing to show',
        ),
        steps: [
          '`Optional::stream` yields one element for a present value and none for an empty one, so `gear` disappears.',
          '`min()` on an `IntStream` returns an `OptionalInt`; `getAsInt` is safe here because the stream is not empty.',
          '`ifPresentOrElse` runs the second action for an empty optional.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `get()` without checking',
        text: '`get()` on an empty optional throws `NoSuchElementException`, which is no better than a `NullPointerException`. Use `map` plus `orElse`, `orElseGet`, `orElseThrow` with a domain exception, or `ifPresent`.',
        wrong: fragment('java', 'String city = cityFor(code).get();'),
        right: fragment('java', 'String city = cityFor(code).orElse("unknown");'),
      },
      {
        title: 'Using `Optional.of` for values that may be `null`',
        text: '`Optional.of(map.get(key))` throws immediately when the key is missing. Use `ofNullable` whenever `null` is possible.',
      },
      {
        title: 'Expensive work inside `orElse`',
        text: 'The fallback expression always runs. Move database calls, id generation and logging into `orElseGet(() -> ...)`.',
      },
      {
        title: 'Optional fields, parameters and collections',
        text: '`Optional` as a field or parameter adds noise without preventing `null`, and `Optional<List<T>>` gives callers two ways to say "nothing". Return empty collections, and keep `Optional` for return values.',
      },
      {
        title: 'Using `map` with a function that returns `Optional`',
        text: 'The result is a nested `Optional<Optional<T>>` that will not assign to `Optional<T>`. Use `flatMap` for such functions.',
      },
    ],
    api: [
      {
        name: 'Optional.ofNullable / of / empty',
        summary: 'Create an optional from a possibly-null value, a known value, or nothing.',
      },
      {
        name: 'map / flatMap / filter',
        summary: 'Transform or test a present value; empty optionals pass through unchanged.',
      },
      {
        name: 'orElse / orElseGet',
        signature: 'orElse(T other), orElseGet(Supplier<T>)',
        summary: 'Unwrap with an eager or a lazy fallback.',
      },
      {
        name: 'orElseThrow',
        signature: 'orElseThrow(() -> new NotFoundException(id))',
        summary: 'Unwrap or throw the exception the supplier creates.',
      },
      {
        name: 'or / ifPresentOrElse / stream',
        summary: 'Lazy fallback optional, two-branch action, and a zero-or-one element stream.',
      },
      {
        name: 'OptionalInt / OptionalDouble',
        signature: 'getAsInt(), orElse(int)',
        summary: 'Results of primitive stream operations such as `max` and `average`.',
      },
    ],
    patterns: [
      {
        title: 'Repository lookups',
        text: 'Repositories return `Optional<T>` from `findById`, and services turn absence into a domain exception in one line: `repository.findById(id).orElseThrow(() -> new CustomerNotFoundException(id))`. Spring Data uses exactly this shape.',
      },
      {
        title: 'Navigating optional data',
        text: "Chains of `map` replace nested `null` checks when reading deep structures, such as an order's customer's address's city, and end with a single fallback.",
      },
    ],
    docs: [
      doc(
        'Java 21 API: Optional',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Optional.html',
      ),
      doc(
        'Java 21 API: OptionalInt',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/OptionalInt.html',
      ),
      doc('Dev.java: Using Optionals', 'https://dev.java/learn/api/streams/optionals/'),
    ],
  },
  {
    skillId: 'java-testing',
    version: 1,
    versions: 'JUnit 5 (Jupiter), AssertJ 3 and Mockito 5 on Java 21',
    summary:
      'How to write focused unit tests with JUnit 5, state expectations precisely with JUnit and AssertJ assertions, cover boundaries with parameterized tests, and isolate collaborators with Mockito.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A JUnit 5 test is a method annotated with `@Test` in a test class. A test passes when the method finishes without throwing; a failed assertion throws an `AssertionFailedError`, and any other unexpected exception fails the test too. JUnit creates a new instance of the test class for every test method, so instance fields start fresh each time.',
      },
      {
        kind: 'paragraph',
        text: 'Build tools and IDEs normally run tests. The samples in this lesson start the JUnit Platform launcher from `main` instead, so you can see the results directly.',
      },
      {
        kind: 'code',
        caption:
          'Three tests, one of which fails; the failure message names the expected and actual values.',
        code: java(
          `import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(TipCalculatorTest.class)).build(),
            listener);
        var summary = listener.getSummary();
        summary.getFailures().forEach(f -> System.out.println(
            f.getTestIdentifier().getDisplayName() + ": " + f.getException().getMessage()));
        System.out.println(summary.getTestsSucceededCount() + " passed, " + summary.getTestsFailedCount() + " failed");
    }
}

class TipCalculator {
    int tipCents(int billCents, int percent) {
        if (percent < 0) {
            throw new IllegalArgumentException("percent must not be negative");
        }
        return billCents * percent / 100;
    }
}

class TipCalculatorTest {
    private final TipCalculator calculator = new TipCalculator();

    @Test
    void fifteenPercentOfTwentyDollars() {
        assertEquals(300, calculator.tipCents(2000, 15));
    }

    @Test
    void roundsToNearestCent() {
        assertEquals(150, calculator.tipCents(999, 15));
    }

    @Test
    void rejectsNegativePercent() {
        var e = assertThrows(IllegalArgumentException.class, () -> calculator.tipCents(1000, -5));
        assertEquals("percent must not be negative", e.getMessage());
    }
}`,
          'roundsToNearestCent(): expected: <150> but was: <149>\n2 passed, 1 failed',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The failing test found a real question: `999 * 15 / 100` truncates to `149`. Either the test name is right and the code must round, or the code is right and the test is wrong. Reading the message `expected: <150> but was: <149>` only works because the expected value was passed first.',
      },
    ],
    concepts: [
      {
        term: 'JUnit assertions',
        text: '`assertEquals(expected, actual)` takes the expected value first, and an optional message as the last argument. Doubles take a third `delta` argument: `assertEquals(0.3, sum, 1e-9)`. `assertTrue`/`assertFalse` check conditions. `assertThrows(Type.class, () -> ...)` fails unless that exception type is thrown and returns it for further checks. `assertAll(...)` runs every assertion and reports all failures together.',
      },
      {
        term: 'AssertJ',
        text: "AssertJ reads left to right, starting from the actual value: `assertThat(result).isEqualTo(42)`. Collection assertions say exactly what they mean: `containsExactly` (these elements, in this order, nothing else), `containsExactlyInAnyOrder`, `contains` (at least these), `hasSize`. `extracting` and `filteredOn` narrow elements first. `assertThatThrownBy(() -> ...)` checks an exception's type and message.",
      },
      {
        term: 'Parameterized tests',
        text: '`@ParameterizedTest` runs one method once per argument set. `@ValueSource` supplies single values, `@CsvSource` rows of values converted to the parameter types, and `@MethodSource` arguments from a static factory method. Each invocation counts as a separate test. Pick values at the boundaries, where off-by-one errors hide.',
      },
      {
        term: 'Lifecycle and organization',
        text: '`@BeforeEach` and `@AfterEach` run around every test; `@BeforeAll`/`@AfterAll` run once per class (as `static` methods by default). `@Nested` inner classes group tests by situation, `@DisplayName` gives readable names, and `@Disabled` skips a test, which counts as neither passed nor failed. Tests must not depend on each other or on their execution order.',
      },
      {
        term: 'Mockito stubs',
        text: '`mock(Type.class)` creates a fake that records calls. Unstubbed methods return defaults: `null`, `0`, `false`, empty collections or `Optional.empty()`. `when(mock.call(args)).thenReturn(value)` or `.thenThrow(exception)` stubs a call; arguments are matched with `equals` unless you use matchers such as `any()`, `anyLong()` or `eq(...)`.',
      },
      {
        term: 'Mockito verification and matchers',
        text: '`verify(mock).call(args)` checks that a call happened exactly once; `times(n)`, `never()` and `atLeastOnce()` adjust the count. If any argument uses a matcher, every argument must: write `eq("x")` instead of a raw `"x"`, or Mockito throws `InvalidUseOfMatchersException`.',
      },
    ],
    examples: [
      {
        title: 'Boundary values with parameterized tests',
        goal: 'Test a leap-year rule at its interesting boundaries, including one wrong expectation.',
        code: java(
          `import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(CalendarRulesTest.class)).build(),
            listener);
        var s = listener.getSummary();
        System.out.println(s.getTestsSucceededCount() + " passed, " + s.getTestsFailedCount() + " failed");
    }
}

class CalendarRules {
    static boolean isLeap(int year) {
        return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    }
}

class CalendarRulesTest {
    @ParameterizedTest
    @ValueSource(ints = {2024, 2000, 1996})
    void commonLeapYears(int year) {
        assertTrue(CalendarRules.isLeap(year));
    }

    @ParameterizedTest
    @CsvSource({"1900, false", "2023, false", "2400, true", "2100, true"})
    void centuryRules(int year, boolean expected) {
        assertEquals(expected, CalendarRules.isLeap(year));
    }
}`,
          '6 passed, 1 failed',
        ),
        steps: [
          '`@ValueSource` runs `commonLeapYears` three times, and all three pass.',
          '`@CsvSource` converts each row into an `int` and a `boolean`, giving four more invocations.',
          '2100 is divisible by 100 but not by 400, so it is not a leap year: the data row is wrong and that one invocation fails.',
          'Seven invocations in total, each counted as its own test.',
        ],
      },
      {
        title: 'Precise expectations with AssertJ',
        goal: 'Check a list result, its contents and an exception in readable assertions.',
        code: java(
          `import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(InventoryTest.class)).build(),
            listener);
        var s = listener.getSummary();
        System.out.println(s.getTestsSucceededCount() + " passed, " + s.getTestsFailedCount() + " failed");
    }
}

class Inventory {
    List<String> lowStock(Map<String, Integer> levels, int threshold) {
        if (threshold < 0) {
            throw new IllegalArgumentException("threshold must be at least 0");
        }
        return levels.entrySet().stream()
            .filter(e -> e.getValue() < threshold)
            .map(Map.Entry::getKey)
            .sorted()
            .toList();
    }
}

class InventoryTest {
    private final Map<String, Integer> levels = Map.of("nuts", 4, "bolts", 2, "gears", 30);
    private final Inventory inventory = new Inventory();

    @Test
    void listsLowItemsAlphabetically() {
        assertThat(inventory.lowStock(levels, 10)).containsExactly("bolts", "nuts");
    }

    @Test
    void ignoresWellStockedItems() {
        assertThat(inventory.lowStock(levels, 10)).doesNotContain("gears").hasSize(2);
    }

    @Test
    void wrongOrderFails() {
        assertThat(inventory.lowStock(levels, 10)).containsExactly("nuts", "bolts");
    }

    @Test
    void rejectsNegativeThreshold() {
        assertThatThrownBy(() -> inventory.lowStock(levels, -1))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("threshold");
    }
}`,
          '3 passed, 1 failed',
        ),
        steps: [
          'The result is `[bolts, nuts]`: sorting makes it deterministic despite the unordered `Map.of`.',
          '`containsExactly` checks elements and order, so `wrongOrderFails` fails; `containsExactlyInAnyOrder` would have passed.',
          'Assertions chain: `doesNotContain(...).hasSize(2)` checks two facts about the same list.',
          '`assertThatThrownBy` captures the exception and checks both its type and its message.',
        ],
      },
      {
        title: 'Fresh fixtures, nested groups and skipped tests',
        goal: 'Organize tests around a shared setup without letting them affect each other.',
        code: java(
          `import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(PlaylistTest.class)).build(),
            listener);
        var s = listener.getSummary();
        System.out.println(s.getTestsSucceededCount() + " passed, " + s.getTestsFailedCount()
            + " failed, " + s.getTestsSkippedCount() + " skipped");
    }
}

class PlaylistTest {
    private List<String> playlist;

    @BeforeEach
    void setUp() {
        playlist = new ArrayList<>(List.of("opener"));
    }

    @Test
    void addingGrowsThePlaylist() {
        playlist.add("encore");
        assertEquals(2, playlist.size());
    }

    @Test
    void startsWithOneSong() {
        assertEquals(1, playlist.size());
    }

    @Test
    @Disabled("waiting for shuffle support")
    void shuffles() {
    }

    @Nested
    class WhenCleared {
        @BeforeEach
        void clear() {
            playlist.clear();
        }

        @Test
        void isEmpty() {
            assertTrue(playlist.isEmpty());
        }
    }
}`,
          '3 passed, 0 failed, 1 skipped',
        ),
        steps: [
          '`@BeforeEach` builds a new one-song playlist before every test, so `startsWithOneSong` passes whichever test runs first.',
          'The nested class runs the outer `setUp` first, then its own `clear`, which is how nested groups describe a situation.',
          'The disabled test is reported as skipped, not as passed or failed.',
        ],
      },
      {
        title: 'Stubbing and verifying with Mockito',
        goal: 'Test a service in isolation from its repository and notifier.',
        code: java(
          `import java.util.Optional;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

interface MemberRepository {
    Optional<String> findEmail(long memberId);
}

interface Notifier {
    void send(String email, String text);
}

class ReminderService {
    private final MemberRepository members;
    private final Notifier notifier;

    ReminderService(MemberRepository members, Notifier notifier) {
        this.members = members;
        this.notifier = notifier;
    }

    String remind(long memberId, String book) {
        String email = members.findEmail(memberId)
            .orElseThrow(() -> new IllegalArgumentException("unknown member " + memberId));
        notifier.send(email, "Please return " + book);
        return email;
    }
}

class ReminderServiceTest {
    private final MemberRepository members = mock(MemberRepository.class);
    private final Notifier notifier = mock(Notifier.class);
    private final ReminderService service = new ReminderService(members, notifier);

    @Test
    void sendsReminderToKnownMember() {
        when(members.findEmail(5L)).thenReturn(Optional.of("li@mail.test"));

        assertEquals("li@mail.test", service.remind(5L, "Persuasion"));
        verify(notifier).send(eq("li@mail.test"), anyString());
    }

    @Test
    void unknownMemberGetsNoMessage() {
        assertThrows(IllegalArgumentException.class, () -> service.remind(9L, "Persuasion"));
        verify(notifier, never()).send(anyString(), anyString());
    }
}`,
        ),
        steps: [
          'The repository and the notifier are interfaces at the service boundary, so they are easy to mock.',
          'Only `findEmail(5L)` is stubbed. For member `9`, the unstubbed call returns `Optional.empty()`, which drives the error path.',
          '`verify(notifier).send(eq(...), anyString())` uses matchers for both arguments; mixing `"li@mail.test"` with `anyString()` would be invalid.',
          '`never()` proves that no message went out when the lookup failed.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Swapping expected and actual',
        text: 'JUnit reports the first argument as "expected". With the arguments reversed, the failure message points the reader in the wrong direction. Write `assertEquals(expected, actual)`, or use AssertJ, where the actual value is always inside `assertThat(...)`.',
      },
      {
        title: 'Tests without real assertions',
        text: 'A test that only calls code, or only checks `assertNotNull(result)`, passes for almost any implementation. Assert the exact observable outcome, including boundary cases and error paths.',
      },
      {
        title: 'Sharing state between tests',
        text: 'A `static` field or a reused object that one test changes makes other tests order-dependent and flaky. Create fixtures per test in field initializers or `@BeforeEach`.',
      },
      {
        title: 'Mixing raw values and matchers',
        text: 'Mockito needs a matcher for every argument once one argument uses a matcher.',
        wrong: fragment('java', 'verify(notifier).send("li@mail.test", anyString());'),
        right: fragment('java', 'verify(notifier).send(eq("li@mail.test"), anyString());'),
      },
      {
        title: 'Mocking the wrong things',
        text: 'Mock collaborators at the boundary (repositories, gateways, clocks), not value objects such as records, `BigDecimal` or collections, and never the class under test. Over-mocking produces tests that verify the mocks instead of the behavior.',
      },
    ],
    api: [
      {
        name: 'assertEquals / assertTrue / assertAll',
        signature: 'assertEquals(expected, actual, "message")',
        summary: 'Core JUnit assertions; the message is the last argument.',
      },
      {
        name: 'assertThrows',
        signature: 'var e = assertThrows(Type.class, () -> call())',
        summary: 'Fails unless the type is thrown; returns the exception.',
      },
      {
        name: 'assertThat (AssertJ)',
        signature: 'assertThat(list).containsExactly(a, b)',
        summary: 'Fluent assertions for values, collections and exceptions.',
      },
      {
        name: '@ParameterizedTest',
        signature: '@ValueSource, @CsvSource, @MethodSource',
        summary: 'Runs a test method once per set of arguments.',
      },
      {
        name: '@BeforeEach / @Nested / @Disabled',
        summary: 'Per-test setup, grouping by situation, and skipping.',
      },
      {
        name: 'Mockito',
        signature: 'mock, when(...).thenReturn/thenThrow, verify(mock, times(n))',
        summary: 'Create fakes, stub their answers and verify interactions.',
      },
    ],
    patterns: [
      {
        title: 'Arrange, act, assert',
        text: 'Each test sets up its data, performs one action, and checks the outcome, with blank lines between the three parts. A descriptive method name or `@DisplayName` states the rule being tested.',
      },
      {
        title: 'Fast unit tests, fewer integration tests',
        text: 'Most business rules are covered by fast unit tests with mocked boundaries. A smaller number of integration tests (in Spring Boot, `@SpringBootTest` or slice tests) check that the real pieces fit together.',
      },
    ],
    docs: [
      doc(
        'Spring Boot Reference: Testing',
        'https://docs.spring.io/spring-boot/reference/testing/index.html',
      ),
      doc(
        'Spring Boot Reference: Test Scope Dependencies (JUnit, AssertJ, Mockito)',
        'https://docs.spring.io/spring-boot/reference/testing/test-scope-dependencies.html',
      ),
      doc(
        'Spring Framework Reference: Unit Testing',
        'https://docs.spring.io/spring-framework/reference/testing/unit.html',
      ),
    ],
  },
  {
    skillId: 'java-concurrency',
    version: 1,
    versions:
      'Java 21 (virtual threads are final in Java 21; `ExecutorService` is `AutoCloseable` since Java 19)',
    summary:
      'How to run work in parallel with threads, executors and futures, compose asynchronous results with `CompletableFuture`, and keep shared state correct under concurrent access.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A thread runs code concurrently with other threads. `start()` creates a new thread that runs the task; calling `run()` directly just executes the task on the current thread. `join()` waits for a thread to finish and also guarantees that everything it wrote is visible afterwards.',
      },
      {
        kind: 'code',
        caption: 'Splitting work across two threads, and the difference between `run` and `start`.',
        code: java(
          `public class Main {
    static int sum(int from, int to) {
        int s = 0;
        for (int i = from; i <= to; i++) {
            s += i;
        }
        return s;
    }

    public static void main(String[] args) throws InterruptedException {
        int[] partial = new int[2];
        Thread low = new Thread(() -> partial[0] = sum(1, 50), "low-half");
        Thread high = new Thread(() -> partial[1] = sum(51, 100), "high-half");
        low.start();
        high.start();
        low.join();
        high.join();
        System.out.println(partial[0] + partial[1]);

        Thread helper = new Thread(() -> System.out.println("running on " + Thread.currentThread().getName()), "helper");
        helper.run();
        helper.start();
        helper.join();
    }
}`,
          '5050\nrunning on main\nrunning on helper',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Each thread writes only its own array slot, so they never compete for the same data. In real applications you rarely create threads by hand: executors manage a pool of threads and hand back futures for the results.',
      },
    ],
    concepts: [
      {
        term: 'Executors',
        text: '`Executors.newFixedThreadPool(n)` reuses `n` platform threads; `Executors.newVirtualThreadPerTaskExecutor()` starts a cheap virtual thread per task, ideal for many tasks that wait on I/O. Pool threads keep the JVM alive until the executor is shut down. Since Java 19 an `ExecutorService` is `AutoCloseable`: closing it (for example at the end of try-with-resources) shuts it down and waits for submitted tasks.',
      },
      {
        term: 'Futures',
        text: '`submit` returns a `Future`; `get()` blocks until the result is ready. If the task threw, `get()` throws `ExecutionException` with the original exception as its cause. `invokeAll` waits for a list of tasks and returns their futures in the same order as the tasks. After `shutdown()`, new submissions are rejected with `RejectedExecutionException`.',
      },
      {
        term: 'CompletableFuture',
        text: '`supplyAsync` starts work asynchronously. `thenApply` transforms the result, `thenCompose` chains a step that itself returns a future (like `flatMap`), and `thenCombine` joins two independent futures. `exceptionally` or `handle` recover from failures inside the chain. `join()` waits and throws an unchecked `CompletionException` wrapping the failure.',
      },
      {
        term: 'Race conditions',
        text: '`count++` is a read, an add and a write; two threads can interleave them and lose updates. The same goes for check-then-act sequences such as "if the key is absent, put it". `volatile` guarantees that writes are visible to other threads, but it does not make compound operations atomic.',
      },
      {
        term: 'Making shared state safe',
        text: 'Use atomic classes (`AtomicInteger`, `LongAdder` for heavily contended counters), `synchronized` methods or blocks that lock the same object for every access, or concurrent collections with atomic operations (`ConcurrentHashMap.merge`, `computeIfAbsent`). Immutable objects are thread-safe by construction, and data confined to one thread needs no protection.',
      },
      {
        term: 'Concurrent collections',
        text: '`ConcurrentHashMap` allows concurrent reads and updates; its `computeIfAbsent` runs the mapping function at most once per key. `CopyOnWriteArrayList` copies the array on every write, so iteration works on a snapshot and never throws `ConcurrentModificationException`; it suits rarely-changing lists such as listeners.',
      },
    ],
    examples: [
      {
        title: 'Counting hits from many tasks',
        goal: 'Count requests from 500 concurrent tasks without losing updates.',
        code: java(
          `import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class Main {
    public static void main(String[] args) {
        AtomicInteger hits = new AtomicInteger();
        ConcurrentHashMap<String, Integer> perPage = new ConcurrentHashMap<>();
        String[] pages = {"/home", "/cart", "/home"};
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 500; i++) {
                String page = pages[i % pages.length];
                pool.submit(() -> {
                    hits.incrementAndGet();
                    perPage.merge(page, 1, Integer::sum);
                });
            }
        }
        System.out.println(hits.get());
        System.out.println(new TreeMap<>(perPage));
    }
}`,
          '500\n{/cart=167, /home=333}',
        ),
        steps: [
          'Each task runs on its own virtual thread; creating 500 of them is cheap.',
          '`incrementAndGet` and `merge` are atomic, so no update is lost even when tasks run at the same moment.',
          'Leaving the try-with-resources block closes the executor, which waits until every task has finished.',
          'Copying into a `TreeMap` gives a sorted, deterministic printout.',
        ],
      },
      {
        title: 'Composing asynchronous steps',
        goal: 'Combine two lookups, chain a dependent lookup, and recover from a failure.',
        code: java(
          `import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;

public class Main {
    static int priceCents(String item) {
        return switch (item) {
            case "lamp" -> 3500;
            case "bulb" -> 400;
            default -> throw new IllegalArgumentException("unknown item " + item);
        };
    }

    public static void main(String[] args) {
        CompletableFuture<Integer> lamp = CompletableFuture.supplyAsync(() -> priceCents("lamp"));
        CompletableFuture<Integer> bulb = CompletableFuture.supplyAsync(() -> priceCents("bulb"));
        System.out.println(lamp.thenCombine(bulb, Integer::sum).thenApply(c -> "total cents: " + c).join());

        int chained = CompletableFuture.supplyAsync(() -> "bulb")
            .thenCompose(item -> CompletableFuture.supplyAsync(() -> priceCents(item)))
            .join();
        System.out.println(chained);

        int recovered = CompletableFuture.supplyAsync(() -> priceCents("sofa"))
            .thenApply(c -> c * 2)
            .exceptionally(e -> -1)
            .join();
        System.out.println(recovered);

        try {
            CompletableFuture.supplyAsync(() -> priceCents("sofa")).join();
        } catch (CompletionException e) {
            System.out.println("cause: " + e.getCause().getMessage());
        }
    }
}`,
          'total cents: 3900\n400\n-1\ncause: unknown item sofa',
        ),
        steps: [
          '`thenCombine` waits for both independent lookups and adds them.',
          '`thenCompose` flattens a step that returns a future; `thenApply` would produce a future of a future.',
          'When the supplier throws, `thenApply` is skipped and `exceptionally` supplies a fallback.',
          'Without recovery, `join()` throws `CompletionException`; the real problem is its cause.',
        ],
      },
      {
        title: 'When a task fails',
        goal: "Read a task's exception through its `Future`.",
        code: java(
          `import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<Integer> ok = pool.submit(() -> 6 * 7);
            Future<Integer> broken = pool.submit(() -> Integer.parseInt("forty"));
            try {
                System.out.println(ok.get());
                System.out.println(broken.get());
            } catch (ExecutionException e) {
                System.out.println("task failed: " + e.getCause());
            }
        }
    }
}`,
          '42\ntask failed: java.lang.NumberFormatException: For input string: "forty"',
        ),
        steps: [
          'The pool runs both tasks; the failing one does not crash the program.',
          'The `Future` stores the exception, and `get()` rethrows it wrapped in `ExecutionException`.',
          '`getCause()` is the original `NumberFormatException`: log or handle that, not just the wrapper.',
        ],
      },
      {
        title: 'Locks, shutdown and rejected work',
        goal: 'Protect an invariant with `synchronized` and shut an executor down explicitly.',
        code: java(
          `import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        Wallet wallet = new Wallet();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        for (int i = 0; i < 1000; i++) {
            pool.execute(() -> wallet.add(3));
        }
        pool.shutdown();
        System.out.println(pool.awaitTermination(10, TimeUnit.SECONDS) + " " + wallet.balance());
        try {
            pool.execute(() -> wallet.add(1));
        } catch (RejectedExecutionException e) {
            System.out.println("rejected after shutdown");
        }
    }
}

class Wallet {
    private int balance;

    synchronized void add(int amount) {
        balance += amount;
    }

    synchronized int balance() {
        return balance;
    }
}`,
          'true 3000\nrejected after shutdown',
        ),
        steps: [
          'Both methods lock the same `Wallet` object, so only one thread updates `balance` at a time, and the reader sees the latest value.',
          '`shutdown()` stops accepting new tasks but lets queued ones finish; `awaitTermination` waits for them.',
          'A task submitted after shutdown is rejected with an exception instead of being silently dropped.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `run()` instead of `start()`',
        text: '`thread.run()` executes the task synchronously on the calling thread; no concurrency happens. Use `start()`, or better, an executor.',
      },
      {
        title: 'Forgetting to shut down an executor',
        text: 'Platform pool threads are not daemon threads, so the JVM keeps running after `main` ends. Use try-with-resources on the executor, or call `shutdown()` in a `finally` block.',
      },
      {
        title: 'Using `volatile` for a counter',
        text: '`volatile` makes each read and write visible, but `count++` is still three steps that can interleave. Use `AtomicInteger`, `LongAdder` or a lock.',
        wrong: fragment(
          'java',
          'private volatile int processed;  // processed++ still loses updates',
        ),
        right: fragment('java', 'private final AtomicInteger processed = new AtomicInteger();'),
      },
      {
        title: 'Check-then-act on a concurrent map',
        text: '`if (!map.containsKey(k)) map.put(k, load(k));` lets two threads both load and put. Each call is thread-safe, the sequence is not. Use `computeIfAbsent`, `putIfAbsent` or `merge`.',
      },
      {
        title: 'Logging only the wrapper exception',
        text: '`ExecutionException` and `CompletionException` are envelopes. Log or rethrow with the cause (`e.getCause()`), otherwise the real error is buried.',
      },
    ],
    api: [
      {
        name: 'ExecutorService',
        signature: 'submit, invokeAll, shutdown, awaitTermination, close',
        summary: 'Runs tasks on managed threads and returns futures.',
      },
      {
        name: 'Executors',
        signature: 'newFixedThreadPool(n), newVirtualThreadPerTaskExecutor()',
        summary: 'Factory methods for common executor types.',
      },
      {
        name: 'Future.get',
        signature: 'future.get(), future.get(5, TimeUnit.SECONDS)',
        summary: 'Waits for the result; task failures arrive as `ExecutionException`.',
      },
      {
        name: 'CompletableFuture',
        signature: 'supplyAsync, thenApply, thenCompose, thenCombine, exceptionally, join',
        summary: 'Composable asynchronous results.',
      },
      {
        name: 'AtomicInteger / LongAdder',
        signature: 'incrementAndGet(), add(x), sum()',
        summary: 'Lock-free counters.',
      },
      {
        name: 'ConcurrentHashMap',
        signature: 'merge, computeIfAbsent, putIfAbsent',
        summary: 'A thread-safe map with atomic per-key updates.',
      },
    ],
    patterns: [
      {
        title: 'Fan-out to remote services',
        text: 'A request handler that needs data from several services starts the calls concurrently (with `CompletableFuture` or virtual threads) and combines the results, so the total latency is the slowest call instead of the sum.',
      },
      {
        title: 'Prefer immutability and confinement',
        text: 'Most concurrency bugs disappear when shared data is immutable (records, `List.copyOf`) and mutable state stays inside one thread or one synchronized object. Reach for locks only where state must really be shared.',
      },
    ],
    docs: [
      doc(
        'Java Tutorials: Concurrency',
        'https://docs.oracle.com/javase/tutorial/essential/concurrency/index.html',
      ),
      doc(
        'Java 21 Core Libraries: Virtual Threads',
        'https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html',
      ),
      doc(
        'Java 21 API: CompletableFuture',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CompletableFuture.html',
      ),
      doc(
        'Java 21 API: ExecutorService',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ExecutorService.html',
      ),
    ],
  },
  {
    skillId: 'java-enterprise-design',
    version: 1,
    versions: 'Java 21 (helpful `NullPointerException` messages are on by default since Java 15)',
    summary:
      'How business applications separate API DTOs from entities, give services their dependencies through constructors, hide storage behind repositories, manage library dependencies, and track failures down from stack traces.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Enterprise applications, including every Spring Boot service, are built from a few recurring roles. Knowing them in plain Java makes the framework much easier to understand later.',
      },
      {
        kind: 'list',
        items: [
          'Entity: the persistent model, with an identity and internal fields (hashes, counters, audit data).',
          'DTO (data transfer object): exactly the data an API receives or returns, usually a record.',
          'Repository: an interface that loads and saves entities, hiding the database.',
          'Service: business operations; receives repositories and gateways through its constructor.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The example below wires these roles together by hand. A framework such as Spring would create the same objects and pass them to the constructors for you.',
      },
    ],
    concepts: [
      {
        term: 'DTOs versus entities',
        text: 'Returning entities from an API leaks internal fields, couples clients to your database schema, and invites serialization problems. Accepting entities as request bodies lets clients set fields they should never touch, such as ids or roles. Use a request DTO with only the editable fields and a response DTO with only what clients need, and map explicitly.',
      },
      {
        term: 'Constructor injection',
        text: 'A service declares what it needs as constructor parameters of interface types and stores them in `final` fields. The caller (a test, a `main` method or a DI container) decides the implementation. Hidden dependencies, such as calling `LocalDate.now()` or creating a client with `new` inside a method, make code hard to test; inject a `Clock` or a gateway instead.',
      },
      {
        term: 'Repositories',
        text: 'A repository interface typically offers `findById` returning `Optional`, `save`, and query methods named after business needs. `save` usually means "insert or update by id". An in-memory implementation is enough for tests, but it must behave like a real store: if it hands out its internal mutable objects, callers can change stored data without saving.',
      },
      {
        term: 'Entity identity',
        text: 'Entities are equal when they represent the same row, which usually means the same id. New entities often have a `null` id until saved, so an `equals` based on the id treats all new entities as equal, and a hash code that changes when the id is assigned breaks hash-based collections. Records with a natural key, or business keys, avoid both problems.',
      },
      {
        term: 'Dependencies in Maven and Gradle',
        text: "Libraries are identified by coordinates `groupId:artifactId:version`, unrelated to the Java package names inside. Scopes limit where they are available: Maven `test` scope or Gradle `testImplementation` keeps JUnit and Mockito out of production code. When two libraries need different versions of a third, Maven picks the nearest declaration, which can be an older version that fails at run time with `NoSuchMethodError`; a BOM (such as Spring Boot's dependency management) aligns versions.",
      },
      {
        term: 'Reading failures',
        text: 'In a stack trace, the first `at` line is where the exception was thrown and the lines below are its callers. `Caused by:` sections show wrapped exceptions; the last one is usually the root cause. Start reading at the first frame in your own code. Helpful `NullPointerException` messages name both the failed operation and what was `null`.',
      },
    ],
    examples: [
      {
        title: 'Entity, DTO, repository and service',
        goal: 'Rent a bike through a service that depends only on interfaces and a clock.',
        code: java(
          `import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

public class Main {
    public static void main(String[] args) {
        Clock clock = Clock.fixed(Instant.parse("2026-05-01T09:00:00Z"), ZoneOffset.UTC);
        var repository = new InMemoryBikeRepository();
        repository.save(new Bike(7L, "Gravel 2", "4471"));
        var service = new RentalService(repository, clock);
        System.out.println(service.rent(7L));
        try {
            service.rent(7L);
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
    }
}

class Bike {
    private final long id;
    private final String model;
    private final String lockCode;
    private LocalDate rentedOn;

    Bike(long id, String model, String lockCode) {
        this.id = id;
        this.model = model;
        this.lockCode = lockCode;
    }

    void rent(LocalDate today) {
        if (rentedOn != null) {
            throw new IllegalStateException("bike " + id + " is already rented");
        }
        rentedOn = today;
    }

    long id() { return id; }
    String model() { return model; }
    LocalDate rentedOn() { return rentedOn; }
}

record RentalResponse(long bikeId, String model, LocalDate rentedOn) {
}

interface BikeRepository {
    Optional<Bike> findById(long id);

    Bike save(Bike bike);
}

class InMemoryBikeRepository implements BikeRepository {
    private final Map<Long, Bike> rows = new HashMap<>();

    public Optional<Bike> findById(long id) {
        return Optional.ofNullable(rows.get(id));
    }

    public Bike save(Bike bike) {
        rows.put(bike.id(), bike);
        return bike;
    }
}

class RentalService {
    private final BikeRepository bikes;
    private final Clock clock;

    RentalService(BikeRepository bikes, Clock clock) {
        this.bikes = bikes;
        this.clock = clock;
    }

    RentalResponse rent(long bikeId) {
        Bike bike = bikes.findById(bikeId)
            .orElseThrow(() -> new IllegalArgumentException("no bike " + bikeId));
        bike.rent(LocalDate.now(clock));
        bikes.save(bike);
        return new RentalResponse(bike.id(), bike.model(), bike.rentedOn());
    }
}`,
          'RentalResponse[bikeId=7, model=Gravel 2, rentedOn=2026-05-01]\nbike 7 is already rented',
        ),
        steps: [
          'The entity keeps its rule ("a rented bike cannot be rented again") in an intention-revealing method, so every caller gets the check.',
          'The response DTO carries the id, model and date; the lock code never leaves the service.',
          'The service sees only `BikeRepository` and a `Clock`; tests can pass an in-memory repository and a fixed clock, as `main` does here.',
          'Because time is injected, the result is the same on every run.',
        ],
      },
      {
        title: 'Helpful NullPointerException messages',
        goal: 'Let the JVM tell you which part of a chained expression was `null`.',
        code: java(
          `public class Main {
    record Dock(String label) {
    }

    record Station(String name, Dock dock) {
    }

    public static void main(String[] args) {
        Station station = new Station("Riverside", null);
        try {
            System.out.println(station.dock().label().length());
        } catch (NullPointerException e) {
            System.out.println(e.getMessage());
        }
    }
}`,
          'Cannot invoke "Main$Dock.label()" because the return value of "Main$Station.dock()" is null',
        ),
        steps: [
          'Three method calls share one line, so the line number alone would not tell you which reference was `null`.',
          'The message names the operation that failed (`label()` on a `Dock`) and the expression that produced `null` (the return value of `dock()`).',
          'Nested classes appear with their binary names, such as `Main$Dock`.',
          'The fix belongs where the `null` came from: a station without a dock should be impossible, or modeled explicitly, for example with `Optional`.',
        ],
      },
      {
        title: 'Finding the root cause',
        goal: 'Walk a chain of wrapped exceptions to the original failure and the first frame in your code.',
        code: java(
          `public class Main {
    static int parseQuantity(String raw) {
        return Integer.parseInt(raw);
    }

    static void importLine(String line) {
        try {
            parseQuantity(line.split(",")[1]);
        } catch (NumberFormatException e) {
            throw new IllegalStateException("import failed for line: " + line, e);
        }
    }

    public static void main(String[] args) {
        try {
            importLine("bike-9,two");
        } catch (IllegalStateException e) {
            Throwable root = e;
            while (root.getCause() != null) {
                root = root.getCause();
            }
            System.out.println(e.getMessage());
            System.out.println("root cause: " + root);
            for (StackTraceElement frame : root.getStackTrace()) {
                if (frame.getClassName().equals("Main")) {
                    System.out.println("first frame in our code: " + frame.getMethodName());
                    break;
                }
            }
        }
    }
}`,
          'import failed for line: bike-9,two\nroot cause: java.lang.NumberFormatException: For input string: "two"\nfirst frame in our code: parseQuantity',
        ),
        steps: [
          'The top-level exception says what failed; its cause says why.',
          'Following `getCause()` until it is `null` reaches the root cause, the same thing a printed trace shows as the last `Caused by:`.',
          "The root's stack starts inside the JDK (`Integer.parseInt`). The first frame from our own class is where to start debugging.",
        ],
      },
    ],
    syntax: [
      {
        title: 'Dependency scopes in Maven and Gradle',
        code: fragment(
          'text',
          `<!-- Maven: available to tests only -->
<dependency>
  <groupId>org.junit.jupiter</groupId>
  <artifactId>junit-jupiter</artifactId>
  <scope>test</scope>
</dependency>

// Gradle (Kotlin DSL)
dependencies {
    implementation("org.springframework.boot:spring-boot-starter-web")
    testImplementation("org.springframework.boot:spring-boot-starter-test")
}`,
        ),
        text: 'No versions here: in a Spring Boot build, the Boot BOM manages them so that all libraries agree.',
      },
    ],
    mistakes: [
      {
        title: 'Exposing entities in the API',
        text: 'Returning an entity serializes everything it contains, including password hashes and internal flags, and binding requests directly to entities lets clients write fields like `id` or `role`. Map to and from DTOs.',
      },
      {
        title: 'Hidden dependencies',
        text: 'A service that calls `LocalDate.now()`, `new HttpClient()` or a static singleton cannot be tested deterministically. Pass a `Clock`, a gateway interface or a repository through the constructor.',
      },
      {
        title: 'A fake repository that shares its objects',
        text: 'If `findById` returns the stored mutable object, changing it updates the "database" without `save`, and tests pass for code that would fail with a real database. Store immutable records or copies.',
      },
      {
        title: 'Identity based on a not-yet-assigned id',
        text: 'Two unsaved entities both have a `null` id, so an id-based `equals` makes a `HashSet` drop one of them, and assigning the id later changes the hash code of an element already in a set.',
      },
      {
        title: 'Reading a stack trace from the top only',
        text: 'The top exception is often a generic wrapper such as "request failed". Scroll to the last `Caused by:`, then to the first frame from your own packages.',
      },
    ],
    api: [
      {
        name: 'Clock',
        signature: 'Clock.fixed(instant, zone), LocalDate.now(clock)',
        summary: 'An injectable time source; fixed clocks make time-based rules testable.',
      },
      {
        name: 'Optional.orElseThrow',
        signature: 'repo.findById(id).orElseThrow(() -> new NotFoundException(id))',
        summary: 'Turns a missing entity into a domain exception.',
      },
      {
        name: 'Throwable.getCause / getStackTrace',
        summary: 'Navigate wrapped exceptions and inspect frames programmatically.',
      },
      {
        name: 'Maven scopes',
        signature: 'compile, provided, runtime, test',
        summary: 'Where a dependency is available: compiling, running, or only tests.',
      },
    ],
    patterns: [
      {
        title: 'Layered Spring Boot services',
        text: 'A controller receives a request DTO, calls a service, and returns a response DTO. The service holds business rules and talks to repositories (often Spring Data interfaces) and gateways. Each layer can be tested on its own by substituting the layer below.',
      },
      {
        title: 'Rules in the domain, orchestration in services',
        text: 'Invariants that concern one entity, such as "cannot withdraw more than the balance", live in the entity. Rules that need other data or infrastructure, such as uniqueness checks, live in the service.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: Dependency Injection',
        'https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html',
      ),
      doc(
        'Spring Boot: Build Systems and Dependency Management',
        'https://docs.spring.io/spring-boot/reference/using/build-systems.html',
      ),
      doc(
        'Java 21 API: NullPointerException',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/NullPointerException.html',
      ),
      doc(
        'Java 21 API: Clock',
        'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/Clock.html',
      ),
    ],
  },
  {
    skillId: 'java-json-validation',
    version: 1,
    versions:
      'Jackson 3 and Jakarta Bean Validation 3 (Hibernate Validator) on Java 21, as used by Spring Boot 4',
    summary:
      'How to turn records into JSON and back with Jackson 3, shape the JSON with annotations, and validate incoming data with Jakarta Bean Validation constraints.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Jackson maps Java objects to JSON. In Jackson 3, which Spring Boot 4 uses, the core classes live in the `tools.jackson` packages (`tools.jackson.databind.ObjectMapper`), while the annotations are still in `com.fasterxml.jackson.annotation`. Jackson 3 exceptions are unchecked. You build a mapper once and reuse it; it is thread-safe.',
      },
      {
        kind: 'code',
        caption: 'A record to JSON and back. Dates are written as ISO-8601 strings.',
        code: java(
          `import java.time.LocalDate;
import java.util.List;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        Forecast forecast = new Forecast("Faro", LocalDate.of(2026, 7, 14), List.of(31, 33), null);
        String json = mapper.writeValueAsString(forecast);
        System.out.println(json);
        Forecast back = mapper.readValue(json, Forecast.class);
        System.out.println(back.equals(forecast) + " " + back.highs().get(1));
    }
}

record Forecast(String city, LocalDate day, List<Integer> highs, String warning) {
}`,
          '{"city":"Faro","day":"2026-07-14","highs":[31,33],"warning":null}\ntrue 33',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Record components become JSON properties in declaration order, and reading uses the canonical constructor, so the record is fully built and validated by its own compact constructor. For ordinary classes, Jackson uses public getters (`getName()` becomes `name`, `isActive()` becomes `active`) and, in Jackson 3, sorts those properties alphabetically by default.',
      },
    ],
    concepts: [
      {
        term: 'Reading generic types',
        text: 'Because of type erasure, `readValue(json, List.class)` cannot know the element type and produces a list of `LinkedHashMap`. Pass a `TypeReference` subclass instead: `new TypeReference<List<Reading>>() {}` keeps the full generic type.',
      },
      {
        term: 'Unknown and invalid input',
        text: 'Jackson 3 ignores unknown JSON properties by default; enable `DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES` on the builder for strict parsing. A value of the wrong type (`"warm"` for an `int`) fails with `InvalidFormatException`, and a missing value for a primitive component fails with `MismatchedInputException`; missing reference-type properties simply become `null`.',
      },
      {
        term: 'Shaping JSON with annotations',
        text: '`@JsonProperty("snake_name")` renames a property in both directions, so the old name becomes unknown when reading. `@JsonIgnore` leaves a property out completely. `@JsonInclude(JsonInclude.Include.NON_NULL)` skips `null` values; `NON_EMPTY` also skips empty strings and collections.',
      },
      {
        term: 'Bean Validation basics',
        text: 'Constraints such as `@NotBlank`, `@Size`, `@Email`, `@Min`, `@Positive` and `@Pattern` annotate fields or record components. A `Validator` returns a `Set<ConstraintViolation>`: empty means valid. Each violation has a property path and a message; you can override the message with `message = "..."`. The set has no defined order, so sort it before showing or comparing.',
      },
      {
        term: 'How constraints treat `null`',
        text: 'Most constraints consider `null` valid: `@Size`, `@Email`, `@Min`, `@Pattern` and `@Positive` only check values that are present. Required fields need `@NotNull`. For strings, `@NotEmpty` also rejects `""`, and `@NotBlank` additionally rejects whitespace-only text. A primitive `int` can never be `null`.',
      },
      {
        term: 'Cascading and cross-field rules',
        text: 'Constraints on a nested object are only checked if the field is marked `@Valid`; then violations get nested paths such as `outbound.to`. Constraints can be placed on type arguments (`List<@NotBlank String>`, `List<@Valid Leg>`), and the path then includes the element index. A rule involving several fields can be a boolean method annotated `@AssertTrue`, named like a getter (`isDateOrderValid`).',
      },
    ],
    examples: [
      {
        title: 'Annotations, lists and strict parsing',
        goal: 'Rename and hide properties, read a list of records, and reject unexpected fields.',
        code: java(
          `import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        System.out.println(mapper.writeValueAsString(new StationDto("st-4", null, "k-998")));

        String json = """
            [{"city": "Faro", "celsius": 24, "humidity": 60},
             {"city": "Braga", "celsius": 17}]
            """;
        List<Reading> readings = mapper.readValue(json, new TypeReference<List<Reading>>() {});
        System.out.println(readings.get(1).city() + " " + readings.get(0).celsius());

        ObjectMapper strict = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();
        try {
            strict.readValue(json, new TypeReference<List<Reading>>() {});
        } catch (JacksonException e) {
            System.out.println(e.getClass().getSimpleName());
        }
    }
}

@JsonInclude(JsonInclude.Include.NON_NULL)
record StationDto(@JsonProperty("station_id") String id, String note, @JsonIgnore String apiKey) {
}

record Reading(String city, int celsius) {
}`,
          '{"station_id":"st-4"}\nBraga 24\nUnrecognizedPropertyException',
        ),
        steps: [
          '`@JsonProperty` renames `id`, `NON_NULL` drops the `null` note, and `@JsonIgnore` keeps the API key out.',
          'The `TypeReference` tells Jackson to build `Reading` records, not maps.',
          'The default mapper ignores the extra `humidity` property.',
          'The strict mapper rejects it with `UnrecognizedPropertyException`, a subclass of the unchecked `JacksonException`.',
        ],
      },
      {
        title: 'Type errors in incoming JSON',
        goal: 'See how Jackson reports a wrong value type and a missing primitive.',
        code: java(
          `import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        String[] payloads = {
            "{\\"city\\":\\"Faro\\",\\"celsius\\":\\"warm\\"}",
            "{\\"city\\":\\"Faro\\"}",
            "{\\"celsius\\":19}"
        };
        for (String payload : payloads) {
            try {
                System.out.println(mapper.readValue(payload, Reading.class));
            } catch (JacksonException e) {
                System.out.println(e.getClass().getSimpleName());
            }
        }
    }
}

record Reading(String city, int celsius) {
}`,
          'InvalidFormatException\nMismatchedInputException\nReading[city=null, celsius=19]',
        ),
        steps: [
          '`"warm"` cannot become an `int`, so Jackson refuses instead of guessing.',
          'A missing value for the primitive `celsius` is an error in Jackson 3, rather than a silent `0`.',
          'A missing `String` is simply `null`, which is why the request still needs validation.',
          'In Spring Boot these exceptions become a 400 Bad Request.',
        ],
      },
      {
        title: 'Constraints and their `null` behavior',
        goal: 'Validate a registration request and print sorted violations.',
        code: java(
          `import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            report(validator, new Registration("   ", null, 12));
            report(validator, new Registration("Noor", "not-an-address", 30));
            report(validator, new Registration("Noor", "noor@mail.test", 30));
        }
    }

    static void report(Validator validator, Registration registration) {
        List<String> problems = validator.validate(registration).stream()
            .map(v -> v.getPropertyPath() + " " + v.getMessage())
            .sorted()
            .toList();
        System.out.println(problems.isEmpty() ? "valid" : String.join("; ", problems));
    }
}

record Registration(@NotBlank String nickname, @Email String email, @Min(16) int age) {
}`,
          'age must be greater than or equal to 16; nickname must not be blank\nemail must be a well-formed email address\nvalid',
        ),
        steps: [
          'Whitespace-only text fails `@NotBlank`.',
          'The `null` email passes: `@Email` only checks values that are present. Add `@NotNull` or `@NotBlank` if it is required.',
          'A malformed address fails `@Email` with its default message.',
          'The violations are sorted because the returned set has no order.',
        ],
      },
      {
        title: 'Nested objects, list elements and cross-field rules',
        goal: 'Validate a trip with a nested leg, a list of travelers and a date range.',
        code: java(
          `import jakarta.validation.Valid;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            Trip trip = new Trip(
                new Leg("Porto", " "),
                List.of("Noor", "", "Lena"),
                LocalDate.of(2026, 9, 10),
                LocalDate.of(2026, 9, 3));
            validator.validate(trip).stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .sorted()
                .forEach(System.out::println);
        }
    }
}

record Leg(@NotBlank String from, @NotBlank String to) {
}

record Trip(
    @NotNull @Valid Leg outbound,
    @Size(max = 2) List<@NotBlank String> travelers,
    LocalDate start,
    LocalDate end) {

    @AssertTrue(message = "end must not be before start")
    boolean isDateOrderValid() {
        return start == null || end == null || !end.isBefore(start);
    }
}`,
          'dateOrderValid: end must not be before start\noutbound.to: must not be blank\ntravelers: size must be between 0 and 2\ntravelers[1].<list element>: must not be blank',
        ),
        steps: [
          '`@Valid` cascades into `outbound`, so the blank destination is reported as `outbound.to`.',
          '`@Size` on the list counts elements; `@NotBlank` on the type argument checks each element, and the path names the index.',
          'The `@AssertTrue` method is treated as a property named `dateOrderValid`; it tolerates `null` dates and leaves requiredness to other constraints.',
          'All violations are collected in one pass, which lets an API report every problem at once.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading a generic list with `List.class`',
        text: 'The result contains maps, and the `ClassCastException` appears later, where an element is used as a record. Use a `TypeReference`.',
      },
      {
        title: 'Relying on `@Size` or `@Email` for required fields',
        text: 'These constraints accept `null`, so a request that omits the field passes. Combine them with `@NotNull` or `@NotBlank`.',
        wrong: fragment('java', '@Email String email'),
        right: fragment('java', '@NotBlank @Email String email'),
      },
      {
        title: 'Forgetting `@Valid` on nested objects',
        text: 'Without `@Valid`, the constraints inside a nested record or inside list elements are never checked, even though they are declared. Mark the field, or the type argument (`List<@Valid Item>`).',
      },
      {
        title: 'Mixing Jackson 2 and Jackson 3 packages',
        text: "Spring Boot 4 configures Jackson 3 (`tools.jackson.databind`). Importing `com.fasterxml.jackson.databind.ObjectMapper` pulls in a separate Jackson 2 mapper that does not see the application's configuration. Only the annotations stay in `com.fasterxml.jackson.annotation`.",
      },
      {
        title: 'Validating only on the client or only in the database',
        text: 'Client-side checks can be bypassed and database errors make poor API messages. Validate request DTOs at the API boundary, keep invariants in domain constructors, and leave rules that need stored data to services.',
      },
    ],
    api: [
      {
        name: 'JsonMapper.builder()',
        signature: 'JsonMapper.builder().enable(...).build()',
        summary: 'Creates an immutable, reusable Jackson 3 mapper.',
      },
      {
        name: 'writeValueAsString / readValue',
        signature: 'mapper.readValue(json, Type.class)',
        summary: 'Serialize to and deserialize from JSON text.',
      },
      {
        name: 'TypeReference',
        signature: 'new TypeReference<List<Item>>() {}',
        summary: 'Carries a full generic type to `readValue`.',
      },
      {
        name: '@JsonProperty / @JsonIgnore / @JsonInclude',
        summary: 'Rename, hide, or conditionally omit properties.',
      },
      {
        name: 'Validator.validate',
        signature: 'Set<ConstraintViolation<T>> validate(T object)',
        summary: 'Returns every violation; empty means valid.',
      },
      {
        name: 'Constraints',
        signature: '@NotNull, @NotBlank, @Size, @Min, @Email, @Pattern, @AssertTrue, @Valid',
        summary:
          'Declarative rules on fields, record components, type arguments and getter-like methods.',
      },
    ],
    patterns: [
      {
        title: 'Validated request DTOs in Spring',
        text: 'A controller method declares `@Valid @RequestBody CreateTripRequest request`; Spring runs Jackson and then Bean Validation, and answers 400 with the violations before your code runs. The service receives only well-formed data.',
      },
      {
        title: 'Stable JSON contracts',
        text: 'Public APIs use dedicated response records with `@JsonProperty` names chosen for clients and `@JsonInclude(NON_NULL)` for optional fields, so internal refactoring never changes the JSON.',
      },
    ],
    docs: [
      doc(
        'Spring Boot Reference: JSON',
        'https://docs.spring.io/spring-boot/reference/features/json.html',
      ),
      doc(
        'Spring Framework: Java Bean Validation',
        'https://docs.spring.io/spring-framework/reference/core/validation/beanvalidation.html',
      ),
      doc(
        'Spring Boot Reference: Validation',
        'https://docs.spring.io/spring-boot/reference/io/validation.html',
      ),
    ],
  },
];
