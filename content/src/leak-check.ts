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
]);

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
        !API_VOCABULARY.has(s)
      ) {
        sensitive.add(s);
      }
    });
  }
  return [...sensitive];
}

/** `bundle` maps bundle file paths to their text content. */
export function findLeaks(
  sensitive: readonly string[],
  bundle: ReadonlyMap<string, string>,
): Leak[] {
  const leaks: Leak[] = [];
  for (const [file, text] of bundle) {
    if (/\.(grading|questions)\.json$/.test(file)) {
      leaks.push({ file, value: '(private file copied into the bundle)' });
      continue;
    }
    for (const value of sensitive) {
      if (containsStringLiteral(text, value)) leaks.push({ file, value });
    }
  }
  return leaks;
}

/**
 * Content can only reach a bundle as a complete string value (JSON or a JS
 * string literal), so look for the value wrapped in matching quotes, raw or
 * JSON-escaped. Matching bare substrings would flag ordinary phrases that
 * happen to appear inside third-party code (e.g. compiler error messages).
 */
function containsStringLiteral(text: string, value: string): boolean {
  const forms = new Set([value, JSON.stringify(value).slice(1, -1)]);
  for (const form of forms) {
    for (const quote of ['"', "'", '`']) {
      if (text.includes(quote + form + quote)) return true;
    }
  }
  return false;
}

function collectStrings(value: unknown, add: (s: string) => void): void {
  if (typeof value === 'string') add(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, add));
  else if (value !== null && typeof value === 'object') {
    Object.values(value).forEach((v) => collectStrings(v, add));
  }
}
