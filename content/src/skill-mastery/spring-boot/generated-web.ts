import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';
import { javaList, list, MVC_IMPORTS, sentence } from './generated-shared';

/**
 * Generated versions of the Spring Boot output questions about controllers,
 * HTTP behavior, validation, error handling and security (see ../generated.ts).
 * Each `render` applies Spring MVC's, Hibernate Validator's and Spring
 * Security's rules to a random set of requests; the build runs every program
 * with the real libraries and fails if it prints anything else.
 */

/** `call`: the body of a 200 response, otherwise the status code. */
const CALL_HELPER = `    static String call(MockMvc mvc, RequestBuilder request) throws Exception {
        var response = mvc.perform(request).andReturn().getResponse();
        return response.getStatus() == 200 ? response.getContentAsString() : String.valueOf(response.getStatus());
    }`;

const CALL_IMPORT = `import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;`;

/** Handles Spring MVC's exceptions (as ProblemDetail responses) without logging warnings. */
const ADVICE_CLASS = `// Turns Spring MVC exceptions into ProblemDetail responses.
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {}`;

/** A Java string literal. */
const jstr = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

// ================================================================ REST controllers

interface MappingRequest {
  readonly code: (base: string) => string;
  readonly label: string;
  readonly result: (singular: string) => string;
  readonly why: string;
}

const mappingRequests = (n: number, m: number): readonly MappingRequest[] => [
  {
    code: (b) => `get("${b}")`,
    label: 'GET list',
    result: () => 'list',
    why: '`GET` on the class path matches the bare `@GetMapping`',
  },
  {
    code: (b) => `get("${b}/${n}")`,
    label: `GET ${n}`,
    result: (s) => `${s} ${n}`,
    why: `\`GET .../${n}\` matches \`/{id}\` and converts \`${n}\` to a \`long\``,
  },
  {
    code: (b) => `get("${b}/latest")`,
    label: 'GET latest',
    result: () => 'latest',
    why: 'the literal `/latest` is more specific than `/{id}`, so it wins',
  },
  {
    code: (b) => `get("${b}/abc")`,
    label: 'GET abc',
    result: () => '400',
    why: '`abc` matches `/{id}` but cannot be converted to a `long`: 400',
  },
  {
    code: (b) => `post("${b}")`,
    label: 'POST',
    result: () => 'create',
    why: '`POST` on the class path matches the `@PostMapping`',
  },
  {
    code: (b) => `delete("${b}/${m}")`,
    label: `DELETE ${m}`,
    result: () => `delete ${m}`,
    why: `\`DELETE .../${m}\` matches the \`@DeleteMapping("/{id}")\``,
  },
  {
    code: (b) => `delete("${b}/latest")`,
    label: 'DELETE latest',
    result: () => '400',
    why: '`/latest` is only mapped for `GET`, so `DELETE .../latest` matches `/{id}`, and `latest` is not a `long`: 400',
  },
  {
    code: (b) => `get("${b}/00${n}")`,
    label: `GET 00${n}`,
    result: (s) => `${s} ${n}`,
    why: `\`00${n}\` converts to the \`long\` ${n}: leading zeros do not matter`,
  },
  {
    code: (b) => `get("${b}/2.5")`,
    label: 'GET 2.5',
    result: () => '400',
    why: '`2.5` matches `/{id}` but is not a whole number: 400',
  },
];

const RESOURCES = [
  { base: '/api/orders', cls: 'OrderController', singular: 'order' },
  { base: '/api/books', cls: 'BookController', singular: 'book' },
  { base: '/api/tickets', cls: 'TicketController', singular: 'ticket' },
] as const;

type ParamState =
  { kind: 'absent' } | { kind: 'value'; v: number } | { kind: 'empty' } | { kind: 'bad' };

const BOOLEAN_TEXTS = [
  'true',
  'false',
  'yes',
  'no',
  'on',
  'off',
  '1',
  '0',
  'TRUE',
  'Yes',
  'y',
  '2',
  'enabled',
];
/** Spring's String-to-Boolean conversion (case-insensitive). */
const toBoolean = (s: string): boolean | undefined => {
  const v = s.toLowerCase();
  if (['true', 'on', 'yes', '1'].includes(v)) return true;
  if (['false', 'off', 'no', '0'].includes(v)) return false;
  return undefined;
};

