/**
 * Editable regions: the parts of a guided assignment's file a learner may change.
 *
 * A starter file marks each region with two comment lines:
 *
 *     // BEGIN EDITABLE: get-by-id
 *     ...the code the learner writes (at least one line)...
 *     // END EDITABLE: get-by-id
 *
 * (`#` instead of `//` in Python.) Everything outside the regions, the marker
 * lines included, is protected: the editor refuses edits there, and the server
 * rebuilds the file from the trusted template with only the region contents
 * taken from the submission. A file without markers is editable as a whole
 * (or not at all, as its access says).
 *
 * Marker lines carry the region's stable id, so region contents survive line
 * shifts, can be migrated to a newer template, and are found the same way by
 * the browser, the API and the content checks (this module is shared by all three).
 */

export interface EditableRegion {
  readonly id: string;
  /** First and last content line (1-based, inclusive); the markers are the lines around them. */
  readonly startLine: number;
  readonly endLine: number;
  /** Content span as offsets into the text: [start, end), without the newline before END. */
  readonly start: number;
  readonly end: number;
}

export type RegionParse =
  | { readonly ok: true; readonly regions: readonly EditableRegion[] }
  | { readonly ok: false; readonly message: string; readonly line: number };

const ID_PART = '([a-z0-9]+(?:-[a-z0-9]+)*)';
/**
 * A marker line in any of the comment syntaxes: `// KIND EDITABLE: id` (or `#`),
 * `<!-- KIND EDITABLE: id -->` (HTML) and `/* KIND EDITABLE: id *\/` (CSS).
 */
const marker = (kind: string): RegExp =>
  new RegExp(
    `^[ \\t]*(?:(?:\\/\\/|#)[ \\t]*${kind} EDITABLE:[ \\t]*${ID_PART}` +
      `|<!--[ \\t]*${kind} EDITABLE:[ \\t]*${ID_PART}[ \\t]*-->` +
      `|\\/\\*[ \\t]*${kind} EDITABLE:[ \\t]*${ID_PART}[ \\t]*\\*\\/)[ \\t]*$`,
  );
const BEGIN = marker('BEGIN');
const END = marker('END');
/** The id of a BEGIN / END match (whichever comment syntax matched). */
const markerId = (m: RegExpExecArray): string => m[1] ?? m[2] ?? m[3] ?? '';
/** Anything that looks like a marker (even a malformed one): never accepted inside a region. */
const MARKERISH = /(?:\/\/|#|<!--|\/\*)[ \t]*(?:BEGIN|END) EDITABLE\b/;

export const REGION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `// BEGIN EDITABLE: id` in the file's comment syntax. */
export function regionMarkers(path: string, id: string): { begin: string; end: string } {
  if (path.endsWith('.html')) {
    return { begin: `<!-- BEGIN EDITABLE: ${id} -->`, end: `<!-- END EDITABLE: ${id} -->` };
  }
  if (path.endsWith('.css')) {
    return { begin: `/* BEGIN EDITABLE: ${id} */`, end: `/* END EDITABLE: ${id} */` };
  }
  const c = path.endsWith('.py') ? '#' : '//';
  return { begin: `${c} BEGIN EDITABLE: ${id}`, end: `${c} END EDITABLE: ${id}` };
}

/** Whether a line of text is (or imitates) a region marker. */
export const isMarkerLike = (line: string): boolean => MARKERISH.test(line);

const normalize = (text: string): string => text.replace(/\r\n?/g, '\n');

/** Finds the regions of a file. Markers must pair up, in order, without nesting, each region non-empty. */
export function parseRegions(input: string): RegionParse {
  const text = normalize(input);
  const regions: EditableRegion[] = [];
  const seen = new Set<string>();
  let open: { id: string; line: number; start: number } | undefined;
  let offset = 0;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const lineNo = i + 1;
    const begin = BEGIN.exec(line);
    const end = END.exec(line);
    if (begin) {
      const id = markerId(begin);
      if (open)
        return {
          ok: false,
          message: `region "${open.id}" is not closed before "${id}"`,
          line: lineNo,
        };
      if (seen.has(id)) return { ok: false, message: `duplicate region "${id}"`, line: lineNo };
      seen.add(id);
      open = { id, line: lineNo, start: offset + line.length + 1 };
    } else if (end) {
      const id = markerId(end);
      if (!open || open.id !== id)
        return { ok: false, message: `END EDITABLE: ${id} has no matching BEGIN`, line: lineNo };
      if (lineNo === open.line + 1)
        return { ok: false, message: `region "${id}" has no line to edit`, line: lineNo };
      regions.push({
        id,
        startLine: open.line + 1,
        endLine: lineNo - 1,
        start: open.start,
        // The newline that ends the region's last line belongs to the protected END line.
        end: offset - 1,
      });
      open = undefined;
    } else if (MARKERISH.test(line)) {
      return { ok: false, message: 'malformed region marker', line: lineNo };
    }
    offset += line.length + 1;
  }
  if (open) return { ok: false, message: `region "${open.id}" is never closed`, line: open.line };
  return { ok: true, regions };
}

