/**
 * Generates the web IDE's Java and C# completion catalogs from the runner
 * images (Spring Boot's pinned class path; the ASP.NET Core shared framework),
 * so every class, method, signature and return type the editor offers exists
 * in the exact versions learners compile against.
 *
 *   npx tsx content/scripts/editor-catalog/generate.ts           # both
 *   npx tsx content/scripts/editor-catalog/generate.ts csharp    # one
 *
 * Needs Docker and the runner images (npm run web-runners:build). The output is
 * committed (apps/web/.../editor/catalog/*-api.json): regenerate it when a
 * runner's framework version changes. editor/library.spec.ts checks the
 * versions and the editor's hand-written symbol lists against the catalogs.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEB_RUNNER_IMAGES } from '@pracstack/web-runner';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const out = join(root, 'apps/web/src/app/features/web-challenges/editor/catalog/java-api.json');

/** The classes offered (their supertypes are added for inherited members). */
export const JAVA_CLASSES = `
java.lang.Object java.lang.String java.lang.StringBuilder java.lang.CharSequence java.lang.Integer
java.lang.Long java.lang.Double java.lang.Boolean java.lang.Character java.lang.Math java.lang.Number
java.lang.Comparable java.lang.Iterable java.lang.Enum java.lang.Record java.lang.System
java.lang.Throwable java.lang.Exception java.lang.RuntimeException java.lang.IllegalArgumentException
java.lang.IllegalStateException java.lang.UnsupportedOperationException java.lang.NumberFormatException
java.util.List java.util.Map java.util.Map$Entry java.util.Set java.util.Collection java.util.Iterator
java.util.Deque java.util.Queue java.util.ArrayList java.util.LinkedList java.util.HashMap
java.util.LinkedHashMap java.util.TreeMap java.util.HashSet java.util.LinkedHashSet java.util.TreeSet
java.util.ArrayDeque java.util.Optional java.util.Collections java.util.Arrays java.util.Objects
java.util.UUID java.util.Locale java.util.Base64 java.util.Base64$Encoder java.util.Base64$Decoder
java.util.Comparator java.util.AbstractMap$SimpleEntry
java.util.stream.Collectors java.util.stream.Stream java.util.stream.IntStream
java.util.function.Function java.util.function.BiFunction java.util.function.Supplier
java.util.function.Consumer java.util.function.Predicate
java.util.regex.Pattern java.util.regex.Matcher
java.util.concurrent.ConcurrentHashMap java.util.concurrent.atomic.AtomicLong
java.util.concurrent.atomic.AtomicInteger
java.math.BigDecimal java.math.BigInteger java.math.RoundingMode
java.time.LocalDate java.time.LocalDateTime java.time.LocalTime java.time.Instant java.time.Duration
java.time.Clock java.time.ZoneOffset java.time.format.DateTimeFormatter
java.time.format.DateTimeParseException
java.net.URI java.io.PrintWriter java.io.StringWriter
java.security.SecureRandom java.security.GeneralSecurityException
javax.crypto.SecretKeyFactory javax.crypto.SecretKey javax.crypto.spec.PBEKeySpec
org.springframework.http.ResponseEntity org.springframework.http.ResponseEntity$BodyBuilder
org.springframework.http.ResponseEntity$HeadersBuilder org.springframework.http.HttpHeaders
org.springframework.http.MediaType org.springframework.http.ProblemDetail
org.springframework.http.HttpStatus org.springframework.http.HttpStatusCode
org.springframework.http.converter.HttpMessageNotReadableException
org.springframework.web.bind.annotation.RestController
org.springframework.web.bind.annotation.RequestMapping
org.springframework.web.bind.annotation.GetMapping org.springframework.web.bind.annotation.PostMapping
org.springframework.web.bind.annotation.PutMapping org.springframework.web.bind.annotation.PatchMapping
org.springframework.web.bind.annotation.DeleteMapping
org.springframework.web.bind.annotation.PathVariable
org.springframework.web.bind.annotation.RequestParam
org.springframework.web.bind.annotation.RequestBody
org.springframework.web.bind.annotation.RequestHeader
org.springframework.web.bind.annotation.RequestAttribute
org.springframework.web.bind.annotation.ResponseStatus
org.springframework.web.bind.annotation.ResponseBody
org.springframework.web.bind.annotation.ExceptionHandler
org.springframework.web.bind.annotation.RestControllerAdvice
org.springframework.web.bind.annotation.ControllerAdvice
org.springframework.web.bind.annotation.CrossOrigin
org.springframework.web.bind.MethodArgumentNotValidException
org.springframework.web.ErrorResponse org.springframework.web.server.ResponseStatusException
org.springframework.web.servlet.HandlerInterceptor
org.springframework.web.servlet.config.annotation.WebMvcConfigurer
org.springframework.web.servlet.config.annotation.InterceptorRegistry
org.springframework.web.servlet.config.annotation.InterceptorRegistration
org.springframework.stereotype.Service org.springframework.stereotype.Component
org.springframework.stereotype.Repository org.springframework.stereotype.Controller
org.springframework.context.annotation.Bean org.springframework.context.annotation.Configuration
org.springframework.context.annotation.Primary org.springframework.context.annotation.Scope
org.springframework.beans.factory.annotation.Autowired org.springframework.beans.factory.annotation.Value
org.springframework.beans.factory.annotation.Qualifier org.springframework.beans.factory.ObjectProvider
org.springframework.beans.factory.config.ConfigurableBeanFactory
org.springframework.boot.SpringApplication
org.springframework.boot.autoconfigure.SpringBootApplication
jakarta.validation.Valid jakarta.validation.constraints.NotBlank jakarta.validation.constraints.NotNull
jakarta.validation.constraints.Email jakarta.validation.constraints.Size
jakarta.validation.constraints.Min jakarta.validation.constraints.Max
jakarta.servlet.http.HttpServletRequest jakarta.servlet.http.HttpServletResponse
org.slf4j.Logger org.slf4j.LoggerFactory
`
  .split(/\s+/)
  .filter(Boolean);

