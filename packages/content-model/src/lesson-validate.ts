import {
  lessonCode,
  lessonTexts,
  readingMinutes,
  type LessonBlock,
  type LessonCode,
  type LessonSource,
} from './lesson';
import type { QuestionSource, TrackSource } from './skill';
import { ID_PATTERN, inlineTextIssues, type ValidationIssue } from './validate';

/**
 * Hosts a lesson may link to: official documentation and standards bodies.
 * A link elsewhere is an error, so lessons never send learners to
 * unvetted sites (or to a typo-squatted domain).
 */
export const DOC_HOSTS: readonly string[] = [
  'angular.dev',
  'rxjs.dev',
  'www.typescriptlang.org',
  'developer.mozilla.org',
  'html.spec.whatwg.org',
  'www.w3.org',
  'web.dev',
  'learn.microsoft.com',
  'docs.oracle.com',
  'dev.java',
  'docs.python.org',
  'peps.python.org',
  'docs.djangoproject.com',
  'docs.spring.io',
  'spring.io',
  'docs.swift.org',
  'www.swift.org',
  'developer.apple.com',
  'www.postgresql.org',
  'docs.aws.amazon.com',
  'developer.hashicorp.com',
  'registry.terraform.io',
  'cheatsheetseries.owasp.org',
  'owasp.org',
  'git-scm.com',
  'docs.github.com',
  'semver.org',
  '12factor.net',
  'docs.redhat.com',
  'man7.org',
  'kafka.apache.org',
  'sre.google',
  'docs.docker.com',
  'kubernetes.io',
  'helm.sh',
  'opencontainers.org',
];

/** Lessons should be read in one sitting: warn outside this range (minutes). */
export const LESSON_MINUTES = { min: 3, max: 15 } as const;

/** Text this long, copied from a question's private text into a lesson, is a leak. */
const LEAK_MIN_LENGTH = 40;

const normalizeCode = (s: string): string => s.replace(/\s+/g, ' ').trim();

/**
 * Validates lessons against the curriculum: each belongs to a real skill,
 * has every required section, uses only supported inline formatting, links
 * only to official documentation, and never repeats a question of its skill
 * (code, hint or explanation), so reading the reference does not hand out
 * the answer. Code is compiled separately (content/src/checks/lesson-code.ts).
 */
export function validateLessons(
  lessons: readonly LessonSource[],
  tracks: readonly TrackSource[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (path: string, message: string) =>
    issues.push({ severity: 'error', path, message });
  const warning = (path: string, message: string) =>
    issues.push({ severity: 'warning', path, message });

  const skills = new Map<string, { objectives: number; questions: readonly QuestionSource[] }>();
  for (const t of tracks)
    for (const topic of t.topics)
      for (const s of topic.skills)
        skills.set(s.id, { objectives: s.objectives?.length ?? 0, questions: s.questions });

  const seen = new Set<string>();
  for (const lesson of lessons) {
    const path = `lesson:${lesson.skillId}`;
    const skill = skills.get(lesson.skillId);
    if (!ID_PATTERN.test(lesson.skillId) || !skill) {
      error(path, `"${lesson.skillId}" is not a skill`);
      continue;
    }
    if (seen.has(lesson.skillId)) error(path, 'more than one lesson for this skill');
    seen.add(lesson.skillId);
    if (!Number.isInteger(lesson.version) || lesson.version < 1)
      error(path, 'version must be a positive integer');

    // Required sections.
    const required: [string, number, number][] = [
      ['introduction', lesson.introduction.length, 1],
      ['concepts', lesson.concepts.length, 2],
      ['examples', lesson.examples.length, 1],
      ['mistakes', lesson.mistakes.length, 1],
      ['docs', lesson.docs.length, 1],
    ];
    for (const [name, count, min] of required)
      if (count < min) error(path, `${name}: at least ${min} needed`);
    if (skill.objectives === 0 && (lesson.objectives?.length ?? 0) === 0)
      error(path, 'no learning objectives (on the skill or the lesson)');
    if (lesson.versions.trim() === '') error(path, 'versions must say which versions it covers');
    for (const e of lesson.examples)
      if (e.steps.length === 0)
        error(`${path}/examples/${e.title}`, 'a worked example needs steps');

    // Text: supported inline formatting only, and nothing empty.
    for (const text of lessonTexts(lesson)) issues.push(...inlineTextIssues(path, text));
    checkBlocks(lesson.introduction, `${path}/introduction`, error);
    for (const { path: where, code } of lessonCode(lesson))
      checkCode(code, `${path}/${where}`, error);

    // Links: https, official hosts only.
    for (const link of lesson.docs) {
      let url: URL | undefined;
      try {
        url = new URL(link.url);
      } catch {
        error(path, `invalid documentation URL "${link.url}"`);
        continue;
      }
      if (url.protocol !== 'https:') error(path, `documentation link must use https: ${link.url}`);
      if (!DOC_HOSTS.includes(url.hostname))
        error(path, `documentation link to an unlisted host: ${url.hostname}`);
      if (link.title.trim() === '') error(path, `documentation link without a title: ${link.url}`);
    }

    // Never the answer: no question code, hint or explanation copied into the lesson.
    const prose = lessonTexts(lesson).join('\n');
    const lessonSources = new Set(lessonCode(lesson).map((c) => normalizeCode(c.code.source)));
    for (const q of skill.questions) {
      const shown =
        q.format === 'multiple-choice' || q.format === 'predict-output'
          ? q.code?.source
          : q.format === 'fill-in-blank'
            ? q.template.source
            : undefined;
      if (shown && lessonSources.has(normalizeCode(shown)))
        error(path, `repeats the code of question ${q.id}`);
      const secret = [
        ...q.hints,
        ...q.explanation.map((b) =>
          b.kind === 'list'
            ? b.items.join(' ')
            : b.kind === 'code'
              ? b.code
              : b.kind === 'diagram'
                ? b.caption
                : b.text,
        ),
      ];
      for (const s of secret)
        if (s.length >= LEAK_MIN_LENGTH && prose.includes(s))
          error(path, `repeats private text of question ${q.id}`);
    }

    const minutes = readingMinutes(lesson);
    if (minutes < LESSON_MINUTES.min || minutes > LESSON_MINUTES.max)
      warning(
        path,
        `reads in about ${minutes} minutes (aim for ${LESSON_MINUTES.min}–${LESSON_MINUTES.max})`,
      );
  }
  return issues;
}

function checkBlocks(
  blocks: readonly LessonBlock[],
  path: string,
  error: (path: string, message: string) => void,
): void {
  blocks.forEach((b, i) => {
    const empty =
      b.kind === 'list'
        ? b.items.length === 0 || b.items.some((x) => x.trim() === '')
        : b.kind === 'code'
          ? false
          : b.kind === 'diagram'
            ? b.mermaid.trim() === '' || b.caption.trim() === ''
            : b.text.trim() === '';
    if (empty) error(`${path}[${i}]`, 'empty block');
  });
}

function checkCode(
  code: LessonCode,
  path: string,
  error: (path: string, message: string) => void,
): void {
  if (code.source.trim() === '') error(path, 'empty code sample');
  if (code.output !== undefined && code.check === false)
    error(path, 'a sample with an expected output must be checked');
  if (/\t/.test(code.source)) error(path, 'use spaces, not tabs, in code samples');
}