/** The file split into protected parts and region contents: protected[0], region[0], protected[1], … */
export function splitRegions(
  input: string,
  regions: readonly EditableRegion[],
): { protectedParts: string[]; contents: Map<string, string> } {
  const text = normalize(input);
  const protectedParts: string[] = [];
  const contents = new Map<string, string>();
  let at = 0;
  for (const r of regions) {
    protectedParts.push(text.slice(at, r.start));
    contents.set(r.id, text.slice(r.start, r.end));
    at = r.end;
  }
  protectedParts.push(text.slice(at));
  return { protectedParts, contents };
}

/** The template with each region's content replaced (regions missing from `contents` keep theirs). */
export function fillRegions(template: string, contents: ReadonlyMap<string, string>): string {
  const parsed = parseRegions(template);
  if (!parsed.ok) throw new Error(`invalid template: ${parsed.message} (line ${parsed.line})`);
  const { protectedParts, contents: original } = splitRegions(template, parsed.regions);
  let out = '';
  parsed.regions.forEach((r, i) => {
    out += protectedParts[i] ?? '';
    out += normalize(contents.get(r.id) ?? original.get(r.id) ?? '');
  });
  return out + (protectedParts[parsed.regions.length] ?? '');
}

export type RegionCheck =
  | { readonly ok: true; readonly contents: ReadonlyMap<string, string> }
  | { readonly ok: false; readonly message: string; readonly line?: number };

/**
 * Checks a submitted version of a template file: the same regions, in the same
 * order, and every protected line unchanged. Returns the region contents (the
 * file to run is `fillRegions(template, contents)`, which equals the submission
 * when this passes).
 */
export function checkRegions(template: string, submitted: string, file: string): RegionCheck {
  const t = parseRegions(template);
  if (!t.ok) return { ok: false, message: `${file}: the template is invalid (${t.message}).` };
  const s = parseRegions(submitted);
  if (!s.ok) {
    return {
      ok: false,
      message: `${file}: the editable region markers were changed (${s.message}, line ${s.line}). Only the code between the markers can be edited.`,
      line: s.line,
    };
  }
  const ids = (rs: readonly EditableRegion[]) => rs.map((r) => r.id).join(',');
  if (ids(t.regions) !== ids(s.regions)) {
    return {
      ok: false,
      message: `${file}: the editable regions do not match the assignment (expected ${t.regions.map((r) => r.id).join(', ')}).`,
    };
  }
  const a = splitRegions(template, t.regions);
  const b = splitRegions(submitted, s.regions);
  for (let i = 0; i < a.protectedParts.length; i++) {
    if (a.protectedParts[i] !== b.protectedParts[i]) {
      const line = firstDifferentLine(a.protectedParts[i] ?? '', b.protectedParts[i] ?? '');
      // A protected part after a region starts with the newline ending its last line.
      const startLine = i === 0 ? 1 : (s.regions[i - 1]?.endLine ?? 1);
      return {
        ok: false,
        message: `${file}: code outside the editable regions was changed (line ${startLine + line - 1}). That code is provided by PracStack and is read-only.`,
        line: startLine + line - 1,
      };
    }
  }
  return { ok: true, contents: b.contents };
}

