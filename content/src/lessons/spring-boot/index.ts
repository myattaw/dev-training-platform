import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, java, text, yaml } from '../helpers';

export const springBootLessons: readonly LessonSource[] = [
  {
    skillId: 'sb-beans-context',
    version: 1,
    versions:
      'Spring Framework 7 / Spring Boot 4.1 on Java 21 (unchanged in essence since Spring 4)',
    summary:
      'How the Spring application context creates, names, shares and destroys the objects of an application, and where those objects come from: configuration classes, `@Bean` methods and component scanning.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In a Spring application you do not create your services with `new`. You describe them, and the application context (the Spring container) creates them, passes them their dependencies, and manages their life cycle. Each object the context manages is a bean, and each bean comes from a bean definition: a recipe with a name, a type, a scope and a way to create the instance.',
      },
      {
        kind: 'list',
        items: [
          'A `@Bean` method in a `@Configuration` class: the method’s return value becomes the bean, named after the method.',
          'A class registered directly with the context, or found by component scanning because it is annotated `@Component` (or `@Service`, `@Repository`, `@Controller`, `@RestController`, `@Configuration`).',
          'Beans contributed by Spring Boot’s auto-configuration (covered in the next skill).',
        ],
      },
      {
        kind: 'code',
        caption: 'A configuration class, a lookup by type and one by name.',
        code: java(
          `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(ShopConfig.class);
        Catalog first = context.getBean(Catalog.class);
        Catalog second = context.getBean("catalog", Catalog.class);
        first.add("lamp");
        System.out.println(first == second);
        System.out.println(second.size());
        System.out.println(String.join(",", context.getBeanNamesForType(Catalog.class)));
        context.close();
    }
}

@Configuration
class ShopConfig {
    @Bean
    Catalog catalog() {
        return new Catalog();
    }
}

class Catalog {
    private final java.util.List<String> items = new java.util.ArrayList<>();
    void add(String item) { items.add(item); }
    int size() { return items.size(); }
}`,
          'true\n1\ncatalog',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The default scope is singleton: the context creates one instance per bean definition and returns that instance on every lookup and every injection. Both lookups above return the same `Catalog`, so the item added through `first` is visible through `second`.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Singletons are created eagerly, while the context starts. A bean that cannot be created makes startup fail immediately, which is far better than failing on the first request. `@Lazy` defers creation to first use, and with it the error.',
      },
    ],
    concepts: [
      {
        term: 'Bean names',
        text: 'A `@Bean` method’s bean is named after the method, not the returned type; `@Bean("name")` sets another name, and the method name then no longer counts. A registered or scanned class is named after its simple class name with the first letter lowercased (`InvoiceService` becomes `invoiceService`), except that a name starting with two capitals is kept as is (`URLMapper`). Names are case-sensitive.',
      },
      {
        term: 'Singleton means one per definition',
        text: 'Two `@Bean` methods that return the same class define two beans, each a singleton. Looking a bean up by name always returns the instance for that definition; looking it up by type fails if more than one bean matches.',
      },
      {
        term: 'Prototype scope',
        text: 'A bean annotated `@Scope("prototype")` is created anew for every lookup or injection point. Spring initializes prototypes but does not keep track of them, so their destruction callbacks never run. Web applications add `request` and `session` scopes.',
      },
      {
        term: 'Life cycle callbacks',
        text: 'For each singleton the context calls the constructor, injects dependencies, then calls the `@PostConstruct` method. When the context is closed it calls `@PreDestroy` methods (in reverse dependency order). `@Bean(initMethod = ..., destroyMethod = ...)` does the same for classes you cannot annotate.',
      },
      {
        term: 'Component scanning',
        text: '`@ComponentScan` (included in `@SpringBootApplication`) searches the package of the annotated class and all of its subpackages for stereotype annotations. Classes in sibling or parent packages are not found. That is why the application class belongs in the root package of the application.',
        code: text(`com/shop/ShopApplication.java          @SpringBootApplication  -> scans com.shop...
com/shop/orders/OrderService.java      @Service                found
com/shop/web/OrderController.java      @RestController         found
com/shopadmin/AuditJob.java            @Component              NOT found (other package)`),
      },
      {
        term: 'Configuration class proxies',
        text: 'Spring subclasses a `@Configuration` class so that a call from one `@Bean` method to another returns the existing singleton instead of running the method again. With `@Configuration(proxyBeanMethods = false)` such a call is a plain Java call that creates a second, unmanaged object. Declaring dependencies as `@Bean` method parameters works the same in both modes.',
      },
      {
        term: 'Duplicate bean names',
        text: 'In a plain Spring context, a second definition with an existing name silently replaces the first, so the result depends on registration order. Spring Boot disables this (`spring.main.allow-bean-definition-overriding=false`) and fails at startup with `BeanDefinitionOverrideException`.',
      },
    ],
    syntax: [
      {
        title: 'Declaring beans',
        code: fragment(
          'java',
          `@Configuration
class PaymentConfig {
    @Bean                                    // name: paymentGateway
    PaymentGateway paymentGateway(HttpClient client) { ... }

    @Bean("fallbackGateway")                 // explicit name
    @Scope("prototype")                      // new instance per lookup
    PaymentGateway offlineGateway() { ... }
}

@Service                                     // found by component scanning
class CheckoutService { ... }`,
        ),
      },
    ],
    examples: [
      {
        title: 'Wiring beans inside a configuration class',
        goal: 'Give two services the same `TimeSource` bean, once through a parameter and once through a call to another `@Bean` method.',
        code: java(
          `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(BillingConfig.class);
        TimeSource fromParameter = context.getBean(InvoiceService.class).time();
        TimeSource fromCall = context.getBean(ReminderService.class).time();
        System.out.println(fromParameter == fromCall);
        System.out.println(fromCall.zone());
        context.close();
    }
}

@Configuration
class BillingConfig {
    @Bean
    TimeSource timeSource() {
        System.out.println("creating time source");
        return new TimeSource("UTC");
    }

    @Bean
    InvoiceService invoiceService(TimeSource time) {
        return new InvoiceService(time);
    }

    @Bean
    ReminderService reminderService() {
        return new ReminderService(timeSource());
    }
}

record TimeSource(String zone) {}
record InvoiceService(TimeSource time) {}
record ReminderService(TimeSource time) {}`,
          'creating time source\ntrue\nUTC',
        ),
        steps: [
          '`invoiceService` declares the dependency as a parameter, and the context passes the singleton `TimeSource`.',
          '`reminderService` calls `timeSource()` directly. Because the configuration class is proxied, the call is intercepted and returns the existing bean.',
          'The method body runs only once, so `creating time source` is printed once and both services share one object.',
          'With `proxyBeanMethods = false` the direct call would create a second `TimeSource`; the parameter style would still work.',
        ],
      },
      {
        title: 'When beans are created and destroyed',
        goal: 'Trace the life cycle of a singleton and of a prototype bean.',
        code: java(
          `import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        System.out.println("before context");
        var context = new AnnotationConfigApplicationContext(JobConfig.class);
        System.out.println("context ready");
        context.getBean(ExportTask.class);
        context.getBean(ExportTask.class);
        context.close();
        System.out.println("after close");
    }
}

@Configuration
class JobConfig {
    @Bean
    Scheduler scheduler() { return new Scheduler(); }

    @Bean
    @Scope("prototype")
    ExportTask exportTask() { return new ExportTask(); }
}

class Scheduler {
    @PostConstruct
    void start() { System.out.println("scheduler started"); }

    @PreDestroy
    void stop() { System.out.println("scheduler stopped"); }
}

class ExportTask {
    private static int created;

    ExportTask() {
        created++;
        System.out.println("export task " + created);
    }

    @PreDestroy
    void cleanup() { System.out.println("export task cleaned up"); }
}`,
          'before context\nscheduler started\ncontext ready\nexport task 1\nexport task 2\nscheduler stopped\nafter close',
        ),
        steps: [
          'The singleton `Scheduler` is created and initialized while the context starts, before `context ready`.',
          'The prototype is not created at startup; each `getBean` call creates a new `ExportTask`.',
          'Closing the context runs `@PreDestroy` for the singleton only. Spring does not track prototypes, so their cleanup method never runs.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting any class to be a bean',
        text: 'The context only knows classes it was told about: a `@Bean` method, a registered class or a scanned component. Asking for anything else fails with `NoSuchBeanDefinitionException`, and injecting it fails at startup. Register the class, or annotate it and make sure it is in a scanned package.',
      },
      {
        title: 'Looking a bean up by the wrong name',
        text: 'A `@Bean` method’s bean is named after the method, so `@Bean UserRepository userRepository()` is not called `userRepo` or `UserRepository`. Prefer lookups and injection by type, which do not depend on names at all.',
      },
      {
        title: 'Putting the application class in a subpackage',
        text: 'Scanning starts at the package of the class that declares it. An application class in `com.shop.app` does not see `com.shop.web`. Move it to the root package rather than adding more scan packages.',
      },
      {
        title: 'Calling `@Bean` methods in lite mode',
        text: 'With `@Configuration(proxyBeanMethods = false)`, or in a `@Component` class, calling another `@Bean` method creates an extra object outside the context. Take the dependency as a method parameter instead.',
        wrong: fragment(
          'java',
          '@Bean OrderService orders() { return new OrderService(dataSource()); }',
        ),
        right: fragment(
          'java',
          '@Bean OrderService orders(DataSource dataSource) { return new OrderService(dataSource); }',
        ),
      },
      {
        title: 'Relying on cleanup for prototype beans',
        text: '`@PreDestroy` is never called for prototype beans. If a prototype holds a resource, the code that obtained it must release it, or the bean should be a singleton that manages the resource itself.',
      },
    ],
    api: [
      {
        name: 'AnnotationConfigApplicationContext',
        signature: 'new AnnotationConfigApplicationContext(Class<?>... componentClasses)',
        summary: 'Creates and refreshes a context from configuration and component classes.',
      },
      {
        name: 'getBean / containsBean',
        signature: 'context.getBean(Class<T>), context.getBean(String, Class<T>)',
        summary: 'Look a bean up by type or by name; `containsBean(name)` checks without throwing.',
      },
      {
        name: '@Configuration / @Bean',
        signature:
          '@Configuration(proxyBeanMethods = true), @Bean(name, initMethod, destroyMethod)',
        summary: 'A class that declares beans, and a method whose return value is a bean.',
      },
      {
        name: '@Component and stereotypes',
        signature: '@Component, @Service, @Repository, @Controller',
        summary:
          'Mark a class for component scanning; the stereotypes add meaning (and some behavior).',
      },
      {
        name: '@Scope / @Lazy',
        signature: '@Scope("prototype"), @Lazy',
        summary: 'Change how many instances exist and when a singleton is created.',
      },
      {
        name: '@PostConstruct / @PreDestroy',
        signature: 'jakarta.annotation.PostConstruct',
        summary: 'Callbacks after dependency injection and before the context closes.',
      },
    ],
    patterns: [
      {
        title: 'Scan your code, declare everything else',
        text: 'Application classes are found by scanning from the root package. Third-party classes (clients, mappers, clocks) are declared with `@Bean` methods in a configuration class, where their settings are visible in one place.',
      },
      {
        title: 'Stateless singletons',
        text: 'Because one instance serves every request, services and repositories should not keep per-request state in fields. State belongs in method parameters, in the database, or in deliberately thread-safe structures.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: The IoC Container',
        'https://docs.spring.io/spring-framework/reference/core/beans.html',
      ),
      doc(
        'Spring Framework: Using the @Bean Annotation',
        'https://docs.spring.io/spring-framework/reference/core/beans/java/bean-annotation.html',
      ),
      doc(
        'Spring Framework: Bean Scopes',
        'https://docs.spring.io/spring-framework/reference/core/beans/factory-scopes.html',
      ),
      doc(
        'Spring Framework: Classpath Scanning and Managed Components',
        'https://docs.spring.io/spring-framework/reference/core/beans/classpath-scanning.html',
      ),
    ],
  },
  {
    skillId: 'sb-boot-startup',
    version: 1,
    versions: 'Spring Boot 4.1 on Java 21 (the startup sequence is the same in Spring Boot 3)',
    summary:
      'What happens between `SpringApplication.run` and a running application: the context is built, auto-configuration fills in defaults that back off when you define your own, runners execute, and events mark each stage.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Spring Boot application starts from a class annotated `@SpringBootApplication` and a `main` method that calls `SpringApplication.run`. The annotation is a shortcut for three others:',
      },
      {
        kind: 'list',
        items: [
          '`@SpringBootConfiguration`: the class is a `@Configuration` and may declare `@Bean` methods.',
          '`@EnableAutoConfiguration`: Spring Boot adds configuration for the libraries it finds on the class path.',
          '`@ComponentScan`: components in the class’s package and its subpackages are registered.',
        ],
      },
      {
        kind: 'paragraph',
        text: '`run` then works through a fixed sequence: it prepares the environment (properties files, environment variables and command-line arguments such as `--server.port=9090`), creates the right kind of context (web or not, depending on the class path), refreshes it so that every singleton is created, publishes `ApplicationStartedEvent`, calls the `CommandLineRunner` and `ApplicationRunner` beans, publishes `ApplicationReadyEvent`, and finally returns the running context.',
      },
      {
        kind: 'code',
        caption: 'A minimal non-web application with runners in a defined order.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;

public class Main {
    public static void main(String[] args) {
        var context = new SpringApplicationBuilder(InventoryApp.class, ImportRunner.class, ReportRunner.class)
            .web(WebApplicationType.NONE)
            .run("--region=eu", "stock.csv");
        System.out.println("run returned, active: " + context.isActive());
        context.close();
    }
}

@SpringBootConfiguration
class InventoryApp {
    @EventListener(ApplicationReadyEvent.class)
    void ready() { System.out.println("ready"); }
}

@Order(2)
class ReportRunner implements CommandLineRunner {
    public void run(String... args) { System.out.println("report: " + args.length + " raw args"); }
}

@Order(1)
class ImportRunner implements ApplicationRunner {
    public void run(ApplicationArguments args) {
        System.out.println("import " + args.getNonOptionArgs() + " for " + args.getOptionValues("region"));
    }
}`,
          'import [stock.csv] for [eu]\nreport: 2 raw args\nready\nrun returned, active: true',
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Runners are part of startup. If one throws, Spring Boot reports a failed start, closes the context and rethrows from `run`. Use runners for work the application cannot live without; optional jobs should catch their own errors or run elsewhere.',
      },
    ],
    concepts: [
      {
        term: 'Runners',
        text: '`CommandLineRunner` receives the raw argument strings; `ApplicationRunner` receives `ApplicationArguments`, already split into options (`--name=value`, values returned as a list) and non-option arguments. Both run once, after every singleton exists, in `@Order` order (lower first).',
      },
      {
        term: 'Auto-configuration',
        text: 'Libraries ship auto-configuration classes (annotated `@AutoConfiguration` and listed in a `META-INF/spring/...AutoConfiguration.imports` file). Spring Boot evaluates them after your own configuration, and each bean in them is guarded by conditions, so the defaults only apply where you have not decided otherwise.',
      },
      {
        term: 'Common conditions',
        text: '`@ConditionalOnClass` applies when a class is on the class path (this is how adding a starter switches features on). `@ConditionalOnMissingBean` backs off when a bean of that type already exists, which is how your own bean replaces a default. `@ConditionalOnProperty(name, havingValue, matchIfMissing)` compares a property as text; `matchIfMissing` only matters when the property is absent.',
      },
      {
        term: 'The conditions report',
        text: 'Starting with `--debug` (or `debug=true`) prints the conditions evaluation report: every auto-configuration with the conditions that matched or failed, and why. It is the quickest answer to “why is this bean missing?” or “why did Boot configure that?”. The Actuator `conditions` endpoint shows the same at run time.',
      },
      {
        term: 'Startup failures',
        text: 'Because singletons are created during `run`, configuration problems surface at startup: a missing bean, an unresolvable `${...}` placeholder, a property that cannot be converted, or a starter that needs settings (a JDBC starter without `spring.datasource.url` and no embedded database). Failure analyzers print an `APPLICATION FAILED TO START` report with a description and a suggested action.',
      },
      {
        term: 'Shutdown',
        text: 'Closing the context (on `context.close()` or through the JVM shutdown hook on SIGTERM) first publishes `ContextClosedEvent` while beans are still usable, then destroys singletons and calls their `@PreDestroy` methods.',
      },
    ],
    syntax: [
      {
        title: 'The usual entry point',
        code: fragment(
          'java',
          `@SpringBootApplication
public class ShopApplication {
    public static void main(String[] args) {
        SpringApplication.run(ShopApplication.class, args);
    }
}`,
        ),
      },
      {
        title: 'A conditional default in a library',
        code: fragment(
          'java',
          `@AutoConfiguration
@ConditionalOnClass(MailClient.class)
class MailAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean                       // yours wins
    @ConditionalOnProperty(name = "mail.enabled", havingValue = "true", matchIfMissing = true)
    MailClient mailClient() { ... }
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Replacing an auto-configured default',
        goal: 'See a library default back off when the application defines its own bean, and a property switch a feature off.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.boot.autoconfigure.condition.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var context = new SpringApplicationBuilder(AlertsApp.class)
            .web(WebApplicationType.NONE)
            .properties("alerts.audit.enabled=false")
            .run();
        System.out.println(context.getBean(Notifier.class).send("disk full"));
        System.out.println(context.containsBean("consoleNotifier"));
        System.out.println(context.containsBean("auditTrail"));
        context.close();
    }
}

// Shipped by a library as an auto-configuration.
@AutoConfiguration
class NotifierAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean
    Notifier consoleNotifier() { return message -> "console: " + message; }

    @Bean
    @ConditionalOnProperty(name = "alerts.audit.enabled", havingValue = "true", matchIfMissing = true)
    AuditTrail auditTrail() { return new AuditTrail(); }
}

@SpringBootConfiguration
@ImportAutoConfiguration(NotifierAutoConfiguration.class)
class AlertsApp {
    @Bean
    Notifier smsNotifier() { return message -> "sms: " + message; }
}