export const restControllerGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-rest-mapping-resolution',
    difficulty: 3,
    language: 'java',
    hints: [
      'A literal path segment beats a `{variable}`; the HTTP method is part of the mapping, and a value that cannot be converted is a 400.',
    ],
    count: 8,
    exclude: [
      'list\ncreate\ndelete 5',
      'summary of all files\nfile q3-report',
      'csv export\njson export',
    ],
    params: (r) => {
      const res = r.pick(RESOURCES);
      const reqs = r.sample(mappingRequests(r.int(2, 99), r.int(2, 99)), 4);
      const errors = reqs.filter((q) => /^\d+$/.test(q.result('')));
      if (errors.length === 0 || errors.length === 4) return undefined;
      return { res, reqs };
    },
    render: ({ res, reqs }) => ({
      code: `${MVC_IMPORTS}
${CALL_IMPORT}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ${res.cls}())
            .setControllerAdvice(new ApiErrors())
            .build();
${reqs.map((q) => `        System.out.println(call(mvc, ${q.code(res.base)}));`).join('\n')}
    }

${CALL_HELPER}
}

${ADVICE_CLASS}

@RestController
@RequestMapping("${res.base}")
class ${res.cls} {
    @GetMapping
    String list() { return "list"; }

    @GetMapping("/{id}")
    String one(@PathVariable long id) { return "${res.singular} " + id; }

    @GetMapping("/latest")
    String latest() { return "latest"; }

    @PostMapping
    String create() { return "create"; }

    @DeleteMapping("/{id}")
    String delete(@PathVariable long id) { return "delete " + id; }
}`,
      output: reqs.map((q) => q.result(res.singular)).join('\n'),
      why: `\`call\` prints the body of a 200 response, otherwise the status. ${reqs.map((q) => sentence(q.why)).join('. ')}.`,
    }),
  }),
  ...generatedOutputs({
    family: 'sb-rest-request-param',
    difficulty: 2,
    language: 'java',
    hints: [
      'A missing parameter, or one sent with an empty value, gets its `defaultValue`; a value that is not a number is a 400.',
    ],
    count: 8,
    exclude: [
      'page 0, size 20\npage 3, size 5',
      'all products\nresults for boots',
      '2 [red, sale]\n2 [red, sale]',
    ],
    params: (r) => {
      const defPage = r.int(0, 1);
      const defSize = r.pick([10, 20, 25, 50]);
      const state = (): ParamState => {
        const k = r.pick(['absent', 'value', 'value', 'empty', 'bad'] as const);
        return k === 'value' ? { kind: 'value', v: r.int(2, 9) } : { kind: k };
      };
      const requests = Array.from({ length: 3 }, () => ({
        page: state(),
        size: state(),
        sort: r.pick([undefined, 'name', 'price']),
      }));
      const tricks = requests
        .flatMap((q) => [q.page, q.size])
        .filter((s) => s.kind === 'empty' || s.kind === 'bad');
      if (
        tricks.length === 0 ||
        requests.every((q) => q.page.kind === 'bad' || q.size.kind === 'bad')
      )
        return undefined;
      return { defPage, defSize, requests };
    },
    render: ({ defPage, defSize, requests }) => {
      const query = (q: (typeof requests)[number]) => {
        const parts: string[] = [];
        const add = (name: string, s: ParamState) => {
          if (s.kind === 'value') parts.push(`${name}=${s.v}`);
          else if (s.kind === 'empty') parts.push(`${name}=`);
          else if (s.kind === 'bad') parts.push(`${name}=x`);
        };
        add('page', q.page);
        add('size', q.size);
        if (q.sort) parts.push(`sort=${q.sort}`);
        return parts.length ? `/products?${parts.join('&')}` : '/products';
      };
      const value = (s: ParamState, d: number) => (s.kind === 'value' ? s.v : d);
      const distinct = new Set(requests.map(query)).size === requests.length;
      const results = requests.map((q) =>
        q.page.kind === 'bad' || q.size.kind === 'bad'
          ? '400'
          : `page ${value(q.page, defPage)}, size ${value(q.size, defSize)}, sort ${q.sort ?? 'null'}`,
      );
      const notes = requests.map((q, i) => {
        const u = `\`${query(q)}\``;
        if (results[i] === '400') return `${u} sends \`x\` for a number: 400`;
        const empties = (['page', 'size'] as const).filter((n) => q[n].kind === 'empty');
        return `${u} gives \`${results[i]}\`${empties.length ? ` (an empty \`${empties.join('` and `')}\` counts as missing, so the default applies)` : ''}`;
      });
      return {
        interesting: distinct,
        code: `${MVC_IMPORTS}
${CALL_IMPORT}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ProductController())
            .setControllerAdvice(new ApiErrors())
            .build();
${requests.map((q) => `        System.out.println(call(mvc, get("${query(q)}")));`).join('\n')}
    }

${CALL_HELPER}
}

${ADVICE_CLASS}

@RestController
class ProductController {
    @GetMapping("/products")
    String list(@RequestParam(defaultValue = "${defPage}") int page,
                @RequestParam(defaultValue = "${defSize}") int size,
                @RequestParam(required = false) String sort) {
        return "page " + page + ", size " + size + ", sort " + sort;
    }
}`,
        output: results.join('\n'),
        why: `${notes.map(sentence).join('. ')}.${results.some((x) => x.endsWith('sort null')) ? ' An optional `sort` that is not sent is `null`.' : ''}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-rest-type-conversion',
    difficulty: 4,
    language: 'java',
    hints: [
      'Spring converts `true`/`on`/`yes`/`1` and `false`/`off`/`no`/`0` to a `boolean`, ignoring case; anything else is a 400.',
    ],
    count: 7,
    exclude: ['200\n400', 'SUNDAY 2026-03-02\n400', 'orders 1\n400'],
    params: (r) => {
      const values = r.sample(BOOLEAN_TEXTS, 4);
      const kinds = values.map(toBoolean);
      if (!kinds.includes(undefined) || !kinds.includes(true) || !kinds.includes(false))
        return undefined;
      if (values.every((v) => v === 'true' || v === 'false' || toBoolean(v) === undefined))
        return undefined;
      return { values };
    },
    render: ({ values }) => {
      const result = (v: string) => {
        const b = toBoolean(v);
        return b === undefined ? '400' : b ? 'express' : 'standard';
      };
      const truthy = values.filter((v) => toBoolean(v) === true);
      const falsy = values.filter((v) => toBoolean(v) === false);
      const bad = values.filter((v) => toBoolean(v) === undefined);
      return {
        code: `${MVC_IMPORTS}
${CALL_IMPORT}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ShippingController())
            .setControllerAdvice(new ApiErrors())
            .build();
${values.map((v) => `        System.out.println("${v}: " + call(mvc, get("/shipping?express=${v}")));`).join('\n')}
    }

${CALL_HELPER}
}

${ADVICE_CLASS}

@RestController
class ShippingController {
    @GetMapping("/shipping")
    String shipping(@RequestParam boolean express) {
        return express ? "express" : "standard";
    }
}`,
        output: values.map((v) => `${v}: ${result(v)}`).join('\n'),
        why: `Spring's boolean conversion ignores case and accepts more than \`true\` and \`false\`: ${list(truthy.map((v) => `\`${v}\``))} ${truthy.length > 1 ? 'convert' : 'converts'} to \`true\`, ${list(falsy.map((v) => `\`${v}\``))} to \`false\`. ${list(bad.map((v) => `\`${v}\``))} cannot be converted, so ${bad.length > 1 ? 'those requests fail' : 'that request fails'} with 400.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-rest-headers-cookies',
    difficulty: 4,
    language: 'java',
    hints: [
      'A required `@RequestHeader` that is missing is a 400; header names are case-insensitive; `defaultValue` fills in a missing optional header.',
    ],
    count: 7,
    exclude: ['Hallo\nHello\n400', 'cart c-42\n400\nempty cart'],
    params: (r) => {
      const currency = r.pick(['EUR', 'USD', 'GBP']);
      const requests = Array.from({ length: 3 }, () => ({
        tenant: r.chance(0.75) ? r.pick(['acme', 'globex', 'initech']) : undefined,
        lower: r.chance(0.35),
        currency: r.chance(0.5) ? r.pick(['CHF', 'JPY', 'SEK']) : undefined,
      }));
      if (!requests.some((q) => !q.tenant) || requests.every((q) => !q.tenant)) return undefined;
      if (!requests.some((q) => q.tenant && !q.currency)) return undefined;
      const keys = requests.map((q) => `${q.tenant}|${q.currency}`);
      if (new Set(keys).size < requests.length) return undefined;
      return { currency, requests };
    },
    render: ({ currency, requests }) => {
      const code = (q: (typeof requests)[number]) =>
        `get("/prices")${q.tenant ? `.header("${q.lower ? 'x-tenant' : 'X-Tenant'}", "${q.tenant}")` : ''}${q.currency ? `.header("X-Currency", "${q.currency}")` : ''}`;
      const results = requests.map((q) =>
        q.tenant ? `${q.tenant} pays in ${q.currency ?? currency}` : '400',
      );
      const lowered = requests.some((q) => q.tenant && q.lower);
      return {
        code: `${MVC_IMPORTS}
${CALL_IMPORT}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new PriceController())
            .setControllerAdvice(new ApiErrors())
            .build();
${requests.map((q) => `        System.out.println(call(mvc, ${code(q)}));`).join('\n')}
    }

${CALL_HELPER}
}

${ADVICE_CLASS}

@RestController
class PriceController {
    @GetMapping("/prices")
    String prices(@RequestHeader("X-Tenant") String tenant,
                  @RequestHeader(value = "X-Currency", defaultValue = "${currency}") String currency) {
        return tenant + " pays in " + currency;
    }
}`,
        output: results.join('\n'),
        why: `\`X-Tenant\` is required: the request without it fails with 400. Without \`X-Currency\` the default \`${currency}\` is used.${lowered ? ' HTTP header names are case-insensitive, so `x-tenant` fills `X-Tenant`.' : ''}`,
      };
    },
  }),
];

// ================================================================ HTTP behavior

type ItemStep =
  { kind: 'get'; id: number } | { kind: 'post'; name: string } | { kind: 'delete'; id: number };

const STATUS_KINDS = [
  {
    key: 'create',
    request: 'post("/notes")',
    label: 'POST /notes',
    handler: `    @PostMapping("/notes")
    @ResponseStatus(HttpStatus.CREATED)
    String create() { return "created"; }`,
    status: 201,
    why: '`@ResponseStatus(HttpStatus.CREATED)` sets 201',
  },
  {
    key: 'delete',
    request: 'delete("/notes/4")',
    label: 'DELETE /notes/4',
    handler: `    @DeleteMapping("/notes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {}`,
    status: 204,
    why: 'the `void` delete declares 204 No Content',
  },
  {
    key: 'update',
    request: 'put("/notes/4")',
    label: 'PUT /notes/4',
    handler: `    @PutMapping("/notes/{id}")
    void update(@PathVariable long id) {}`,
    status: 200,
    why: 'a `void` handler without `@ResponseStatus` answers 200',
  },
  {
    key: 'archive',
    request: 'post("/notes/4/archive")',
    label: 'POST /notes/4/archive',
    handler: `    @PostMapping("/notes/{id}/archive")
    ResponseEntity<Void> archive(@PathVariable long id) { return ResponseEntity.accepted().build(); }`,
    status: 202,
    why: '`ResponseEntity.accepted()` is 202',
  },
  {
    key: 'missing',
    request: 'get("/notes/4")',
    label: 'GET /notes/4',
    handler: `    @GetMapping("/notes/{id}")
    String one(@PathVariable long id) { throw new NoteNotFoundException(); }`,
    status: 404,
    exception: `@ResponseStatus(HttpStatus.NOT_FOUND)
class NoteNotFoundException extends RuntimeException {}`,
    why: 'the thrown exception class carries `@ResponseStatus(HttpStatus.NOT_FOUND)`: 404',
  },
  {
    key: 'lock',
    request: 'post("/notes/4/lock")',
    label: 'POST /notes/4/lock',
    handler: `    @PostMapping("/notes/{id}/lock")
    String lock(@PathVariable long id) { throw new NoteLockedException(); }`,
    status: 409,
    exception: `@ResponseStatus(HttpStatus.CONFLICT)
class NoteLockedException extends RuntimeException {}`,
    why: 'the thrown `NoteLockedException` is annotated with `CONFLICT`: 409',
  },
  {
    key: 'import',
    request: 'post("/notes/import")',
    label: 'POST /notes/import',
    handler: `    @PostMapping("/notes/import")
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<String> importNotes() { return ResponseEntity.ok("imported"); }`,
    status: 200,
    why: 'the import handler returns `ResponseEntity.ok(...)`, whose status overrides the `@ResponseStatus`: 200',
  },
] as const;

