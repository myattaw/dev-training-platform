// Node's `path` (POSIX) for the browser compiler.
import { normalizePath } from '../vfs';

export const sep = '/';
export const delimiter = ':';
export const isAbsolute = (p: string): boolean => p.startsWith('/');
export const normalize = (p: string): string => normalizePath(p);
export const join = (...parts: string[]): string => normalizePath(parts.filter(Boolean).join('/'));
export function resolve(...parts: string[]): string {
  let out = '';
  for (let i = parts.length - 1; i >= 0 && !out.startsWith('/'); i--) {
    const p = parts[i] ?? '';
    if (p) out = out ? `${p}/${out}` : p;
  }
  return normalizePath(out.startsWith('/') ? out : `/${out}`);
}
export function dirname(p: string): string {
  const n = normalizePath(p);
  const i = n.lastIndexOf('/');
  return i < 0 ? '.' : i === 0 ? '/' : n.slice(0, i);
}
export function basename(p: string, ext?: string): string {
  const b = normalizePath(p).split('/').pop() ?? '';
  return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b;
}
export function extname(p: string): string {
  const b = basename(p);
  const i = b.lastIndexOf('.');
  return i > 0 ? b.slice(i) : '';
}
export function relative(from: string, to: string): string {
  const a = resolve(from).split('/').filter(Boolean);
  const b = resolve(to).split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}
const path = {
  sep,
  delimiter,
  isAbsolute,
  normalize,
  join,
  resolve,
  dirname,
  basename,
  extname,
  relative,
};
export const posix = path;
export default { ...path, posix };