interface Notifier { String send(String message); }
class AuditTrail {}`,
          'sms: disk full\nfalse\nfalse',
        ),
        steps: [
          'The application’s configuration is processed first, so `smsNotifier` exists before the auto-configuration is evaluated.',
          '`@ConditionalOnMissingBean` finds a `Notifier` and skips `consoleNotifier`; there is exactly one `Notifier` bean.',
          '`matchIfMissing = true` would have created `auditTrail` without the property, but the property is present with a value other than `true`, so it is skipped.',
          'In a real project the library lists the auto-configuration in its imports file; `@ImportAutoConfiguration` stands in for that here.',
        ],
      },
      {
        title: 'Reading a failed startup',
        goal: 'Trigger a startup failure from a missing property and find the root cause.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

public class Main {
    public static void main(String[] args) {
        try {
            new SpringApplicationBuilder(WarehouseApp.class)
                .web(WebApplicationType.NONE)
                .properties("logging.level.root=OFF")
                .run();
            System.out.println("started");
        } catch (Exception e) {
            Throwable root = e;
            while (root.getCause() != null) root = root.getCause();
            System.out.println("startup failed: " + root.getMessage());
        }
    }
}

@SpringBootConfiguration
class WarehouseApp {
    @Bean
    WarehouseClient warehouseClient(Environment env) {
        return new WarehouseClient(env.getRequiredProperty("warehouse.url"));
    }
}

record WarehouseClient(String baseUrl) {}`,
          "startup failed: Required key 'warehouse.url' not found",
        ),
        steps: [
          'Creating the `warehouseClient` singleton is part of `run`, so the missing property is detected at startup.',
          'Spring wraps the original error in bean creation exceptions; the innermost cause names the missing key.',
          '`run` closes the context and rethrows, so `started` is never printed.',
          'In a real application the same failure appears in the log as an `APPLICATION FAILED TO START` report.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Doing optional work in a runner without handling errors',
        text: 'An exception in a `CommandLineRunner` stops the whole application. Demo data imports, cache warm-ups and similar optional tasks should catch and log their own failures, or move to a scheduled job or an `ApplicationReadyEvent` listener that handles errors.',
      },
      {
        title: 'Expecting `havingValue` to understand booleans',
        text: '`havingValue = "true"` is a text comparison, so `yes` or `on` does not match. And `matchIfMissing = true` applies only when the property is absent: an explicit `false` still disables the bean.',
      },
      {
        title: 'Fighting auto-configuration instead of replacing it',
        text: 'To change a default (an `ObjectMapper`, a `RestClient.Builder`, a `DataSource`), define your own bean of that type or set the documented properties. Excluding auto-configurations or component-scanning their packages bypasses their ordering and conditions and causes subtle bugs.',
      },
      {
        title: 'Misreading “Failed to configure a DataSource”',
        text: 'This report is about configuration, not a failed connection: a JDBC or JPA starter is on the class path but there is no `spring.datasource.url` and no embedded database. Set the properties for the environment, add the driver, or remove the starter.',
      },
    ],
    api: [
      {
        name: 'SpringApplication.run',
        signature: 'SpringApplication.run(Class<?> source, String... args)',
        summary: 'Starts the application and returns the running `ConfigurableApplicationContext`.',
      },
      {
        name: 'SpringApplicationBuilder',
        signature: 'new SpringApplicationBuilder(sources).web(...).properties(...).run(args)',
        summary: 'Fluent configuration of the application before it runs.',
      },
      {
        name: 'CommandLineRunner / ApplicationRunner',
        signature: 'void run(String... args), void run(ApplicationArguments args)',
        summary: 'Code that runs once after startup, ordered by `@Order`.',
      },
      {
        name: '@ConditionalOnMissingBean / OnClass / OnProperty',
        signature:
          '@ConditionalOnProperty(name = "x", havingValue = "true", matchIfMissing = true)',
        summary: 'Conditions that decide whether an auto-configured bean is registered.',
      },
      {
        name: 'ApplicationStartedEvent / ApplicationReadyEvent',
        signature: '@EventListener(ApplicationReadyEvent.class)',
        summary: 'Published before and after the runners; ready means the application can serve.',
      },
    ],
    patterns: [
      {
        title: 'Feature switches with sensible defaults',
        text: 'Libraries and shared modules expose features as conditional beans: on by default with `matchIfMissing = true`, off with a single property, and replaceable by defining your own bean. Applications stay small because they only declare what differs.',
      },
      {
        title: 'Fail fast at startup',
        text: 'Validate configuration while the context starts (required properties, `@ConfigurationProperties` with validation, essential runners) so a bad deployment fails its health checks immediately instead of failing on the first real request.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: SpringApplication',
        'https://docs.spring.io/spring-boot/reference/features/spring-application.html',
      ),
      doc(
        'Spring Boot: Using the @SpringBootApplication Annotation',
        'https://docs.spring.io/spring-boot/reference/using/using-the-springbootapplication-annotation.html',
      ),
      doc(
        'Spring Boot: Auto-configuration',
        'https://docs.spring.io/spring-boot/reference/using/auto-configuration.html',
      ),
      doc(
        'Spring Boot: Creating Your Own Auto-configuration',
        'https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html',
      ),
    ],
  },
  {
    skillId: 'sb-dependency-injection',
    version: 1,
    versions: 'Spring Framework 7 / Spring Boot 4.1 on Java 21 (the same since Spring 4.3)',
    summary:
      'How Spring hands each bean the collaborators it needs: through the constructor, resolved by type, with `@Primary`, `@Qualifier`, collections and optional lookups to settle the cases where one type is not enough.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Dependency injection means a class declares what it needs and someone else supplies it. In Spring that someone is the application context: when it creates a bean, it looks at the constructor, finds a bean for each parameter, and passes them in. A class with a single constructor needs no annotation at all; `@Autowired` is only required to pick one of several constructors.',
      },
      {
        kind: 'code',
        caption:
          'Three plain classes wired by their constructors. The order of registration does not matter.',
        code: java(
          `import org.springframework.context.annotation.AnnotationConfigApplicationContext;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(
            CheckoutService.class, TaxCalculator.class, PriceList.class);
        System.out.println(context.getBean(CheckoutService.class).total("tea", 3));
        context.close();
    }
}

class PriceList {
    int priceOf(String item) { return item.equals("tea") ? 4 : 10; }
}

class TaxCalculator {
    int withTax(int net) { return net + net / 10; }
}

class CheckoutService {
    private final PriceList prices;
    private final TaxCalculator tax;

    CheckoutService(PriceList prices, TaxCalculator tax) {
        this.prices = prices;
        this.tax = tax;
    }

    int total(String item, int quantity) {
        return tax.withTax(prices.priceOf(item) * quantity);
    }
}`,
          '13',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Spring creates `PriceList` and `TaxCalculator` first because `CheckoutService` needs them. The fields are `final`, so the service can never exist half-wired, and a unit test can call the same constructor with fakes and no Spring at all.',
      },
      {
        kind: 'paragraph',
        text: 'Resolution is by type. For each injection point Spring collects the beans assignable to the parameter type, and then:',
      },
      {
        kind: 'list',
        items: [
          'exactly one candidate: it is injected;',
          'none: startup fails with `UnsatisfiedDependencyException` caused by `NoSuchBeanDefinitionException`;',
          'several: a `@Qualifier` on the parameter decides, else the one marked `@Primary`, else a bean whose name equals the parameter name; if nothing decides, startup fails with `NoUniqueBeanDefinitionException`.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Only objects the container creates are injected. `new CheckoutService(...)` in your own code is an ordinary object: Spring never sees it, and with field injection its `@Autowired` fields would simply stay `null`.',
      },
    ],
    concepts: [
      {
        term: 'Constructor injection',
        text: 'The recommended style: dependencies are constructor parameters stored in `final` fields. They are explicit, mandatory and immutable, and tests need no reflection. Field injection (`@Autowired` on a field) works, but hides the dependencies and allows objects in an incomplete state.',
      },
      {
        term: '@Primary and @Qualifier',
        text: '`@Primary` marks the default bean of a type for injection points that do not say which one they want. `@Qualifier("beanName")` on a parameter names the bean explicitly and wins over `@Primary`. Use `@Primary` for “the usual one” and qualifiers for the exceptions.',
      },
      {
        term: 'Collections of beans',
        text: 'A `List<T>` parameter receives every bean of type `T`, sorted by `@Order` (lower first), so several implementations are not ambiguous there. A `Map<String, T>` maps bean names to beans. This is the standard way to build a chain of handlers, validators or strategies.',
      },
      {
        term: 'Optional dependencies',
        text: 'An `Optional<T>` parameter receives `Optional.empty()` when no bean exists. An `ObjectProvider<T>` defers the lookup: `getIfAvailable(fallback)`, `getIfUnique()`, `stream()` and `getObject()` decide at call time.',
      },
      {
        term: 'Scopes meet injection',
        text: 'Injection happens once, when the receiving bean is created. A prototype bean injected into a singleton is therefore created once for that singleton and then reused. To get a fresh prototype per use, inject `ObjectProvider<T>` and call `getObject()` each time.',
      },
      {
        term: 'Circular dependencies',
        text: 'If A needs B and B needs A through their constructors, neither can be created first and startup fails with `BeanCurrentlyInCreationException`. Spring Boot also rejects cycles through fields and setters by default. A cycle is a design signal: move the shared logic into a third bean that both depend on.',
      },
    ],
    syntax: [
      {
        title: 'Injection points',
        code: fragment(
          'java',
          `class ReportService {
    ReportService(
        Clock clock,                                   // exactly one bean expected
        @Qualifier("archiveStorage") Storage storage,  // a named bean
        List<ReportFormatter> formatters,              // all beans of the type, by @Order
        Optional<AuditLog> audit,                      // empty when there is none
        ObjectProvider<PdfRenderer> renderers) { ... } // look up later, maybe many times
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Choosing among several implementations',
        goal: 'Register three implementations of one interface and inject them as a default, by name and as a list.',
        code: java(
          `import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.*;
import org.springframework.core.annotation.Order;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(
            StandardShipping.class, ExpressShipping.class, DroneShipping.class,
            QuoteService.class, RushOrderService.class, ShippingMenu.class);
        System.out.println(context.getBean(QuoteService.class).quote());
        System.out.println(context.getBean(RushOrderService.class).quote());
        System.out.println(context.getBean(ShippingMenu.class).options());
        context.close();
    }
}

interface ShippingOption { String name(); }

@Primary
@Order(1)
class StandardShipping implements ShippingOption { public String name() { return "standard"; } }

@Order(2)
class ExpressShipping implements ShippingOption { public String name() { return "express"; } }

@Order(3)
class DroneShipping implements ShippingOption { public String name() { return "drone"; } }

class QuoteService {
    private final ShippingOption shipping;
    QuoteService(ShippingOption shipping) { this.shipping = shipping; }
    String quote() { return "quote via " + shipping.name(); }
}

class RushOrderService {
    private final ShippingOption shipping;
    RushOrderService(@Qualifier("expressShipping") ShippingOption shipping) { this.shipping = shipping; }
    String quote() { return "rush via " + shipping.name(); }
}

class ShippingMenu {
    private final List<ShippingOption> all;
    ShippingMenu(List<ShippingOption> all) { this.all = all; }
    String options() { return all.stream().map(ShippingOption::name).toList().toString(); }
}`,
          'quote via standard\nrush via express\n[standard, express, drone]',
        ),
        steps: [
          'Three beans implement `ShippingOption`, so a plain `ShippingOption` parameter has three candidates.',
          '`QuoteService` does not say which one it wants, so the `@Primary` bean is injected.',
          '`RushOrderService` names `expressShipping` (the class name with a lowercase first letter), and the qualifier overrides `@Primary`.',
          '`ShippingMenu` asks for a `List`, which is never ambiguous: it receives all three, sorted by `@Order`.',
        ],
      },
      {
        title: 'Dependencies that may be missing',
        goal: 'Let a service start whether or not optional beans exist.',
        code: java(
          `import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.*;
import java.util.Optional;

public class Main {
    public static void main(String[] args) {
        var full = new AnnotationConfigApplicationContext(Greeter.class, SignatureConfig.class);
        System.out.println(full.getBean(Greeter.class).greet("Maya"));
        var minimal = new AnnotationConfigApplicationContext(Greeter.class);
        System.out.println(minimal.getBean(Greeter.class).greet("Maya"));
    }
}

interface Translator { String translate(String text); }

record Signature(String text) {}

@Configuration
class SignatureConfig {
    @Bean
    Signature signature() { return new Signature("-- the support team"); }
}

class Greeter {
    private final Optional<Translator> translator;
    private final ObjectProvider<Signature> signature;

    Greeter(Optional<Translator> translator, ObjectProvider<Signature> signature) {
        this.translator = translator;
        this.signature = signature;
    }

    String greet(String name) {
        String text = "Hello, " + name;
        String translated = translator.map(t -> t.translate(text)).orElse(text);
        return translated + " " + signature.getIfAvailable(() -> new Signature("(unsigned)")).text();
    }
}`,
          'Hello, Maya -- the support team\nHello, Maya (unsigned)',
        ),
        steps: [
          'No `Translator` bean exists in either context, so `Optional.empty()` is injected and the text stays untranslated. A plain `Translator` parameter would fail startup.',
          'The first context registers a `Signature`, and `getIfAvailable` returns it.',
          'The second context has none, so the fallback supplier runs. The decision is made at call time, not at startup.',
        ],
      },
      {
        title: 'A fresh prototype on every use',
        goal: 'See why an injected prototype is shared by one singleton, and how `ObjectProvider` fixes it.',
        code: java(
          `import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(Till.class, Receipt.class);
        Till till = context.getBean(Till.class);
        System.out.println(till.withInjected("bread"));
        System.out.println(till.withInjected("milk"));
        System.out.println(till.withProvider("bread"));
        System.out.println(till.withProvider("milk"));
        context.close();
    }
}

@Scope("prototype")
class Receipt {
    private final StringBuilder lines = new StringBuilder();
    Receipt add(String line) { lines.append(line).append(';'); return this; }
    String text() { return lines.toString(); }
}

class Till {
    private final Receipt injected;
    private final ObjectProvider<Receipt> receipts;

    Till(Receipt injected, ObjectProvider<Receipt> receipts) {
        this.injected = injected;
        this.receipts = receipts;
    }