const CLIENT_REQUESTS = [
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON).content("{\\"product\\": \\"pen\\", \\"quantity\\": 2}")',
    result: 'ok 2 x pen',
    why: 'valid JSON is read into `NewOrder`',
  },
  {
    code: 'post("/orders").contentType(MediaType.TEXT_PLAIN).content("pen x2")',
    result: '415',
    why: '`text/plain` cannot be read into a record: 415 Unsupported Media Type',
  },
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON).content("{\\"product\\": \\"pen\\", \\"quantity\\": }")',
    result: '400',
    why: 'malformed JSON cannot be parsed: 400',
  },
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON).content("{\\"product\\": \\"cup\\", \\"quantity\\": \\"two\\"}")',
    result: '400',
    why: '`"two"` is not a number for `quantity`: 400',
  },
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON).content("{\\"product\\": \\"ink\\", \\"quantity\\": 3, \\"gift\\": true}")',
    result: 'ok 3 x ink',
    why: 'the unknown `gift` property is ignored',
  },
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON).content("{\\"product\\": \\"mug\\"}")',
    result: '400',
    why: '`quantity` is missing, and Jackson 3 refuses to fill the primitive `int` with a default: 400',
  },
  {
    code: 'post("/orders").contentType(MediaType.APPLICATION_JSON)',
    result: '400',
    why: 'a `@RequestBody` is required, and the request has none: 400',
  },
] as const;

export const httpBehaviorGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-http-response-entity',
    difficulty: 2,
    language: 'java',
    hints: [
      '`ResponseEntity.of` gives 404 for an empty `Optional`; `created` sets 201 and a `Location`; the controller keeps its state between requests.',
    ],
    count: 8,
    exclude: [
      '201\n/customers/15\n{"id":15,"name":"Ada"}',
      '200 {"id":1,"name":"Ada"}\n404 []',
      '200\n404',
    ],
    params: (r) => {
      const names = r.sample(['pen', 'cup', 'ink', 'pad', 'mug'], 4);
      const steps: ItemStep[] = Array.from({ length: r.int(4, 5) }, () => {
        const k = r.pick(['get', 'get', 'post', 'delete'] as const);
        return k === 'post'
          ? { kind: 'post', name: names[r.int(2, 3)]! }
          : { kind: k, id: r.int(1, 4) };
      });
      if (!steps.some((s) => s.kind === 'post') || !steps.some((s) => s.kind === 'delete'))
        return undefined;
      // Two identical requests in a row add nothing.
      if (steps.some((s, i) => i > 0 && JSON.stringify(s) === JSON.stringify(steps[i - 1])))
        return undefined;
      // The interesting part is a request that sees an earlier change.
      const touched = (s: ItemStep) => (s.kind === 'post' ? 3 : s.id);
      const seesChange = steps.some(
        (s, i) =>
          s.kind !== 'post' &&
          steps.slice(0, i).some((p) => p.kind !== 'get' && touched(p) === touched(s)),
      );
      if (!seesChange) return undefined;
      return { initial: names.slice(0, 2), steps };
    },
    render: ({ initial, steps }) => {
      const items = new Map<number, string>(initial.map((n, i) => [i + 1, n]));
      let next = 3;
      const out: string[] = [];
      const notes: string[] = [];
      for (const s of steps) {
        if (s.kind === 'get') {
          const v = items.get(s.id);
          out.push(v ? `200 ${v}` : '404');
          notes.push(v ? `item ${s.id} is \`${v}\`` : `item ${s.id} does not exist: 404`);
        } else if (s.kind === 'post') {
          const id = next++;
          items.set(id, s.name);
          out.push(`201 ${s.name} /items/${id}`);
          notes.push(`\`POST\` creates item ${id}`);
        } else {
          const had = items.delete(s.id);
          out.push(had ? '204' : '404');
          notes.push(
            had ? `item ${s.id} is deleted: 204` : `there is no item ${s.id} to delete: 404`,
          );
        }
      }
      const code = (s: ItemStep) =>
        s.kind === 'get'
          ? `get("/items/${s.id}")`
          : s.kind === 'post'
            ? `post("/items").param("name", "${s.name}")`
            : `delete("/items/${s.id}")`;
      return {
        code: `${MVC_IMPORTS}
${CALL_IMPORT}
import java.net.URI;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ItemController()).build();
${steps.map((s) => `        System.out.println(call(mvc, ${code(s)}));`).join('\n')}
    }

    static String call(MockMvc mvc, RequestBuilder request) throws Exception {
        var response = mvc.perform(request).andReturn().getResponse();
        String body = response.getContentAsString();
        String location = response.getHeader("Location");
        return response.getStatus() + (body.isEmpty() ? "" : " " + body) + (location == null ? "" : " " + location);
    }
}

@RestController
class ItemController {
    private final Map<Long, String> items = new HashMap<>(Map.of(1L, "${initial[0]}", 2L, "${initial[1]}"));
    private long nextId = 3;

    @GetMapping("/items/{id}")
    ResponseEntity<String> one(@PathVariable long id) {
        return ResponseEntity.of(Optional.ofNullable(items.get(id)));
    }

    @PostMapping("/items")
    ResponseEntity<String> create(@RequestParam String name) {
        long id = nextId++;
        items.put(id, name);
        return ResponseEntity.created(URI.create("/items/" + id)).body(name);
    }

    @DeleteMapping("/items/{id}")
    ResponseEntity<Void> delete(@PathVariable long id) {
        return items.remove(id) != null ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}`,
        output: out.join('\n'),
        why: `The controller is one object, so its map changes from request to request. In order: ${list(notes)}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-http-response-status',
    difficulty: 2,
    language: 'java',
    hints: [
      'Without anything else a handler answers 200; `@ResponseStatus` on a method or an exception class changes that, and a returned `ResponseEntity` sets its own status.',
    ],
    count: 7,
    exclude: ['201\n204\n200', '200\n404'],
    params: (r) => {
      const kinds = r.sample(STATUS_KINDS, 4);
      const order = r.sample(kinds, 4);
      return { kinds, order };
    },
    render: ({ kinds, order }) => {
      const exceptions = kinds.flatMap((k) => ('exception' in k ? [k.exception] : []));
      return {
        code: `${MVC_IMPORTS}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new NoteController()).build();
${order.map((k) => `        System.out.println("${k.label} " + mvc.perform(${k.request}).andReturn().getResponse().getStatus());`).join('\n')}
    }
}
${exceptions.map((e) => `\n${e}\n`).join('')}
@RestController
class NoteController {
${kinds.map((k) => k.handler).join('\n\n')}
}`,
        output: order.map((k) => `${k.label} ${k.status}`).join('\n'),
        why: `${order.map((k) => sentence(k.why)).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-http-client-errors',
    difficulty: 4,
    language: 'java',
    hints: [
      'Spring rejects a request before the handler runs: a wrong content type is 415, a body it cannot read into the record is 400.',
    ],
    count: 8,
    exclude: [
      '415',
      '400\n{"detail":"Failed to read request","instance":"/orders","status":400,"title":"Bad Request"}',
    ],
    params: (r) => {
      const reqs = r.sample(CLIENT_REQUESTS, 4);
      if (
        !reqs.some((q) => q.result.startsWith('ok')) ||
        reqs.every((q) => q.result.startsWith('ok'))
      )
        return undefined;
      return { reqs };
    },
    render: ({ reqs }) => ({
      code: `${MVC_IMPORTS}
${CALL_IMPORT}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new OrderController())
            .setControllerAdvice(new ApiErrors())
            .build();
${reqs.map((q) => `        System.out.println(call(mvc, ${q.code}));`).join('\n')}
    }

${CALL_HELPER}
}

${ADVICE_CLASS}

record NewOrder(String product, int quantity) {}

@RestController
class OrderController {
    @PostMapping("/orders")
    String create(@RequestBody NewOrder order) {
        return "ok " + order.quantity() + " x " + order.product();
    }
}`,
      output: reqs.map((q) => q.result).join('\n'),
      why: `${reqs.map((q) => sentence(q.why)).join('. ')}.`,
    }),
  }),
  ...generatedOutputs({
    family: 'sb-http-conditional-get',
    difficulty: 5,
    language: 'java',
    hints: [
      'When `If-None-Match` matches the response ETag (any of the listed tags, compared weakly), a GET answers 304 with no body; otherwise it is a normal 200.',
    ],
    count: 6,
    exclude: ['200 "v7" pen,cup,book\n304 []', '200 "v7" pen,cup,book'],
    params: (r) => {
      const v = r.int(2, 9);
      const options = [
        `"v${v}"`,
        `"v${v - 1}"`,
        `"v${v + 1}"`,
        `"v${v - 1}", "v${v}"`,
        `W/"v${v}"`,
      ];
      const headers = [undefined, ...r.sample(options, 2)];
      return {
        v,
        headers: r.sample(headers, 3),
        body: r.pick(['pen,cup,book', 'red,green', 'eu,us,ap']),
      };
    },
    render: ({ v, headers, body }) => {
      const matches = (h: string | undefined) =>
        h !== undefined && (h.includes(`"v${v}"`) || h === `W/"v${v}"`);
      const out = headers.map((h) => (matches(h) ? '304 []' : `200 [${body}]`));
      const notes = headers.map((h) =>
        h === undefined
          ? 'without `If-None-Match` the client gets the full response'
          : h.includes(', ')
            ? `\`${h}\` lists two tags, and one of them is the current ETag: 304`
            : h.startsWith('W/')
              ? `\`${h}\` is a weak validator for the same tag, and \`If-None-Match\` compares weakly: 304`
              : matches(h)
                ? `\`${h}\` is the current ETag: 304, no body`
                : `\`${h}\` is not the current ETag \`"v${v}"\`: 200 with the body`,
      );
      return {
        interesting: out.includes('304 []') && out.some((o) => o.startsWith('200')),
        code: `${MVC_IMPORTS}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new CatalogController()).build();
${headers
  .map(
    (h) =>
      `        print(mvc.perform(get("/catalog")${h === undefined ? '' : `.header("If-None-Match", ${jstr(h)})`}).andReturn().getResponse());`,
  )
  .join('\n')}
    }

    static void print(org.springframework.mock.web.MockHttpServletResponse response) throws Exception {
        System.out.println(response.getStatus() + " [" + response.getContentAsString() + "]");
    }
}

@RestController
class CatalogController {
    @GetMapping("/catalog")
    ResponseEntity<String> catalog() {
        return ResponseEntity.ok().eTag("v${v}").body("${body}");
    }
}`,
        output: out.join('\n'),
        why: `The response has the ETag \`"v${v}"\`. ${notes.map(sentence).join('. ')}.`,
      };
    },
  }),
];

