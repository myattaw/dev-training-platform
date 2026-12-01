import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, java, text } from '../helpers';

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
];