function generateJava(): void {
  const image = WEB_RUNNER_IMAGES['spring-boot'];
  const source = join(here, 'JavaCatalog.java');
  const args = [
    'run',
    '--rm',
    '--network=none',
    '--read-only',
    '--tmpfs',
    '/tmp',
    '-v',
    `${source}:/catalog/JavaCatalog.java:ro`,
    '--entrypoint',
    'sh',
    image,
    '-c',
    // Spring Boot's version comes from the jar on the class path (the catalog's key).
    'ls /opt/lib/core | sed -n "s/^spring-boot-\\([0-9.]*\\)\\.jar$/\\1/p"; ls /opt/lib/core | sed -n "s/^spring-web-\\([0-9.]*\\)\\.jar$/\\1/p"; java -cp "/opt/lib/core/*" /catalog/JavaCatalog.java "$@"',
    'catalog',
    ...JAVA_CLASSES,
  ];
  const output = execFileSync('docker', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, MSYS_NO_PATHCONV: '1' },
  });
  const [springBoot, springFramework, json] = output.trim().split('\n');
  const parsed = JSON.parse(json ?? '{}') as { java: string; types: unknown[] };
  const catalog = {
    generatedBy: 'content/scripts/editor-catalog/generate.ts',
    image,
    versions: { java: parsed.java, springBoot, springFramework },
    types: parsed.types,
  };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(catalog)}\n`);
  console.log(
    `Wrote ${parsed.types.length} types (Java ${parsed.java}, Spring Boot ${springBoot}) to ${out}`,
  );
}

/** The C# types offered (full names; their framework supertypes are added for inherited members). */
export const CSHARP_TYPES: readonly string[] = [
  'System.Object',
  'System.String',
  'System.Int32',
  'System.Int64',
  'System.Decimal',
  'System.Double',
  'System.Boolean',
  'System.Char',
  'System.Math',
  'System.Convert',
  'System.DateTime',
  'System.DateOnly',
  'System.DateTimeOffset',
  'System.TimeSpan',
  'System.Guid',
  'System.StringComparison',
  'System.StringComparer',
  'System.MidpointRounding',
  'System.Exception',
  'System.ArgumentException',
  'System.ArgumentNullException',
  'System.InvalidOperationException',
  'System.NotImplementedException',
  'System.IServiceProvider',
  'System.Collections.Generic.List`1',
  'System.Collections.Generic.Dictionary`2',
  'System.Collections.Generic.HashSet`1',
  'System.Collections.Generic.KeyValuePair`2',
  'System.Collections.Generic.IEnumerable`1',
  'System.Collections.Generic.IList`1',
  'System.Collections.Generic.IReadOnlyList`1',
  'System.Collections.Generic.IReadOnlyCollection`1',
  'System.Collections.Generic.IDictionary`2',
  'System.Collections.Generic.IReadOnlyDictionary`2',
  'System.Collections.Generic.KeyNotFoundException',
  'System.Collections.Concurrent.ConcurrentDictionary`2',
  'System.Linq.Enumerable',
  'System.Globalization.CultureInfo',
  'System.Globalization.NumberStyles',
  'System.Globalization.DateTimeStyles',
  'System.Text.RegularExpressions.Regex',
  'System.Text.RegularExpressions.RegexOptions',
  'System.Text.RegularExpressions.Match',
  'System.Text.Json.JsonSerializer',
  'System.Text.Json.Serialization.JsonPropertyNameAttribute',
  'System.Text.Json.Serialization.JsonIgnoreAttribute',
  'System.Security.Cryptography.RandomNumberGenerator',
  'System.Security.Cryptography.SHA256',
  'System.Security.Cryptography.Rfc2898DeriveBytes',
  'System.Security.Cryptography.CryptographicOperations',
  'System.ComponentModel.DataAnnotations.RequiredAttribute',
  'System.ComponentModel.DataAnnotations.RangeAttribute',
  'System.ComponentModel.DataAnnotations.StringLengthAttribute',
  'System.ComponentModel.DataAnnotations.EmailAddressAttribute',
  'System.ComponentModel.DataAnnotations.MaxLengthAttribute',
  'System.ComponentModel.DataAnnotations.MinLengthAttribute',
  'Microsoft.AspNetCore.Mvc.ControllerBase',
  'Microsoft.AspNetCore.Mvc.ActionResult',
  'Microsoft.AspNetCore.Mvc.ActionResult`1',
  'Microsoft.AspNetCore.Mvc.IActionResult',
  'Microsoft.AspNetCore.Mvc.ObjectResult',
  'Microsoft.AspNetCore.Mvc.ProblemDetails',
  'Microsoft.AspNetCore.Mvc.ValidationProblemDetails',
  'Microsoft.AspNetCore.Mvc.ApiControllerAttribute',
  'Microsoft.AspNetCore.Mvc.RouteAttribute',
  'Microsoft.AspNetCore.Mvc.HttpGetAttribute',
  'Microsoft.AspNetCore.Mvc.HttpPostAttribute',
  'Microsoft.AspNetCore.Mvc.HttpPutAttribute',
  'Microsoft.AspNetCore.Mvc.HttpPatchAttribute',
  'Microsoft.AspNetCore.Mvc.HttpDeleteAttribute',
  'Microsoft.AspNetCore.Mvc.FromBodyAttribute',
  'Microsoft.AspNetCore.Mvc.FromRouteAttribute',
  'Microsoft.AspNetCore.Mvc.FromQueryAttribute',
  'Microsoft.AspNetCore.Mvc.FromHeaderAttribute',
  'Microsoft.AspNetCore.Mvc.ProducesResponseTypeAttribute',
  'Microsoft.AspNetCore.Mvc.ApiBehaviorOptions',
  'Microsoft.AspNetCore.Mvc.ActionContext',
  'Microsoft.AspNetCore.Http.Results',
  'Microsoft.AspNetCore.Http.TypedResults',
  'Microsoft.AspNetCore.Http.StatusCodes',
  'Microsoft.AspNetCore.Http.HttpContext',
  'Microsoft.AspNetCore.Http.HttpRequest',
  'Microsoft.AspNetCore.Http.HttpResponse',
  'Microsoft.AspNetCore.Http.IHeaderDictionary',
  'Microsoft.AspNetCore.Http.IResult',
  'Microsoft.AspNetCore.Http.RequestDelegate',
  'Microsoft.AspNetCore.Http.HttpResponseJsonExtensions',
  'Microsoft.AspNetCore.Diagnostics.IExceptionHandler',
  'Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature',
  'Microsoft.AspNetCore.Diagnostics.IExceptionHandlerPathFeature',
  'Microsoft.Extensions.DependencyInjection.IServiceCollection',
  'Microsoft.Extensions.DependencyInjection.ServiceCollectionServiceExtensions',
  'Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions',
  'Microsoft.Extensions.Logging.ILogger',
  'Microsoft.Extensions.Logging.ILogger`1',
  'Microsoft.Extensions.Logging.LoggerExtensions',
];