// ================================================================ validation

interface FieldSpec {
  readonly decl: (name: string) => string;
  readonly type: 'String' | 'int';
  readonly values: readonly (string | number)[];
  readonly message: (v: string | number) => string | undefined;
}

const constraintFields = (r: {
  int(a: number, b: number): number;
  pick<T>(x: readonly T[]): T;
}) => {
  const min = r.int(1, 5);
  const max = r.pick([50, 80, 100]);
  const sMin = r.int(3, 4);
  const sMax = r.int(6, 8);
  const fields: Record<string, FieldSpec> = {
    name: {
      decl: (n) => `@NotBlank String ${n}`,
      type: 'String',
      values: ['', '   ', 'Desk', 'Lamp'],
      message: (v) => (String(v).trim() === '' ? 'must not be blank' : undefined),
    },
    stock: {
      decl: (n) => `@Min(${min}) int ${n}`,
      type: 'int',
      values: [0, min - 1, min, min + 3],
      message: (v) => (Number(v) < min ? `must be greater than or equal to ${min}` : undefined),
    },
    discount: {
      decl: (n) => `@Max(${max}) int ${n}`,
      type: 'int',
      values: [20, max, max + 10],
      message: (v) => (Number(v) > max ? `must be less than or equal to ${max}` : undefined),
    },
    sku: {
      decl: (n) => `@Size(min = ${sMin}, max = ${sMax}) String ${n}`,
      type: 'String',
      values: ['AB', 'PEN1', 'PEN-0001', 'LAMP-22', 'DESK-00042'],
      message: (v) =>
        String(v).length < sMin || String(v).length > sMax
          ? `size must be between ${sMin} and ${sMax}`
          : undefined,
    },
    contact: {
      decl: (n) => `@Email String ${n}`,
      type: 'String',
      values: ['ann@example.com', 'ann.example.com', 'ann@localhost', 'ann@@example.com'],
      message: (v) =>
        v === 'ann.example.com' || v === 'ann@@example.com'
          ? 'must be a well-formed email address'
          : undefined,
    },
    price: {
      decl: (n) => `@Positive int ${n}`,
      type: 'int',
      values: [-1, 0, 5],
      message: (v) => (Number(v) <= 0 ? 'must be greater than 0' : undefined),
    },
  };
  return fields;
};

const jvalue = (v: string | number): string => (typeof v === 'number' ? String(v) : jstr(v));

type Blankish = 'null' | 'empty' | 'spaces' | 'x' | 'ab';
const BLANK_VALUES: Record<Blankish, { code: string; text: string }> = {
  null: { code: 'null', text: '`null`' },
  empty: { code: '""', text: 'the empty string' },
  spaces: { code: '"   "', text: 'three spaces' },
  x: { code: '"x"', text: '`"x"`' },
  ab: { code: '"ab"', text: '`"ab"`' },
};
const BLANK_RULES = {
  '@NotNull': (v: Blankish) => v !== 'null',
  '@NotEmpty': (v: Blankish) => v !== 'null' && v !== 'empty',
  '@NotBlank': (v: Blankish) => v !== 'null' && v !== 'empty' && v !== 'spaces',
  '@Size(min = 2)': (v: Blankish) => v === 'null' || v === 'spaces' || v === 'ab',
} as const;
type BlankRule = keyof typeof BLANK_RULES;

export const validationGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-val-constraints',
    difficulty: 1,
    language: 'java',
    hints: [
      'Each constraint checks its own field; the validator reports every violation, not just the first.',
    ],
    count: 7,
    exclude: [
      'name: must not be blank\nstock: must be greater than or equal to 1',
      '0\nemail: must be a well-formed email address\npassword: size must be between 8 and 64',
    ],
    params: (r) => {
      const fields = constraintFields(r);
      const names = r.sample(Object.keys(fields), 3).sort();
      const values = names.map((n) => r.pick(fields[n]!.values));
      return { fields, names, values };
    },
    render: ({ fields, names, values }) => {
      const msgs = names.map((n, i) => fields[n]!.message(values[i]!));
      const violations = names.flatMap((n, i) => (msgs[i] ? [`${n}: ${msgs[i]}`] : [])).sort();
      const ok = names.filter((_, i) => !msgs[i]);
      const localhost = names.some((n, i) => n === 'contact' && values[i] === 'ann@localhost');
      return {
        interesting: violations.length > 0 && ok.length > 0,
        code: `import jakarta.validation.*;
import jakarta.validation.constraints.*;

public class Main {
    public static void main(String[] args) {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        var request = new NewProduct(${values.map(jvalue).join(', ')});
        var violations = validator.validate(request);
        System.out.println(violations.size());
        violations.stream()
            .map(v -> v.getPropertyPath() + ": " + v.getMessage())
            .sorted()
            .forEach(System.out::println);
    }
}

record NewProduct(${names.map((n) => fields[n]!.decl(n)).join(', ')}) {}`,
        output: [String(violations.length), ...violations].join('\n'),
        why: `${violations.length} of the 3 fields ${violations.length > 1 ? 'break' : 'breaks'} their constraint (${list(violations.map((v) => `\`${v.split(':')[0]}\``))}); ${list(ok.map((n) => `\`${n}\``))} ${ok.length > 1 ? 'are' : 'is'} valid${localhost ? ' (`ann@localhost` is a well-formed address: `@Email` does not require a dot in the domain)' : ''}. The messages are Hibernate Validator's defaults, sorted.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-val-null-blank-empty',
    difficulty: 2,
    language: 'java',
    hints: [
      '`@NotNull` rejects only `null`, `@NotEmpty` also `""`, `@NotBlank` also whitespace; other constraints such as `@Size` accept `null`.',
    ],
    count: 7,
    exclude: ['c', 'name'],
    params: (r) => {
      const rules = (Object.keys(BLANK_RULES) as BlankRule[]).map((rule) => rule);
      const picked = r.sample(rules, 4);
      const values = picked.map(() => r.pick(['null', 'empty', 'spaces', 'x', 'ab'] as const));
      return { picked, values };
    },
    render: ({ picked, values }) => {
      const fields = ['title', 'body', 'author', 'tag'];
      const bad = fields.filter((_, i) => !BLANK_RULES[picked[i]!](values[i]!));
      return {
        interesting: bad.length > 0 && bad.length < 4,
        code: `import jakarta.validation.*;
import jakarta.validation.constraints.*;

public class Main {
    public static void main(String[] args) {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        var form = new Post(${values.map((v) => BLANK_VALUES[v].code).join(', ')});
        validator.validate(form).stream()
            .map(v -> v.getPropertyPath().toString())
            .sorted()
            .forEach(System.out::println);
    }
}

record Post(${fields.map((f, i) => `${picked[i]} String ${f}`).join(', ')}) {}`,
        output: [...bad].sort().join('\n'),
        why: `${fields
          .map(
            (f, i) =>
              `\`${f}\` (${picked[i]}) gets ${BLANK_VALUES[values[i]!].text}: ${BLANK_RULES[picked[i]!](values[i]!) ? 'valid' : 'violation'}`,
          )
          .map(sentence)
          .join('. ')}. Only the fields with a violation are printed, sorted.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-val-nested-cascade',
    difficulty: 4,
    language: 'java',
    hints: [
      'List elements are validated only when the element type is marked `@Valid`; their paths look like `lines[1].quantity`.',
    ],
    count: 7,
    exclude: [
      'address.city: must not be blank',
      'lines[1].quantity: must be greater than 0\nlines[2].sku: must not be blank',
    ],
    params: (r) => {
      const n = r.chance(0.12) ? 0 : r.int(2, 3);
      const lines = Array.from({ length: n }, () => ({
        sku: r.pick(['pen', 'cup', '', 'ink']),
        qty: r.pick([2, 1, 0, -1, 3]),
      }));
      return { lines, cascade: r.chance(0.65) };
    },
    render: ({ lines, cascade }) => {
      const v: string[] = [];
      if (lines.length === 0) v.push('lines: must not be empty');
      if (cascade)
        lines.forEach((l, i) => {
          if (l.sku.trim() === '') v.push(`lines[${i}].sku: must not be blank`);
          if (l.qty <= 0) v.push(`lines[${i}].quantity: must be greater than 0`);
        });
      v.sort();
      const invalidLines = lines.some((l) => l.sku === '' || l.qty <= 0);
      return {
        interesting: lines.length === 0 || invalidLines,
        code: `import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        var order = new NewOrder(List.of(${lines.map((l) => `new Line("${l.sku}", ${l.qty})`).join(', ')}));
        var violations = validator.validate(order);
        System.out.println("violations: " + violations.size());
        violations.stream()
            .map(v -> v.getPropertyPath() + ": " + v.getMessage())
            .sorted()
            .forEach(System.out::println);
    }
}

record Line(@NotBlank String sku, @Positive int quantity) {}
record NewOrder(@NotEmpty List<${cascade ? '@Valid ' : ''}Line> lines) {}`,
        output: [`violations: ${v.length}`, ...v].join('\n'),
        why:
          lines.length === 0
            ? 'The list is empty, so `@NotEmpty` on `lines` fails; there are no elements to cascade into.'
            : cascade
              ? `\`List<@Valid Line>\` validates every element, and the path names the index: ${v.length ? list(v.map((x) => `\`${x.split(':')[0]}\``)) : 'here every line is valid'}.`
              : 'The elements are not marked `@Valid`, so the validator only checks that the list is not empty and never looks inside the lines: their broken fields go unnoticed.',
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-val-business-rules',
    difficulty: 4,
    language: 'java',
    hints: [
      'The service keeps its stock between requests; the advice turns its exception into a 409 with the message as body.',
    ],
    count: 7,
    exclude: ['201\n409\n400', '200 left 2\n409 pen: only 2 left'],
    params: (r) => {
      const stock = { pen: r.int(3, 9), cup: r.int(1, 5) };
      const orders = Array.from({ length: r.int(3, 4) }, () => ({
        sku: r.pick(['pen', 'pen', 'cup', 'ink'] as const),
        qty: r.int(1, 5),
      }));
      return { stock, orders };
    },
    render: ({ stock, orders }) => {
      const s: Record<string, number> = { ...stock };
      const out = orders.map((o) => {
        const available = s[o.sku] ?? 0;
        if (o.qty > available) return `409 ${o.sku}: only ${available} left`;
        s[o.sku] = available - o.qty;
        return `200 left ${available - o.qty}`;
      });
      return {
        interesting: out.some((o) => o.startsWith('409')) && out.some((o) => o.startsWith('200')),
        code: `${MVC_IMPORTS}
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new OrderController(new StockService()))
            .setControllerAdvice(new ApiErrors())
            .build();
