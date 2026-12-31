import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COMPETENCIES,
  OBSERVATION_WINDOW_LABELS,
  QUESTION_FORMATS,
} from '@pracstack/content-model';
import csharpApi from '../../apps/web/src/app/features/web-challenges/editor/catalog/csharp-api.json';
import javaApi from '../../apps/web/src/app/features/web-challenges/editor/catalog/java-api.json';
import type { FileSet } from './build';

/**
 * Schema vocabulary that appears in private files but is not content (the
 * browser legitimately knows these names from the API contract).
 */
export const SCHEMA_VOCABULARY: ReadonlySet<string> = new Set<string>([
  ...QUESTION_FORMATS,
  // Company Interview Prep: competency tags, time windows and path step kinds.
  ...Object.keys(COMPETENCIES),
  ...Object.keys(OBSERVATION_WINDOW_LABELS),
  'timed-session',
  // Certifications: schema values the pages compare with or label (coverage, exam depth, provider).
  'not-required',
  'performance-based',
  'linux-foundation',
  // Reviewed values that are public on purpose but also appear as exact values in
  // private files. Each entry needs a reason; never add real content here.
  // Synthetic seed data shown in the public Employee Management scenario and in the
  // web challenges' starter projects (their test data is private).
  'ada@example.com',
  // A Swift standard-library protocol named in the public Swift skill description;
  // also the answer to one fill-in-blank question about that very protocol.
  'CaseIterable',
  // HTTP vocabulary: the media type in web challenge test requests, also used by the
  // app's own API and HTTP-client code.
  'application/json',
  // The fixed labels for an empty result (EMPTY_RESULT_OPTIONS in content-model, which the
  // app bundles): they replace blank options in many questions and say nothing about which
  // option is correct.
  'Nothing: no text is rendered',
  'Nothing is logged',
  'Nothing: the output is empty',
  // Lessons (public): standard names a lesson must be able to say, which are also one
  // option or blank answer somewhere. A type, a DOM event binding, an Angular validator
  // return type, PL/SQL predefined exceptions, a .NET exception and HTTP status lines.
  'Array<number>',
  '(mouseenter)',
  'ValidationErrors | null',
  'TOO_MANY_ROWS',
  'NO_DATA_FOUND',
  'NullReferenceException',
  '409 Conflict',
  '400 Bad Request',
  '401 Unauthorized',
  '403 Forbidden',
  '404 Not Found',
  '500 Internal Server Error',
  // AWS names a lesson must be able to say: a Lambda VPC configuration property, the IAM
  // condition key that enforces TLS, and the usual field name of a correlation id in a log.
  'SecurityGroupIds',
  'aws:SecureTransport',
  'correlationId',
  // A DynamoDB API parameter name (the answer to one fill-in question about key schemas),
  // which is also a plain identifier in the bundled editor's language services.
  'AttributeName',
  'WWW-Authenticate',
  '412 Precondition Failed',
  '428 Precondition Required',
  '422 Unprocessable Content',
  '204 No Content',
  'Content-Type',
  // A REST path and a JSON field name that public lessons use as examples and that the
  // enterprise incident web challenges also use in their (private) tests.
  '/api/account',
  'invoiceNumber',
  // Data-access and transaction vocabulary that public lessons and questions teach, which
  // the enterprise incident web challenges also name as task concepts and reference titles.
  '@Transactional(readOnly = true)',
  'LazyInitializationException',
  'UnexpectedRollbackException',
  'REQUIRES_NEW',
  'select_related',
  'prefetch_related',
  // Language and framework names used by lessons that are also an option somewhere: a
  // PL/SQL trigger clause, .NET and Python exception types, a Python and a Java generic
  // type idiom, and Django REST framework attributes.
  'FOR EACH ROW',
  'SwitchExpressionException',
  'ArithmeticError',
  'StopIteration',
  'tuple[int, ...]',
  '<T extends Comparable<T>>',
  'request.query_params',
  'permission_classes',
  // Generic words that third-party code in the bundle contains: a Swift keyword (the
  // editor's Swift highlighter; also one fill-in-blank answer), an instructions heading
  // (also a heading the job analyzer recognizes), and a URL path segment of a web challenge.
  'associatedtype',
  'Requirements',
  'notifications',
  // A web-challenge file access value (schema, like the question formats above).
  'configuration',
  // Editable-region ids of guided assignments (identifiers in starter files, like a
  // URL path segment above), also plain words in third-party bundle code.
  'authenticate',
  'registrations',
  'associations',
  // A JSON field name in a web challenge's tests that also appears in the bundled Angular runtime types.
  'shippingAddress',
  // A package name in a web challenge's starter project (its files are served to learners), which is
  // also a field name of public contracts: web challenge implementations and certifications.
  'availability',
  // Frontend challenges: generic project file and package names, UI words and messages
  // that also appear in the app's own code or Angular's bundles.
  'angular.json',
  'package.json',
  'tsconfig.json',
  '@angular/platform-browser',
  'interceptors',
  'interpolation',
  'the page has no errors',
  'Something went wrong.',
  'Clear filters',
  'aria-pressed',
  'ng-component',
  // Browser execution of frontend challenges: an ARIA role name (the in-browser test
  // harness's role table and Monaco's HTML language worker; also a test's target role),
  // and TypeScript syntax (the TypeScript compiler bundled for in-browser builds; also
  // a code fragment of one question).
  'columnheader',
  'public readonly',
]);

/**
 * Identifiers declared in the public Angular, RxJS and tslib type definitions
 * the editor loads (apps/web/public/editor/angular-types.json, generated by
 * scripts/build-angular-types.mjs before the build): `debounceTime`,
 * `HttpErrorResponse`, `navigate`. Missing when the file was not generated
 * (unit tests): then nothing is exempt on this ground.
 */