    String withInjected(String item) { return injected.add(item).text(); }
    String withProvider(String item) { return receipts.getObject().add(item).text(); }
}`,
          'bread;\nbread;milk;\nbread;\nmilk;',
        ),
        steps: [
          '`Till` is a singleton, created once, and its constructor received one `Receipt`. Both `withInjected` calls write to that same object.',
          '`getObject()` asks the context again on every call, and a prototype is created per request, so each receipt starts empty.',
        ],
      },
      {
        title: 'Reading injection failures',
        goal: 'Start two broken applications and identify the root cause of each failure.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;

public class Main {
    public static void main(String[] args) {
        start(AlarmApp.class, AlarmService.class, SmsChannel.class, EmailChannel.class);
        start(AccountingApp.class, Billing.class, Ledger.class);
    }

    static void start(Class<?>... sources) {
        try {
            new SpringApplicationBuilder(sources)
                .web(WebApplicationType.NONE)
                .properties("logging.level.root=OFF")
                .run()
                .close();
            System.out.println("started");
        } catch (Exception e) {
            Throwable root = e;
            while (root.getCause() != null) root = root.getCause();
            System.out.println(root.getClass().getSimpleName());
        }
    }
}

@SpringBootConfiguration
class AlarmApp {}

interface AlertChannel { void send(String text); }
class SmsChannel implements AlertChannel { public void send(String text) {} }
class EmailChannel implements AlertChannel { public void send(String text) {} }

class AlarmService {
    AlarmService(AlertChannel channel) {}
}

@SpringBootConfiguration
class AccountingApp {}

class Billing {
    Billing(Ledger ledger) {}
}

class Ledger {
    Ledger(Billing billing) {}
}`,
          'NoUniqueBeanDefinitionException\nBeanCurrentlyInCreationException',
        ),
        steps: [
          '`AlarmService` asks for one `AlertChannel` and two exist, neither primary nor matching the parameter name `channel`: the injection is ambiguous.',
          '`Billing` and `Ledger` need each other through their constructors, so whichever Spring starts with is still in creation when the other asks for it.',
          'Both failures happen during `run`, wrapped in `UnsatisfiedDependencyException`; the innermost cause names the real problem. A real application prints it in the `APPLICATION FAILED TO START` report.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Creating a bean with new',
        text: 'Calling `new` inside a controller or service builds an object outside the container: no injection, no transactions, no proxies. Ask for the collaborator in the constructor instead and let Spring create it.',
        wrong: fragment(
          'java',
          `class OrderController {
    private final OrderService orders = new OrderService(); // its dependencies stay null
}`,
        ),
        right: fragment(
          'java',
          `class OrderController {
    private final OrderService orders;
    OrderController(OrderService orders) { this.orders = orders; }
}`,
        ),
      },
      {
        title: 'Adding @Primary to silence every ambiguity',
        text: 'Marking whichever bean happens to fail as `@Primary` makes the choice invisible at the injection points. Keep `@Primary` for a true default and use `@Qualifier` (or a `List`) where a class really needs a specific implementation.',
      },
      {
        title: 'Expecting a new prototype per method call',
        text: 'Prototype scope means a new instance per injection or lookup. A singleton that received a prototype in its constructor keeps that one instance. Use `ObjectProvider.getObject()` when every unit of work needs its own object.',
      },
      {
        title: 'Breaking a cycle with @Lazy',
        text: '`@Lazy` on one constructor parameter injects a proxy and makes the cycle start, but the two classes stay tangled. Prefer extracting the part both need into a separate bean, or publishing an event instead of calling back.',
      },
      {
        title: 'Relying on parameter names',
        text: 'Spring falls back to matching a parameter name against bean names, which works until someone renames a variable. When the choice matters, state it with `@Qualifier`.',
      },
    ],
    api: [
      {
        name: '@Autowired',
        signature: '@Autowired on a constructor, field or setter',
        summary: 'Marks an injection point; optional on the only constructor of a class.',
      },
      {
        name: '@Primary',
        signature: '@Primary on a class or @Bean method',
        summary: 'The default bean when several of one type match a single injection point.',
      },
      {
        name: '@Qualifier',
        signature: '@Qualifier("beanName") on a parameter',
        summary: 'Selects a bean by name (or by a custom qualifier annotation); beats `@Primary`.',
      },
      {
        name: 'ObjectProvider<T>',
        signature: 'getObject(), getIfAvailable(Supplier), getIfUnique(), stream()',
        summary: 'Lazy, optional or repeated lookups of a dependency.',
      },
      {
        name: '@Order',
        signature: '@Order(int) on a class or @Bean method',
        summary: 'Sorts beans when they are injected as a `List` (lower values first).',
      },
      {
        name: '@Lazy',
        signature: '@Lazy on a parameter',
        summary: 'Injects a proxy that resolves the real bean on first use.',
      },
    ],
    patterns: [
      {
        title: 'Program to interfaces, wire implementations in one place',
        text: 'Services depend on small interfaces (`PaymentClient`, `Clock`, `Storage`). Configuration decides which implementation exists, per environment or by property, and tests pass fakes through the constructor.',
      },
      {
        title: 'Strategy registries from collections',
        text: 'A `Map<String, ExportFormat>` or an ordered `List<PricingRule>` lets new behavior be added by declaring one more bean, without changing the class that uses them.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: Dependency Injection',
        'https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html',
      ),
      doc(
        'Spring Framework: Fine-tuning Autowiring with @Primary or @Fallback',
        'https://docs.spring.io/spring-framework/reference/core/beans/annotation-config/autowired-primary.html',
      ),
      doc(
        'Spring Framework: Fine-tuning Autowiring with Qualifiers',
        'https://docs.spring.io/spring-framework/reference/core/beans/annotation-config/autowired-qualifiers.html',
      ),
      doc(
        'Spring Boot: Spring Beans and Dependency Injection',
        'https://docs.spring.io/spring-boot/reference/using/spring-beans-and-dependency-injection.html',
      ),
    ],
  },
  {
    skillId: 'sb-rest-controllers',
    version: 1,
    versions: 'Spring Framework 7 / Spring Boot 4.1 on Java 21 (Spring MVC)',
    summary:
      'How Spring MVC routes an HTTP request to a controller method and binds the path, the query string, headers and the JSON body to its parameters.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A REST controller is a bean whose methods handle HTTP requests. `@RestController` combines `@Controller` with `@ResponseBody`: whatever a method returns is written to the response body, as JSON for objects and as plain text for a `String`. Mappings say which requests a method handles: `@GetMapping`, `@PostMapping`, `@PutMapping`, `@PatchMapping` and `@DeleteMapping` are shortcuts for `@RequestMapping` with a method. A class-level `@RequestMapping` adds a common path prefix.',
      },
      {
        kind: 'code',
        caption:
          'A controller driven through MockMvc, which runs the real Spring MVC machinery without a server.',
        code: java(
          `import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.util.List;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new RecipeController()).build();
        show(mvc.perform(get("/api/recipes/12")));
        show(mvc.perform(get("/api/recipes").param("maxMinutes", "20")));
        show(mvc.perform(get("/api/recipes")));
        show(mvc.perform(post("/api/recipes")
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\\"name\\":\\"Soup\\",\\"minutes\\":25}")));
    }

    static void show(ResultActions result) throws Exception {
        var response = result.andReturn().getResponse();
        System.out.println(response.getStatus() + " " + response.getContentAsString());
    }
}

record Recipe(long id, String name, int minutes) {}
record NewRecipe(String name, int minutes) {}

@RestController
@RequestMapping("/api/recipes")
class RecipeController {
    @GetMapping("/{id}")
    Recipe one(@PathVariable long id) {
        return new Recipe(id, "Recipe " + id, 30);
    }

    @GetMapping
    List<String> search(@RequestParam(defaultValue = "60") int maxMinutes) {
        return List.of("ready in " + maxMinutes + " min");
    }

    @PostMapping
    Recipe create(@RequestBody NewRecipe body) {
        return new Recipe(99, body.name(), body.minutes());
    }
}`,
          '200 {"id":12,"name":"Recipe 12","minutes":30}\n200 ["ready in 20 min"]\n200 ["ready in 60 min"]\n200 {"id":99,"name":"Soup","minutes":25}',
        ),
      },
      {
        kind: 'list',
        items: [
          '`@PathVariable` binds a `{name}` segment of the path; the parameter name must match the variable, or be given explicitly as `@PathVariable("id")`.',
          '`@RequestParam` reads the query string (and form fields). It is required by default; `defaultValue` or `required = false` make it optional.',
          '`@RequestBody` reads the body with an HTTP message converter, Jackson for JSON. Unknown JSON properties are ignored by Spring Boot’s default configuration.',
          '`@RequestHeader` and `@CookieValue` bind headers and cookies with the same `required` and `defaultValue` options.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Every value from the URL arrives as text. Spring converts it to the parameter type (`long`, `LocalDate`, an enum) and rejects the request with 400 Bad Request when it cannot, before your method runs.',
      },
    ],
    concepts: [
      {
        term: '@RestController versus @Controller',
        text: 'With plain `@Controller`, a returned `String` is a view name for a template engine, and other return values become model attributes. REST APIs want the value itself in the body, which is what `@ResponseBody` (built into `@RestController`) does.',
      },
      {
        term: 'Combining class and method mappings',
        text: 'The effective path is the class-level path followed by the method-level path. A method mapping without a path handles the class path itself, so `GET /api/recipes` and `POST /api/recipes` can be two methods distinguished by the HTTP method.',
      },
      {
        term: 'Choosing between matching mappings',
        text: 'When several patterns match a request, Spring picks the most specific: literal segments beat `{variables}`, which beat wildcards, and a mapping with extra conditions (`params`, `headers`, `consumes`) beats one without. Declaration order never matters. Two mappings that are equally specific for a request make that request fail as ambiguous.',
      },
      {
        term: 'Duplicate mappings fail at startup',
        text: 'Spring registers every mapping when the context starts. The same method and path declared twice, even in two different controllers, stops startup with an “Ambiguous mapping” error instead of picking one at random.',
      },
      {
        term: 'Type conversion',
        text: 'Numbers, booleans, `UUID` and enums convert out of the box (enums by their exact constant name). Dates need a format: `@DateTimeFormat(iso = DateTimeFormat.ISO.DATE)` accepts `yyyy-MM-dd`. A `List<String>` parameter accepts repeated parameters and comma-separated values.',
      },
    ],
    syntax: [
      {
        title: 'Parameter binding at a glance',
        code: fragment(
          'java',
          `@GetMapping("/stores/{storeId}/products")
List<Product> products(
    @PathVariable long storeId,                                // /stores/7/products
    @RequestParam(required = false) String brand,              // ?brand=acme, or null
    @RequestParam(defaultValue = "20") int size,               // ?size=50, or 20
    @RequestHeader(name = "Accept-Language", defaultValue = "en") String language)
{ ... }

@PostMapping(path = "/stores/{storeId}/products", consumes = "application/json")
Product add(@PathVariable long storeId, @RequestBody NewProduct body) { ... }`,
        ),
      },
    ],
    examples: [
      {
        title: 'Which method handles the request?',
        goal: 'Predict routing between a literal path, a path variable, a `params` condition and a header.',
        code: java(
          `import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new TicketController()).build();
        System.out.println(body(mvc, get("/tickets/open")));
        System.out.println(body(mvc, get("/tickets/T-7")));
        System.out.println(body(mvc, get("/tickets").param("export", "csv")));
        System.out.println(body(mvc, get("/tickets").header("X-Team", "ops")));
        System.out.println(body(mvc, get("/tickets")));
    }

    static String body(MockMvc mvc, org.springframework.test.web.servlet.RequestBuilder request) throws Exception {
        return mvc.perform(request).andReturn().getResponse().getContentAsString();
    }
}

@RestController
@RequestMapping("/tickets")
class TicketController {
    @GetMapping("/{code}")
    String byCode(@PathVariable String code) { return "ticket " + code; }

    @GetMapping("/open")
    String open() { return "all open tickets"; }

    @GetMapping(params = "export")
    String export(@RequestParam String export) { return "export as " + export; }

    @GetMapping
    String list(@RequestHeader(name = "X-Team", defaultValue = "everyone") String team) {
        return "tickets for " + team;
    }
}`,
          'all open tickets\nticket T-7\nexport as csv\ntickets for ops\ntickets for everyone',
        ),
        steps: [
          '`/tickets/open` matches both `/{code}` and `/open`; the literal pattern is more specific and wins, although it is declared second.',
          'Any other single segment, such as `T-7`, only matches the variable pattern.',
          'Both `export` and `list` map `GET /tickets`, but `export` has a `params` condition, so it is chosen when the parameter is present.',
          'The header is bound by name; without it, the default value is used.',
        ],
      },
      {
        title: 'Conversion failures are client errors',
        goal: 'Bind a date and a number, and see what happens when the input cannot be converted or is missing.',
        code: java(
          `import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.time.LocalDate;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ForecastController())
            .setControllerAdvice(new ApiErrors())
            .build();
        var ok = mvc.perform(get("/forecast/2026-07-04").param("hours", "6")).andReturn().getResponse();
        System.out.println(ok.getStatus() + " " + ok.getContentAsString());
        for (String url : new String[] {"/forecast/2026-07-04", "/forecast/tomorrow?hours=6", "/forecast/2026-07-04?hours=six"}) {
            System.out.println(url + " -> " + mvc.perform(get(url)).andReturn().getResponse().getStatus());
        }
    }
}

@RestController
class ForecastController {
    @GetMapping("/forecast/{day}")
    String forecast(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day,
                    @RequestParam int hours) {
        return hours + " hours on " + day.getDayOfWeek();
    }
}

// Writes Spring MVC's own errors as standard problem responses.
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {}`,
          '200 6 hours on SATURDAY\n/forecast/2026-07-04 -> 400\n/forecast/tomorrow?hours=6 -> 400\n/forecast/2026-07-04?hours=six -> 400',
        ),
        steps: [
          'The ISO date becomes a `LocalDate` and `"6"` an `int` before `forecast` runs.',
          'A missing required parameter, an unparsable date and a non-numeric number are all rejected with 400: the client sent something invalid.',
          'None of them is a 404 (the path matched) or a 500 (nothing broke on the server). The method body never runs for them.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using @Controller for a JSON API',
        text: 'A `@Controller` method returning `"ok"` asks Spring to render a view named `ok`. Without a template, the request fails (often with a confusing circular view path error). Use `@RestController`, or add `@ResponseBody`.',
      },
      {
        title: 'Forgetting @RequestBody',
        text: 'Without `@RequestBody`, a record parameter is bound from query parameters, not from the JSON body, so its fields are `null` or zero. Annotate the parameter that should receive the body.',
        wrong: fragment('java', '@PostMapping("/notes") Note add(NewNote note) { ... }'),
        right: fragment(
          'java',
          '@PostMapping("/notes") Note add(@RequestBody NewNote note) { ... }',
        ),
      },
      {
        title: 'Treating every parameter as optional',
        text: '`@RequestParam`, `@RequestHeader` and `@PathVariable` are required by default, and a missing one means 400. Mark truly optional values with `required = false` (and use a reference type that can be `null`) or give a `defaultValue`.',
      },
      {
        title: 'Two equally specific patterns',
        text: '`/users/{id}` and `/users/{name}` are the same pattern to Spring: variable names and Java types do not distinguish them. Use different literal segments (`/users/by-name/{name}`) or a query parameter.',
      },
      {
        title: 'Expecting relaxed enum conversion',
        text: 'Enum conversion uses the exact constant name, so `?status=open` does not bind to `OPEN` and the request fails with 400. Document the accepted values or register a custom `Converter`.',
      },
    ],
    api: [
      {
        name: '@RestController',
        signature: '@RestController class OrderController',
        summary: '`@Controller` plus `@ResponseBody`: return values become the response body.',
      },
      {
        name: '@RequestMapping and shortcuts',
        signature: '@GetMapping("/{id}"), @PostMapping(consumes = "application/json")',
        summary:
          'Map a path, HTTP method and optional conditions (`params`, `headers`, `consumes`, `produces`).',
      },
      {
        name: '@PathVariable',
        signature: '@PathVariable long id, @PathVariable("id") long orderId',
        summary: 'Binds a URI template variable, converted to the parameter type.',
      },
      {
        name: '@RequestParam',
        signature: '@RequestParam(name, required, defaultValue)',
        summary: 'Binds a query or form parameter; `List` parameters collect repeated values.',
      },
      {
        name: '@RequestBody',
        signature: '@RequestBody NewOrder body',
        summary: 'Reads the request body with a message converter (JSON through Jackson).',
      },
      {
        name: '@RequestHeader / @CookieValue',
        signature: '@RequestHeader("X-Request-Id") String id',
        summary: 'Bind a header or cookie value; missing required values give 400.',
      },
    ],
    patterns: [
      {
        title: 'Resource-oriented URLs',
        text: 'Collections are plural nouns (`/api/orders`), single resources add an id (`/api/orders/{id}`), and sub-resources nest (`/api/orders/{id}/lines`). Filters, sorting and paging are query parameters. The HTTP method carries the verb, so paths do not.',
      },
      {
        title: 'Thin controllers',
        text: 'A controller method binds the input, calls one service method and returns the result. Business rules live in services, where batch jobs and tests can reuse them.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: Annotated Controllers',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller.html',
      ),
      doc(
        'Spring Framework: Mapping Requests',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-requestmapping.html',
      ),
      doc(
        'Spring Framework: Handler Method Arguments',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/arguments.html',
      ),
      doc(
        'Spring Boot: Servlet Web Applications',
        'https://docs.spring.io/spring-boot/reference/web/servlet.html',
      ),
    ],
  },
  {
    skillId: 'sb-http-behavior',
    version: 1,
    versions: 'Spring Framework 7 / Spring Boot 4.1 on Java 21 (Spring MVC)',
    summary:
      'Answering requests the way HTTP clients, caches and proxies expect: the right method semantics, status codes and headers, content negotiation, conditional requests and response contracts that can evolve.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'An API is consumed by more than your own front end: HTTP libraries retry idempotent requests, caches store safe ones, load balancers count 5xx responses and monitoring alerts on them. Using methods and status codes for what they mean makes all of that work for free.',
      },
      {
        kind: 'list',
        items: [
          '`GET`, `HEAD` and `OPTIONS` are safe: they must not change state, so they can be cached, prefetched and retried.',
          '`PUT` (replace the whole resource) and `DELETE` are idempotent: sending them twice leaves the same state as sending them once.',
          '`POST` (create, or trigger a process) is neither, so a blind retry can create a duplicate. `PATCH` applies a partial change.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'In Spring MVC, a method that returns a plain object answers 200 OK. To choose the status and headers, return a `ResponseEntity`, or put `@ResponseStatus` on the method for a fixed success status.',
      },
      {
        kind: 'code',
        caption: 'Create, read and delete with the statuses clients expect.',
        code: java(
          `import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new RoomController()).build();
        var created = mvc.perform(post("/api/rooms").contentType(MediaType.APPLICATION_JSON)
            .content("{\\"name\\":\\"Atlas\\",\\"seats\\":8}")).andReturn().getResponse();
        System.out.println(created.getStatus() + " " + created.getHeader("Location"));
        show(mvc.perform(get("/api/rooms/1")));
        show(mvc.perform(get("/api/rooms/5")));
        show(mvc.perform(delete("/api/rooms/1")));
        show(mvc.perform(delete("/api/rooms/1")));
    }

    static void show(ResultActions result) throws Exception {
        var response = result.andReturn().getResponse();
        String body = response.getContentAsString();
        System.out.println(body.isEmpty() ? "" + response.getStatus() : response.getStatus() + " " + body);
    }
}

record Room(long id, String name, int seats) {}
record NewRoom(String name, int seats) {}

@RestController
@RequestMapping("/api/rooms")
class RoomController {
    private final Map<Long, Room> rooms = new HashMap<>();
    private long nextId = 1;

    @PostMapping
    ResponseEntity<Room> create(@RequestBody NewRoom body) {
        Room room = new Room(nextId++, body.name(), body.seats());
        rooms.put(room.id(), room);
        var location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}").buildAndExpand(room.id()).toUri();
        return ResponseEntity.created(location).body(room);
    }

    @GetMapping("/{id}")
    ResponseEntity<Room> one(@PathVariable long id) {
        return ResponseEntity.of(Optional.ofNullable(rooms.get(id)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        rooms.remove(id);
    }
}`,
          '201 http://localhost/api/rooms/1\n200 {"id":1,"name":"Atlas","seats":8}\n404\n204\n204',
        ),
      },
      {
        kind: 'paragraph',
        text: '`ResponseEntity.created(uri)` sets 201 and the `Location` header that tells the client where the new resource lives. `ResponseEntity.of(optional)` gives 200 with the value or 404 without a body. The delete answers 204 No Content both times: the resource is gone either way, which is what idempotent means.',
      },
    ],
    concepts: [
      {
        term: 'Status code families',
        text: '2xx: it worked (200 OK, 201 Created, 202 Accepted for work that continues in the background, 204 No Content). 4xx: the client must change something (400 invalid input, 401 not authenticated, 403 not allowed, 404 no such resource, 409 conflict with the current state, 415 and 406 for media types). 5xx: the server failed, and retrying later may help.',
      },
      {
        term: 'null is not “not found”',
        text: 'A handler that returns `null` still completes normally: Spring answers 200 with an empty body. A missing resource has to be signaled: `ResponseEntity.notFound().build()`, `ResponseEntity.of(optional)`, or an exception mapped to 404. An empty search result, on the other hand, is a normal 200 with `[]`.',
      },
      {
        term: 'Message converters and content types',
        text: 'Spring picks an `HttpMessageConverter` for the body. A `String` return value is written as `text/plain` (with ISO-8859-1 as the default charset), objects are written by Jackson as `application/json`. `produces` on a mapping declares and restricts the response type; `consumes` restricts the request type.',
      },
      {
        term: 'Content negotiation errors',
        text: 'If no converter can read the request’s `Content-Type`, Spring answers 415 Unsupported Media Type. If no converter can produce a type the `Accept` header allows, it answers 406 Not Acceptable. A body that is not valid JSON is 400. In all three cases your method never runs.',
      },
      {
        term: 'Conditional requests',
        text: 'An `ETag` is a version tag for a representation. A client that sends it back in `If-None-Match` gets 304 Not Modified, with no body, when nothing changed, which saves bandwidth. `ResponseEntity.ok().eTag(...)` lets Spring compare after the handler ran; `WebRequest.checkNotModified(etag)` lets you stop before building an expensive response.',
      },
    ],
    examples: [
      {
        title: 'Media types in and out',
        goal: 'See which content type each return value gets, and how Spring rejects bodies and `Accept` headers it cannot handle.',
        code: java(
          `import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.util.Map;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new StatusController())
            .setControllerAdvice(new ApiErrors())
            .build();
        System.out.println(mvc.perform(get("/state/text")).andReturn().getResponse().getContentType());
        System.out.println(mvc.perform(get("/state/json")).andReturn().getResponse().getContentType());
        System.out.println(mvc.perform(get("/state/json").accept(MediaType.APPLICATION_XML))
            .andReturn().getResponse().getStatus());
        System.out.println(mvc.perform(post("/state/notes").contentType(MediaType.TEXT_PLAIN).content("hello"))
            .andReturn().getResponse().getStatus());
        System.out.println(mvc.perform(post("/state/notes").contentType(MediaType.APPLICATION_JSON).content("{\\"text\\":"))
            .andReturn().getResponse().getStatus());
    }
}

record Note(String text) {}

@RestController
@RequestMapping("/state")
class StatusController {
    @GetMapping("/text")
    String text() { return "running"; }

    @GetMapping("/json")
    Map<String, String> json() { return Map.of("state", "running"); }

    @PostMapping("/notes")
    String add(@RequestBody Note note) { return "noted"; }
}

@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {}`,
          'text/plain;charset=ISO-8859-1\napplication/json\n406\n415\n400',
        ),
        steps: [
          'The `String` goes through the string converter, the `Map` through Jackson, and each sets its own `Content-Type`.',
          'Only JSON can be produced, so a client that accepts only XML gets 406.',
          'A `text/plain` body cannot be read into a `Note`: 415. The client must send `Content-Type: application/json`.',
          'The truncated JSON cannot be parsed: 400. The advice extends `ResponseEntityExceptionHandler`, which writes these errors as standard problem responses.',
        ],
      },
      {
        title: 'Skipping unchanged responses with ETags',
        goal: 'Answer 304 when the client already has the current version.',
        code: java(
          `import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new PriceListController()).build();
        var first = mvc.perform(get("/prices")).andReturn().getResponse();
        String etag = first.getHeader("ETag");
        System.out.println(first.getStatus() + " " + etag + " " + first.getContentAsString());
        var again = mvc.perform(get("/prices").header("If-None-Match", etag)).andReturn().getResponse();
        System.out.println(again.getStatus() + " [" + again.getContentAsString() + "]");
        var old = mvc.perform(get("/prices").header("If-None-Match", "\\"prices-2\\"")).andReturn().getResponse();
        System.out.println(old.getStatus());
    }
}

@RestController
class PriceListController {
    private final int version = 3;

    @GetMapping("/prices")
    String prices(WebRequest request) {
        if (request.checkNotModified("prices-" + version)) {
            return null; // 304 already prepared; nothing else to do
        }
        return "coffee=3,tea=2";
    }
}`,
          '200 "prices-3" coffee=3,tea=2\n304 []\n200',
        ),
        steps: [
          '`checkNotModified` sets the `ETag` header (quoted, as HTTP requires) and compares it with `If-None-Match`.',
          'On a match it prepares a 304 response and returns `true`; the handler returns early without building the body.',
          'An outdated tag does not match, so the full 200 response is sent with the current tag.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reporting errors with 200',
        text: 'A body such as `{"success": false}` with status 200 hides the failure from HTTP clients, caches, retries and monitoring. Use the status code, and put details in the body.',
      },
      {
        title: 'Using 500 for business conflicts',
        text: 'Booking a seat that was just taken is not a server failure. 500 invites retries and triggers alerts; 409 Conflict tells the client to reload and decide. Reserve 5xx for real server problems.',
      },
      {
        title: 'Confusing 401 and 403',
        text: '401 Unauthorized means the request is not authenticated: send credentials. 403 Forbidden means the caller is known but not allowed; new credentials for the same user will not help.',
      },
      {
        title: 'Building JSON by hand',
        text: 'Returning `"{\\"id\\":1}"` as a `String` sends it as `text/plain`, and escaping is your problem. Return a record or a map and let Jackson write real JSON.',
      },
      {
        title: 'Changing a response contract in place',
        text: 'Adding an optional field is safe, because clients ignore unknown properties. Renaming a field, changing its type or removing it breaks existing clients; introduce a new version and run both for a while.',
      },
    ],
    api: [
      {
        name: 'ResponseEntity',
        signature:
          'ResponseEntity.ok(body), created(uri), accepted(), noContent(), notFound(), status(code)',
        summary: 'Status, headers and body of a response in one return value.',
      },
      {
        name: 'ResponseEntity.of',
        signature: 'ResponseEntity.of(Optional<T>)',
        summary: '200 with the value, or 404 when the optional is empty.',
      },
      {
        name: '@ResponseStatus',
        signature: '@ResponseStatus(HttpStatus.NO_CONTENT)',
        summary: 'A fixed status for a handler method, or for an exception class.',
      },
      {
        name: 'ServletUriComponentsBuilder',
        signature: 'fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri()',
        summary: 'Builds the absolute URI of a new resource for the `Location` header.',
      },
      {
        name: 'produces / consumes',
        signature: '@GetMapping(path = "/export", produces = "text/csv")',
        summary: 'Declare and restrict the media types a mapping writes and reads.',
      },
      {
        name: 'WebRequest.checkNotModified',
        signature: 'boolean checkNotModified(String etag)',
        summary: 'Compares with `If-None-Match` and prepares a 304 when the client is current.',
      },
    ],
    patterns: [
      {
        title: 'Response DTOs as the contract',
        text: 'Return records made for the API rather than entities. Internal fields such as password hashes or audit columns cannot leak, and the database can change without changing what clients see.',
      },
      {
        title: 'Long-running work',
        text: 'Answer 202 Accepted with a `Location` pointing to a status resource, and let the client poll it (or notify it). Holding the request open until the job finishes ties up threads and runs into timeouts.',
      },
      {
        title: 'Safe retries for creation',
        text: 'Clients can send an idempotency key header with a `POST`. The server stores the key with the result and answers a repeated request with the stored result instead of creating a second order.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: ResponseEntity',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/responseentity.html',
      ),
      doc(
        'Spring Framework: Return Values',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/return-types.html',
      ),
      doc(
        'Spring Framework: HTTP Caching',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-caching.html',
      ),
      doc(
        'Spring Framework: Content Types',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-requestmapping.html#mvc-ann-requestmapping-produces',
      ),
    ],
  },
  {
    skillId: 'sb-dtos-validation',
    version: 1,
    versions: 'Spring Boot 4.1 with Jakarta Validation 3.1 (Hibernate Validator 9) on Java 21',
    summary:
      'Request and response DTOs as records, Bean Validation constraints that reject bad input at the edge of the application, and the business checks that belong in services instead.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A DTO (data transfer object) describes exactly what crosses the API boundary. A request DTO lists the fields a client may send; a response DTO lists what the server returns. Java records are a natural fit: immutable, concise, and Jackson binds them through their constructor.',
      },
      {
        kind: 'paragraph',
        text: 'Bean Validation (Jakarta Validation, implemented by Hibernate Validator and added by `spring-boot-starter-validation`) lets you declare rules as annotations on the components. The annotations do nothing on their own; a `Validator` checks them, and it reports every violation, not just the first.',
      },
      {
        kind: 'code',
        caption: 'Validating a record directly with the Jakarta Validation API.',
        code: java(
          `import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            report(validator, new NewEvent("Team lunch", "lunch@example.org", 12));
            report(validator, new NewEvent("   ", "not-an-address", 0));
        }
    }

    static void report(Validator validator, Object candidate) {
        List<String> problems = new ArrayList<>();
        for (var violation : validator.validate(candidate)) {
            problems.add(violation.getPropertyPath() + ": " + violation.getMessage());
        }
        Collections.sort(problems); // validate returns a Set: sort for a stable order
        System.out.println(problems.isEmpty() ? "valid" : String.join("\\n", problems));
    }
}

record NewEvent(
    @NotBlank @Size(max = 40) String title,
    @NotNull @Email String organizerEmail,
    @Min(1) @Max(500) int seats) {}`,
          'valid\norganizerEmail: must be a well-formed email address\nseats: must be greater than or equal to 1\ntitle: must not be blank',
        ),
      },
      {
        kind: 'paragraph',
        text: 'In a controller you rarely call the validator yourself. Annotate the body parameter with `@Valid` (or `@Validated`) and Spring MVC validates it after binding and before calling the method. A failure throws `MethodArgumentNotValidException`, which becomes 400 Bad Request.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Without `@Valid` on the parameter, the constraints on a `@RequestBody` are ignored and invalid data reaches your method. The same applies to nested objects: validation only descends into a field marked `@Valid`.',
      },
    ],
    concepts: [
      {
        term: 'Required: @NotNull, @NotEmpty, @NotBlank',
        text: '`@NotNull` rejects only `null`. `@NotEmpty` also rejects empty strings and collections. `@NotBlank` (strings only) also rejects text made of whitespace. For required text fields `@NotBlank` is usually what you mean.',
      },
      {
        term: 'null passes most constraints',
        text: '`@Size`, `@Email`, `@Pattern`, `@Min` and most others treat `null` as valid, so an optional field can be checked only when present. Combine with `@NotNull` (or `@NotBlank`) when the field is also required. Custom validators follow the same convention.',
      },
      {
        term: 'Cascading with @Valid',
        text: 'Constraints of a nested object are checked only when the field is annotated `@Valid`. For collections, put it on the element type, `List<@Valid Item>`, and the property path includes the index, for example `items[2].quantity`.',
      },
      {
        term: 'Parameters and method validation',
        text: 'Constraints directly on controller parameters, such as `@RequestParam @Max(100) int size`, are checked by Spring MVC’s built-in method validation. A violation raises `HandlerMethodValidationException`, also answered with 400.',
      },
      {
        term: 'DTOs prevent mass assignment',
        text: 'Binding a request straight into a domain object lets a client set any property it has, such as `role` or `verified`. A request DTO without those fields makes them impossible to send; the service sets them deliberately when it builds the domain object.',
      },
      {
        term: 'Format rules versus business rules',
        text: 'Bean Validation is for rules that need only the request itself: required, length, format, range. Rules that need data or state (an email already registered, enough stock, a valid state transition) belong in the service, which every entry point calls, and usually map to 409 or 422.',
      },
    ],
    examples: [
      {
        title: 'Nested objects and lists',
        goal: 'Validate an object graph and read the property paths of the violations.',
        code: java(
          `import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            var shipment = new Shipment("S-100",
                new Address("", "12A45"),
                List.of(new Parcel(500), new Parcel(0)));
            factory.getValidator().validate(shipment).stream()
                .map(v -> v.getPropertyPath() + " " + v.getMessage())
                .sorted()
                .forEach(System.out::println);
        }
    }
}

record Shipment(
    @NotBlank String reference,
    @NotNull @Valid Address destination,
    @NotEmpty List<@Valid Parcel> parcels) {}

record Address(@NotBlank String street, @Pattern(regexp = "[0-9]{5}") String zip) {}

record Parcel(@Positive int weightGrams) {}`,
          'destination.street must not be blank\ndestination.zip must match "[0-9]{5}"\nparcels[1].weightGrams must be greater than 0',
        ),
        steps: [
          '`@Valid` on `destination` makes the validator check the `Address` constraints; without it only `@NotNull` would be checked.',
          '`List<@Valid Parcel>` cascades into each element, and the path shows which one failed.',
          '`@NotEmpty` on the list itself only requires at least one parcel.',
        ],
      },
      {
        title: 'Validation in a controller',
        goal: 'Reject an invalid body and an out-of-range parameter with 400 and readable messages.',
        code: java(
          `import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.util.List;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new MemberController())
            .setControllerAdvice(new ValidationErrors())
            .build();
        for (String json : List.of("{\\"nickname\\":\\"kim\\",\\"email\\":\\"kim@example.org\\"}",
                                   "{\\"nickname\\":\\"k\\",\\"email\\":\\"\\"}")) {
            var response = mvc.perform(post("/members").contentType(MediaType.APPLICATION_JSON).content(json))
                .andReturn().getResponse();
            System.out.println(response.getStatus() + " " + response.getContentAsString());
        }
        var page = mvc.perform(get("/members").param("size", "80")).andReturn().getResponse();
        System.out.println(page.getStatus() + " " + page.getContentAsString());
    }
}

record Membership(@NotBlank @Size(min = 3, max = 16) String nickname, @NotBlank @Email String email) {}

@RestController
@RequestMapping("/members")
class MemberController {
    @PostMapping
    ResponseEntity<String> join(@Valid @RequestBody Membership body) {
        return ResponseEntity.status(HttpStatus.CREATED).body("welcome " + body.nickname());
    }

    @GetMapping
    String page(@RequestParam(defaultValue = "20") @Max(50) int size) {
        return "page of " + size;
    }
}

@RestControllerAdvice
class ValidationErrors {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<List<String>> body(MethodArgumentNotValidException e) {
        return ResponseEntity.badRequest().body(e.getBindingResult().getFieldErrors().stream()
            .map(f -> f.getField() + ": " + f.getDefaultMessage()).sorted().toList());
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<List<String>> parameters(HandlerMethodValidationException e) {
        return ResponseEntity.badRequest().body(e.getAllErrors().stream()
            .map(MessageSourceResolvable::getDefaultMessage).toList());
    }
}`,
          '201 welcome kim\n400 ["email: must not be blank","nickname: size must be between 3 and 16"]\n400 ["must be less than or equal to 50"]',
        ),
        steps: [
          'The valid body passes validation and the method runs, answering 201.',
          'The invalid body never reaches `join`: `@Valid` triggers validation and the advice lists every field error at once.',
          'The empty email violates only `@NotBlank`; `@Email` treats the empty string as valid and leaves “required” to the other constraint.',
          '`@Max(50)` on the parameter is checked by method validation, which raises a different exception with its own handler.',
        ],
      },
      {
        title: 'Cross-field and custom constraints',
        goal: 'Check a rule that compares two fields, and a reusable format rule as a custom annotation.',
        code: java(
          `import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.lang.annotation.*;
import java.time.LocalDate;

public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            var day = LocalDate.of(2026, 8, 10);
            check(validator, new Booking(day, day.plusDays(3), "SUMMER26"));
            check(validator, new Booking(day, day, "summer"));
            check(validator, new Booking(day, day.plusDays(1), null));
        }
    }

    static void check(Validator validator, Booking booking) {
        var problems = validator.validate(booking).stream()
            .map(v -> v.getPropertyPath() + ": " + v.getMessage()).sorted().toList();
        System.out.println(problems.isEmpty() ? "ok" : problems);
    }

    // Public, because Hibernate Validator instantiates it reflectively.
    public static class CouponCodeValidator implements ConstraintValidator<CouponCode, String> {
        @Override
        public boolean isValid(String value, ConstraintValidatorContext context) {
            return value == null || value.matches("[A-Z0-9]{8}");
        }
    }
}

record Booking(@NotNull LocalDate checkIn, @NotNull LocalDate checkOut, @CouponCode String coupon) {
    @AssertTrue(message = "check-out must be after check-in")
    boolean isStayValid() {
        return checkIn == null || checkOut == null || checkOut.isAfter(checkIn);
    }
}

@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = Main.CouponCodeValidator.class)
@interface CouponCode {
    String message() default "must be 8 uppercase letters or digits";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}`,
          'ok\n[coupon: must be 8 uppercase letters or digits, stayValid: check-out must be after check-in]\nok',
        ),
        steps: [
          'A boolean method named like a getter (`isStayValid`) is validated as a property, `stayValid`, so one constraint can compare two fields.',
          'The method leaves `null` dates to `@NotNull` instead of throwing a `NullPointerException`.',
          'The custom rule has two parts: the annotation, which names its checker through `@Constraint`, and the `ConstraintValidator` that does the check. Like the built-in constraints it accepts `null`, so the coupon stays optional.',
          'The validator class is public (nested in `Main` here) because Hibernate Validator creates it by reflection.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting @Valid',
        text: 'Constraint annotations are metadata. Without `@Valid` on the `@RequestBody` parameter, or on a nested field, nothing checks them and invalid data flows into the service.',
        wrong: fragment(
          'java',
          '@PostMapping Customer create(@RequestBody NewCustomer body) { ... }',
        ),
        right: fragment(
          'java',
          '@PostMapping Customer create(@Valid @RequestBody NewCustomer body) { ... }',
        ),
      },
      {
        title: 'Using @Size or @Email for required fields',
        text: '`@Size(min = 1)` and `@Email` accept `null`, so a missing field passes. Add `@NotNull` or `@NotBlank` to express “required”.',
      },
      {
        title: 'Binding requests into entities',
        text: 'An entity used as `@RequestBody` accepts every property it has, including ones the client must never set (`id`, `role`, `balance`). Bind a request DTO and map it to the entity in the service.',
      },
      {
        title: 'Checking business rules with annotations',
        text: 'A custom constraint that queries the database for a duplicate email runs outside the transaction, races with concurrent requests, and is skipped by other entry points. Check it in the service (backed by a unique constraint in the database) and map the failure to 409.',
      },
      {
        title: 'Using primitives for required numbers',
        text: 'An `int` field cannot be `null`: a missing JSON property becomes `0`, and `@NotNull` can never fail. Use `Integer` with `@NotNull` when the client must send the value.',
      },
    ],
    api: [
      {
        name: '@NotNull / @NotEmpty / @NotBlank',
        signature: '@NotBlank String name',
        summary: 'Increasingly strict “required” checks: not null; not empty; not only whitespace.',
      },
      {
        name: '@Size / @Min / @Max / @Positive',
        signature: '@Size(min = 2, max = 30), @Min(1), @Positive',
        summary: 'Length of strings and collections, and numeric ranges.',
      },
      {
        name: '@Email / @Pattern',
        signature: '@Pattern(regexp = "[A-Z]{3}")',
        summary: 'Format checks; the whole value must match the expression.',
      },
      {
        name: '@Valid',
        signature: '@Valid @RequestBody Order order, List<@Valid Line> lines',
        summary: 'Triggers validation of a parameter or cascades into a nested object.',
      },
      {
        name: 'MethodArgumentNotValidException',
        signature: 'e.getBindingResult().getFieldErrors()',
        summary: 'Thrown when a `@Valid` body fails; each `FieldError` has the field and message.',
      },
      {
        name: '@Constraint / ConstraintValidator',
        signature: 'class V implements ConstraintValidator<A, T>',
        summary: 'Define a reusable custom constraint and its check.',
      },
    ],
    patterns: [
      {
        title: 'One request DTO per use case',
        text: '`CreateCustomerRequest` and `UpdateAddressRequest` instead of one shared class: each lists only what that operation accepts, with its own constraints, and changing one cannot loosen the other.',
      },
      {
        title: 'Validate at the edge, enforce in the core',
        text: 'Bean Validation gives fast, field-by-field feedback to clients. The service still enforces invariants that need state, and the database backs them with constraints, so no entry point can bypass them.',
        code: fragment(
          'java',
          `@Transactional
public Customer register(CreateCustomerRequest request) {
    if (customers.existsByEmail(request.email())) {
        throw new EmailAlreadyUsedException(request.email()); // mapped to 409 by the advice
    }
    return customers.save(new Customer(request.email(), request.name()));
}`,
        ),
      },
    ],
    docs: [
      doc(
        'Spring Boot: Validation',
        'https://docs.spring.io/spring-boot/reference/io/validation.html',
      ),
      doc(
        'Spring Framework: Java Bean Validation',
        'https://docs.spring.io/spring-framework/reference/core/validation/beanvalidation.html',
      ),
      doc(
        'Spring Framework: Validation in Spring MVC',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html',
      ),
    ],
  },
  {
    skillId: 'sb-exception-handling',
    version: 1,
    versions: 'Spring Framework 7 / Spring Boot 4.1 on Java 21 (ProblemDetail since Spring 6)',
    summary:
      'Turning exceptions into consistent, safe error responses in one place: domain exceptions, `@RestControllerAdvice` with `@ExceptionHandler`, and the RFC 9457 `ProblemDetail` format.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Services report failures by throwing exceptions that describe the business problem (`LoanNotFoundException`, `LoanLimitReachedException`). They know nothing about HTTP. The web layer translates those exceptions into status codes and bodies, and it does so in one class: a `@RestControllerAdvice` whose `@ExceptionHandler` methods apply to every controller.',
      },
      {
        kind: 'code',
        caption: 'One advice maps two domain exceptions to problem responses.',
        code: java(
          `import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.net.URI;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new LoanController())
            .setControllerAdvice(new LibraryErrors())
            .build();
        for (String url : new String[] {"/loans/1", "/loans/42", "/members/7/loans/new"}) {
            var response = mvc.perform(url.endsWith("new") ? post(url) : get(url)).andReturn().getResponse();
            System.out.println(response.getStatus() + " " + response.getContentType());
            System.out.println(response.getContentAsString());
        }
    }
}

class LoanNotFoundException extends RuntimeException {
    LoanNotFoundException(long id) { super("No loan with id " + id); }
}

class LoanLimitReachedException extends RuntimeException {
    final int limit;
    LoanLimitReachedException(int limit) { super("Members may borrow at most " + limit + " books"); this.limit = limit; }
}

@RestController
class LoanController {
    @GetMapping("/loans/{id}")
    String loan(@PathVariable long id) {
        if (id != 1) throw new LoanNotFoundException(id);
        return "loan 1";
    }

    @PostMapping("/members/{memberId}/loans/new")
    String borrow(@PathVariable long memberId) {
        throw new LoanLimitReachedException(5);
    }
}

@RestControllerAdvice
class LibraryErrors {
    @ExceptionHandler(LoanNotFoundException.class)
    ProblemDetail notFound(LoanNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(LoanLimitReachedException.class)
    ProblemDetail limit(LoanLimitReachedException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
        problem.setType(URI.create("https://library.example/problems/loan-limit"));
        problem.setTitle("Loan limit reached");
        problem.setProperty("limit", e.limit);
        return problem;
    }
}`,
          '200 text/plain;charset=ISO-8859-1\nloan 1\n404 application/problem+json\n{"detail":"No loan with id 42","instance":"/loans/42","status":404,"title":"Not Found"}\n409 application/problem+json\n{"detail":"Members may borrow at most 5 books","instance":"/members/7/loans/new","status":409,"title":"Loan limit reached","type":"https://library.example/problems/loan-limit","limit":5}',
        ),
      },
      {
        kind: 'paragraph',
        text: '`ProblemDetail` is Spring’s model of RFC 9457 “Problem Details for HTTP APIs”: `type` (a URI naming the kind of problem, `about:blank` by default), `title` (defaults to the status reason phrase), `status`, `detail` (this occurrence) and `instance` (Spring fills in the request path). Extra properties are written as additional members. The content type `application/problem+json` tells clients what they are reading.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'An error body is read by whoever sends the request, including attackers. Never return exception messages from libraries, SQL, class names or stack traces. Log the details on the server, and send a generic message (plus a correlation id) for unexpected errors.',
      },
    ],
    concepts: [
      {
        term: 'How a handler is chosen',
        text: 'For a thrown exception Spring first looks at `@ExceptionHandler` methods in the controller that threw it, then at advice classes. Within one class it picks the handler whose declared type is closest in the exception’s class hierarchy (it also checks the cause). If no handler matches, the exception escapes and the client gets a 500.',
      },
      {
        term: 'ResponseStatusException and ErrorResponseException',
        text: '`ResponseStatusException(HttpStatus.GONE, "reason")` is a quick way to fail with a status from anywhere in the web layer. A domain exception can extend `ErrorResponseException` and carry its own status and `ProblemDetail`. Both are understood without a dedicated handler.',
      },
      {
        term: 'ResponseEntityExceptionHandler',
        text: 'Extending this base class in your advice makes Spring MVC’s own exceptions (unreadable body, unsupported media type, validation failures, missing parameters) produce `ProblemDetail` bodies too. Override its protected methods, such as `handleMethodArgumentNotValid` or `handleExceptionInternal`, to customize them in one place.',
      },
      {
        term: 'Spring Boot’s fallback',
        text: 'Exceptions nobody handles reach Spring Boot’s error controller, which answers 500 with a generic JSON body. With `spring.mvc.problemdetails.enabled=true`, Boot registers a `ResponseEntityExceptionHandler` for you so framework errors use the problem format without writing an advice.',
      },
    ],
    syntax: [
      {
        title: 'An advice class',
        code: fragment(
          'java',
          `@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {   // framework errors as ProblemDetail

    @ExceptionHandler(CustomerNotFoundException.class)    // your domain errors
    ProblemDetail notFound(CustomerNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler({QuotaExceededException.class, SlotTakenException.class})
    ResponseEntity<ProblemDetail> conflict(RuntimeException e) { ... }
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Most specific handler wins',
        goal: 'Predict which handler answers when several could, including one declared in the controller.',
        code: java(
          `import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ImportController(), new ExportController())
            .setControllerAdvice(new GlobalErrors())
            .build();
        for (String url : new String[] {"/import/date", "/import/state", "/export"}) {
            var response = mvc.perform(get(url)).andReturn().getResponse();
            System.out.println(response.getStatus() + " " + response.getContentAsString());
        }
    }
}

