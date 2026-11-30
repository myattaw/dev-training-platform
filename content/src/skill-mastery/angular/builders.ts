import {
  type CodeSnippet,
  EMPTY_RESULT_OPTIONS,
  type QuestionDifficulty,
  type QuestionSource,
  type RenderAction,
} from '@pracstack/content-model';
import { choice, family, type FamilyQuestion } from '../family';
import { text, ts } from '../helpers';

/**
 * Question builders for Angular (and the HTML and CSS foundations it needs).
 * Every variant that shows Angular or RxJS code is checked with the real
 * framework at build time (content/src/checks/angular-snippets.ts):
 *
 * - all Angular code is compiled by the Angular compiler with strict
 *   templates: templates are type-checked, so `compiles` keys, fill-in-blank
 *   answers and code in options must be valid Angular, not just TypeScript;
 * - `renderFamily`: the component is rendered (zoneless, in a DOM), the
 *   actions are applied, and the correct option must be exactly what it shows;
 * - `logsFamily`: the correct option must be exactly what the code logs;
 * - `throwsFamily`: the code must really fail with the stated error;
 * - `outputFamily` (from the TypeScript builders) runs signal and RxJS code
 *   with the real libraries and compares what it prints.
 *
 * Concept questions without code (`choiceFamilyFor`, `multiSelectFamily`,
 * `scenarioFamily`) are hand-written and reviewed.
 */

export {
  blankFamily,
  choiceFamilyFor,
  compilesFamily,
  outputFamily,
  typeFamily,
  whichCompileFamily,
} from '../typescript/families';

const OPTION_IDS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** Angular types an option may name; imported for type checks only, unless the code already does. */
const ANGULAR_TYPES = [
  'ElementRef',
  'EventEmitter',
  'InputSignal',
  'InputSignalWithTransform',
  'ModelSignal',
  'OutputEmitterRef',
  'QueryList',
  'Signal',
  'WritableSignal',
];
const FORM_TYPES = ['AbstractControl', 'FormArray', 'FormControl', 'FormGroup', 'ValidationErrors'];
const HTTP_TYPES = ['HttpErrorResponse', 'HttpEvent', 'HttpParams', 'HttpResponse'];

/**
 * `checkImports` for typeFamily: type-only imports of the Angular, forms, HTTP
 * and RxJS types the options may name (only those the code does not import).
 */
export const ngTypes = (code: string): string => {
  const imported = (name: string) => new RegExp(`\\b${name}\\b`).test(code);
  const lines: string[] = [];
  const missing = (names: readonly string[]) => names.filter((t) => !imported(t));
  const core = missing(ANGULAR_TYPES);
  if (core.length) lines.push(`import type { ${core.join(', ')} } from '@angular/core';`);
  const forms = missing(FORM_TYPES);
  if (forms.length) lines.push(`import type { ${forms.join(', ')} } from '@angular/forms';`);
  const http = missing(HTTP_TYPES);
  if (http.length) lines.push(`import type { ${http.join(', ')} } from '@angular/common/http';`);
  const rx = missing(['Observable', 'Subscription', 'Subject', 'BehaviorSubject']);
  if (rx.length) lines.push(`import type { ${rx.join(', ')} } from 'rxjs';`);
  return lines.join('\n');
};

interface RunVariant {
  readonly key: string;
  /** The question; defaults per family. */
  readonly question?: string;
  /** TypeScript (an Angular component file, or signal / RxJS code). */
  readonly code: string;
  /** The exported component class to render (default `App`). */
  readonly component?: string;
  /** What the learner does before the result is read (shown in the question). */
  readonly actions?: readonly RenderAction[];
  readonly correct: string;
  readonly wrong: readonly string[];
  readonly why: string;
  readonly version?: number;
}

/** A plain-language description of the actions, for the prompt. */
function describeActions(actions: readonly RenderAction[] | undefined): string {
  if (!actions?.length) return '';
  const steps = actions.map((a) => {
    const nth = a.nth ? ` (match ${a.nth + 1})` : '';
    if ('click' in a) {
      const times = a.times && a.times > 1 ? ` ${a.times} times` : '';
      return `click \`${a.click}\`${nth}${times}`;
    }
    return `type \`${a.value}\` into \`${a.input}\`${nth}`;
  });
  return ` after you ${steps.join(', then ')}`;
}

function runQuestion(
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  v: RunVariant,
  defaultQuestion: string,
  typeCheck: NonNullable<Extract<QuestionSource, { format: 'multiple-choice' }>['typeCheck']>,
  quote: (s: string) => string,
): FamilyQuestion {
  return {
    ...(v.version ? { version: v.version } : {}),
    difficulty,
    format: 'multiple-choice',
    prompt: text(v.question ?? defaultQuestion),
    code: ts(v.code),
    ...choice(`${id}-${v.key}`, quote(v.correct), v.wrong.map(quote)),
    typeCheck,
    hints: [hint],
    explanation: text(v.why),
  };
}

/**
 * A result as inline code, or an explicit label when the result is empty: an
 * empty code span would show the learner a blank option.
 */
const resultCode =
  (empty: string) =>
  (s: string): string =>
    s === '' ? empty : `\`${s}\``;

/**
 * "What does the component show?" The component is rendered with the real
 * framework and the key must be exactly its text (one space between elements).
 */
