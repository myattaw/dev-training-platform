import { type QuestionSource, visibleText } from '@pracstack/content-model';

/*
 * Quality rules for certification-style multiple-choice banks, on top of the
 * structural validation every question gets. They catch what makes a practice
 * item guessable or useless without knowing the subject: a correct option that
 * stands out by length, catch-all options, thin explanations, and the same
 * stem asked twice.
 */

export interface AuditFinding {
  readonly questionId: string;
  readonly message: string;
}

/** A correct option this many times longer than the longest wrong one gives the answer away. */
export const MAX_CORRECT_LENGTH_RATIO = 1.6;
export const MIN_EXPLANATION_WORDS = 25;
export const MIN_PROMPT_WORDS = 8;
const CATCH_ALL = /^(all|none|both|neither) of (the|these)\b|^all of them\b|^none of them\b/i;

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

const blockText = (blocks: QuestionSource['prompt']): string =>
  blocks
    .map((b) => ('text' in b ? b.text : 'items' in b ? b.items.join(' ') : ''))
    .join(' ')
    .trim();

/** The stem without case, punctuation and spacing differences. */
const normalizedStem = (q: QuestionSource): string =>
  visibleText(blockText(q.prompt))
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ');

export function auditChoiceBank(questions: readonly QuestionSource[]): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const stems = new Map<string, string>();
  for (const q of questions) {
    const add = (message: string): void => void findings.push({ questionId: q.id, message });
    if (words(blockText(q.prompt)) < MIN_PROMPT_WORDS) {
      add(`the prompt has fewer than ${MIN_PROMPT_WORDS} words`);
    }
    if (words(blockText(q.explanation)) < MIN_EXPLANATION_WORDS) {
      add(`the explanation has fewer than ${MIN_EXPLANATION_WORDS} words`);
    }
    const stem = `${normalizedStem(q)}|${'code' in q && q.code ? q.code.source : ''}`;
    const twin = stems.get(stem);
    if (twin) add(`same stem as ${twin}: a variant must ask something different`);
    stems.set(stem, q.id);

    if (q.format !== 'multiple-choice') continue;
    const correct = new Set(q.answer.correct);
    const texts = q.options.map((o) => ({ id: o.id, text: visibleText(o.text) }));
    if (q.selection === 'single' && q.options.length !== 4) {
      add(`a single-answer question needs exactly 4 options (has ${q.options.length})`);
    }
    if (q.selection === 'multiple' && q.options.length < 5) {
      add(`a multiple-response question needs at least 5 options (has ${q.options.length})`);
    }
    if (q.selection === 'multiple' && correct.size < 2) {
      add('a multiple-response question needs at least 2 correct options');
    }
    for (const o of texts) {
      if (CATCH_ALL.test(o.text)) add(`option ${o.id} is a catch-all ("${o.text}")`);
    }
    const right = texts.filter((o) => correct.has(o.id)).map((o) => o.text.length);
    const wrong = texts.filter((o) => !correct.has(o.id)).map((o) => o.text.length);
    if (right.length > 0 && wrong.length > 0) {
      const shortestRight = Math.min(...right);
      const longestWrong = Math.max(...wrong);
      if (shortestRight > longestWrong * MAX_CORRECT_LENGTH_RATIO && shortestRight > 60) {
        add(
          `every correct option is much longer than every wrong one (${shortestRight} vs ${longestWrong} characters): the length gives the answer away`,
        );
      }
    }
  }
  return findings;
}