@RestController
class ImportController {
    @GetMapping("/import/date")
    String date() { throw new java.time.format.DateTimeParseException("bad date", "31.02.", 0); }

    @GetMapping("/import/state")
    String state() { throw new IllegalStateException("import already running"); }
}

@RestController
class ExportController {
    @GetMapping("/export")
    String export() { throw new IllegalStateException("export disabled"); }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<String> local(IllegalStateException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body("export: try later");
    }
}

@RestControllerAdvice
class GlobalErrors {
    @ExceptionHandler(java.time.DateTimeException.class)
    ResponseEntity<String> date(RuntimeException e) {
        return ResponseEntity.badRequest().body("unreadable date");
    }

    @ExceptionHandler(RuntimeException.class)
    ResponseEntity<String> any(RuntimeException e) {
        return ResponseEntity.internalServerError().body("unexpected error");
    }
}`,
          '400 unreadable date\n500 unexpected error\n503 export: try later',
        ),
        steps: [
          '`DateTimeParseException` extends `DateTimeException`, which is closer than `RuntimeException`, so the date handler answers.',
          '`IllegalStateException` matches only the general handler in the advice.',
          '`ExportController` declares its own handler, which is consulted before any advice, so its exception never reaches `GlobalErrors`.',
        ],
      },
      {
        title: 'Exceptions that carry their own problem',
        goal: 'Use `ResponseStatusException` and an `ErrorResponseException` subclass with the standard base handler.',
        code: java(
          `import org.springframework.http.*;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new VoucherController())
            .setControllerAdvice(new ApiErrors())
            .build();
        for (String code : new String[] {"OLD1", "USED9"}) {
            var response = mvc.perform(post("/vouchers/" + code + "/redeem")).andReturn().getResponse();
            System.out.println(response.getStatus() + " " + response.getContentAsString());
        }
    }
}

class VoucherUsedException extends ErrorResponseException {
    VoucherUsedException(String code) {
        super(HttpStatus.CONFLICT);
        getBody().setTitle("Voucher already used");
        getBody().setDetail("Voucher " + code + " was redeemed before");
    }
}

@RestController
class VoucherController {
    @PostMapping("/vouchers/{code}/redeem")
    String redeem(@PathVariable String code) {
        if (code.startsWith("OLD")) throw new ResponseStatusException(HttpStatus.GONE, "Voucher expired");
        throw new VoucherUsedException(code);
    }
}

@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {}`,
          '410 {"detail":"Voucher expired","instance":"/vouchers/OLD1/redeem","status":410,"title":"Gone"}\n409 {"detail":"Voucher USED9 was redeemed before","instance":"/vouchers/USED9/redeem","status":409,"title":"Voucher already used"}',
        ),
        steps: [
          'Both exceptions implement Spring’s `ErrorResponse` interface, which `ResponseEntityExceptionHandler` knows how to write.',
          'The reason of the `ResponseStatusException` becomes `detail`, and the title is the reason phrase of 410.',
          'The subclass sets its own title and detail, so the domain decides how the problem is described, with no extra handler method.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Returning HTTP types from services',
        text: 'A service that returns `ResponseEntity` or throws `ResponseStatusException` cannot be reused by a scheduled job or a message listener, where status codes mean nothing. Throw domain exceptions and translate them in the advice.',
      },
      {
        title: 'Leaking internals in error bodies',
        text: 'Returning `e.getMessage()` of an unexpected exception can expose SQL, table names, file paths or library versions. Only domain exceptions whose messages you wrote are safe to show; for everything else, log the exception and return a generic detail.',
        wrong: fragment(
          'java',
          `@ExceptionHandler(Exception.class)
ProblemDetail any(Exception e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, e.toString());
}`,
        ),
        right: fragment(
          'java',
          `@ExceptionHandler(Exception.class)
ProblemDetail any(Exception e) {
    String id = UUID.randomUUID().toString();
    log.error("Unhandled error {}", id, e);               // full details stay in the log
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(
        HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error");
    problem.setProperty("errorId", id);                   // for support requests
    return problem;
}`,
        ),
      },
      {
        title: 'Catching and swallowing in the controller',
        text: 'A try/catch in each controller method that returns `null` or a default value hides failures and duplicates logic. Let exceptions propagate to the advice; catch only when you can really recover.',
      },
      {
        title: 'Expecting a handler to catch unrelated types',
        text: 'A handler for `OrderException` does not handle an `IOException` thrown in the same method. Wrap low-level exceptions in a domain exception at the boundary where they occur, or add a handler for them.',
      },
      {
        title: 'Logging the same exception in every layer',
        text: 'Logging and rethrowing in the repository, the service and the controller writes one failure three times. Log once, where the exception is finally handled.',
      },
    ],
    api: [
      {
        name: '@RestControllerAdvice',
        signature: '@RestControllerAdvice(basePackages = "...")',
        summary: 'Applies its `@ExceptionHandler` methods to all (or selected) controllers.',
      },
      {
        name: '@ExceptionHandler',
        signature: '@ExceptionHandler({A.class, B.class})',
        summary: 'Handles the listed exception types and their subclasses.',
      },
      {
        name: 'ProblemDetail',
        signature: 'forStatusAndDetail(status, detail), setType, setTitle, setProperty',
        summary: 'An RFC 9457 problem body, written as `application/problem+json`.',
      },
      {
        name: 'ResponseStatusException',
        signature: 'new ResponseStatusException(HttpStatus.GONE, "reason")',
        summary: 'Fails a request with a status and detail, without a handler.',
      },
      {
        name: 'ErrorResponseException',
        signature: 'class X extends ErrorResponseException',
        summary: 'Base class for exceptions that carry their own status and `ProblemDetail`.',
      },
      {
        name: 'ResponseEntityExceptionHandler',
        signature: 'handleExceptionInternal, handleMethodArgumentNotValid, ...',
        summary: 'Base advice that renders Spring MVC exceptions as problem details.',
      },
    ],
    patterns: [
      {
        title: 'A catalog of problem types',
        text: 'Each recurring error gets a stable `type` URI and title (`/problems/out-of-stock`), documented with the API. Clients branch on `type` instead of parsing `detail`, which stays free text for humans.',
      },
      {
        title: 'Domain exception hierarchy',
        text: 'A small hierarchy, such as `NotFoundException` and `ConflictException` with specific subclasses, lets one advice handle whole families with a few methods while new exceptions get sensible responses automatically.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: Exceptions in Controllers',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-exceptionhandler.html',
      ),
      doc(
        'Spring Framework: Error Responses',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html',
      ),
      doc(
        'Spring Framework: Controller Advice',
        'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-advice.html',
      ),
      doc(
        'Spring Boot: Error Handling',
        'https://docs.spring.io/spring-boot/reference/web/servlet.html#web.servlet.spring-mvc.error-handling',
      ),
    ],
  },
  {
    skillId: 'sb-service-layer',
    version: 1,
    versions: 'Spring Boot 4.1 on Java 21 (the design applies to any Spring version)',
    summary:
      'Where business logic lives in a Spring application: in stateless services that own the rules and the transaction of each use case, called by thin controllers and any other entry point.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A typical Spring Boot application has three kinds of beans. Controllers translate HTTP into method calls and back. Repositories read and write data. Services sit between them and implement the use cases: they enforce the business rules, coordinate repositories and other services, and define the transaction of each operation.',
      },
      {
        kind: 'list',
        items: [
          'Controllers: parse the request, call one service method, choose the response. No business rules.',
          'Services: rules, calculations, coordination, transactions. No HTTP types such as `ResponseEntity`, `HttpServletRequest` or status codes.',
          'Repositories: persistence only. No business decisions.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The payoff is reuse and testability. The same rule serves the REST endpoint, a nightly batch job and a message listener, and it can be tested by calling a plain Java method with fakes: no server, no database, no Spring.',
      },
      {
        kind: 'code',
        caption: 'A fee rule used by two entry points, with time injected so it can be tested.',
        code: java(
          `import java.time.*;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        var loans = new InMemoryLoans();
        loans.save(new Loan("L1", LocalDate.parse("2026-03-10")));
        loans.save(new Loan("L2", LocalDate.parse("2026-03-20")));

        var today = Clock.fixed(Instant.parse("2026-03-14T09:00:00Z"), ZoneOffset.UTC);
        var fees = new LateFeeService(loans, today);
        System.out.println("REST endpoint: " + fees.feeInCents("L1"));
        System.out.println("nightly job: " + fees.totalOutstandingInCents());

        var monthLater = Clock.fixed(Instant.parse("2026-04-30T09:00:00Z"), ZoneOffset.UTC);
        System.out.println("a month later: " + new LateFeeService(loans, monthLater).totalOutstandingInCents());
    }
}

record Loan(String id, LocalDate due) {}

interface LoanRepository {
    Optional<Loan> findById(String id);
    List<Loan> findAll();
}

class InMemoryLoans implements LoanRepository {
    private final Map<String, Loan> loans = new LinkedHashMap<>();
    void save(Loan loan) { loans.put(loan.id(), loan); }
    public Optional<Loan> findById(String id) { return Optional.ofNullable(loans.get(id)); }
    public List<Loan> findAll() { return List.copyOf(loans.values()); }
}

class LateFeeService {
    private static final int CENTS_PER_DAY = 50;
    private static final int MAX_FEE = 500;
    private final LoanRepository loans;
    private final Clock clock;

    LateFeeService(LoanRepository loans, Clock clock) {
        this.loans = loans;
        this.clock = clock;
    }

    int feeInCents(String loanId) {
        return loans.findById(loanId).map(this::fee).orElseThrow();
    }

    int totalOutstandingInCents() {
        return loans.findAll().stream().mapToInt(this::fee).sum();
    }

    private int fee(Loan loan) {
        long daysLate = Duration.between(loan.due().atStartOfDay(), LocalDate.now(clock).atStartOfDay()).toDays();
        return (int) Math.min(MAX_FEE, Math.max(0, daysLate) * CENTS_PER_DAY);
    }
}`,
          'REST endpoint: 200\nnightly job: 200\na month later: 1000',
        ),
      },
      {
        kind: 'paragraph',
        text: 'In the Spring application, `LateFeeService` would be a `@Service`, the repository a Spring Data interface, and a `@Bean Clock clock()` would return `Clock.systemDefaultZone()`. Nothing in the class itself would change.',
      },
    ],
    concepts: [
      {
        term: 'Thin controllers',
        text: 'If a controller contains an `if` that decides something about the business, that decision cannot be reused by other entry points and can only be tested through HTTP. Move it into a service method named after the use case (`placeOrder`, `cancelBooking`).',
      },
      {
        term: 'The service method is the transaction boundary',
        text: 'A use case that changes several rows must succeed or fail as a whole. Annotating the service method with `@Transactional` makes every repository call inside it join one transaction; repositories alone would commit each call separately.',
      },
      {
        term: 'Stateless singletons',
        text: 'A service bean is one instance shared by all concurrent requests. Fields may hold collaborators and configuration, never per-request data such as the current user or a running total. Pass such data as parameters or return values.',
      },
      {
        term: 'Hidden dependencies',
        text: '`LocalDate.now()`, `new Random()`, static helpers and singletons reached through static fields make behavior depend on things a test cannot control. Inject them (`Clock`, a `RandomGenerator`, an interface) like any other collaborator.',
      },
      {
        term: 'Results and exceptions in domain terms',
        text: 'Services return domain objects and throw domain exceptions (`BookingClosedException`). Each caller decides what that means for it: the web layer maps it to 409, a batch job skips the record, a listener retries.',
      },
    ],
    examples: [
      {
        title: 'Per-request data in a singleton field',
        goal: 'See how state stored in a service field leaks between two interleaved requests, and the stateless fix.',
        code: java(
          `public class Main {
    public static void main(String[] args) {
        // One shared instance, as Spring creates it. Two requests interleave:
        var statefulService = new StatefulQuoteService();
        statefulService.start("alice");
        statefulService.start("bob");
        System.out.println(statefulService.finish(100));   // meant for alice

        var stateless = new QuoteService();
        System.out.println(stateless.quote("alice", 100));
        System.out.println(stateless.quote("bob", 100));
    }
}