${orders.map((o) => `        order(mvc, "${o.sku}", ${o.qty});`).join('\n')}
    }

    static void order(MockMvc mvc, String sku, int quantity) throws Exception {
        var response = mvc.perform(post("/orders").param("sku", sku).param("quantity", String.valueOf(quantity)))
            .andReturn().getResponse();
        System.out.println(response.getStatus() + " " + response.getContentAsString());
    }
}

class OutOfStockException extends RuntimeException {
    OutOfStockException(String sku, int available) { super(sku + ": only " + available + " left"); }
}

class StockService {
    private final Map<String, Integer> stock = new HashMap<>(Map.of("pen", ${stock.pen}, "cup", ${stock.cup}));

    int reserve(String sku, int quantity) {
        int available = stock.getOrDefault(sku, 0);
        if (quantity > available) throw new OutOfStockException(sku, available);
        stock.put(sku, available - quantity);
        return available - quantity;
    }
}

@RestController
class OrderController {
    private final StockService stock;
    OrderController(StockService stock) { this.stock = stock; }

    @PostMapping("/orders")
    String order(@RequestParam String sku, @RequestParam int quantity) {
        return "left " + stock.reserve(sku, quantity);
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(OutOfStockException.class)
    ResponseEntity<String> outOfStock(OutOfStockException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(e.getMessage());
    }
}`,
        output: out.join('\n'),
        why: `The stock starts at pen ${stock.pen} and cup ${stock.cup}, and it only shrinks on a successful order. ${orders
          .map((o, i) =>
            out[i]!.startsWith('409')
              ? o.sku === 'ink'
                ? `ink is unknown, so 0 are available for an order of ${o.qty}: 409`
                : `an order of ${o.qty} ${o.sku} is more than is left: 409`
              : `an order of ${o.qty} ${o.sku} leaves ${out[i]!.split(' ').pop()}`,
          )
          .map(sentence)
          .join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-val-custom-rules',
    difficulty: 5,
    language: 'java',
    hints: [
      'An `@AssertTrue` method is validated like a property named after its getter (`isOrdered` becomes `ordered`).',
    ],
    count: 6,
    exclude: [
      'dateRangeValid: check-out must be after check-in',
      'PEN-001 -> 0\npen-1 -> 1\nnull -> 0',
    ],
    params: (r) => {
      const pairs = Array.from({ length: 3 }, () => [r.int(-2, 9), r.int(-2, 9)] as const);
      return { pairs, strict: r.chance(0.5) };
    },
    render: ({ pairs, strict }) => {
      const rows = pairs.map(([min, max]) => {
        const v: string[] = [];
        if (min < 0) v.push('min must be greater than or equal to 0');
        if (max < 0) v.push('max must be greater than or equal to 0');
        if (strict ? !(max > min) : !(max >= min))
          v.push(`ordered max must be ${strict ? 'above' : 'at least'} min`);
        v.sort();
        return `${min}..${max} ${javaList(v)}`;
      });
      return {
        interesting:
          rows.some((x) => x.includes('ordered')) && rows.some((x) => !x.includes('ordered')),
        code: `import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        for (var range : List.of(${pairs.map(([a, b]) => `new PriceRange(${a}, ${b})`).join(', ')})) {
            var errors = validator.validate(range).stream()
                .map(v -> v.getPropertyPath() + " " + v.getMessage())
                .sorted()
                .toList();
            System.out.println(range.min() + ".." + range.max() + " " + errors);
        }
    }
}

record PriceRange(@PositiveOrZero int min, @PositiveOrZero int max) {
    @AssertTrue(message = "max must be ${strict ? 'above' : 'at least'} min")
    boolean isOrdered() {
        return max ${strict ? '>' : '>='} min;
    }
}`,
        output: rows.join('\n'),
        why: `The validator checks the two fields and the \`isOrdered()\` getter, reported as the property \`ordered\`. ${pairs
          .map(([min, max], i) => `${min}..${max} gives ${rows[i]!.slice(rows[i]!.indexOf('['))}`)
          .join(
            '; ',
          )}. All violations are reported together; \`@PositiveOrZero\` accepts 0, and the rule uses \`${strict ? '>' : '>='}\`.`,
      };
    },
  }),
];

// ================================================================ exception handling

const EXCEPTIONS = {
  NumberFormatException: ['IllegalArgumentException', 'RuntimeException', 'Exception'],
  IllegalArgumentException: ['RuntimeException', 'Exception'],
  IllegalStateException: ['RuntimeException', 'Exception'],
  ArithmeticException: ['RuntimeException', 'Exception'],
  UnsupportedOperationException: ['RuntimeException', 'Exception'],
  RuntimeException: ['Exception'],
} as const;
type ExName = keyof typeof EXCEPTIONS | 'Exception';

const ENDPOINTS: readonly { path: string; ex: keyof typeof EXCEPTIONS; body: string }[] = [
  {
    path: 'number',
    ex: 'NumberFormatException',
    body: 'return String.valueOf(Integer.parseInt("x1"));',
  },
  {
    path: 'state',
    ex: 'IllegalStateException',
    body: 'throw new IllegalStateException("import already running");',
  },
  {
    path: 'argument',
    ex: 'IllegalArgumentException',
    body: 'throw new IllegalArgumentException("bad id");',
  },
  {
    path: 'divide',
    ex: 'ArithmeticException',
    body: 'int zero = 0;\n        return String.valueOf(10 / zero);',
  },
  {
    path: 'legacy',
    ex: 'UnsupportedOperationException',
    body: 'throw new UnsupportedOperationException();',
  },
];

const ancestry = (ex: ExName): ExName[] => [
  ex,
  ...(ex === 'Exception' ? [] : (EXCEPTIONS[ex] as readonly ExName[])),
];
const closest = (ex: ExName, handlers: readonly ExName[]): ExName | undefined =>
  ancestry(ex).find((a) => handlers.includes(a));
const shortName = (e: ExName) =>
  e.replace(/Exception$/, '').replace(/^./, (c) => c.toLowerCase()) || 'exception';

