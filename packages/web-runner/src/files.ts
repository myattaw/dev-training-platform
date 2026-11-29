/**
 * Submitted project files: validation and assembly (trusted side, in the API).
 *
 * A learner may only replace files the challenge marks editable. The project
 * that runs is always the trusted starter project with those files swapped in:
 * no new files, no deletions, no build-file or dependency changes, no paths the
 * challenge did not list. Paths are compared to the trusted list exactly, so
 * traversal (`../`), absolute paths, symlinks and odd encodings cannot get in;
 * the pattern check below is defense in depth.
 */

import {
  checkRegions,
  fillRegions,
  parseRegions,
  unbalancedRegion,
} from '@pracstack/content-model';

export interface FileLimits {
  readonly maxFiles: number;
  readonly maxFileBytes: number;
  readonly maxTotalBytes: number;
}

export const DEFAULT_FILE_LIMITS: FileLimits = {
  maxFiles: 40,
  maxFileBytes: 100_000,
  maxTotalBytes: 400_000,
};

/** Project-relative paths: letters, digits, `_ - . /`; no `..`, no leading or doubled slash. */
const SAFE_PATH = /^(?!\/)(?!.*\/\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9_\-./]{1,200}$/;

export function isSafeProjectPath(path: string): boolean {
  return SAFE_PATH.test(path);
}

export type FileValidation =
  | { readonly ok: true; readonly files: Readonly<Record<string, string>> }
  | { readonly ok: false; readonly message: string };

/**
 * Validates submitted files against the challenge's editable paths. Missing
 * editable files are allowed (the starter version is used).
 */
export function validateSubmittedFiles(
  submitted: unknown,
  editable: readonly string[],
  limits: FileLimits = DEFAULT_FILE_LIMITS,
): FileValidation {
  if (typeof submitted !== 'object' || submitted === null || Array.isArray(submitted)) {
    return { ok: false, message: 'files must be an object of path → content.' };
  }
  const entries = Object.entries(submitted as Record<string, unknown>);
  if (entries.length > limits.maxFiles) {
    return { ok: false, message: `At most ${limits.maxFiles} files can be submitted.` };
  }
  const allowed = new Set(editable);
  const files: Record<string, string> = {};
  let total = 0;
  for (const [path, content] of entries) {
    if (!isSafeProjectPath(path) || !allowed.has(path)) {
      return {
        ok: false,
        message: `"${path.slice(0, 200)}" is not an editable file of this project.`,
      };
    }
    if (typeof content !== 'string') {
      return { ok: false, message: `The content of ${path} must be text.` };
    }
    if (content.includes('\u0000')) {
      return { ok: false, message: `${path} contains a NUL character.` };
    }
    const bytes = Buffer.byteLength(content, 'utf8');
    if (bytes > limits.maxFileBytes) {
      return { ok: false, message: `${path} is larger than ${limits.maxFileBytes / 1000} KB.` };
    }
    total += bytes;
    if (total > limits.maxTotalBytes) {
      return {
        ok: false,
        message: `The project is larger than ${limits.maxTotalBytes / 1000} KB.`,
      };
    }
    files[path] = content;
  }
  return { ok: true, files };
}

/**
 * Applies the assignment's editable regions to validated files: a submitted
 * file whose template has region markers must keep every protected line
 * (markers included) exactly; the file used is then rebuilt from the trusted
 * template with only the region contents taken from the submission.
 *
 * With `balanced` (runs and submissions, not drafts), Java and C# region
 * contents must also balance their brackets, so code in a method body cannot
 * close the method and continue in the protected part.
 */
export function enforceRegions(
  files: Readonly<Record<string, string>>,
  starter: Readonly<Record<string, string>>,
  options: { readonly balanced: boolean },
): FileValidation {
  const out: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    const template = starter[path];
    if (template === undefined) {
      return {
        ok: false,
        message: `"${path.slice(0, 200)}" is not an editable file of this project.`,
      };
    }
    const parsed = parseRegions(template);
    if (!parsed.ok) return { ok: false, message: `${path}: the assignment template is invalid.` };
    if (parsed.regions.length === 0) {
      out[path] = content;
      continue;
    }
    const check = checkRegions(template, content, path);
    if (!check.ok) return { ok: false, message: check.message };
    const language = path.endsWith('.java') ? 'java' : path.endsWith('.cs') ? 'csharp' : undefined;
    if (options.balanced && language) {
      for (const [id, code] of check.contents) {
        const problem = unbalancedRegion(code, language);
        if (problem) {
          return {
            ok: false,
            message: `${path}: in the editable region "${id}", ${problem}. Keep each region's code self-contained.`,
          };
        }
      }
    }
    out[path] = fillRegions(template, check.contents);
  }
  return { ok: true, files: out };
}