class StatefulQuoteService {
    private String customer;   // shared by every request!

    void start(String customer) { this.customer = customer; }
    String finish(int amount) { return customer + " pays " + amount; }
}

class QuoteService {
    String quote(String customer, int amount) {
        return customer + " pays " + amount;
    }
}`,
          'bob pays 100\nalice pays 100\nbob pays 100',
        ),
        steps: [
          'Under load, request threads run through the same singleton at the same time. The two calls to `start` stand in for two requests arriving close together.',
          'Bob’s request overwrote the field, so Alice’s request finishes with Bob’s name.',
          'The stateless version keeps everything in parameters and local variables, which each thread has to itself.',
          'Such bugs rarely show up in tests that send one request at a time; they appear in production under concurrent load, which is why the rule is simply “no per-request fields”.',
        ],
      },
      {
        title: 'One use case, one transaction',
        goal: 'Compare a service without a transaction to one whose method is `@Transactional` when the second write fails.',
        code: java(
          `import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.embedded.*;
import org.springframework.transaction.annotation.*;
import javax.sql.DataSource;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(Db.class, CourseRepository.class,
            LooseEnrollmentService.class, EnrollmentService.class);
        JdbcClient jdbc = context.getBean(JdbcClient.class);

        try { context.getBean(LooseEnrollmentService.class).enroll("ana", "chem"); } catch (RuntimeException e) {}
        System.out.println("without transaction: " + count(jdbc) + " enrollment(s)");

        try { context.getBean(EnrollmentService.class).enroll("ben", "chem"); } catch (RuntimeException e) {}
        System.out.println("with transaction: " + count(jdbc) + " enrollment(s)");
        context.close();
    }

    static int count(JdbcClient jdbc) {
        return jdbc.sql("select count(*) from enrollment").query(Integer.class).single();
    }
}

@Configuration
@EnableTransactionManagement
class Db {
    @Bean
    DataSource dataSource() { return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).build(); }

    @Bean
    DataSourceTransactionManager transactionManager(DataSource dataSource) { return new DataSourceTransactionManager(dataSource); }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) {
        JdbcClient jdbc = JdbcClient.create(dataSource);
        jdbc.sql("create table course (code varchar(10) primary key, seats int check (seats >= 0))").update();
        jdbc.sql("create table enrollment (student varchar(20), course varchar(10))").update();
        jdbc.sql("insert into course values ('chem', 0)").update();
        return jdbc;
    }
}

class CourseRepository {
    private final JdbcClient jdbc;
    CourseRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    void addEnrollment(String student, String course) {
        jdbc.sql("insert into enrollment values (?, ?)").params(student, course).update();
    }

    void takeSeat(String course) {   // violates the check constraint when no seat is left
        jdbc.sql("update course set seats = seats - 1 where code = ?").param(course).update();
    }
}

class LooseEnrollmentService {
    private final CourseRepository courses;
    LooseEnrollmentService(CourseRepository courses) { this.courses = courses; }

    public void enroll(String student, String course) {
        courses.addEnrollment(student, course);
        courses.takeSeat(course);
    }
}

class EnrollmentService {
    private final CourseRepository courses;
    EnrollmentService(CourseRepository courses) { this.courses = courses; }

    @Transactional
    public void enroll(String student, String course) {
        courses.addEnrollment(student, course);
        courses.takeSeat(course);
    }
}`,
          'without transaction: 1 enrollment(s)\nwith transaction: 1 enrollment(s)',
        ),
        steps: [
          'The course has no seats left, so `takeSeat` fails on the database’s check constraint after the enrollment row was inserted.',
          'Without a transaction each statement commits on its own: Ana is enrolled in a course without a seat.',
          'With `@Transactional` on the service method, both statements belong to one transaction and the exception rolls back Ben’s insert, so the count stays at one.',
          'The repository stays simple; the service decides which steps form one unit of work.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Business rules in the controller',
        text: 'A discount computed in a controller is invisible to the import job that creates orders from files, so the two drift apart. Put the rule in a service and call it from both.',
      },
      {
        title: 'Returning ResponseEntity from a service',
        text: 'It compiles, but it ties the use case to HTTP. A batch job calling the service now has to interpret status codes. Return domain results and throw domain exceptions; the controller and the exception advice choose the HTTP response.',
      },
      {
        title: 'Passing HTTP request objects into services',
        text: 'A service method that takes `HttpServletRequest` to read one header cannot be called from a job or a test without faking a request. Extract the value in the controller and pass it as a plain parameter.',
      },
      {
        title: 'Transactions on repository calls only',
        text: 'Spring Data repository methods are transactional individually. A use case that calls three of them without a surrounding transaction can leave the database half-updated when the third fails.',
      },
      {
        title: 'An interface for every class, by reflex',
        text: 'Spring injects classes without interfaces and Mockito can mock them. Introduce an interface when there is a real second implementation or a boundary to protect (an external API, storage), not as ceremony.',
      },
    ],
    api: [
      {
        name: '@Service',
        signature: '@Service class BookingService',
        summary: 'A `@Component` stereotype for service classes, found by component scanning.',
      },
      {
        name: '@Transactional',
        signature: '@Transactional public Booking book(...)',
        summary:
          'Runs the method in a transaction that commits on return and rolls back on runtime exceptions.',
      },
      {
        name: 'Clock',
        signature: 'LocalDate.now(clock), Clock.fixed(instant, zone)',
        summary: 'An injectable source of time; tests use a fixed clock.',
      },
    ],
    patterns: [
      {
        title: 'Use-case methods',
        text: 'Service methods are named after what the business does (`approveRefund`, `rescheduleAppointment`) and take the data they need. Each is a complete operation: validate, load, apply rules, save, publish events.',
        code: fragment(
          'java',
          `@Service
class RefundService {
    private final RefundRepository refunds;
    private final Clock clock;

    RefundService(RefundRepository refunds, Clock clock) { ... }

    @Transactional
    public Refund approve(long refundId, String approver) {
        Refund refund = refunds.findById(refundId).orElseThrow(() -> new RefundNotFoundException(refundId));
        refund.approve(approver, Instant.now(clock));   // the rule lives in the domain object
        return refund;                                   // changes are flushed on commit
    }
}`,
        ),
      },
      {
        title: 'Read-only queries',
        text: 'Query use cases are services too, often with `@Transactional(readOnly = true)`, which lets the persistence provider skip change tracking and documents that the method changes nothing.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: Structuring Your Code',
        'https://docs.spring.io/spring-boot/reference/using/structuring-your-code.html',
      ),
      doc(
        'Spring Framework: Declarative Transaction Management',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative.html',
      ),
      doc(
        'Spring Framework: Classpath Scanning and Managed Components',
        'https://docs.spring.io/spring-framework/reference/core/beans/classpath-scanning.html',
      ),
    ],
  },
  {
    skillId: 'sb-data-jpa',
    version: 1,
    versions: 'Spring Boot 4.1 with Spring Data JPA 4 and Hibernate 7 on Java 21',
    summary:
      'Mapping entities with JPA and querying them through Spring Data repositories: derived queries, `@Query`, paging and sorting, relationships, and the loading pitfalls that slow applications down.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'JPA maps Java classes to tables. An entity is a class annotated `@Entity` with an `@Id`; Hibernate (the JPA provider Spring Boot uses) creates the SQL. Spring Data JPA adds repositories: you declare an interface, and Spring generates the implementation at startup.',
      },
      {
        kind: 'code',
        caption:
          'A complete program: Spring Boot starts JPA with an in-memory H2 database and generates the repository.',
        code: java(
          `package com.example.music;

import jakarta.persistence.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        var context = new SpringApplicationBuilder(MusicApp.class).web(WebApplicationType.NONE).run();
        AlbumRepository albums = context.getBean(AlbumRepository.class);
        albums.saveAll(List.of(
            new Album("Blue Hour", "Nora Vale", 2019, 41),
            new Album("Low Tide", "Nora Vale", 2023, 38),
            new Album("Paper Kites", "The Lanterns", 2015, 52),
            new Album("Night Bus", "The Lanterns", 2021, 35)));

        System.out.println(titles(albums.findByArtistOrderByReleaseYearDesc("Nora Vale")));
        System.out.println(albums.countByReleaseYearGreaterThanEqual(2020));
        System.out.println(titles(albums.findByTitleContainingIgnoreCaseOrderByTitle("t")));
        System.out.println(albums.titlesBetween(36, 45));

        Page<Album> page = albums.findAll(PageRequest.of(1, 3, Sort.by("releaseYear")));
        System.out.println(titles(page.getContent()) + " page " + (page.getNumber() + 1) + " of " + page.getTotalPages()
            + ", " + page.getTotalElements() + " albums");
        context.close();
    }

    static List<String> titles(List<Album> albums) {
        return albums.stream().map(a -> a.title).toList();
    }
}

@SpringBootConfiguration
@EnableAutoConfiguration
class MusicApp {}

@Entity
class Album {
    @Id
    @GeneratedValue
    Long id;
    String title;
    String artist;
    int releaseYear;
    int minutes;

    protected Album() {}   // for JPA

    Album(String title, String artist, int releaseYear, int minutes) {
        this.title = title;
        this.artist = artist;
        this.releaseYear = releaseYear;
        this.minutes = minutes;
    }
}

interface AlbumRepository extends JpaRepository<Album, Long> {
    List<Album> findByArtistOrderByReleaseYearDesc(String artist);

    long countByReleaseYearGreaterThanEqual(int year);

    List<Album> findByTitleContainingIgnoreCaseOrderByTitle(String part);

    @Query("select a.title from Album a where a.minutes between :min and :max order by a.title")
    List<String> titlesBetween(@Param("min") int min, @Param("max") int max);
}`,
          '[Low Tide, Blue Hour]\n2\n[Low Tide, Night Bus, Paper Kites]\n[Blue Hour, Low Tide]\n[Low Tide] page 2 of 2, 4 albums',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Spring Data parses each query method name at startup: `findBy` plus property names combined with keywords such as `And`, `Or`, `GreaterThan`, `Between`, `Containing`, `IgnoreCase`, `OrderBy...Desc`, and prefixes like `countBy`, `existsBy`, `deleteBy` and `findFirstBy`. A name that does not match a property fails startup with a clear message, which catches typos early.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Queries, derived or JPQL, are written against entity and property names (`Album`, `releaseYear`), never table or column names. Hibernate translates them to the mapped columns (`release_year`).',
      },
    ],
    concepts: [
      {
        term: 'Entities and ids',
        text: 'An entity needs `@Id` and a no-argument constructor (it may be `protected`). Use a wrapper type such as `Long` with `@GeneratedValue`, so a new entity has a `null` id. `@Table` and `@Column` override the default names; `@Column(nullable = false, unique = true)` describes constraints for schema generation.',
      },
      {
        term: 'save, new or existing',
        text: '`save` persists an entity that Spring Data considers new and merges any other. New means the id is `null`, or, for an entity with a wrapper-typed `@Version` field, the version is `null`. Use the returned instance: for a merge it may be a different object than the one you passed. Inside a transaction, changes to a loaded entity are written at commit even without calling `save`.',
      },
      {
        term: 'Paging and sorting',
        text: '`PageRequest.of(page, size, sort)` is zero-based. A `Page` carries the content plus `getTotalElements()` and `getTotalPages()`, which costs an extra count query; a `Slice` only knows whether a next page exists. Query methods accept `Pageable` and `Sort` parameters too.',
      },
      {
        term: 'Relationships and the owning side',
        text: 'In a bidirectional one-to-many, the `@ManyToOne` side owns the foreign key; the `@OneToMany(mappedBy = "...")` side is a mirror. Only changes to the owning side are written, so helper methods should update both sides. Cascades (`cascade = CascadeType.ALL`, `orphanRemoval = true`) belong on parent-to-child relationships that share a lifecycle.',
      },
      {
        term: 'Lazy loading',
        text: '`@OneToMany` and `@ManyToMany` are lazy by default: the collection is loaded when first accessed, which needs an open persistence context. Touching it after the transaction ends throws `LazyInitializationException`. `@ManyToOne` is eager by default; declaring it `fetch = FetchType.LAZY` is common practice.',
      },
      {
        term: 'The N+1 problem',
        text: 'Loading 50 orders and then reading each order’s customer runs 1 query for the orders and up to 50 more for the customers. A fetch join (`join fetch`) or `@EntityGraph(attributePaths = "customer")` loads them in one query; a DTO projection loads only the columns the screen needs.',
      },
    ],
    syntax: [
      {
        title: 'A parent and its children',
        code: java(`import jakarta.persistence.*;
import java.util.*;

@Entity
class Playlist {
    @Id @GeneratedValue Long id;
    String name;

    @OneToMany(mappedBy = "playlist", cascade = CascadeType.ALL, orphanRemoval = true)
    List<Track> tracks = new ArrayList<>();

    protected Playlist() {}
    Playlist(String name) { this.name = name; }

    void addTrack(Track track) {    // keep both sides in sync
        tracks.add(track);
        track.playlist = this;
    }

    void removeTrack(Track track) {
        tracks.remove(track);
        track.playlist = null;
    }
}

@Entity
class Track {
    @Id @GeneratedValue Long id;
    String title;

    @ManyToOne(fetch = FetchType.LAZY)   // owning side: holds playlist_id
    Playlist playlist;

    protected Track() {}
    Track(String title) { this.title = title; }
}`),
      },
    ],
    examples: [
      {
        title: 'Avoiding N+1 and lazy loading errors',
        goal: 'Load playlists with their tracks in one query, and load a summary without entities at all.',
        code: java(`import jakarta.persistence.*;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.*;

@Entity
class Playlist {
    @Id @GeneratedValue Long id;
    String name;
    @OneToMany(mappedBy = "playlist")
    List<Track> tracks = new ArrayList<>();
    protected Playlist() {}
}

@Entity
class Track {
    @Id @GeneratedValue Long id;
    String title;
    int seconds;
    @ManyToOne(fetch = FetchType.LAZY)
    Playlist playlist;
    protected Track() {}
}

record PlaylistSummary(String name, long trackCount) {}

interface PlaylistRepository extends JpaRepository<Playlist, Long> {
    // One query with a join: tracks are initialized, so the result is usable after the transaction.
    @Query("select distinct p from Playlist p left join fetch p.tracks where p.name like :prefix%")
    List<Playlist> findWithTracks(String prefix);

    // The same effect, declared instead of written.
    @EntityGraph(attributePaths = "tracks")
    Optional<Playlist> findByName(String name);

    // Only the columns a list screen needs, as plain records that Hibernate does not track.
    @Query("select new PlaylistSummary(p.name, count(t)) from Playlist p left join p.tracks t group by p.name order by p.name")
    List<PlaylistSummary> summaries();
}`),
        steps: [
          'Without a fetch, `playlist.tracks` is a lazy placeholder: reading it in a loop issues one query per playlist, and reading it outside a transaction throws.',
          '`join fetch` and `@EntityGraph` load the collection in the same query, but only for the use cases that ask for it; the mapping stays lazy.',
          '`select new ...` builds DTOs directly in the query. The record sits in the default package here; in a real project the JPQL names it with its fully qualified class name.',
          'Parameters are bound by name; the `-parameters` compiler flag (set by Spring Boot’s build plugins) lets Spring Data read the method parameter names.',
        ],
      },
      {
        title: 'A service that uses the repository',
        goal: 'Combine `findById`, `Optional`, paging and transactional changes in a service.',
        code: java(`import jakarta.persistence.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Entity
class Customer {
    @Id @GeneratedValue Long id;
    String name;
    String city;
    boolean active = true;
    protected Customer() {}
}

interface CustomerRepository extends JpaRepository<Customer, Long> {
    Page<Customer> findByCityAndActiveTrue(String city, Pageable pageable);
}

class CustomerNotFoundException extends RuntimeException {
    CustomerNotFoundException(long id) { super("No customer " + id); }
}

@Service
class CustomerService {
    private final CustomerRepository customers;

    CustomerService(CustomerRepository customers) { this.customers = customers; }

    @Transactional(readOnly = true)
    public Page<Customer> activeIn(String city, int page) {
        return customers.findByCityAndActiveTrue(city, PageRequest.of(page, 20, Sort.by("name")));
    }

    @Transactional
    public void deactivate(long id) {
        Customer customer = customers.findById(id).orElseThrow(() -> new CustomerNotFoundException(id));
        customer.active = false;   // written at commit: the entity is managed
    }
}`),
        steps: [
          '`findById` returns an `Optional`, so the missing case is handled explicitly with `orElseThrow`.',
          'The derived query combines two conditions and accepts a `Pageable` from the caller.',
          'In `deactivate`, the loaded entity is managed by the persistence context. Hibernate detects the change (dirty checking) and issues the update when the transaction commits.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Querying by column name',
        text: 'With a property `releaseYear` mapped to a column `release_year`, a method `findByRelease_year` or JPQL `where a.release_year = ...` fails: JPA speaks in entity properties. Use the property name.',
      },
      {
        title: 'Setting only the inverse side',
        text: '`playlist.tracks.add(track)` without `track.playlist = playlist` changes nothing in the database, because the foreign key lives on the owning side. Use helper methods that set both.',
      },
      {
        title: 'Cascading to shared entities',
        text: '`cascade = CascadeType.ALL` on `@ManyToOne Customer customer` makes deleting one order try to delete a customer that other orders reference. Cascade from parents to the children they own, never toward shared references.',
      },
      {
        title: 'Switching to EAGER to fix lazy errors',
        text: 'Making a collection `EAGER` loads it everywhere, even where nobody needs it, and with `findAll` it still causes extra queries. Fetch what a use case needs in that query (fetch join, entity graph or DTO projection) and keep the mapping lazy.',
      },
      {
        title: 'Forgetting that page numbers start at 0',
        text: '`PageRequest.of(1, 20)` is the second page. Convert user-facing page numbers (starting at 1) in the controller.',
      },
    ],
    api: [
      {
        name: '@Entity / @Id / @GeneratedValue',
        signature: '@Entity class Album { @Id @GeneratedValue Long id; ... }',
        summary: 'Declare a mapped class and its generated primary key.',
      },
      {
        name: 'JpaRepository<T, ID>',
        signature: 'save, saveAll, findById, findAll(Pageable), deleteById, count, existsById',
        summary: 'CRUD, paging and sorting, generated by Spring Data at startup.',
      },
      {
        name: 'Derived query methods',
        signature: 'findByCityAndActiveTrue, countByYearGreaterThan, findFirstByOrderByCreatedDesc',
        summary: 'Queries built from method names, checked at startup.',
      },
      {
        name: '@Query',
        signature: '@Query("select o from Order o where o.total > :min")',
        summary: 'A JPQL (or, with `nativeQuery = true`, SQL) query for a repository method.',
      },
      {
        name: 'PageRequest / Sort / Page',
        signature: 'PageRequest.of(page, size, Sort.by("name").descending())',
        summary: 'Zero-based page requests and the page of results with totals.',
      },
      {
        name: '@EntityGraph',
        signature: '@EntityGraph(attributePaths = {"lines", "customer"})',
        summary: 'Fetches the listed associations together with the query result.',
      },
    ],
    patterns: [
      {
        title: 'Repositories per aggregate',
        text: 'Give repositories to aggregate roots (an `Order`) and reach their children (`OrderLine`) through them, with cascades. Other modules ask for data through services, not by injecting another module’s repository.',
      },
      {
        title: 'Schema managed by migrations',
        text: 'Hibernate’s `ddl-auto` is convenient for demos and tests. Production schemas are versioned with Flyway or Liquibase, and `spring.jpa.hibernate.ddl-auto=validate` checks that the mapping and the schema agree.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: Spring Data JPA',
        'https://docs.spring.io/spring-boot/reference/data/sql.html#data.sql.jpa-and-spring-data',
      ),
      doc(
        'Spring Data JPA: Query Methods',
        'https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html',
      ),
      doc(
        'Spring Data JPA: Paging, Iterating Large Results, Sorting',
        'https://docs.spring.io/spring-data/jpa/reference/repositories/query-methods-details.html#repositories.special-parameters',
      ),
      doc(
        'Spring Data JPA: Entity Persistence',
        'https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html',
      ),
    ],
  },
  {
    skillId: 'sb-transactions',
    version: 1,
    versions: 'Spring Framework 7 / Spring Boot 4.1 on Java 21 (the same rules since Spring 2.5)',
    summary:
      'How `@Transactional` makes a use case all or nothing: the proxy that starts and ends transactions, which exceptions roll back, why internal calls bypass it, how propagation combines transactions, and how optimistic locking prevents lost updates.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A transaction groups database changes so that they become visible together or not at all. With `@Transactional` on a public method of a Spring bean, Spring wraps the bean in a proxy. A call through the proxy begins a transaction (or joins an existing one), invokes your method, and then commits if the method returns or rolls back if it throws.',
      },
      {
        kind: 'paragraph',
        text: 'The default rollback rule surprises many developers: unchecked exceptions (`RuntimeException` and `Error`) roll back, checked exceptions commit. The program below runs against a real H2 database.',
      },
      {
        kind: 'code',
        caption: 'Three methods remove stock and then fail in different ways.',
        code: java(
          `import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.embedded.*;
import org.springframework.transaction.annotation.*;
import javax.sql.DataSource;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(Db.class, StockService.class);
        StockService stock = context.getBean(StockService.class);
        JdbcClient jdbc = context.getBean(JdbcClient.class);

        try { stock.removeThenCrash(4); } catch (Exception e) {}
        System.out.println("runtime exception: " + quantity(jdbc));
        try { stock.removeThenPrinterFails(3); } catch (Exception e) {}
        System.out.println("checked exception: " + quantity(jdbc));
        try { stock.removeStrictly(2); } catch (Exception e) {}
        System.out.println("checked with rollbackFor: " + quantity(jdbc));
        context.close();
    }

    static int quantity(JdbcClient jdbc) {
        return jdbc.sql("select qty from stock where item = 'bolt'").query(Integer.class).single();
    }
}

@Configuration
@EnableTransactionManagement
class Db {
    @Bean
    DataSource dataSource() { return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).build(); }

    @Bean
    DataSourceTransactionManager transactionManager(DataSource dataSource) { return new DataSourceTransactionManager(dataSource); }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) {
        JdbcClient jdbc = JdbcClient.create(dataSource);
        jdbc.sql("create table stock (item varchar(20) primary key, qty int)").update();
        jdbc.sql("insert into stock values ('bolt', 10)").update();
        return jdbc;
    }
}

class LabelPrinterException extends Exception {}