const ANGULAR_TOKENS: ReadonlySet<string> = (() => {
  const file = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../apps/web/public/editor/angular-types.json',
  );
  if (!existsSync(file)) return new Set<string>();
  const { files } = JSON.parse(readFileSync(file, 'utf8')) as { files: Record<string, string> };
  const tokens = new Set<string>();
  for (const text of Object.values(files)) {
    for (const m of text.matchAll(/[A-Za-z_$][\w$]{2,}/g)) tokens.add(m[0]);
  }
  return tokens;
})();

/**
 * An Angular API name as written in questions and references: `debounceTime`,
 * `Router.navigate()`, `input.required`, `@Component`, every part of which the
 * public type definitions declare. Prose, code and test values never match.
 */
export function isAngularApiName(value: string): boolean {
  const m = /^@?([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?(?:\(\))?$/.exec(value);
  if (!m) return false;
  return [m[1], m[2]].every((part) => part === undefined || ANGULAR_TOKENS.has(part));
}

/**
 * Names of public library APIs (the web IDE's generated Java and C# catalogs, which are
 * themselves in the bundle): `ResponseEntity`, `ResponseEntity.created`,
 * `@RestController`. Guided assignments name them in their reference
 * signatures (served with the project, so counted as private) and Skill
 * Mastery answers sometimes are one; the editor must know them all, so a
 * bundle containing such a name reveals nothing. Prose, code and test values
 * are never exempt.
 */
export const API_VOCABULARY: ReadonlySet<string> = (() => {
  const names = new Set<string>();
  interface Catalog {
    types: { name: string; members: { name: string }[] }[];
  }
  const types = [javaApi, csharpApi].flatMap((c) => (c as unknown as Catalog).types);
  for (const t of types) {
    const simple = t.name.slice(t.name.lastIndexOf('.') + 1);
    for (const n of new Set([t.name, simple])) {
      names.add(n);
      names.add(`@${n}`);
      for (const m of t.members) {
        names.add(`${n}.${m.name}`);
        // Member names on their own too (`CreatedAtAction`), as the editor suggests them.
        if (m.name.length >= 12) names.add(m.name);
      }
    }
  }
  return names;
})();

/**
 * Finds private content inside a browser bundle.
 *
 * "Sensitive" strings are the string values in private files that never
 * appear in public files (so shared text such as a challenge title is not
 * flagged), and that are long enough to be distinctive. Each one is searched
 * for in every bundle file, both raw and JSON-escaped.
 */
export const MIN_SENSITIVE_LENGTH = 12;

export interface Leak {
  readonly file: string;
  readonly value: string;
}

export function sensitiveStrings(privateFiles: FileSet, publicFiles: FileSet): string[] {
  const publicValues = new Set<string>();
  for (const value of publicFiles.values()) collectStrings(value, (s) => publicValues.add(s));

  const sensitive = new Set<string>();
  for (const value of privateFiles.values()) {
    collectStrings(value, (s) => {
      if (
        s.length >= MIN_SENSITIVE_LENGTH &&
        !publicValues.has(s) &&
        !SCHEMA_VOCABULARY.has(s) &&
        !API_VOCABULARY.has(s) &&
        !isAngularApiName(s)
      ) {
        sensitive.add(s);
      }
    });
  }
  return [...sensitive];
}

/**
 * `bundle` maps bundle file paths to their text content.
 *
 * Content can only reach a bundle as a complete string value (JSON or a JS
 * string literal), so a leak is a value wrapped in matching quotes, raw or
 * JSON-escaped. Matching bare substrings would flag ordinary phrases that
 * happen to appear inside third-party code (e.g. compiler error messages).
 *
 * Each file is read once: at every quote, the characters after it select the
 * few values that could start there. Searching every file for every value
 * took over 10 minutes (117,000 values, 40 MB of files).
 */
export function findLeaks(
  sensitive: readonly string[],
  bundle: ReadonlyMap<string, string>,
): Leak[] {
  const forms = sensitive.flatMap((value, index) =>
    [...new Set([value, JSON.stringify(value).slice(1, -1)])].map((form) => ({ form, index })),
  );
  // No longer than the shortest form, so that every form has a full key.
  const keyLength = forms.reduce((n, { form }) => Math.min(n, form.length), 24);
  const byKey = new Map<string, { form: string; index: number }[]>();
  for (const entry of forms) {
    const key = entry.form.slice(0, keyLength);
    const entries = byKey.get(key);
    if (entries) entries.push(entry);
    else byKey.set(key, [entry]);
  }

  const leaks: Leak[] = [];
  for (const [file, text] of bundle) {
    if (/\.(grading|questions)\.json$/.test(file)) {
      leaks.push({ file, value: '(private file copied into the bundle)' });
      continue;
    }
    const found = new Set<number>();
    for (const { index: at, 0: quote } of text.matchAll(/["'`]/g)) {
      const start = at + 1;
      for (const { form, index } of byKey.get(text.slice(start, start + keyLength)) ?? []) {
        if (text[start + form.length] === quote && text.startsWith(form, start)) found.add(index);
      }
    }
    for (const index of [...found].sort((x, y) => x - y)) {
      leaks.push({ file, value: sensitive[index]! });
    }
  }
  return leaks;
}

function collectStrings(value: unknown, add: (s: string) => void): void {
  if (typeof value === 'string') add(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, add));
  else if (value !== null && typeof value === 'object') {
    Object.values(value).forEach((v) => collectStrings(v, add));
  }
}
