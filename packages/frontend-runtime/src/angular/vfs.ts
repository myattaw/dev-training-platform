import type {
  AbsoluteFsPath,
  FileStats,
  FileSystem,
  PathSegment,
  PathString,
} from '@angular/compiler-cli';

/**
 * An in-memory POSIX file system for the Angular compiler (compiler-cli's
 * `FileSystem`, installed with `setFileSystem`), so ngtsc runs without Node's
 * `fs`: in a Web Worker in the learner's browser, and identically in tests.
 *
 * Files are text. Directories exist implicitly (every parent of a file). The
 * compiler writes its output here too (`writeFile`), under a separate folder.
 */
export class MemoryFileSystem implements FileSystem {
  private readonly files = new Map<string, string>();
  private readonly dirs = new Map<string, Set<string>>([['/', new Set()]]);
  private cwd = '/';

  constructor(private readonly libLocation: string) {}

  /* ---------- content ---------- */

  addFile(path: string, content: string): void {
    const p = normalizePath(path);
    this.files.set(p, content);
    let child = p;
    let parent = dirnamePath(p);
    for (;;) {
      let entries = this.dirs.get(parent);
      const known = entries !== undefined;
      if (!entries) {
        entries = new Set();
        this.dirs.set(parent, entries);
      }
      entries.add(basenamePath(child));
      if (known || parent === '/') break;
      child = parent;
      parent = dirnamePath(parent);
    }
  }

  /** Files under a folder (recursively), as absolute paths. */
  filesUnder(folder: string): string[] {
    const prefix = normalizePath(folder).replace(/\/?$/, '/');
    return [...this.files.keys()].filter((p) => p.startsWith(prefix));
  }

  /* ---------- ReadonlyFileSystem ---------- */

  isCaseSensitive(): boolean {
    return true;
  }
  exists(path: AbsoluteFsPath): boolean {
    const p = normalizePath(path);
    return this.files.has(p) || this.dirs.has(p);
  }
  readFile(path: AbsoluteFsPath): string {
    const text = this.files.get(normalizePath(path));
    if (text === undefined) throw notFound(path);
    return text;
  }
  readFileBuffer(path: AbsoluteFsPath): Uint8Array {
    return new TextEncoder().encode(this.readFile(path));
  }
  readdir(path: AbsoluteFsPath): PathSegment[] {
    const entries = this.dirs.get(normalizePath(path));
    if (!entries) throw notFound(path);
    return [...entries] as PathSegment[];
  }
  lstat(path: AbsoluteFsPath): FileStats {
    return this.stat(path);
  }
  stat(path: AbsoluteFsPath): FileStats {
    const p = normalizePath(path);
    const file = this.files.has(p);
    const dir = this.dirs.has(p);
    if (!file && !dir) throw notFound(path);
    return { isFile: () => file, isDirectory: () => dir, isSymbolicLink: () => false };
  }
  realpath(filePath: AbsoluteFsPath): AbsoluteFsPath {
    return normalizePath(filePath) as AbsoluteFsPath;
  }
  getDefaultLibLocation(): AbsoluteFsPath {
    return this.libLocation as AbsoluteFsPath;
  }

  /* ---------- FileSystem ---------- */

  writeFile(path: AbsoluteFsPath, data: string | Uint8Array): void {
    this.addFile(path, typeof data === 'string' ? data : new TextDecoder().decode(data));
  }
  removeFile(path: AbsoluteFsPath): void {
    this.files.delete(normalizePath(path));
  }
  symlink(): void {
    throw new Error('symlink is not supported');
  }
  copyFile(from: AbsoluteFsPath, to: AbsoluteFsPath): void {
    this.writeFile(to, this.readFile(from));
  }
  moveFile(from: AbsoluteFsPath, to: AbsoluteFsPath): void {
    this.copyFile(from, to);
    this.removeFile(from);
  }
  ensureDir(path: AbsoluteFsPath): void {
    const p = normalizePath(path);
    if (!this.dirs.has(p)) {
      this.addFile(`${p}/.keep`, '');
      this.files.delete(`${p}/.keep`);
      this.dirs.get(p)?.delete('.keep');
    }
  }
  removeDeep(path: AbsoluteFsPath): void {
    const prefix = normalizePath(path).replace(/\/?$/, '/');
    for (const p of [...this.files.keys()]) if (p.startsWith(prefix)) this.files.delete(p);
  }

  /* ---------- PathManipulation (POSIX) ---------- */

  extname(path: AbsoluteFsPath | PathSegment): string {
    const base = basenamePath(path);
    const dot = base.lastIndexOf('.');
    return dot > 0 ? base.slice(dot) : '';
  }
  isRoot(path: AbsoluteFsPath): boolean {
    return normalizePath(path) === '/';
  }
  isRooted(path: string): boolean {
    return path.startsWith('/');
  }
  dirname<T extends PathString>(file: T): T {
    return dirnamePath(file) as T;
  }
  join<T extends PathString>(basePath: T, ...paths: string[]): T {
    return normalizePath([basePath, ...paths].filter((p) => p !== '').join('/')) as T;
  }
  relative<T extends PathString>(from: T, to: T): PathSegment | AbsoluteFsPath {
    const a = normalizePath(this.resolve(from)).split('/').filter(Boolean);
    const b = normalizePath(this.resolve(to)).split('/').filter(Boolean);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/') as PathSegment;
  }
  basename(filePath: string, extension?: string): PathSegment {
    const base = basenamePath(filePath);
    return (
      extension && base.endsWith(extension) ? base.slice(0, -extension.length) : base
    ) as PathSegment;
  }
  normalize<T extends PathString>(path: T): T {
    return normalizePath(path) as T;
  }
  resolve(...paths: string[]): AbsoluteFsPath {
    let resolved = '';
    for (let i = paths.length - 1; i >= 0 && !resolved.startsWith('/'); i--) {
      const p = paths[i] ?? '';
      if (p) resolved = resolved ? `${p}/${resolved}` : p;
    }
    if (!resolved.startsWith('/')) resolved = `${this.cwd}/${resolved}`;
    return normalizePath(resolved) as AbsoluteFsPath;
  }
  pwd(): AbsoluteFsPath {
    return this.cwd as AbsoluteFsPath;
  }
  chdir(path: AbsoluteFsPath): void {
    this.cwd = normalizePath(path);
  }
}

/** Normalizes `/a/./b/../c//d/` to `/a/c/d` (relative paths stay relative). */
export function normalizePath(path: string): string {
  const p = path.replace(/\\/g, '/');
  const absolute = p.startsWith('/');
  const out: string[] = [];
  for (const part of p.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length > 0 && out[out.length - 1] !== '..') out.pop();
      else if (!absolute) out.push('..');
    } else out.push(part);
  }
  const joined = out.join('/');
  return absolute ? `/${joined}` : joined || '.';
}

function dirnamePath(path: string): string {
  const p = normalizePath(path);
  const i = p.lastIndexOf('/');
  if (i < 0) return '.';
  return i === 0 ? '/' : p.slice(0, i);
}

function basenamePath(path: string): string {
  const p = normalizePath(path);
  return p.slice(p.lastIndexOf('/') + 1);
}

function notFound(path: string): Error {
  return Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), {
    code: 'ENOENT',
  });
}
