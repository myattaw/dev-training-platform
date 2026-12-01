import type { CodeLanguage, LessonCode } from '@pracstack/content-model';

/**
 * Shorthands for lesson code samples. Samples in checked languages are
 * compiled (and run, with `output`) by content/src/checks/lesson-code.ts;
 * `fragment` marks a sample that is not meant to compile on its own.
 */
const sample =
  (language: CodeLanguage) =>
  (source: string, output?: string): LessonCode => ({
    language,
    source,
    ...(output !== undefined ? { output } : {}),
  });

export const ts = sample('typescript');
export const html = sample('html');
export const css = sample('css');
export const sql = sample('sql');
export const java = sample('java');
export const python = sample('python');
export const swift = sample('swift');
export const csharp = sample('csharp');
export const yaml = sample('yaml');
export const json = sample('json');
export const text = sample('text');

/** A sample that is not complete on its own (a template line, a method body): not compiled. */
export const fragment = (language: CodeLanguage, source: string): LessonCode => ({
  language,
  source,
  check: false,
});

/** Official documentation link. */
export const doc = (title: string, url: string) => ({ title, url });