const STATUSES = [
  { code: 404, enumName: 'NOT_FOUND', title: 'Not Found', reason: 'does not exist' },
  { code: 409, enumName: 'CONFLICT', title: 'Conflict', reason: 'has already shipped' },
  { code: 410, enumName: 'GONE', title: 'Gone', reason: 'was archived' },
  { code: 403, enumName: 'FORBIDDEN', title: 'Forbidden', reason: 'belongs to another customer' },
  {
    code: 503,
    enumName: 'SERVICE_UNAVAILABLE',
    title: 'Service Unavailable',
    reason: 'cannot be loaded right now',
  },
] as const;

export const exceptionHandlingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-err-handler-selection',
    difficulty: 3,
    language: 'java',
    hints: [
      'A handler in the controller itself is tried first; otherwise the advice handler for the closest superclass of the exception wins.',
    ],
    count: 8,
    exclude: ['argument handler\nruntime handler', 'local handler\nadvice handler'],
    params: (r) => {
      const endpoints = r.sample(ENDPOINTS, 3);
      const base: ExName = r.pick(['RuntimeException', 'Exception'] as const);
      const extra = r.sample(
        [
          'IllegalArgumentException',
          'NumberFormatException',
          'IllegalStateException',
          'ArithmeticException',
        ] as const,
        r.int(1, 2),
      );
      const advice: ExName[] = [base, ...extra];
      const local: ExName | undefined = r.chance(0.4)
        ? r.pick(['RuntimeException', 'IllegalStateException', 'IllegalArgumentException'] as const)
        : undefined;
      return { endpoints, advice: r.sample(advice, advice.length), local };
    },
    render: ({ endpoints, advice, local }) => {
      const results = endpoints.map((e) => {
        if (local && ancestry(e.ex).includes(local))
          return {
            text: 'local handler',
            why: `\`/${e.path}\` throws \`${e.ex}\`, which the controller's own \`${local}\` handler catches before any advice`,
          };
        const h = closest(e.ex, advice)!;
        return {
          text: `${shortName(h)} handler`,
          why: `\`/${e.path}\` throws \`${e.ex}\`; the closest advice handler is the one for \`${h}\``,
        };
      });
      return {
        interesting: new Set(results.map((x) => x.text)).size > 1,
        code: `${MVC_IMPORTS}

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ImportController())
            .setControllerAdvice(new ApiErrors())
            .build();
${endpoints.map((e) => `        System.out.println(mvc.perform(get("/import/${e.path}")).andReturn().getResponse().getContentAsString());`).join('\n')}
    }
}

@RestController
class ImportController {
${endpoints
  .map(
    (e) => `    @GetMapping("/import/${e.path}")
    String ${e.path}() {
        ${e.body}
    }`,
  )
  .join('\n\n')}${
          local
            ? `

    @ExceptionHandler(${local}.class)
    ResponseEntity<String> local(${local} e) {
        return ResponseEntity.internalServerError().body("local handler");
    }`
            : ''
        }
}

@RestControllerAdvice
class ApiErrors {
${advice
  .map(
    (h) => `    @ExceptionHandler(${h}.class)
    ResponseEntity<String> ${shortName(h)}(${h} e) {
        return ResponseEntity.internalServerError().body("${shortName(h)} handler");
    }`,
  )
  .join('\n\n')}
}`,
        output: results.map((x) => x.text).join('\n'),
        why: `${results.map((x) => sentence(x.why)).join('. ')}. (\`NumberFormatException\` extends \`IllegalArgumentException\`; all of them extend \`RuntimeException\`.)`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-err-handler-basic',
    difficulty: 1,
    language: 'java',
    hints: [
      'Each exception goes to the `@ExceptionHandler` for its type, which decides the status and the body.',
    ],
    count: 7,
    exclude: [
      '404\nOrder 9 not found',
      '404 application/problem+json\n{"detail":"Order 9 not found","instance":"/orders/9","status":404,"title":"Order not found"}',
    ],
    params: (r) => {
      const known = r.sample([3, 5, 8, 12], 2);
      const ids = r.sample([...known, 4, 9, 0, -2], 3);
      if (!ids.some((i) => known.includes(i))) return undefined;
      return { known, ids, names: r.sample(['pen', 'cup', 'lamp', 'desk'], 2) };
    },
    render: ({ known, ids, names }) => {
      const out = ids.map((id) =>
        id <= 0
          ? '400 id must be positive'
          : known.includes(id)
            ? `200 order ${id}: ${names[known.indexOf(id)]}`
            : `404 Order ${id} not found`,
      );
      return {
        interesting: new Set(out.map((o) => o.slice(0, 3))).size > 1,
        code: `${MVC_IMPORTS}
import java.util.Map;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new OrderController())
            .setControllerAdvice(new ApiErrors())
            .build();
        for (long id : new long[] {${ids.join(', ')}}) {
            var response = mvc.perform(get("/orders/" + id)).andReturn().getResponse();
            System.out.println(response.getStatus() + " " + response.getContentAsString());
        }
    }
}

class OrderNotFoundException extends RuntimeException {
    OrderNotFoundException(long id) { super("Order " + id + " not found"); }
}

@RestController
class OrderController {
    private final Map<Long, String> orders = Map.of(${known[0]}L, "${names[0]}", ${known[1]}L, "${names[1]}");

    @GetMapping("/orders/{id}")
    String order(@PathVariable long id) {
        if (id <= 0) throw new IllegalArgumentException("id must be positive");
        String item = orders.get(id);
        if (item == null) throw new OrderNotFoundException(id);
        return "order " + id + ": " + item;
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(OrderNotFoundException.class)
    ResponseEntity<String> notFound(OrderNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<String> badRequest(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(e.getMessage());
    }
}`,
        output: out.join('\n'),
        why: `Orders ${known.join(' and ')} exist and are returned with 200. ${ids
          .filter((id) => !known.includes(id))
          .map((id) =>
            id <= 0
              ? `Id ${id} fails the check first: \`IllegalArgumentException\` goes to \`badRequest\`, 400`
              : `Id ${id} is unknown: \`OrderNotFoundException\` goes to \`notFound\`, 404 with its message`,
          )
          .join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-err-response-status-exception',
    difficulty: 5,
    language: 'java',
    hints: [
      'With an advice that extends `ResponseEntityExceptionHandler`, a `ResponseStatusException` becomes a ProblemDetail: its reason is the `detail`, the status phrase the `title`.',
    ],
    count: 7,
    exclude: [
      '{"detail":"Order 3 has already shipped","instance":"/orders/3","status":409,"title":"Conflict"}',
      '409\n{"detail":"Order 3 has already shipped","instance":"/orders/3","status":409,"title":"Conflict","type":"https://api.example.com/problems/order-shipped","orderId":3}',
    ],
    params: (r) => ({
      status: r.pick(STATUSES),
      id: r.int(2, 99),
      method: r.pick(['get', 'delete', 'post'] as const),
      resource: r.pick(['orders', 'invoices', 'carts'] as const),
    }),
    render: ({ status, id, method, resource }) => {
      const noun = resource.slice(0, -1).replace(/^./, (c) => c.toUpperCase());
      const path = `/${resource}/${id}`;
      const detail = `${noun} ${id} ${status.reason}`;
      const mapping =
        method === 'get' ? 'GetMapping' : method === 'delete' ? 'DeleteMapping' : 'PostMapping';
      return {
        code: `${MVC_IMPORTS}
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.server.ResponseStatusException;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ${noun}Controller())
            .setControllerAdvice(new ApiErrors())
            .build();
        var response = mvc.perform(${method}("${path}")).andReturn().getResponse();
        System.out.println(response.getStatus());
        System.out.println(response.getContentAsString());
    }
}

@RestController
class ${noun}Controller {
    @${mapping}("/${resource}/{id}")
    String handle(@PathVariable long id) {
        throw new ResponseStatusException(HttpStatus.${status.enumName}, "${noun} " + id + " ${status.reason}");
    }
}

// Turns Spring MVC exceptions into ProblemDetail responses.
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {}`,
        output: `${status.code}\n{"detail":"${detail}","instance":"${path}","status":${status.code},"title":"${status.title}"}`,
        why: `\`ResponseStatusException\` is an \`ErrorResponse\`, so \`ResponseEntityExceptionHandler\` renders it as a ProblemDetail with status ${status.code}: the reason becomes \`detail\`, the standard phrase "${status.title}" becomes \`title\`, and \`instance\` is the request path \`${path}\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-err-problem-properties',
    difficulty: 4,
    language: 'java',
    hints: [
      'A `ProblemDetail` prints `detail`, `instance`, `status` and `title`, then `type` when it is set, then the custom properties in the order they were added.',
    ],
    count: 7,
    exclude: [
      '400\n{"detail":"Invalid request content.","instance":"/users","status":400,"title":"Bad Request","errors":{"age":"must be greater than or equal to 18","name":"must not be blank"}}',
      '{"detail":"Not enough stock","instance":"/cart/items","status":409,"title":"Conflict","type":"https://api.example.com/problems/out-of-stock","available":2}',
    ],
    params: (r) => ({
      sku: r.pick(['PEN-001', 'CUP-020', 'INK-300', 'PAD-042']),
      available: r.int(0, 9),
      requested: r.int(10, 19),
      withType: r.chance(0.5),
      title: r.chance(0.4) ? 'Out of stock' : undefined,
      status: r.pick([
        { enumName: 'CONFLICT', code: 409, title: 'Conflict' },
        { enumName: 'BAD_REQUEST', code: 400, title: 'Bad Request' },
        { enumName: 'GONE', code: 410, title: 'Gone' },
      ]),
    }),
    render: ({ sku, available, requested, withType, title, status }) => {
      const typeUri = 'https://api.example.com/problems/out-of-stock';
      const json = `{"detail":"Only ${available} of ${sku} left","instance":"/cart/items","status":${status.code},"title":"${title ?? status.title}"${withType ? `,"type":"${typeUri}"` : ''},"sku":"${sku}","requested":${requested},"available":${available}}`;
      const setters = [
        ...(title ? [`        problem.setTitle("${title}");`] : []),
        ...(withType ? [`        problem.setType(URI.create("${typeUri}"));`] : []),
      ];
      return {
        code: `${MVC_IMPORTS}
import java.net.URI;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new CartController())
            .setControllerAdvice(new ApiErrors())
            .build();
        var response = mvc.perform(post("/cart/items").param("sku", "${sku}").param("quantity", "${requested}"))
            .andReturn().getResponse();
        System.out.println(response.getStatus());
        System.out.println(response.getContentAsString());
    }
}

class OutOfStockException extends RuntimeException {
    final String sku;
    final int requested;
    final int available;
    OutOfStockException(String sku, int requested, int available) {
        this.sku = sku;
        this.requested = requested;
        this.available = available;
    }
}

@RestController
class CartController {
    @PostMapping("/cart/items")
    String add(@RequestParam String sku, @RequestParam int quantity) {
        throw new OutOfStockException(sku, quantity, ${available});
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(OutOfStockException.class)
    ProblemDetail outOfStock(OutOfStockException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.${status.enumName}, "Only " + e.available + " of " + e.sku + " left");
${setters.length ? `${setters.join('\n')}\n` : ''}        problem.setProperty("sku", e.sku);
        problem.setProperty("requested", e.requested);
        problem.setProperty("available", e.available);
        return problem;
    }
}`,
        output: `${status.code}\n${json}`,
        why: `The handler returns a \`ProblemDetail\` with status ${status.code}. ${
          title
            ? `The custom title "${title}" replaces the default phrase`
            : `The title defaults to the status phrase, "${status.title}"`
        }, \`instance\` is the request path, and ${
          withType
            ? 'the `type` URI follows the standard fields'
            : '`type` is left out because it is the default `about:blank`'
        }. The custom properties come last, in the order \`setProperty\` added them.`,
      };
    },
  }),
];