class StockService {
    private final JdbcClient jdbc;
    StockService(JdbcClient jdbc) { this.jdbc = jdbc; }

    private void remove(int amount) {
        jdbc.sql("update stock set qty = qty - ? where item = 'bolt'").param(amount).update();
    }

    @Transactional
    public void removeThenCrash(int amount) {
        remove(amount);
        throw new IllegalStateException("scanner offline");
    }

    @Transactional
    public void removeThenPrinterFails(int amount) throws LabelPrinterException {
        remove(amount);
        throw new LabelPrinterException();
    }

    @Transactional(rollbackFor = LabelPrinterException.class)
    public void removeStrictly(int amount) throws LabelPrinterException {
        remove(amount);
        throw new LabelPrinterException();
    }
}`,
          'runtime exception: 10\nchecked exception: 7\nchecked with rollbackFor: 7',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The first update is rolled back. The second commits even though the caller sees an exception, so 3 bolts disappear. `rollbackFor` adds a rule for the checked exception, so the third update is rolled back. (`noRollbackFor` does the opposite for selected unchecked exceptions.)',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Catching an exception inside the transactional method and returning normally means “commit”. If the work is incomplete, rethrow (or mark the transaction rollback-only); logging alone does not undo anything.',
      },
    ],
    concepts: [
      {
        term: 'The proxy only sees external calls',
        text: 'Transactions are applied by the proxy around the bean. A call from one method of the bean to another (`this.place(...)`) goes straight to the target object and bypasses the proxy, so the called method’s `@Transactional` has no effect. Objects created with `new` have no proxy at all.',
      },
      {
        term: 'Propagation REQUIRED',
        text: 'The default. If a transaction is active, the method joins it; otherwise a new one starts. Nested service and repository calls therefore form one unit of work, committed by the outermost method.',
      },
      {
        term: 'Propagation REQUIRES_NEW',
        text: 'Suspends the caller’s transaction and runs the method in an independent one that commits or rolls back on its own. Useful for audit records or failure logs that must survive the caller’s rollback. It uses a second connection, so do not use it everywhere.',
      },
      {
        term: 'Rollback-only',
        text: 'When an exception leaves a joined (`REQUIRED`) method through its proxy, Spring marks the shared transaction rollback-only. If the outer method catches the exception and returns normally, the commit is impossible and Spring throws `UnexpectedRollbackException`. Either let the exception propagate or give the inner work its own transaction.',
        code: fragment(
          'java',
          `@Transactional
