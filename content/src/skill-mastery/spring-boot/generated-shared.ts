/**
 * Shared pieces of the Spring Boot generated question templates
 * (generated-core.ts, generated-web.ts, generated-business.ts).
 */

/** "a", "a and b", "a, b and c". */
export const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** Java's `List.toString()` of the given elements. */
export const javaList = (items: readonly (string | number)[]): string => `[${items.join(', ')}]`;

export const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Indents every line of a block by `n` spaces. */
export const indent = (block: string, n: number): string =>
  block
    .split('\n')
    .map((l) => (l ? ' '.repeat(n) + l : l))
    .join('\n');

export const MVC_IMPORTS = `import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;`;

export const BOOT_IMPORTS = `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;`;

export const TX_IMPORTS = `import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.embedded.*;
import org.springframework.transaction.annotation.*;
import javax.sql.DataSource;`;

/** The embedded H2 database of the transaction questions, with the given account balances. */
export const dbConfig = (balances: readonly number[]): string => `@Configuration
@EnableTransactionManagement
class Db {
    @Bean
    DataSource dataSource() {
        return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).build();
    }

    @Bean
    DataSourceTransactionManager transactionManager(DataSource dataSource) {
        return new DataSourceTransactionManager(dataSource);
    }

    @Bean
    JdbcClient jdbc(DataSource dataSource) {
        JdbcClient jdbc = JdbcClient.create(dataSource);
        jdbc.sql("create table account (id int primary key, balance int)").update();
        jdbc.sql("insert into account values ${balances.map((b, i) => `(${i + 1}, ${b})`).join(', ')}").update();
        return jdbc;
    }
}`;

export const BALANCES_METHOD = `    static void balances(JdbcClient jdbc) {
        System.out.println(jdbc.sql("select balance from account order by id").query(Integer.class).list());
    }`;

/** The `main` of the JUnit questions: runs a test class and prints a summary with the failed tests. */
export const junitMain = (
  testClass: string,
  imports: string,
  withFailures = true,
): string => `import org.junit.jupiter.api.*;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.platform.launcher.core.*;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;${imports ? `\n${imports}` : ''}

public class Main {
    // Runs the test class like a build tool would and prints a summary.
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(LauncherDiscoveryRequestBuilder.request()
            .selectors(selectClass(${testClass}.class)).build(), listener);
        var summary = listener.getSummary();
        System.out.println(summary.getTestsSucceededCount() + " passed, " + summary.getTestsFailedCount() + " failed");${
          withFailures
            ? `
        summary.getFailures().stream()
            .map(f -> "failed: " + f.getTestIdentifier().getDisplayName())
            .sorted()
            .forEach(System.out::println);`
            : ''
        }
    }
}`;

/** JUnit's summary output for the given test results (name -> passed). */
export const junitOutput = (results: readonly { name: string; passed: boolean }[]): string => {
  const failed = results
    .filter((t) => !t.passed)
    .map((t) => `${t.name}()`)
    .sort();
  return [
    `${results.length - failed.length} passed, ${failed.length} failed`,
    ...failed.map((f) => `failed: ${f}`),
  ].join('\n');
};

/**
 * Re-ids the versions of a second template that joins the same family as another one, so ids stay
 * unique (`<family>-gen-<tag>-<n>`).
 */
export const tagged = <Q extends { id: string }>(tag: string, questions: readonly Q[]): Q[] =>
  questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}-`) }));