// ================================================================ security

const SEC_IMPORTS = `import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.mock.web.MockServletContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import jakarta.servlet.Filter;
import java.util.Base64;`;

const secMain = (body: string) => `public class Main {
    public static void main(String[] args) throws Exception {
        var ctx = new AnnotationConfigWebApplicationContext();
        ctx.register(SecurityConfig.class, ApiController.class);
        ctx.setServletContext(new MockServletContext());
        ctx.refresh();
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(ctx)
            .addFilters(ctx.getBean("springSecurityFilterChain", Filter.class))
            .build();
${body}
    }

    static int status(MockMvc mvc, RequestBuilder request) throws Exception {
        return mvc.perform(request).andReturn().getResponse().getStatus();
    }

    static String basic(String user, String password) {
        return "Basic " + Base64.getEncoder().encodeToString((user + ":" + password).getBytes());
    }
}`;

const SEC_CONTROLLER = `@RestController
class ApiController {
    @GetMapping("/public/status") String status() { return "up"; }
    @GetMapping("/admin/stats") String stats() { return "stats"; }
    @GetMapping("/reports/daily") String report() { return "report"; }
    @GetMapping("/orders") String orders() { return "orders"; }
    @PostMapping("/orders") String create() { return "created"; }
    @PutMapping("/orders/{id}") String update(@PathVariable long id) { return "updated"; }
    @DeleteMapping("/orders/{id}") String delete(@PathVariable long id) { return "deleted"; }
}`;

const usersBean = (users: readonly { name: string; grant: string }[]) => `    @Bean
    UserDetailsService users() {
        return new InMemoryUserDetailsManager(
${users.map((u) => `            User.withUsername("${u.name}").password("{noop}${u.name}-pw").${u.grant}.build()`).join(',\n')});
    }`;

type Caller = { kind: 'anon' } | { kind: 'user'; name: string; wrong?: boolean };
const callerCode = (c: Caller) =>
  c.kind === 'anon'
    ? ''
    : `.header("Authorization", basic("${c.name}", "${c.wrong ? 'wrong' : `${c.name}-pw`}"))`;
const callerLabel = (c: Caller) =>
  c.kind === 'anon' ? 'anonymous' : c.wrong ? `${c.name} (wrong password)` : c.name;

interface Rule {
  matcher: string;
  rule: 'permitAll' | 'authenticated' | 'admin' | 'auditor';
}
const RULE_CODE: Record<Rule['rule'], string> = {
  permitAll: 'permitAll()',
  authenticated: 'authenticated()',
  admin: 'hasRole("ADMIN")',
  auditor: 'hasRole("AUDITOR")',
};

const GRANTS = [
  {
    code: 'roles("ADMIN")',
    authorities: ['ROLE_ADMIN'],
    text: '`roles("ADMIN")` grants `ROLE_ADMIN`',
  },
  {
    code: 'authorities("ADMIN")',
    authorities: ['ADMIN'],
    text: '`authorities("ADMIN")` grants exactly `ADMIN`',
  },
  {
    code: 'authorities("ROLE_ADMIN")',
    authorities: ['ROLE_ADMIN'],
    text: '`authorities("ROLE_ADMIN")` grants `ROLE_ADMIN`',
  },
  { code: 'roles("OPS")', authorities: ['ROLE_OPS'], text: '`roles("OPS")` grants `ROLE_OPS`' },
  { code: 'roles("USER")', authorities: ['ROLE_USER'], text: '`roles("USER")` grants `ROLE_USER`' },
] as const;

const ACCESS_RULES = [
  {
    code: 'hasRole("ADMIN")',
    needs: ['ROLE_ADMIN'],
    text: '`hasRole("ADMIN")` checks for the authority `ROLE_ADMIN`',
  },
  {
    code: 'hasAuthority("ADMIN")',
    needs: ['ADMIN'],
    text: '`hasAuthority("ADMIN")` checks for exactly `ADMIN`',
  },
  {
    code: 'hasAnyRole("ADMIN", "OPS")',
    needs: ['ROLE_ADMIN', 'ROLE_OPS'],
    text: '`hasAnyRole("ADMIN", "OPS")` accepts `ROLE_ADMIN` or `ROLE_OPS`',
  },
  {
    code: 'hasAuthority("ROLE_ADMIN")',
    needs: ['ROLE_ADMIN'],
    text: '`hasAuthority("ROLE_ADMIN")` checks for `ROLE_ADMIN`',
  },
] as const;