function generateCsharp(): void {
  const image = WEB_RUNNER_IMAGES.aspnetcore;
  const project = join(here, 'csharp');
  const target = join(
    root,
    'apps/web/src/app/features/web-challenges/editor/catalog/csharp-api.json',
  );
  const output = execFileSync(
    'docker',
    [
      'run',
      '--rm',
      '--network=none',
      '--read-only',
      '--tmpfs',
      '/tmp:exec',
      '-v',
      `${project}:/catalog:ro`,
      '--entrypoint',
      'sh',
      image,
      '-c',
      // Built offline against the image's shared framework, then run with the type list.
      'mkdir -p /tmp/c && cp /catalog/Catalog.csproj /catalog/Program.cs /tmp/c/ && cd /tmp/c && dotnet build -c Release -o /tmp/out -nologo -v:q -p:UseSharedCompilation=false >/tmp/build.log 2>&1 || { cat /tmp/build.log >&2; exit 4; }; dotnet /tmp/out/Catalog.dll "$@"',
      'catalog',
      ...CSHARP_TYPES,
    ],
    {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, MSYS_NO_PATHCONV: '1' },
    },
  );
  const parsed = JSON.parse(output) as { dotnet: string; aspnetcore: string; types: unknown[] };
  const catalog = {
    generatedBy: 'content/scripts/editor-catalog/generate.ts',
    image,
    versions: { dotnet: parsed.dotnet, aspnetcore: parsed.aspnetcore },
    types: parsed.types,
  };
  writeFileSync(target, `${JSON.stringify(catalog)}\n`);
  console.log(`Wrote ${parsed.types.length} types (.NET ${parsed.dotnet}) to ${target}`);
}

const only = process.argv[2];
if (!only || only === 'java') generateJava();
if (!only || only === 'csharp') generateCsharp();