function firstDifferentLine(a: string, b: string): number {
  const x = a.split('\n');
  const y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return i + 1;
  return 1;
}

/**
 * Carries a draft's work into a (possibly newer) template: each region of the
 * template takes the draft's content for the region with the same id. Regions
 * the draft does not have keep the template's; draft regions the template no
 * longer has are reported, so the learner can copy that work by hand.
 */
export function migrateRegions(
  template: string,
  draft: string,
):
  | {
      readonly text: string;
      readonly migrated: readonly string[];
      readonly dropped: readonly string[];
    }
  | undefined {
  const t = parseRegions(template);
  const d = parseRegions(draft);
  if (!t.ok || !d.ok || d.regions.length === 0) return undefined;
  const { contents } = splitRegions(draft, d.regions);
  const ids = new Set(t.regions.map((r) => r.id));
  const migrated = t.regions.filter((r) => contents.has(r.id)).map((r) => r.id);
  const dropped = d.regions.filter((r) => !ids.has(r.id)).map((r) => r.id);
  return { text: fillRegions(template, contents), migrated, dropped };
}

/**
 * Brace-language region contents must be self-contained: braces, brackets and
 * parentheses balance (outside strings, characters and comments), so code in a
 * method body cannot close the method and continue in the protected part.
 * Returns a message, or undefined when balanced.
 */
export function unbalancedRegion(content: string, language: 'java' | 'csharp'): string | undefined {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let i = 0;
  const n = content.length;
  while (i < n) {
    const c = content[i] ?? '';
    const next = content[i + 1] ?? '';
    if (c === '/' && next === '/') {
      while (i < n && content[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && next === '*') {
      const close = content.indexOf('*/', i + 2);
      if (close < 0) return 'a /* comment is not closed';
      i = close + 2;
      continue;
    }
    if (language === 'java' && content.startsWith('"""', i)) {
      const close = content.indexOf('"""', i + 3);
      if (close < 0) return 'a """ text block is not closed';
      i = close + 3;
      continue;
    }
    if (
      language === 'csharp' &&
      (c === '@' || c === '$') &&
      (next === '"' || content.startsWith('@"', i + 1) || content.startsWith('$"', i + 1))
    ) {
      // Verbatim/interpolated strings: skip to the closing quote ("" escapes in verbatim).
      let j = content.indexOf('"', i) + 1;
      const verbatim = content.slice(i, j).includes('@');
      while (j < n) {
        if (content[j] === '"') {
          if (verbatim && content[j + 1] === '"') {
            j += 2;
            continue;
          }
          break;
        }
        if (!verbatim && content[j] === '\\') j++;
        if (!verbatim && content[j] === '\n') return 'a string is not closed';
        j++;
      }
      if (j >= n) return 'a string is not closed';
      i = j + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && content[j] !== c) {
        if (content[j] === '\\') j++;
        if (content[j] === '\n') return 'a string or character literal is not closed';
        j++;
      }
      if (j >= n) return 'a string or character literal is not closed';
      i = j + 1;
      continue;
    }
    if (c === '(' || c === '[' || c === '{') stack.push(c);
    else if (c === ')' || c === ']' || c === '}') {
      if (stack.pop() !== pairs[c]) return `there is a "${c}" without its opening "${pairs[c]}"`;
    }
    i++;
  }
  if (stack.length > 0) return `a "${stack[stack.length - 1]}" is not closed`;
  return undefined;
}