public void importAll(List<Row> rows) {
    for (Row row : rows) {
        try {
            rowWriter.write(row);        // @Transactional (REQUIRED) on another bean
        } catch (InvalidRowException e) {
            // too late: the shared transaction is already marked rollback-only
        }
    }
}   // commit attempt -> UnexpectedRollbackException, nothing is saved`,
        ),
      },
      {
        term: 'Optimistic locking',
        text: 'Two users load the same row, both change it, both save: without protection the second save silently overwrites the first (a lost update). A `@Version` field makes Hibernate update with `where id = ? and version = ?` and increment the version. The stale update matches no row and fails with `ObjectOptimisticLockingFailureException`, which an API usually maps to 409.',
      },
    ],
    examples: [
      {
        title: 'Self-invocation and an independent audit transaction',
        goal: 'Compare a call through the proxy with an internal call, and keep an audit row when the order rolls back.',
        code: java(
          `import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.embedded.*;
import org.springframework.transaction.annotation.*;
import javax.sql.DataSource;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(Db.class, AuditLog.class, OrderService.class);
        OrderService orders = context.getBean(OrderService.class);
        JdbcClient jdbc = context.getBean(JdbcClient.class);

        try { orders.place("broken-lamp"); } catch (RuntimeException e) {}
        System.out.println("through the proxy: " + counts(jdbc));

        try { orders.placeFromCart("broken-lamp"); } catch (RuntimeException e) {}
        System.out.println("internal call: " + counts(jdbc));
        context.close();
    }

    static String counts(JdbcClient jdbc) {
        int ordersCount = jdbc.sql("select count(*) from orders").query(Integer.class).single();
        int auditCount = jdbc.sql("select count(*) from audit").query(Integer.class).single();
        return ordersCount + " order(s), " + auditCount + " audit row(s)";
    }
}

@Configuration
@EnableTransactionManagement
class Db {
    @Bean
    DataSource dataSource() { return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).build(); }

    @Bean
    DataSourceTransactionManager transactionManager(DataSource dataSource) { return new DataSourceTransactionManager(dataSource); }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) {
        JdbcClient jdbc = JdbcClient.create(dataSource);
        jdbc.sql("create table orders (item varchar(30))").update();
        jdbc.sql("create table audit (note varchar(60))").update();
        return jdbc;
    }
}

class AuditLog {
    private final JdbcClient jdbc;
    AuditLog(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String note) {
        jdbc.sql("insert into audit values (?)").param(note).update();
    }
}

class OrderService {
    private final JdbcClient jdbc;
    private final AuditLog audit;

    OrderService(JdbcClient jdbc, AuditLog audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    public void placeFromCart(String item) {
        place(item);   // this.place(...): not through the proxy
    }

    @Transactional
    public void place(String item) {
        jdbc.sql("insert into orders values (?)").param(item).update();
        audit.record("attempted " + item);
        if (item.startsWith("broken")) throw new IllegalArgumentException("item not sellable");
    }
}`,
          'through the proxy: 0 order(s), 1 audit row(s)\ninternal call: 1 order(s), 2 audit row(s)',
        ),
        steps: [
          '`orders.place(...)` from `main` goes through the proxy: a transaction starts, the exception rolls the order back.',
          '`audit.record` is a call to another bean, so it goes through that bean’s proxy; `REQUIRES_NEW` commits the audit row independently, and it survives the rollback.',
          '`placeFromCart` is not transactional and calls `place` on `this`. No transaction starts, each statement auto-commits, and the broken order stays in the table.',
          'Fixes for self-invocation: annotate the entry method instead, or move the transactional method to another bean.',
        ],
      },
      {
        title: 'Detecting concurrent edits with @Version',
        goal: 'Map a versioned entity and turn a stale update into a clear error.',
        code: java(`import jakarta.persistence.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.transaction.annotation.Transactional;

@Entity
class Seat {
    @Id Long id;
    @Version long version;     // checked and incremented by every update
    String holder;
    protected Seat() {}
}

interface SeatRepository extends JpaRepository<Seat, Long> {}

class SeatChangedException extends RuntimeException {
    SeatChangedException(long id) { super("Seat " + id + " was changed by someone else; reload and retry"); }
}

class SeatService {
    private final SeatRepository seats;
    SeatService(SeatRepository seats) { this.seats = seats; }

    // The client sends the version it saw; a mismatch fails instead of overwriting.
    @Transactional
    public void reserve(long seatId, long seenVersion, String holder) {
        Seat seat = seats.findById(seatId).orElseThrow();
        if (seat.version != seenVersion) throw new SeatChangedException(seatId);
        seat.holder = holder;
    }

    public void reserveOrExplain(long seatId, long seenVersion, String holder) {
        try {
            reserve(seatId, seenVersion, holder);
        } catch (ObjectOptimisticLockingFailureException e) {
            throw new SeatChangedException(seatId);   // a concurrent commit won the race
        }
    }
}`),
        steps: [
          'Each update includes the version in its `where` clause and increments it, so two updates based on the same version cannot both succeed.',
          'Checking the version the client saw catches edits made between its read and its write; the database check catches races between two concurrent transactions.',
          'The losing side gets an exception instead of silently overwriting; the API answers 409 and the client reloads.',
          'In a real application `reserveOrExplain` would live in another bean (or the advice would map the exception), because the internal call to `reserve` bypasses the proxy.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting checked exceptions to roll back',
        text: 'A method that throws a checked exception after writing still commits by default. Add `rollbackFor = Exception.class` (or the specific type) when a checked exception means the work is invalid, or use unchecked exceptions for such failures.',
      },
      {
        title: 'Annotating private or internally called methods',
        text: 'A proxy cannot intercept a private method or a call on `this`. Put `@Transactional` on the public method that callers invoke on the bean, usually the service method of the use case.',
      },
      {
        title: 'Calling remote services inside a transaction',
        text: 'A transaction holds a database connection, and possibly locks, until it ends. Waiting for a slow HTTP call inside it exhausts the connection pool under load. Do remote calls before or after the transaction, or asynchronously.',
      },
      {
        title: 'Sending messages before the commit',
        text: 'An email or a broker message sent inside the transaction cannot be rolled back: if the commit fails, the outside world has been told something false. Publish after commit (`@TransactionalEventListener`) or store the message in an outbox table in the same transaction.',
      },
      {
        title: 'Using REQUIRES_NEW everywhere',
        text: 'Independent inner transactions break atomicity: some steps commit while the use case fails. Use it only for work that must persist regardless of the outcome.',
      },
    ],
    api: [
      {
        name: '@Transactional',
        signature:
          '@Transactional(propagation, isolation, readOnly, timeout, rollbackFor, noRollbackFor)',
        summary:
          'Declares the transaction behavior of a public method or of all public methods of a class.',
      },
      {
        name: 'Propagation',
        signature:
          'REQUIRED (default), REQUIRES_NEW, MANDATORY, SUPPORTS, NOT_SUPPORTED, NEVER, NESTED',
        summary: 'How a method relates to a transaction that is already active.',
      },
      {
        name: '@EnableTransactionManagement',
        signature: '@Configuration @EnableTransactionManagement',
        summary: 'Enables annotation-driven transactions; Spring Boot turns it on automatically.',
      },
      {
        name: 'TransactionAspectSupport',
        signature: 'currentTransactionStatus().setRollbackOnly()',
        summary: 'Marks the current transaction for rollback without throwing.',
      },
      {
        name: '@Version',
        signature: '@Version long version',
        summary:
          'Optimistic locking: stale updates fail with `ObjectOptimisticLockingFailureException`.',
      },
    ],
    patterns: [
      {
        title: 'Transactional services, plain controllers',
        text: 'Put `@Transactional` on service methods (often `readOnly = true` at class level for query services, overridden on write methods). Controllers and listeners call them; each call is one complete unit of work.',
      },
      {
        title: 'Transactional outbox',
        text: 'To notify other systems reliably, insert an event row in an outbox table within the business transaction. A separate publisher reads committed rows and sends them, so a message is sent if and only if the data was committed.',
      },
    ],
    docs: [
      doc(
        'Spring Framework: Using @Transactional',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html',
      ),
      doc(
        'Spring Framework: Rolling Back a Declarative Transaction',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html',
      ),
      doc(
        'Spring Framework: Transaction Propagation',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html',
      ),
      doc(
        'Spring Data JPA: Locking',
        'https://docs.spring.io/spring-data/jpa/reference/jpa/locking.html',
      ),
    ],
  },
  {
    skillId: 'sb-configuration',
    version: 1,
    versions: 'Spring Boot 4.1 on Java 21 (the binding rules are the same since Spring Boot 2.2)',
    summary:
      'Externalized configuration in Spring Boot: where properties come from and which source wins, binding them to typed `@ConfigurationProperties` records, profiles for environment differences, validation at startup and keeping secrets out of the code.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The same build of an application runs on a laptop, in tests and in production; only its configuration differs. Spring Boot collects properties from many sources into one `Environment`: `application.properties` or `application.yml` in the jar, profile-specific files, environment variables, Java system properties and command-line arguments. When a key is defined in several places, the source with the higher precedence wins.',
      },
      {
        kind: 'list',
        items: [
          'Highest: command-line arguments (`--server.port=9090`).',
          'Then Java system properties (`-Dserver.port=9090`), then OS environment variables (`SERVER_PORT=9090`).',
          'Then profile-specific files (`application-prod.properties`), then `application.properties` itself.',
          'Lowest: default properties set in code with `SpringApplication.setDefaultProperties`.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Instead of scattering `@Value` annotations, group related settings in a record annotated `@ConfigurationProperties("prefix")`. Spring Boot binds it through its constructor, converts every value to the component type, and fails startup if a value cannot be converted.',
      },
      {
        kind: 'code',
        caption: 'Typed configuration with defaults, units, lists and a command-line override.',
        code: java(
          `import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.*;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.util.unit.DataSize;
import java.time.Duration;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        var context = new SpringApplicationBuilder(NewsletterApp.class, Footer.class)
            .web(WebApplicationType.NONE)
            .properties( // default properties: the lowest precedence of all sources
                "newsletter.sender-address=news@example.org",
                "newsletter.batch-size=200",
                "newsletter.send-timeout=30s",
                "newsletter.max-attachment=2MB",
                "newsletter.topics[0]=releases",
                "newsletter.topics[1]=events",
                "newsletter.retry.attempts=3")
            .run("--newsletter.batch-size=50");
        NewsletterProperties settings = context.getBean(NewsletterProperties.class);
        System.out.println(settings.senderAddress() + ", batches of " + settings.batchSize());
        System.out.println(settings.sendTimeout().toSeconds() + " s, " + settings.maxAttachment().toKilobytes() + " KB");
        System.out.println(settings.topics() + ", " + settings.retry().attempts() + " attempts every "
            + settings.retry().backoff().toMillis() + " ms");
        System.out.println(context.getBean(Footer.class).text());
        context.close();
    }
}

@SpringBootConfiguration
@EnableConfigurationProperties(NewsletterProperties.class)
class NewsletterApp {}

@ConfigurationProperties("newsletter")
record NewsletterProperties(
    String senderAddress,
    int batchSize,
    Duration sendTimeout,
    DataSize maxAttachment,
    List<String> topics,
    Retry retry) {

    record Retry(int attempts, @DefaultValue("500ms") Duration backoff) {}
}

class Footer {
    private final String text;
    Footer(@Value("\${newsletter.footer:Unsubscribe at any time}") String text) { this.text = text; }
    String text() { return text; }
}`,
          'news@example.org, batches of 50\n30 s, 2048 KB\n[releases, events], 3 attempts every 500 ms\nUnsubscribe at any time',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Kebab-case keys (`sender-address`) bind to camelCase components (`senderAddress`), indexed keys build the list, nested keys bind the nested record, `30s` and `2MB` become a `Duration` and a `DataSize`. The command-line argument beats the default for `batch-size`. `@Value` with `${key:default}` uses the text after the colon only when the key is defined nowhere.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Write units explicitly (`30s`, `250ms`, `10MB`). A bare number means milliseconds for a `Duration` and bytes for a `DataSize`, unless the component says otherwise with `@DurationUnit` or `@DataSizeUnit`.',
      },
    ],
    concepts: [
      {
        term: 'Relaxed binding',
        text: 'Spring Boot matches `newsletter.sender-address`, `newsletter.senderAddress` and the environment variable `NEWSLETTER_SENDERADDRESS` to the same property. For environment variables: uppercase, dots become underscores, dashes are removed, and list indexes become `_0_` (`NEWSLETTER_TOPICS_0_`). The canonical form to write in files and in `@ConfigurationProperties` is lowercase kebab-case.',
      },
      {
        term: 'Profiles',
        text: 'Activating profiles with `spring.profiles.active=prod` (or `SPRING_PROFILES_ACTIVE`) loads `application-prod.properties` on top of the base file and enables beans annotated `@Profile("prod")`. Expressions such as `@Profile("!prod")` and `@Profile("cloud & eu")` are allowed. In YAML, one file can hold several documents separated by `---`, each activated with `spring.config.activate.on-profile`.',
      },
      {
        term: 'Validation at startup',
        text: 'Annotate the properties record with `@Validated` and its components with Bean Validation constraints. Binding then checks them while the context starts, and a missing or out-of-range setting fails the deployment immediately with a report naming the property.',
      },
      {
        term: 'YAML is not just indentation',
        text: 'Spring Boot reads YAML with YAML 1.1 rules: unquoted `yes`, `no`, `on` and `off` are booleans, and `1.10` is the number 1.1. Quote values that must stay text, such as country codes, versions and ids with leading zeros.',
        code: yaml(`shop:
  country: "NO"       # unquoted NO would be the boolean false
  api-version: "1.10" # unquoted 1.10 would be read as 1.1
  sku-prefix: "007"`),
      },
      {
        term: 'Secrets',
        text: 'Passwords and API keys never belong in source files or images: everything committed stays in the history forever. Supply them at deployment time through environment variables, mounted files (`spring.config.import=configtree:/run/secrets/`) or a secret manager, and rotate any secret that was ever committed.',
      },
    ],
    examples: [
      {
        title: 'Choosing beans per profile',
        goal: 'Start the same application with and without the `prod` profile and see which implementation is registered.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.*;
import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        for (String[] profiles : new String[][] {{}, {"prod"}}) {
            var context = new SpringApplicationBuilder(SmsApp.class)
                .web(WebApplicationType.NONE)
                .profiles(profiles)
                .run();
            System.out.println(Arrays.toString(context.getEnvironment().getActiveProfiles()) + " -> "
                + context.getBean(SmsSender.class).describe());
            context.close();
        }
    }
}

interface SmsSender { String describe(); }

@SpringBootConfiguration
class SmsApp {
    @Bean
    @Profile("!prod")
    SmsSender loggingSender() { return () -> "messages are only logged"; }

    @Bean
    @Profile("prod")
    SmsSender gatewaySender() { return () -> "messages go to the SMS gateway"; }
}`,
          '[] -> messages are only logged\n[prod] -> messages go to the SMS gateway',
        ),
        steps: [
          'Without an active profile, `!prod` matches and only the logging sender exists.',
          'With `prod` active, the conditions flip, so there is always exactly one `SmsSender` and injection is never ambiguous.',
          'Prefer profiles for environment differences (infrastructure, credentials) and properties for feature switches.',
        ],
      },
      {
        title: 'Refusing to start with bad settings',
        goal: 'Validate configuration properties and read the binding errors.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.*;
import org.springframework.boot.context.properties.bind.validation.BindValidationException;
import org.springframework.validation.FieldError;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.*;

public class Main {
    public static void main(String[] args) {
        try {
            new SpringApplicationBuilder(UploadApp.class)
                .web(WebApplicationType.NONE)
                .properties("logging.level.root=OFF", "upload.bucket=", "upload.parallel-parts=64")
                .run();
            System.out.println("started");
        } catch (Exception e) {
            Throwable cause = e;
            while (cause != null && !(cause instanceof BindValidationException)) cause = cause.getCause();
            if (cause instanceof BindValidationException invalid) {
                invalid.getValidationErrors().getAllErrors().stream()
                    .map(error -> ((FieldError) error).getField() + ": " + error.getDefaultMessage())
                    .sorted()
                    .forEach(System.out::println);
            }
        }
    }
}

@SpringBootConfiguration
@EnableConfigurationProperties(UploadProperties.class)
class UploadApp {}

@Validated
@ConfigurationProperties("upload")
record UploadProperties(@NotBlank String bucket, @Min(1) @Max(16) int parallelParts) {}`,
          'bucket: must not be blank\nparallelParts: must be less than or equal to 16',
        ),
        steps: [
          'Both values bind (an empty string, a valid `int`), and then the constraints reject them during startup.',
          'All violations are collected, so one failed deployment reports every bad setting.',
          'In a real application the `APPLICATION FAILED TO START` report lists the property, the value, its origin and the reason.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assuming the file wins',
        text: 'A value in `application.properties` is overridden by an environment variable or a command-line argument with the same relaxed name. When a setting “does not take effect”, look for a higher-precedence source; the Actuator `env` endpoint shows where each value comes from.',
      },
      {
        title: 'Spelling environment variables like property keys',
        text: '`newsletter.batch-size` is not a valid environment variable name on most systems. Use `NEWSLETTER_BATCHSIZE` (uppercase, dots to underscores, dashes removed).',
      },
      {
        title: 'Bare numbers for durations and sizes',
        text: '`timeout=30` means 30 milliseconds for a `Duration`, which may look like a broken network. Always write the unit.',
        wrong: yaml(`client:
  timeout: 30
  max-upload: 5`),
        right: yaml(`client:
  timeout: 30s
  max-upload: 5MB`),
      },
      {
        title: 'Optional settings without defaults or validation',
        text: 'A missing key leaves a record component `null` (or `0` for primitives), and the failure appears much later. Give defaults with `@DefaultValue` or require the value with `@Validated` and constraints.',
      },
      {
        title: 'Secrets in application.yml',
        text: 'A password committed to the repository is leaked, even if a later commit removes it. Base64 is not encryption. Reference it from the environment instead: `spring.datasource.password=${DB_PASSWORD}`.',
      },
    ],
    api: [
      {
        name: '@ConfigurationProperties',
        signature: '@ConfigurationProperties("prefix") record X(...)',
        summary: 'Binds all properties under a prefix to a typed object.',
      },
      {
        name: '@EnableConfigurationProperties / @ConfigurationPropertiesScan',
        signature: '@EnableConfigurationProperties(X.class)',
        summary: 'Registers properties classes as beans (or scans for them).',
      },
      {
        name: '@Value',
        signature: '@Value("${key:default}")',
        summary: 'Injects one property, with an optional default after the colon.',
      },
      {
        name: '@DefaultValue',
        signature: '@DefaultValue("500ms") Duration backoff',
        summary: 'Default for a constructor-bound component when the key is absent.',
      },
      {
        name: '@Profile',
        signature: '@Profile("prod"), @Profile("!prod")',
        summary: 'Registers a bean or configuration class only for matching active profiles.',
      },
      {
        name: 'Duration / DataSize',
        signature: '30s, 5m, 250ms / 10MB, 512KB',
        summary: 'Typed time and size values with units in configuration.',
      },
    ],
    patterns: [
      {
        title: 'One properties record per concern',
        text: '`PaymentProperties`, `StorageProperties`, `MailProperties`: each validated, injected where needed, and documented by its types. Spring Boot’s configuration processor can generate metadata so IDEs autocomplete your own keys.',
      },
      {
        title: 'Same artifact, different environments',
        text: 'Defaults that suit local development live in `application.yml`; each environment overrides through environment variables or mounted configuration. Nothing environment-specific, and no secret, is built into the image.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: Externalized Configuration',
        'https://docs.spring.io/spring-boot/reference/features/external-config.html',
      ),
      doc(
        'Spring Boot: Profiles',
        'https://docs.spring.io/spring-boot/reference/features/profiles.html',
      ),
      doc(
        'Spring Boot: Type-safe Configuration Properties',
        'https://docs.spring.io/spring-boot/reference/features/external-config.html#features.external-config.typesafe-configuration-properties',
      ),
    ],
  },
  {
    skillId: 'sb-security',
    version: 1,
    versions:
      'Spring Security 7 with Spring Boot 4.1 on Java 21 (lambda DSL since Spring Security 6)',
    summary:
      'How Spring Security protects an application: a chain of servlet filters that authenticates each request and applies authorization rules, with hashed passwords, roles and authorities, CSRF protection and method security.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Two questions are answered for every request. Authentication: who is calling? Authorization: may this caller do this? Spring Security answers them in servlet filters that run before Spring MVC. Authentication filters (HTTP Basic, form login, bearer tokens) put the caller into the `SecurityContext`; the authorization filter then checks the rules of the `SecurityFilterChain`. A rejected request never reaches a controller.',
      },
      {
        kind: 'list',
        items: [
          '401 Unauthorized: the request is not authenticated (no or wrong credentials). The response asks for credentials with a `WWW-Authenticate` header.',
          '403 Forbidden: the caller is known but not allowed, or a protection such as CSRF rejected the request.',
        ],
      },
      {
        kind: 'code',
        caption:
          'A security filter chain in front of MockMvc, with HTTP Basic and in-memory users.',
        code: java(
          `import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import jakarta.servlet.Filter;
import java.util.Base64;

public class Main {
    public static void main(String[] args) throws Exception {
        var context = new AnnotationConfigWebApplicationContext();
        context.register(ApiSecurity.class, ProjectController.class);
        context.setServletContext(new MockServletContext());
        context.refresh();
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context)
            .addFilters(context.getBean("springSecurityFilterChain", Filter.class))
            .build();

        show(mvc, "anonymous health", get("/health"));
        show(mvc, "anonymous projects", get("/projects"));
        show(mvc, "wrong password", get("/projects").header("Authorization", basic("dana", "guess")));
        show(mvc, "dana projects", get("/projects").header("Authorization", basic("dana", "dana-secret")));
        show(mvc, "dana delete", delete("/projects/7").header("Authorization", basic("dana", "dana-secret")));
        show(mvc, "omar delete", delete("/projects/7").header("Authorization", basic("omar", "omar-secret")));
        show(mvc, "dana report", get("/reports/q3").header("Authorization", basic("dana", "dana-secret")));
        show(mvc, "omar report", get("/reports/q3").header("Authorization", basic("omar", "omar-secret")));
    }

    static void show(MockMvc mvc, String label, RequestBuilder request) throws Exception {
        System.out.println(label + ": " + mvc.perform(request).andReturn().getResponse().getStatus());
    }

    static String basic(String user, String password) {
        return "Basic " + Base64.getEncoder().encodeToString((user + ":" + password).getBytes());
    }
}

@Configuration
@EnableWebSecurity
@EnableWebMvc
class ApiSecurity {
    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/health").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/projects/**").hasRole("MANAGER")
                .requestMatchers("/reports/**").hasAuthority("REPORTS_READ")
                .anyRequest().authenticated())
            .httpBasic(Customizer.withDefaults())
            // A stateless API: credentials in every request, no session cookie, so no CSRF risk.
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable());
        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    UserDetailsService users(PasswordEncoder encoder) {
        return new InMemoryUserDetailsManager(
            User.withUsername("dana").password(encoder.encode("dana-secret")).roles("DEVELOPER").build(),
            User.withUsername("omar").password(encoder.encode("omar-secret"))
                .authorities("ROLE_MANAGER", "REPORTS_READ").build());
    }
}

@RestController
class ProjectController {
    @GetMapping("/health") String health() { return "up"; }
    @GetMapping("/projects") String projects() { return "projects"; }
    @DeleteMapping("/projects/{id}") String delete(@PathVariable long id) { return "deleted " + id; }
    @GetMapping("/reports/{name}") String report(@PathVariable String name) { return "report " + name; }
}`,
          'anonymous health: 200\nanonymous projects: 401\nwrong password: 401\ndana projects: 200\ndana delete: 403\nomar delete: 200\ndana report: 403\nomar report: 200',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Rules are checked from top to bottom, and the first matching rule decides. Specific paths therefore come first and `anyRequest()` last. A wrong password is still 401: authentication failed, so the server does not know who is calling. Dana is authenticated but has neither the `MANAGER` role nor the `REPORTS_READ` authority, so she gets 403 for those requests.',
      },
    ],
    concepts: [
      {
        term: 'Roles are authorities with a prefix',
        text: 'Spring Security stores granted authorities as strings. `roles("MANAGER")` stores `ROLE_MANAGER`, and `hasRole("MANAGER")` checks for exactly that. `authorities("REPORTS_READ")` stores the string as is, checked with `hasAuthority`. Mixing them up (`hasRole` against an authority without the prefix) denies access to everyone.',
      },
      {
        term: 'Password storage',
        text: 'Passwords are stored as slow, salted, adaptive hashes such as BCrypt, never in plain text and never with a fast hash like SHA-256. The `DelegatingPasswordEncoder` prefixes each hash with its algorithm (`{bcrypt}...`), so the algorithm can change later while old hashes keep working.',
      },
      {
        term: 'CSRF',
        text: 'Browsers send cookies automatically, even when another site submits a form to your application. CSRF protection, on by default, requires a token in state-changing requests (`POST`, `PUT`, `DELETE`) that a foreign site cannot know. Keep it for browser sessions with cookies; a stateless API whose clients send an `Authorization` header with every request does not need it.',
      },
      {
        term: 'Method security',
        text: '`@EnableMethodSecurity` lets you guard service methods with `@PreAuthorize("hasRole(\'MANAGER\')")` or expressions on arguments (`#accountId == authentication.name`). It protects the operation itself, whatever entry point (controller, message listener) calls it.',
        code: fragment(
          'java',
          `@Service
class ProjectService {
    @PreAuthorize("hasRole('MANAGER')")
    public void archive(long projectId) { ... }

    @PreAuthorize("#owner == authentication.name")
    public List<Project> projectsOf(String owner) { ... }
}`,
        ),
      },
      {
        term: 'Spring Boot defaults',
        text: 'Adding `spring-boot-starter-security` secures every endpoint immediately: form login and HTTP Basic, and a generated password for a user named `user` printed at startup, meant for development only. Declaring your own `SecurityFilterChain` and `UserDetailsService` replaces those defaults.',
      },
    ],
    examples: [
      {
        title: 'Hashing and checking passwords',
        goal: 'See why two hashes of one password differ and how encoders verify them.',
        code: java(
          `import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;

public class Main {
    public static void main(String[] args) {
        PasswordEncoder bcrypt = new BCryptPasswordEncoder();
        String first = bcrypt.encode("violet-harbor-42");
        String second = bcrypt.encode("violet-harbor-42");
        System.out.println("same hash twice: " + first.equals(second));
        System.out.println("matches: " + bcrypt.matches("violet-harbor-42", first)
            + ", wrong password: " + bcrypt.matches("violet-harbor-43", first));

        PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
        String stored = encoder.encode("violet-harbor-42");
        System.out.println("prefix: " + stored.substring(0, stored.indexOf('}') + 1));
        System.out.println("legacy plain value accepted: " + encoder.matches("old-pin", "{noop}old-pin"));
        System.out.println("legacy value should be upgraded: " + encoder.upgradeEncoding("{noop}old-pin"));
    }
}`,
          'same hash twice: false\nmatches: true, wrong password: false\nprefix: {bcrypt}\nlegacy plain value accepted: true\nlegacy value should be upgraded: true',
        ),
        steps: [
          'Every `encode` generates a new random salt, stored inside the hash, so identical passwords produce different hashes. Comparing hashes with `equals` never works; use `matches`.',
          '`matches` reads the salt and cost factor from the stored hash and hashes the candidate the same way.',
          'The delegating encoder chooses the algorithm from the prefix, so a migration can accept old values and re-hash them (with `upgradeEncoding` telling you which) when users log in.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A general rule before a specific one',
        text: 'Rules are evaluated in order. If `.requestMatchers("/**").authenticated()` comes first, the `/admin/**` rule below it is never reached and every logged-in user is an administrator. Order rules from specific to general, ending with `anyRequest()`.',
        wrong: fragment(
          'java',
          `auth.requestMatchers("/**").authenticated()
    .requestMatchers("/admin/**").hasRole("ADMIN")`,
        ),
        right: fragment(
          'java',
          `auth.requestMatchers("/admin/**").hasRole("ADMIN")
    .anyRequest().authenticated()`,
        ),
      },
      {
        title: 'Disabling CSRF for a browser application',
        text: 'Turning CSRF off because “POST requests return 403” removes the protection exactly where it matters: session cookies. Send the token from the front end (Spring Security can expose it in a cookie for JavaScript clients) instead.',
      },
      {
        title: 'Storing plain-text or fast-hashed passwords',
        text: 'A leaked table of plain or SHA-256 passwords exposes every account at once. Use `PasswordEncoderFactories.createDelegatingPasswordEncoder()` or BCrypt, Argon2 or scrypt directly.',
      },
      {
        title: 'Securing only the controller',
        text: 'URL rules protect HTTP entry points. A message listener or scheduled job calling the same service bypasses them. Sensitive operations deserve method security on the service as well.',
      },
      {
        title: 'Trusting a token because it is signed',
        text: 'A JWT signature proves the token was not changed, not that its content is secret: anyone can decode it. Never put secrets in tokens, always use HTTPS, and keep lifetimes short.',
      },
    ],
    api: [
      {
        name: 'SecurityFilterChain',
        signature: '@Bean SecurityFilterChain chain(HttpSecurity http)',
        summary: 'Declares authentication mechanisms and authorization rules for requests.',
      },
      {
        name: 'authorizeHttpRequests',
        signature: '.requestMatchers(...).hasRole(...) / hasAuthority / permitAll / authenticated',
        summary: 'Ordered request rules; the first match decides.',
      },
      {
        name: 'UserDetailsService',
        signature: 'UserDetails loadUserByUsername(String username)',
        summary: 'Loads a user with its password hash and authorities.',
      },
      {
        name: 'PasswordEncoder',
        signature: 'encode(raw), matches(raw, encoded), upgradeEncoding(encoded)',
        summary: 'Hashes and verifies passwords; BCrypt by default in the delegating encoder.',
      },
      {
        name: '@EnableMethodSecurity / @PreAuthorize',
        signature: '@PreAuthorize("hasAuthority(\'REPORTS_READ\')")',
        summary: 'Authorization checks on bean methods, evaluated before the call.',
      },
    ],
    patterns: [
      {
        title: 'Deny by default',
        text: 'End every rule set with `anyRequest().authenticated()` (or `denyAll()`), and open public paths explicitly. A forgotten new endpoint is then protected rather than public.',
      },
      {
        title: 'Resource server for APIs',
        text: 'APIs used by single-page or mobile apps usually validate OAuth 2.0 bearer tokens from an identity provider (`oauth2ResourceServer(o -> o.jwt(...))`), are stateless, and map token scopes or claims to authorities.',
      },
      {
        title: 'Expose Actuator carefully',
        text: 'Keep only `health` (and perhaps `info`) public. Endpoints such as `env`, `heapdump` or `loggers` reveal or change internals and belong behind an administrator role or a separate management port.',
      },
    ],
    docs: [
      doc(
        'Spring Security: Servlet Architecture',
        'https://docs.spring.io/spring-security/reference/servlet/architecture.html',
      ),
      doc(
        'Spring Security: Authorize HTTP Requests',
        'https://docs.spring.io/spring-security/reference/servlet/authorization/authorize-http-requests.html',
      ),
      doc(
        'Spring Security: Password Storage',
        'https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html',
      ),
      doc(
        'Spring Security: Cross Site Request Forgery',
        'https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html',
      ),
    ],
  },
  {
    skillId: 'sb-testing',
    version: 1,
    versions: 'Spring Boot 4.1 with JUnit 6 (Jupiter API), AssertJ and Mockito on Java 21',
    summary:
      'Testing a Spring Boot application at the right level: fast unit tests with JUnit, AssertJ and Mockito, web tests with MockMvc, slices for one layer, and a few full-context tests, all with independent fixtures.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most behavior lives in plain Java classes, so most tests need no Spring at all: create the class with its constructor, pass fakes or Mockito mocks, call a method, assert the result. They run in milliseconds. Tests that start Spring are reserved for what only Spring can show: request mapping and JSON, queries against a real database, and the wiring of the whole application.',
      },
      {
        kind: 'list',
        items: [
          'Unit tests: JUnit `@Test` methods, assertions from JUnit or AssertJ, collaborators replaced by Mockito.',
          'Web layer: MockMvc sends requests through Spring MVC without a server; `@WebMvcTest` starts only the web slice.',
          'Persistence: `@DataJpaTest` starts JPA against a test database and rolls back after each test.',
          'Whole application: `@SpringBootTest` starts the full context; slowest, so use few.',
        ],
      },
      {
        kind: 'code',
        caption: 'A service tested with Mockito: stubbing, verification, and one test that fails.',
        code: java(
          `import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import java.util.List;

record Invoice(String number, String email) {}

interface InvoiceRepository { List<Invoice> findUnpaidOlderThan(int days); }

interface Mailer { void send(String to, String subject); }

class ReminderService {
    private final InvoiceRepository invoices;
    private final Mailer mailer;

    ReminderService(InvoiceRepository invoices, Mailer mailer) {
        this.invoices = invoices;
        this.mailer = mailer;
    }

    int sendReminders() {
        List<Invoice> overdue = invoices.findUnpaidOlderThan(30);
        overdue.forEach(i -> mailer.send(i.email(), "Invoice " + i.number() + " is overdue"));
        return overdue.size();
    }
}

class ReminderServiceTest {
    InvoiceRepository invoices = mock(InvoiceRepository.class);
    Mailer mailer = mock(Mailer.class);
    ReminderService service = new ReminderService(invoices, mailer);

    @Test
    void remindsEveryOverdueCustomer() {
        when(invoices.findUnpaidOlderThan(30)).thenReturn(List.of(
            new Invoice("A-17", "ana@example.org"), new Invoice("B-4", "bo@example.org")));

        assertThat(service.sendReminders()).isEqualTo(2);
        verify(mailer).send("ana@example.org", "Invoice A-17 is overdue");
        verify(mailer, times(2)).send(anyString(), startsWith("Invoice "));
    }

    @Test
    void sendsNothingWhenNothingIsOverdue() {
        assertThat(service.sendReminders()).isZero();   // unstubbed: Mockito returns an empty list
        verifyNoInteractions(mailer);
    }

    @Test
    void remindsAfterTwoWeeks() {
        when(invoices.findUnpaidOlderThan(14)).thenReturn(List.of(new Invoice("C-9", "cy@example.org")));
        assertThat(service.sendReminders()).isEqualTo(1);
    }
}`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'The first two tests pass. The last one fails: it stubs the call with 14, but the service asks for 30. Stubs match arguments with `equals`, so the real call is unstubbed and returns Mockito’s default, an empty list. The failing test documents a disagreement between the test and the code: one of them has the wrong threshold.',
      },
      {
        kind: 'paragraph',
        text: 'The examples below run test classes with the JUnit Platform launcher, the same engine Maven, Gradle and IDEs use, and print a summary.',
      },
    ],
    concepts: [
      {
        term: 'Test independence',
        text: 'JUnit creates a new instance of the test class for every test method, and the order of tests is not something to rely on. Build fixtures in fields or in `@BeforeEach`; avoid `static` mutable state, and clean up shared resources (database rows, files) before or after each test.',
      },
      {
        term: 'Mockito defaults and matchers',
        text: 'An unstubbed method returns an “empty” value: `null` for objects, `0`, `false`, empty collections and `Optional.empty()`. Argument matchers such as `any()`, `anyString()` and `eq(...)` widen a stub or a verification; once one argument uses a matcher, all arguments must.',
      },
      {
        term: 'Verify outcomes, not every call',
        text: 'Assert what the code produces (return values, saved state, sent messages) and verify interactions only when the interaction is the outcome, like a mail being sent. Tests that verify every internal call break on harmless refactorings and still miss wrong results.',
      },
      {
        term: 'Test slices',
        text: '`@WebMvcTest(OrderController.class)` loads controllers, advice, converters and validation, and provides a `MockMvc`; services are replaced with `@MockitoBean` (which replaces the older `@MockBean`). `@DataJpaTest` loads entities and repositories with an embedded database and rolls back each test’s transaction.',
      },
      {
        term: 'Full-context tests',
        text: '`@SpringBootTest` starts the whole application, catching wiring and configuration mistakes that slices cannot. With `@AutoConfigureMockMvc` it also provides a `MockMvc`. Spring caches contexts between test classes with the same configuration, so keep that configuration uniform to stay fast.',
      },
    ],
    syntax: [
      {
        title: 'Slice and full-context tests',
        code: fragment(
          'java',
          `@WebMvcTest(OrderController.class)
class OrderControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean OrderService orders;              // replaces the real bean

    @Test
    void unknownOrderIs404() throws Exception {
        when(orders.find(9L)).thenReturn(Optional.empty());
        mvc.perform(get("/orders/9")).andExpect(status().isNotFound());
    }
}

@DataJpaTest                                       // JPA only, rolled back after each test
class OrderRepositoryTest { @Autowired OrderRepository repository; ... }

@SpringBootTest                                    // the whole application
@AutoConfigureMockMvc
class ApplicationTest { @Autowired MockMvc mvc; ... }`,
        ),
      },
    ],
    examples: [
      {
        title: 'Testing a controller with MockMvc',
        goal: 'Check statuses, headers and JSON fields of a controller, with a fresh fake repository for each test.',
        code: java(
          `import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.*;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(TaskControllerTest.class)).build(), listener);
        var summary = listener.getSummary();
        System.out.println(summary.getTestsSucceededCount() + " passed, " + summary.getTestsFailedCount() + " failed");
    }
}

record Task(int id, String title) {}
record NewTask(String title) {}

class TaskStore {
    private final List<Task> tasks = new ArrayList<>();
    Task add(String title) { Task t = new Task(tasks.size() + 1, title); tasks.add(t); return t; }
    List<Task> all() { return List.copyOf(tasks); }
}

@RestController
@RequestMapping("/tasks")
class TaskController {
    private final TaskStore store;
    TaskController(TaskStore store) { this.store = store; }

    @PostMapping
    ResponseEntity<Task> add(@RequestBody NewTask body) {
        Task task = store.add(body.title());
        return ResponseEntity.created(java.net.URI.create("/tasks/" + task.id())).body(task);
    }

    @GetMapping
    List<Task> all() { return store.all(); }
}

class TaskControllerTest {
    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new TaskController(new TaskStore())).build();
    }

    @Test
    void createsTask() throws Exception {
        mvc.perform(post("/tasks").contentType(MediaType.APPLICATION_JSON).content("{\\"title\\":\\"Water plants\\"}"))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", "/tasks/1"))
            .andExpect(jsonPath("$.title").value("Water plants"));
    }

    @Test
    void startsEmpty() throws Exception {
        mvc.perform(get("/tasks"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
    }
}`,
          '2 passed, 0 failed',
        ),
        steps: [
          '`@BeforeEach` builds a new store and controller for every test, so `startsEmpty` passes whichever test runs first.',
          'MockMvc goes through mapping, JSON conversion and status handling, which a direct method call would skip.',
          '`jsonPath` checks fields by meaning, so the test does not break if Jackson changes the order or spacing of the JSON.',
        ],
      },
      {
        title: 'Expected exceptions and expressive assertions',
        goal: 'Assert that invalid input is rejected and that a result has the right content.',
        code: java(
          `import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.*;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;
import static org.assertj.core.api.Assertions.*;
import static org.junit.jupiter.api.Assertions.assertThrows;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(TagParserTest.class)).build(), listener);
        var summary = listener.getSummary();
        System.out.println(summary.getTestsSucceededCount() + " passed, " + summary.getTestsFailedCount() + " failed");
        summary.getFailures().forEach(f -> System.out.println("failed: " + f.getTestIdentifier().getDisplayName()));
    }
}

class TagParser {
    List<String> parse(String input) {
        if (input.isBlank()) throw new IllegalArgumentException("no tags");
        return Arrays.stream(input.split(",")).map(String::trim).map(String::toLowerCase).distinct().sorted().toList();
    }
}

class TagParserTest {
    TagParser parser = new TagParser();

    @Test
    void normalizesAndSorts() {
        assertThat(parser.parse(" Java, spring ,java")).containsExactly("java", "spring");
    }

    @Test
    void rejectsBlankInput() {
        var e = assertThrows(IllegalArgumentException.class, () -> parser.parse("  "));
        assertThat(e).hasMessage("no tags");
    }

    @Test
    void keepsInputOrder() {
        assertThat(parser.parse("web,api")).containsExactly("web", "api");
    }
}`,
          '2 passed, 1 failed\nfailed: keepsInputOrder()',
        ),
        steps: [
          '`containsExactly` checks the elements and their order; the parser sorts, so `keepsInputOrder` states a behavior the code does not have.',
          '`assertThrows` returns the exception, so the message can be checked too. AssertJ offers the same with `assertThatThrownBy`.',
          'If order does not matter, `containsExactlyInAnyOrder` says so and the test stops depending on it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Starting the full application for every test',
        text: '`@SpringBootTest` on every class makes the suite slow and failures hard to locate. Test logic with plain unit tests, layers with slices, and keep a handful of full-context tests for wiring.',
      },
      {
        title: 'Mocking the repository to test a query',
        text: 'A mocked repository returns whatever the test says, so the query itself is never executed. Test queries with `@DataJpaTest` against a real (embedded or containerized) database.',
      },
      {
        title: 'Shared mutable fixtures',
        text: 'A `static` list or a database row created by one test and read by another makes results depend on execution order. Create fixtures per test with `@BeforeEach`, or roll back after each test.',
      },
      {
        title: 'Hidden time and randomness',
        text: 'Code that calls `LocalDate.now()` passes on weekdays and fails on weekends. Inject a `Clock` and use `Clock.fixed(...)` in tests.',
      },
      {
        title: 'Swapped expected and actual',
        text: 'JUnit’s `assertEquals(expected, actual)` takes the expected value first; swapping them produces misleading failure messages. AssertJ’s `assertThat(actual).isEqualTo(expected)` avoids the confusion.',
      },
    ],
    api: [
      {
        name: '@Test / @BeforeEach / @AfterEach',
        signature: 'org.junit.jupiter.api',
        summary: 'Test methods and per-test setup and teardown.',
      },
      {
        name: 'assertThat (AssertJ)',
        signature: 'assertThat(list).containsExactly(...), assertThatThrownBy(() -> ...)',
        summary: 'Fluent, readable assertions with detailed failure messages.',
      },
      {
        name: 'Mockito',
        signature:
          'mock(T.class), when(...).thenReturn(...), verify(mock).call(...), verifyNoInteractions',
        summary: 'Create test doubles, stub answers and verify interactions.',
      },
      {
        name: 'MockMvc',
        signature:
          'mvc.perform(get("/x")).andExpect(status().isOk()).andExpect(jsonPath("$.a").value(1))',
        summary: 'Sends requests through Spring MVC and asserts on the response.',
      },
      {
        name: '@WebMvcTest / @DataJpaTest / @SpringBootTest',
        signature: '@WebMvcTest(Controller.class)',
        summary: 'Web slice, JPA slice and full application context.',
      },
      {
        name: '@MockitoBean',
        signature: '@MockitoBean OrderService orders',
        summary: 'Replaces a bean in a Spring test context with a Mockito mock.',
      },
    ],
    patterns: [
      {
        title: 'The test pyramid',
        text: 'Many fast unit tests, fewer slice tests, very few full-context or end-to-end tests. Each level tests what the cheaper level cannot.',
      },
      {
        title: 'Real databases in tests',
        text: 'Embedded databases differ from production in SQL dialect and behavior. Testcontainers starts the real database in Docker, and Spring Boot’s `@ServiceConnection` wires it in without hand-written properties.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: Testing',
        'https://docs.spring.io/spring-boot/reference/testing/index.html',
      ),
      doc(
        'Spring Boot: Testing Spring Boot Applications',
        'https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html',
      ),
      doc(
        'Spring Framework: MockMvc',
        'https://docs.spring.io/spring-framework/reference/testing/mockmvc.html',
      ),
    ],
  },
  {
    skillId: 'sb-operations',
    version: 1,
    versions: 'Spring Boot 4.1 with Actuator on Java 21',
    summary:
      'Running a Spring Boot service in production: an executable jar in a container, configurable logging, health checks and Kubernetes probes through Actuator, careful endpoint exposure and reading startup failures.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The Spring Boot Maven or Gradle plugin packages the application as one executable jar that contains the code, every dependency and an embedded web server: `java -jar app.jar` starts it. The same jar, or a container image built from it, is promoted from test to production unchanged; only external configuration differs.',
      },
      {
        kind: 'paragraph',
        text: 'Once it runs, operators need to know what it is doing. Logs say what happened, metrics say how much and how fast, health endpoints say whether the instance can serve. Spring Boot configures Logback through SLF4J, and the Actuator module (`spring-boot-starter-actuator`) adds health, info, metrics and other endpoints under `/actuator`.',
      },
      {
        kind: 'code',
        caption: 'Log levels per package, set as properties, with SLF4J placeholders.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class Main {
    public static void main(String[] args) {
        new SpringApplicationBuilder(BillingApp.class)
            .web(WebApplicationType.NONE)
            .properties(
                "logging.level.root=WARN",
                "logging.level.com.acme.billing=DEBUG",
                "logging.level.com.acme.billing.pdf=ERROR")
            .run()
            .close();

        Logger job = LoggerFactory.getLogger("com.acme.billing.InvoiceJob");
        Logger pdf = LoggerFactory.getLogger("com.acme.billing.pdf.PdfRenderer");
        Logger api = LoggerFactory.getLogger("com.acme.web.InvoiceApi");

        job.debug("invoice {} totals {} EUR", 1042, "19.90");
        job.trace("raw invoice payload");
        pdf.warn("font fallback used");
        pdf.error("rendering failed for invoice {}", 1042);
        api.info("GET /invoices/1042");
        api.warn("slow response: {} ms", 2300);
    }
}