export const renderFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly RunVariant[],
): QuestionSource[] =>
  family(id, variants, (v) =>
    runQuestion(
      id,
      difficulty,
      hint,
      v,
      `What text does \`${v.component ?? 'App'}\` render${describeActions(v.actions)}? (Text of the elements, separated by single spaces.)`,
      {
        kind: 'renders',
        ...(v.component ? { component: v.component } : {}),
        ...(v.actions ? { actions: v.actions } : {}),
      },
      resultCode(EMPTY_RESULT_OPTIONS.renders),
    ),
  );

/** "What is logged?" Lines are joined with `, `; checked by running the code. */
export const logsFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly RunVariant[],
): QuestionSource[] =>
  family(id, variants, (v) =>
    runQuestion(
      id,
      difficulty,
      hint,
      v,
      v.component
        ? `What does the console show once \`${v.component}\` has rendered${describeActions(v.actions)}? (Lines separated by commas.)`
        : 'What does this code log? (Lines separated by commas.)',
      {
        kind: 'logs',
        ...(v.component ? { component: v.component } : {}),
        ...(v.actions ? { actions: v.actions } : {}),
      },
      resultCode(EMPTY_RESULT_OPTIONS.logs),
    ),
  );

interface ThrowsVariant extends Omit<RunVariant, 'correct' | 'wrong'> {
  /** Text the real error message must contain, e.g. `NG0201` or `No provider`. */
  readonly error: string;
  /** The right description of what goes wrong (plain text). */
  readonly correct: string;
  readonly wrong: readonly string[];
}

/** "What happens at run time?" The code must really fail with `error`. */
export const throwsFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly ThrowsVariant[],
): QuestionSource[] =>
  family(id, variants, (v) =>
    runQuestion(
      id,
      difficulty,
      hint,
      v,
      v.component
        ? `The code compiles. What happens when \`${v.component}\` is rendered${describeActions(v.actions)}?`
        : 'The code compiles. What happens when it runs?',
      {
        kind: 'throws',
        error: v.error,
        ...(v.component ? { component: v.component } : {}),
        ...(v.actions ? { actions: v.actions } : {}),
      },
      (s) => s,
    ),
  );

interface NgCompilesVariant {
  readonly key: string;
  readonly code: string;
  readonly compiles: boolean;
  readonly why: string;
  readonly version?: number;
}

/** "Does this compile?" with Angular's template type checking (strictTemplates). */
export const ngCompilesFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly NgCompilesVariant[],
): QuestionSource[] =>
  family(id, variants, (v) => ({
    ...(v.version ? { version: v.version } : {}),
    difficulty,
    format: 'multiple-choice',
    prompt: text(
      'Does this compile with the Angular compiler (`strict` and `strictTemplates` on, as in a new project)?',
    ),
    code: ts(v.code),
    options: [
      { id: 'a', text: 'Yes, it compiles' },
      { id: 'b', text: 'No, it is a compile error' },
    ],
    selection: 'single',
    answer: { correct: [v.compiles ? 'a' : 'b'] },
    typeCheck: { kind: 'compiles' },
    hints: [hint],
    explanation: text(v.why),
  }));

interface MultiSelectVariant {
  readonly key: string;
  readonly question: string;
  /** Optional code shown with the question (not compiled: use plain or HTML/CSS). */
  readonly code?: CodeSnippet;
  readonly options: readonly string[];
  readonly correct: readonly string[];
  readonly why: string;
  readonly version?: number;
}

/** "Select all that apply" concept questions (reviewed by hand). */
export const multiSelectFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly MultiSelectVariant[],
): QuestionSource[] =>
  family(id, variants, (v) => {
    for (const c of v.correct) {
      if (!v.options.includes(c)) throw new Error(`${id}-${v.key}: correct option not listed`);
    }
    const options = v.options.map((o, i) => ({ id: OPTION_IDS[i] ?? `o${i}`, text: o }));
    return {
      ...(v.version ? { version: v.version } : {}),
      difficulty,
      format: 'multiple-choice',
      prompt: text(`${v.question} Select all that apply.`),
      ...(v.code ? { code: v.code } : {}),
      options,
      selection: 'multiple',
      answer: { correct: options.filter((o) => v.correct.includes(o.text)).map((o) => o.id) },
      hints: [hint],
      explanation: text(v.why),
    };
  });

interface ScenarioVariant {
  readonly key: string;
  /** The situation, in a sentence or three. */
  readonly scenario: string;
  readonly question: string;
  /** Optional code shown (not compiled unless it is Angular / RxJS TypeScript). */
  readonly code?: CodeSnippet;
  readonly correct: string;
  readonly wrong: readonly string[];
  readonly why: string;
  readonly version?: number;
}

/**
 * Application scenarios: a short situation (a bug report, a design decision,
 * an HTTP response), one question, one best answer. Reviewed by hand; shown
 * TypeScript that imports Angular or RxJS must still compile.
 */
export const scenarioFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly ScenarioVariant[],
): QuestionSource[] =>
  family(id, variants, (v) => ({
    ...(v.version ? { version: v.version } : {}),
    difficulty,
    format: 'multiple-choice',
    prompt: text(v.scenario, v.question),
    ...(v.code ? { code: v.code } : {}),
    ...choice(`${id}-${v.key}`, v.correct, v.wrong),
    hints: [hint],
    explanation: text(v.why),
  }));