export const securityGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-sec-authn-authz',
    difficulty: 1,
    language: 'java',
    hints: [
      '401 means "who are you?" (no or wrong credentials), 403 means "you may not" (authenticated, but missing the role).',
    ],
    count: 7,
    exclude: ['401\n403\n200', '200\n401\n200'],
    params: (r) => {
      const [userName, adminName] = r.sample(['ann', 'bob', 'eve', 'kim'], 2) as [string, string];
      const callers: Caller[] = [
        { kind: 'anon' },
        { kind: 'user', name: userName },
        { kind: 'user', name: adminName },
        { kind: 'user', name: userName, wrong: true },
      ];
      const requests = Array.from({ length: 4 }, () => ({
        path: r.pick(['/public/status', '/admin/stats', '/orders'] as const),
        caller: r.pick(callers),
      }));
      const keys = requests.map((q) => `${callerLabel(q.caller)} ${q.path}`);
      if (new Set(keys).size < requests.length) return undefined;
      return { userName, adminName, requests };
    },
    render: ({ userName, adminName, requests }) => {
      const result = (q: (typeof requests)[number]) => {
        const c = q.caller;
        if (c.kind === 'user' && c.wrong) return 401;
        if (q.path === '/public/status') return 200;
        if (c.kind === 'anon') return 401;
        if (q.path === '/admin/stats') return c.name === adminName ? 200 : 403;
        return 200;
      };
      const results = requests.map(result);
      const notes = requests.map((q, i) => {
        const who = callerLabel(q.caller);
        const s = results[i];
        if (q.caller.kind === 'user' && q.caller.wrong)
          return `${who} on \`${q.path}\`: failed Basic authentication is answered with 401 right away${q.path === '/public/status' ? ', even on a public path' : ''}`;
        if (q.path === '/public/status') return `${who} on \`${q.path}\`: \`permitAll\`, 200`;
        if (s === 401) return `${who} on \`${q.path}\`: not authenticated, 401`;
        if (s === 403) return `${who} on \`${q.path}\`: authenticated but not \`ADMIN\`, 403`;
        return `${who} on \`${q.path}\`: allowed, 200`;
      });
      const labels = requests.map((q) => `${callerLabel(q.caller)} ${q.path}`);
      return {
        interesting: new Set(results).size >= 3,
        code: `${SEC_IMPORTS}

${secMain(requests.map((q, i) => `        System.out.println("${labels[i]} " + status(mvc, get("${q.path}")${callerCode(q.caller)}));`).join('\n'))}

@Configuration
@EnableWebSecurity
@EnableWebMvc
class SecurityConfig {
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/public/**").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .httpBasic(basic -> {});
        return http.build();
    }

${usersBean([
  { name: userName, grant: 'roles("USER")' },
  { name: adminName, grant: 'roles("ADMIN")' },
])}
}

${SEC_CONTROLLER}`,
        output: requests.map((q, i) => `${labels[i]} ${results[i]}`).join('\n'),
        why: `${notes.map(sentence).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-sec-matcher-order',
    difficulty: 3,
    language: 'java',
    hints: [
      'Spring Security uses the first rule whose matcher fits the request; later rules are never consulted.',
    ],
    count: 7,
    exclude: ['200\n401', '403\n200\n200'],
    params: (r) => {
      const rules: Rule[] = r.sample(
        [
          { matcher: '/admin/**', rule: 'admin' },
          { matcher: '/public/**', rule: 'permitAll' },
          { matcher: '/**', rule: 'authenticated' },
          { matcher: '/reports/**', rule: 'auditor' },
        ] as Rule[],
        3,
      );
      if (!rules.some((x) => x.matcher === '/**')) return undefined;
      const requests = r
        .sample(['/public/status', '/admin/stats', '/reports/daily', '/orders'] as const, 3)
        .map((path) => ({
          path,
          anon: r.chance(0.35),
        }));
      return { rules, requests };
    },
    render: ({ rules, requests }) => {
      const matches = (m: string, p: string) => m === '/**' || p.startsWith(m.replace('/**', '/'));
      const results = requests.map((q) => {
        const rule = rules.find((x) => matches(x.matcher, q.path));
        const kind = rule?.rule ?? 'authenticated';
        const status =
          kind === 'permitAll' ? 200 : q.anon ? 401 : kind === 'authenticated' ? 200 : 403;
        return { status, rule };
      });
      // A request decided by `/**` although a later, more specific rule would decide differently.
      const shadowed = requests.some((q, i) => {
        if (results[i]!.rule!.matcher !== '/**') return false;
        const later = rules
          .slice(rules.indexOf(results[i]!.rule!) + 1)
          .find((x) => matches(x.matcher, q.path));
        return later !== undefined && later.rule !== 'authenticated';
      });
      return {
        interesting: shadowed && new Set(results.map((x) => x.status)).size > 1,
        code: `${SEC_IMPORTS}

${secMain(requests.map((q) => `        System.out.println("${q.anon ? 'anonymous' : 'ann'} ${q.path} " + status(mvc, get("${q.path}")${q.anon ? '' : '.header("Authorization", basic("ann", "ann-pw"))'}));`).join('\n'))}

@Configuration
@EnableWebSecurity
@EnableWebMvc
class SecurityConfig {
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
${rules.map((x) => `                .requestMatchers("${x.matcher}").${RULE_CODE[x.rule]}`).join('\n')}
                .anyRequest().authenticated())
            .httpBasic(basic -> {});
        return http.build();
    }

${usersBean([{ name: 'ann', grant: 'roles("USER")' }])}
}

${SEC_CONTROLLER}`,
        output: requests
          .map((q, i) => `${q.anon ? 'anonymous' : 'ann'} ${q.path} ${results[i]!.status}`)
          .join('\n'),
        why: `The rules are checked top to bottom and the first match decides. ${requests
          .map((q, i) => {
            const res = results[i]!;
            const rule = res.rule!;
            return `\`${q.path}\` first matches \`${rule.matcher}\` (\`${RULE_CODE[rule.rule]}\`), so ${q.anon ? 'the anonymous caller' : 'ann, a `USER`,'} gets ${res.status}`;
          })
          .join('; ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-sec-role-authority',
    difficulty: 4,
    language: 'java',
    hints: [
      '`roles("X")` stores the authority `ROLE_X`; `hasRole("X")` checks `ROLE_X`, `hasAuthority("X")` checks exactly `X`.',
    ],
    count: 7,
    exclude: ['403\n200', '200\n403\n403'],
    params: (r) => {
      const rule = r.pick(ACCESS_RULES);
      const names = r.sample(['ops', 'root', 'sec', 'kim', 'lee'], 3);
      const grants = r.sample(GRANTS, 3);
      return { rule, users: names.map((name, i) => ({ name, grant: grants[i]! })) };
    },
    render: ({ rule, users }) => {
      const allowed = users.map((u) =>
        u.grant.authorities.some((a) => (rule.needs as readonly string[]).includes(a)),
      );
      return {
        interesting: allowed.some((x) => x) && allowed.some((x) => !x),
        code: `${SEC_IMPORTS}

${secMain(`        for (String user : new String[] {${users.map((u) => `"${u.name}"`).join(', ')}}) {
            System.out.println(user + " " + status(mvc, get("/admin/stats").header("Authorization", basic(user, user + "-pw"))));
        }`)}

@Configuration
@EnableWebSecurity
@EnableWebMvc
class SecurityConfig {
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/admin/**").${rule.code}
                .anyRequest().authenticated())
            .httpBasic(basic -> {});
        return http.build();
    }

${usersBean(users.map((u) => ({ name: u.name, grant: u.grant.code })))}
}

${SEC_CONTROLLER}`,
        output: users.map((u, i) => `${u.name} ${allowed[i] ? 200 : 403}`).join('\n'),
        why: `${sentence(rule.text)}. ${users
          .map((u, i) => `${u.name}: ${u.grant.text}, so ${allowed[i] ? '200' : '403'}`)
          .join('; ')}. Everyone authenticates correctly, so a refusal is 403, not 401.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-sec-csrf',
    difficulty: 4,
    language: 'java',
    hints: [
      'With CSRF protection on, every POST, PUT and DELETE without a token is refused with 403, before authentication matters. GET is never checked.',
    ],
    count: 7,
    exclude: ['200\n403', '200\n401'],
    params: (r) => {
      const requests = Array.from({ length: 4 }, () => ({
        method: r.pick(['get', 'post', 'put', 'delete'] as const),
        anon: r.chance(0.3),
      }));
      if (requests.every((q) => q.method === 'get')) return undefined;
      if (new Set(requests.map((q) => `${q.method} ${q.anon}`)).size < requests.length)
        return undefined;
      return { csrf: r.chance(0.6), requests };
    },
    render: ({ csrf, requests }) => {
      const path = (m: string) => (m === 'get' || m === 'post' ? '/orders' : '/orders/5');
      const results = requests.map((q) => (csrf && q.method !== 'get' ? 403 : q.anon ? 401 : 200));
      const labels = requests.map(
        (q) => `${q.method.toUpperCase()} ${q.anon ? 'anonymous' : 'ann'}`,
      );
      return {
        interesting: new Set(results).size > 1,
        code: `${SEC_IMPORTS}
import org.springframework.security.config.http.SessionCreationPolicy;

${secMain(requests.map((q, i) => `        System.out.println("${labels[i]} " + status(mvc, ${q.method}("${path(q.method)}")${q.anon ? '' : '.header("Authorization", basic("ann", "ann-pw"))'}));`).join('\n'))}

@Configuration
@EnableWebSecurity
@EnableWebMvc
class SecurityConfig {
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
            .httpBasic(basic -> {})${
              csrf
                ? ';'
                : `
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable());`
            }
        return http.build();
    }

${usersBean([{ name: 'ann', grant: 'roles("USER")' }])}
}

${SEC_CONTROLLER}`,
        output: requests.map((_, i) => `${labels[i]} ${results[i]}`).join('\n'),
        why: csrf
          ? 'CSRF protection is on (the default). The `CsrfFilter` runs before authentication and refuses every state-changing request without a token with 403, whoever sends it. GET requests are not checked, so they come down to authentication: 200 for ann, 401 for an anonymous caller.'
          : 'This stateless API disables CSRF, so only authentication decides: ann gets 200 for every method, an anonymous caller 401.',
      };
    },
  }),
];