@SpringBootConfiguration
class BillingApp {}`,
          'DEBUG InvoiceJob - invoice 1042 totals 19.90 EUR\nERROR PdfRenderer - rendering failed for invoice 1042\nWARN InvoiceApi - slow response: 2300 ms',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Each logger inherits the level of the closest configured ancestor in the dotted name: `InvoiceJob` gets DEBUG from `com.acme.billing` (TRACE is still below it), `PdfRenderer` gets ERROR from the more specific `com.acme.billing.pdf`, and `InvoiceApi` falls back to the root level WARN. (The runner prints the level, the short logger name and the message; Spring Boot’s default pattern also has a timestamp, the thread and more.)',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Levels can be changed at run time through the Actuator `loggers` endpoint, which is handy for turning on DEBUG for one package during an incident, and turning it off again.',
      },
    ],
    concepts: [
      {
        term: 'Logging practice',
        text: 'Use placeholders (`log.info("order {} shipped", id)`): the message is only formatted when the level is enabled. Pass an exception as the last argument to get its stack trace. Never log passwords, tokens, card numbers or whole request bodies, and do not use `System.out`, which bypasses levels, formats and appenders.',
      },
      {
        term: 'Health',
        text: '`/actuator/health` aggregates `HealthIndicator` beans (database, disk space, your own). The overall status is the worst one, and `DOWN` or `OUT_OF_SERVICE` answer 503, which load balancers understand. Details are hidden unless `management.endpoint.health.show-details` allows them.',
      },
      {
        term: 'Liveness and readiness',
        text: 'Liveness says the process is working and should not be restarted; readiness says it can take traffic. Spring Boot exposes them as `/actuator/health/liveness` and `/actuator/health/readiness` (automatically on Kubernetes). The application is live once the context has started and ready only after the runners have finished. External systems such as the database belong in readiness, never in liveness: an outage would otherwise restart every instance at once.',
      },
      {
        term: 'Endpoint exposure',
        text: 'Over HTTP only `health` is exposed by default. `management.endpoints.web.exposure.include` adds others; values in `env` and `configprops` are masked by default. Treat endpoints such as `env`, `heapdump`, `threaddump` and `loggers` as administrative: protect them or serve them on a separate `management.server.port`.',
        code: text(`management.endpoints.web.exposure.include=health,info,prometheus
management.endpoint.health.show-details=when-authorized
management.endpoint.health.probes.enabled=true`),
      },
      {
        term: 'Graceful shutdown',
        text: 'On SIGTERM the embedded server stops accepting new requests and lets active ones finish (graceful shutdown is the default since Spring Boot 3.4), bounded by `spring.lifecycle.timeout-per-shutdown-phase`. Together with readiness probes this lets a platform roll out new versions without dropping requests.',
      },
    ],
    examples: [
      {
        title: 'A custom health indicator',
        goal: 'Report replication lag as health, with details, and see how the status is derived.',
        code: java(
          `import org.springframework.boot.health.contributor.*;
import java.util.function.IntSupplier;

public class Main {
    public static void main(String[] args) {
        for (int lag : new int[] {2, 45, -1}) {
            System.out.println(new ReplicaLagHealthIndicator(() -> lag).health());
        }
    }
}

class ReplicaLagHealthIndicator implements HealthIndicator {
    private final IntSupplier lagSeconds;
    ReplicaLagHealthIndicator(IntSupplier lagSeconds) { this.lagSeconds = lagSeconds; }

    @Override
    public Health health() {
        int lag = lagSeconds.getAsInt();
        if (lag < 0) return Health.unknown().withDetail("reason", "replica not reporting").build();
        Health.Builder builder = lag > 30 ? Health.outOfService() : Health.up();
        return builder.withDetail("lagSeconds", lag).build();
    }
}`,
          'UP {lagSeconds=2}\nOUT_OF_SERVICE {lagSeconds=45}\nUNKNOWN {reason=replica not reporting}',
        ),
        steps: [
          'Registered as a bean, the indicator becomes the `replicaLag` component of `/actuator/health`: the bean name without its `HealthIndicator` suffix.',
          'A status of `OUT_OF_SERVICE` makes the aggregated endpoint answer 503, so the instance is taken out of rotation while it lags.',
          'Health checks run often: keep them fast and free of side effects, for example a cached value rather than a query per call.',
        ],
      },
      {
        title: 'Taking an instance out of rotation',
        goal: 'Read and change the availability state that the probes report.',
        code: java(
          `import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.availability.ApplicationAvailabilityAutoConfiguration;
import org.springframework.boot.availability.*;
import org.springframework.boot.builder.SpringApplicationBuilder;

public class Main {
    public static void main(String[] args) {
        var context = new SpringApplicationBuilder(CatalogApp.class).web(WebApplicationType.NONE).run();
        ApplicationAvailability availability = context.getBean(ApplicationAvailability.class);
        System.out.println("after startup: " + availability.getLivenessState() + ", " + availability.getReadinessState());

        // A cache rebuild starts; new traffic should go to other instances meanwhile.
        AvailabilityChangeEvent.publish(context, ReadinessState.REFUSING_TRAFFIC);
        System.out.println("rebuilding: " + availability.getLivenessState() + ", " + availability.getReadinessState());

        AvailabilityChangeEvent.publish(context, ReadinessState.ACCEPTING_TRAFFIC);
        System.out.println("done: " + availability.getReadinessState());
        context.close();
    }
}

@SpringBootConfiguration
@ImportAutoConfiguration(ApplicationAvailabilityAutoConfiguration.class)
class CatalogApp {}`,
          'after startup: CORRECT, ACCEPTING_TRAFFIC\nrebuilding: CORRECT, REFUSING_TRAFFIC\ndone: ACCEPTING_TRAFFIC',
        ),
        steps: [
          'After `run` returns, the application is live (`CORRECT`) and ready (`ACCEPTING_TRAFFIC`).',
          'Publishing `REFUSING_TRAFFIC` makes the readiness probe fail, so the platform stops routing requests here, while liveness stays `CORRECT` and the instance is not restarted.',
          'A real application would publish these events from the component doing the work, after injecting the `ApplicationEventPublisher`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Exposing every Actuator endpoint',
        text: '`management.endpoints.web.exposure.include=*` on a public port can reveal configuration, environment names, heap contents and internal URLs. Expose what monitoring needs and secure the rest.',
      },
      {
        title: 'Checking dependencies in the liveness probe',
        text: 'If liveness fails whenever the database is down, the platform restarts all instances during a database outage, which only delays recovery. Put dependencies in readiness.',
      },
      {
        title: 'Building log messages by concatenation',
        text: '`log.debug("cart: " + cart.dump())` builds the string even when DEBUG is off. Use placeholders, and for expensive values guard with `log.isDebugEnabled()` or pass a supplier through the fluent API.',
        wrong: fragment(
          'java',
          'log.error("payment failed: " + e.getMessage());   // stack trace lost',
        ),
        right: fragment(
          'java',
          'log.error("payment {} failed", paymentId, e);       // message plus stack trace',
        ),
      },
      {
        title: 'Running with DEBUG or debug=true in production',
        text: 'Verbose logging floods storage, slows the service and may write sensitive data. Run at INFO (or WARN for noisy libraries) and raise single packages temporarily when needed.',
      },
      {
        title: 'Misreading “Port 8080 was already in use”',
        text: 'Another process (often another instance of the same application) holds the port. Stop it or start this instance with another `server.port`; in tests, `server.port=0` picks a free port.',
      },
    ],
    api: [
      {
        name: 'logging.level.<logger>',
        signature: 'logging.level.com.acme=DEBUG, logging.level.root=WARN',
        summary: 'Minimum level per logger name; the closest configured ancestor applies.',
      },
      {
        name: 'HealthIndicator',
        signature: 'Health health() -> Health.up().withDetail("k", v).build()',
        summary: 'Contributes a status and details to `/actuator/health`.',
      },
      {
        name: 'AvailabilityChangeEvent',
        signature: 'AvailabilityChangeEvent.publish(context, ReadinessState.REFUSING_TRAFFIC)',
        summary: 'Changes the liveness or readiness state reported by the probes.',
      },
      {
        name: 'management.endpoints.web.exposure.include',
        signature: 'management.endpoints.web.exposure.include=health,info',
        summary: 'Which Actuator endpoints are reachable over HTTP.',
      },
      {
        name: 'server.shutdown',
        signature: 'server.shutdown=graceful, spring.lifecycle.timeout-per-shutdown-phase=20s',
        summary: 'How the web server stops when the application is asked to shut down.',
      },
    ],
    patterns: [
      {
        title: 'Container-ready services',
        text: 'Build one image per version (`mvn spring-boot:build-image` uses Cloud Native Buildpacks and layered jars, so dependency layers are cached), run as a non-root user, configure through environment variables, log to standard output as structured JSON (`logging.structured.format.console=ecs`), and let the platform collect logs.',
      },
      {
        title: 'Reading the failure report',
        text: 'When startup fails, Spring Boot prints `APPLICATION FAILED TO START` with a description and an action, for example a missing bean with its injection point, or a property that cannot be bound. Read that block first; the stack trace below it is the detail.',
        code: text(`***************************
APPLICATION FAILED TO START
***************************

Description:

Parameter 0 of constructor in com.acme.billing.InvoiceJob required a bean of type
'com.acme.billing.TaxRates' that could not be found.

Action:

Consider defining a bean of type 'com.acme.billing.TaxRates' in your configuration.`),
      },
    ],
    docs: [
      doc(
        'Spring Boot: Logging',
        'https://docs.spring.io/spring-boot/reference/features/logging.html',
      ),
      doc(
        'Spring Boot: Endpoints',
        'https://docs.spring.io/spring-boot/reference/actuator/endpoints.html',
      ),
      doc(
        'Spring Boot: Kubernetes Probes',
        'https://docs.spring.io/spring-boot/reference/features/spring-application.html#features.spring-application.application-availability',
      ),
      doc(
        'Spring Boot: Graceful Shutdown',
        'https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html',
      ),
    ],
  },
  {
    skillId: 'sb-architecture',
    version: 1,
    versions: 'Spring Boot 4.1 on Java 21 (the principles are framework-independent)',
    summary:
      'Structuring a Spring Boot application so it stays changeable: dependencies that point toward the domain, feature modules with clear boundaries, application events, and integration patterns that cope with failures and duplicates.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Architecture is mostly about the direction of dependencies. Business rules are the most valuable and the most stable part of an application, so they should not depend on the parts that change for other reasons: the web framework, the database schema, a payment provider’s API. In a hexagonal (ports and adapters) structure, the domain defines interfaces (ports) for what it needs, and adapters at the edge implement them.',
      },
      {
        kind: 'code',
        caption:
          'A domain service with a port, and an adapter that translates an external format into domain terms.',
        code: java(
          `import java.math.BigDecimal;
import java.util.*;

public class Main {
    public static void main(String[] args) {
        // Production wiring: the adapter talks to the provider (simulated here).
        var provider = new FakeProviderClient(Map.of("EURUSD", "1.0850", "EURGBP", "0.8420"));
        var pricing = new PriceService(new ProviderRatesAdapter(provider));
        System.out.println(pricing.priceIn(new BigDecimal("40.00"), "USD"));
        System.out.println(pricing.priceIn(new BigDecimal("40.00"), "GBP"));

        // Test wiring: the domain runs with an in-memory port implementation.
        var testPricing = new PriceService(currency -> Optional.of(new BigDecimal("2")));
        System.out.println(testPricing.priceIn(new BigDecimal("40.00"), "XYZ"));
    }
}

// ---- domain: knows nothing about providers, HTTP or JSON
interface ExchangeRates {                       // port, owned by the domain
    Optional<BigDecimal> eurTo(String currency);
}

class PriceService {
    private final ExchangeRates rates;
    PriceService(ExchangeRates rates) { this.rates = rates; }

    String priceIn(BigDecimal eur, String currency) {
        return rates.eurTo(currency)
            .map(rate -> eur.multiply(rate).setScale(2, java.math.RoundingMode.HALF_UP) + " " + currency)
            .orElse("no rate for " + currency);
    }
}

// ---- adapter: the only code that knows the provider's pair codes and string numbers
interface ProviderClient { String quote(String pair); }

class FakeProviderClient implements ProviderClient {
    private final Map<String, String> quotes;
    FakeProviderClient(Map<String, String> quotes) { this.quotes = quotes; }
    public String quote(String pair) { return quotes.get(pair); }
}

class ProviderRatesAdapter implements ExchangeRates {
    private final ProviderClient client;
    ProviderRatesAdapter(ProviderClient client) { this.client = client; }

    public Optional<BigDecimal> eurTo(String currency) {
        String raw = client.quote("EUR" + currency);
        return raw == null ? Optional.empty() : Optional.of(new BigDecimal(raw));
    }
}`,
          '43.40 USD\n33.68 GBP\n80.00 XYZ',
        ),
      },
      {
        kind: 'paragraph',
        text: '`PriceService` depends only on `ExchangeRates`, an interface in its own package. The adapter depends on the domain, never the other way around. When the provider changes its format, one adapter class changes; when the domain is tested, no network is involved. In Spring, the adapter is a `@Component` and the domain service receives it through constructor injection.',
      },
    ],
    concepts: [
      {
        term: 'Layered and hexagonal structure',
        text: 'Controllers, services and repositories are layers; hexagonal architecture adds the rule that the domain owns the interfaces it needs (repositories, gateways) and outer code implements them. Either way, entities and services should not import web, messaging or vendor SDK types.',
      },
      {
        term: 'Package by feature',
        text: 'Packages such as `orders`, `billing` and `catalog`, each containing its controller, service, repository and model, keep related code together. Package-private classes hide a feature’s internals; only a small public API (a service, events, DTOs) is used by other features. Catch-all `utils` or `common` packages tend to become hidden coupling.',
      },
      {
        term: 'Modular monolith first',
        text: 'One deployable with well-separated modules gives most of the benefits of microservices (clear ownership, independent evolution) without network calls, distributed transactions and operational overhead. Modules that never touch each other’s tables or internals can be extracted later when a real need appears: independent scaling, separate teams, different release cycles.',
      },
      {
        term: 'Application events',
        text: '`ApplicationEventPublisher.publishEvent(...)` lets a module announce that something happened without knowing who reacts. By default listeners run synchronously in the publisher’s thread and transaction: decoupled code, but not decoupled execution, and a failing listener fails the publisher. `@TransactionalEventListener` runs a listener after the commit; `@Async` moves it to another thread.',
      },
      {
        term: 'Integration that survives failures',
        text: 'Remote calls fail, time out and are retried; brokers deliver messages at least once. Every consumer with side effects must be idempotent (remember processed message ids, or make the operation naturally repeatable), every call needs a timeout, and state changes plus outgoing messages are kept consistent with an outbox table.',
      },
    ],
    examples: [
      {
        title: 'Decoupling modules with events',
        goal: 'Publish a domain event, see the listeners run synchronously in order, and see what a failing listener does to the publisher.',
        code: java(
          `import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;

public class Main {
    public static void main(String[] args) {
        var context = new AnnotationConfigApplicationContext(
            MembershipService.class, WelcomeMail.class, BadgePrinter.class);
        MembershipService members = context.getBean(MembershipService.class);
        members.join("Lena");
        try {
            members.join("");
        } catch (IllegalStateException e) {
            System.out.println("join failed: " + e.getMessage());
        }
        context.close();
    }
}

record MemberJoined(String name) {}

class MembershipService {
    private final ApplicationEventPublisher events;
    MembershipService(ApplicationEventPublisher events) { this.events = events; }

    void join(String name) {
        System.out.println("saved member '" + name + "'");
        events.publishEvent(new MemberJoined(name));
        System.out.println("join finished for '" + name + "'");
    }
}

class WelcomeMail {
    @EventListener
    @Order(1)
    void on(MemberJoined event) { System.out.println("welcome mail to '" + event.name() + "'"); }
}

class BadgePrinter {
    @EventListener
    @Order(2)
    void on(MemberJoined event) {
        if (event.name().isEmpty()) throw new IllegalStateException("badge printer needs a name");
        System.out.println("badge printed for '" + event.name() + "'");
    }
}`,
          "saved member 'Lena'\nwelcome mail to 'Lena'\nbadge printed for 'Lena'\njoin finished for 'Lena'\nsaved member ''\nwelcome mail to ''\njoin failed: badge printer needs a name",
        ),
        steps: [
          '`MembershipService` does not know the mail or badge modules; adding a listener needs no change to it.',
          'Both listeners run inside `publishEvent`, in `@Order` order, before `join` continues.',
          'The second listener throws, the exception propagates through `publishEvent`, and `join` never finishes. If `join` were transactional, the member would be rolled back because of a badge printer.',
          'Side effects that must not break the use case belong in `@TransactionalEventListener` (after commit), asynchronous listeners, or a message broker, each with its own error handling.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Returning entities from controllers',
        text: 'Serializing JPA entities couples the API to the database schema, exposes internal fields and can trigger lazy loading during JSON writing. Map to response DTOs at the edge.',
      },
      {
        title: 'Reaching into another module’s repository',
        text: 'When `billing` injects `catalog`’s repository and entities, catalog can no longer change its tables without breaking billing. Expose a service method or an event from catalog and keep its persistence private.',
      },
      {
        title: 'Splitting into microservices to fix a messy code base',
        text: 'Unclear boundaries do not become clear by adding a network between them; they become a distributed mess with partial failures and inconsistent data. Clean up the modules first; extract a service only for a concrete reason.',
      },
      {
        title: 'Sharing one database schema between services',
        text: 'A shared schema is an unversioned contract: one team’s migration breaks another service at run time. Each service owns its data and shares it through an API or events.',
      },
      {
        title: 'Assuming exactly-once delivery',
        text: 'Brokers and HTTP retries deliver duplicates. A consumer that charges a card twice on redelivery is a bug in the consumer. Store processed message ids (in the same transaction as the effect) and skip repeats.',
      },
    ],
    api: [
      {
        name: 'ApplicationEventPublisher',
        signature: 'publisher.publishEvent(new OrderPlaced(id))',
        summary: 'Publishes an event to all matching listeners in the context.',
      },
      {
        name: '@EventListener',
        signature: '@EventListener void on(OrderPlaced event)',
        summary: 'Marks a bean method as a synchronous listener for an event type.',
      },
      {
        name: '@TransactionalEventListener',
        signature: '@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)',
        summary: 'Runs the listener at a transaction phase, by default after a successful commit.',
      },
      {
        name: '@Async',
        signature: '@Async @EventListener void on(...)',
        summary: 'Runs the method on a task executor (requires `@EnableAsync`).',
      },
    ],
    patterns: [
      {
        title: 'Events after commit',
        text: 'Publish domain events inside the transaction and react with `@TransactionalEventListener`: the mail goes out only if the order was really saved. Without an active transaction such a listener is skipped unless `fallbackExecution = true`.',
        code: fragment(
          'java',
          `@Component
class ShippingNotifications {
    @TransactionalEventListener            // AFTER_COMMIT by default
    void on(OrderPlaced event) {
        mailer.send(event.customerEmail(), "Your order " + event.orderId() + " is confirmed");
    }
}`,
        ),
      },
      {
        title: 'Anti-corruption layer',
        text: 'An adapter in front of each external system translates its codes, units and quirks into the domain’s vocabulary and maps unknown values to safe defaults. When the external API changes, only the adapter changes.',
      },
      {
        title: 'Asynchronous integration',
        text: 'Instead of calling inventory, shipping and billing synchronously during checkout (and failing when any of them is slow), the order service records the order and publishes an event; the other services consume it at their own pace and new consumers can be added without changing the publisher.',
      },
    ],
    docs: [
      doc(
        'Spring Boot: Structuring Your Code',
        'https://docs.spring.io/spring-boot/reference/using/structuring-your-code.html',
      ),
      doc(
        'Spring Framework: Standard and Custom Events',
        'https://docs.spring.io/spring-framework/reference/core/beans/context-introduction.html#context-functionality-events',
      ),
      doc(
        'Spring Framework: Transaction-bound Events',
        'https://docs.spring.io/spring-framework/reference/data-access/transaction/event.html',
      ),
      doc('Spring Modulith', 'https://docs.spring.io/spring-modulith/reference/index.html'),
    ],
  },
];