/** The trusted starter project with the learner's (validated) editable files swapped in. */
export function assembleProject(
  starter: Readonly<Record<string, string>>,
  submitted: Readonly<Record<string, string>>,
): Record<string, string> {
  const project: Record<string, string> = { ...starter };
  for (const [path, content] of Object.entries(submitted)) {
    if (path in starter) project[path] = content;
  }
  return project;
}

/**
 * A POSIX ustar archive of the files (regular files and their directories
 * only: no links, devices or special permissions), fed to the container on
 * stdin. Paths must already be validated.
 */
export function tarProject(files: Readonly<Record<string, string>>): Buffer {
  const blocks: Buffer[] = [];
  const directories = new Set<string>();
  for (const path of Object.keys(files).sort()) {
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) directories.add(`${parts.slice(0, i).join('/')}/`);
  }
  for (const dir of [...directories].sort()) blocks.push(header(dir, 0, '5', 0o755));
  for (const path of Object.keys(files).sort()) {
    const data = Buffer.from(files[path] ?? '', 'utf8');
    blocks.push(header(path, data.length, '0', 0o644), data);
    const pad = (512 - (data.length % 512)) % 512;
    if (pad) blocks.push(Buffer.alloc(pad));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

function header(path: string, size: number, type: '0' | '5', mode: number): Buffer {
  const block = Buffer.alloc(512);
  let name = path;
  let prefix = '';
  if (Buffer.byteLength(name) > 100) {
    const cut = path.lastIndexOf('/', path.length - 2);
    prefix = path.slice(0, cut);
    name = path.slice(cut + 1);
    if (Buffer.byteLength(name) > 100 || Buffer.byteLength(prefix) > 155) {
      throw new Error(`path too long for a tar header: ${path}`);
    }
  }
  const octal = (value: number, length: number): string =>
    `${value.toString(8).padStart(length - 1, '0')}\0`;
  block.write(name, 0, 100, 'utf8');
  block.write(octal(mode, 8), 100, 'ascii');
  block.write(octal(10001, 8), 108, 'ascii');
  block.write(octal(10001, 8), 116, 'ascii');
  block.write(octal(size, 12), 124, 'ascii');
  block.write(octal(0, 12), 136, 'ascii');
  block.write('        ', 148, 'ascii');
  block.write(type, 156, 'ascii');
  block.write('ustar\u000000', 257, 'ascii');
  block.write(prefix, 345, 155, 'utf8');
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
  return block;
}

/**
 * Reads a ustar archive written by tarProject (regular files and directories;
 * anything else, an unsafe path or more than `limits` refuses the whole
 * archive). For runners that take a project as data rather than unpacking it
 * for a build tool (the Angular runner compiles it in memory).
 */
export function untarProject(
  tar: Buffer,
  limits: { readonly maxFiles: number; readonly maxBytes: number } = {
    maxFiles: 500,
    maxBytes: 4_000_000,
  },
): Record<string, string> | undefined {
  const files: Record<string, string> = {};
  let count = 0;
  let total = 0;
  let offset = 0;
  const field = (block: Buffer, start: number, length: number) =>
    block
      .subarray(start, start + length)
      .toString('utf8')
      .replace(/\0.*$/s, '');
  while (offset + 512 <= tar.length) {
    const block = tar.subarray(offset, offset + 512);
    if (block.every((b) => b === 0)) return files;
    const name = field(block, 0, 100);
    const prefix = field(block, 345, 155);
    const path = prefix ? `${prefix}/${name}` : name;
    const size = Number.parseInt(field(block, 124, 12).trim() || '0', 8);
    const type = field(block, 156, 1) || '0';
    if (!Number.isFinite(size) || size < 0) return undefined;
    offset += 512;
    if (type === '5') continue;
    if (type !== '0') return undefined;
    if (!isSafeProjectPath(path) || ++count > limits.maxFiles) return undefined;
    total += size;
    if (total > limits.maxBytes || offset + size > tar.length) return undefined;
    files[path] = tar.subarray(offset, offset + size).toString('utf8');
    offset += size + ((512 - (size % 512)) % 512);
  }
  return undefined;
}
