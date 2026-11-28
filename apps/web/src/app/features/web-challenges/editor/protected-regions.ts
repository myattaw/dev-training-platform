import { type EditableRegion, isMarkerLike, parseRegions } from '@pracstack/content-model';
import type * as Monaco from 'monaco-editor';

/*
 * Protected code in the editor: in a file with editable-region markers, only
 * the code between the markers can change. Every edit to the model (typing,
 * delete, paste, cut, drag and drop, multi-cursor, find/replace, suggestions,
 * code actions, formatting) goes through the model's pushEditOperations or
 * applyEdits; both are wrapped, and an edit batch that touches protected code
 * is refused as a whole (nothing changes, the undo stack stays clean). Undo and
 * redo only replay accepted edits. Reset and draft restore replace the whole
 * text on purpose (setValue) and are not filtered.
 *
 * Regions are found from the markers in the current text on each edit, so
 * they follow every line shift. This is the learner-facing guard; the server
 * enforces the same rules (web-runner enforceRegions), so a modified client
 * cannot get around them.
 */

export interface TextChange {
  /** Offsets into the current text, end exclusive. */
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

export type ChangeVerdict = { readonly ok: true } | { readonly ok: false; readonly reason: string };

export const PROTECTED_MESSAGE =
  'This code is provided by PracStack and is read-only. Edit inside the highlighted region.';
export const MARKER_MESSAGE = 'Editable-region markers cannot be added or changed.';

/** Whether a batch of changes stays inside the regions (pure: unit-tested without Monaco). */
export function checkChanges(
  regions: readonly EditableRegion[],
  changes: readonly TextChange[],
): ChangeVerdict {
  for (const c of changes) {
    const inside = regions.some((r) => r.start <= c.start && c.end <= r.end);
    if (!inside) return { ok: false, reason: PROTECTED_MESSAGE };
    if (c.text.split(/\r?\n/).some(isMarkerLike)) return { ok: false, reason: MARKER_MESSAGE };
  }
  return { ok: true };
}

/** The region an offset is in, if any. */
export function regionAt(
  regions: readonly EditableRegion[],
  offset: number,
): EditableRegion | undefined {
  return regions.find((r) => r.start <= offset && offset <= r.end);
}

export interface GuardOptions {
  /** Whether the guard applies now (off for files edited as a whole). */
  readonly active: () => boolean;
  /** Called with the reason and the position of the first refused edit. */
  readonly onBlocked: (reason: string, position: Monaco.IPosition) => void;
}

type EditOp = Monaco.editor.IIdentifiedSingleEditOperation;

const guards = new WeakMap<Monaco.editor.ITextModel, GuardOptions>();

/** The regions of a guarded model now, or undefined when the file is not region-restricted. */
export function modelRegions(
  model: Monaco.editor.ITextModel,
): readonly EditableRegion[] | undefined {
  const guard = guards.get(model);
  if (!guard?.active()) return undefined;
  const parsed = parseRegions(model.getValue());
  return parsed.ok ? parsed.regions : [];
}

/** Whether an edit at this range would be accepted (for import placement and code actions). */
export function canEdit(model: Monaco.editor.ITextModel, range: Monaco.IRange, text = ''): boolean {
  const regions = modelRegions(model);
  if (!regions) return true;
  return checkChanges(regions, [toChange(model, range, text)]).ok;
}

function toChange(model: Monaco.editor.ITextModel, range: Monaco.IRange, text: string): TextChange {
  const a = model.getOffsetAt({ lineNumber: range.startLineNumber, column: range.startColumn });
  const b = model.getOffsetAt({ lineNumber: range.endLineNumber, column: range.endColumn });
  return { start: Math.min(a, b), end: Math.max(a, b), text };
}

/** Installs the guard on a model; returns a function that removes it. */
export function guardModel(model: Monaco.editor.ITextModel, options: GuardOptions): () => void {
  guards.set(model, options);
  const push = model.pushEditOperations;
  const apply = model.applyEdits;

  const verdict = (ops: readonly EditOp[]): ChangeVerdict => {
    const regions = modelRegions(model);
    if (!regions || ops.length === 0) return { ok: true };
    return checkChanges(
      regions,
      ops.map((op) => toChange(model, op.range, op.text ?? '')),
    );
  };
  const refuse = (ops: readonly EditOp[], reason: string) => {
    const first = ops[0]?.range;
    options.onBlocked(reason, {
      lineNumber: first?.startLineNumber ?? 1,
      column: first?.startColumn ?? 1,
    });
  };

  model.pushEditOperations = function (
    this: Monaco.editor.ITextModel,
    before: Monaco.Selection[] | null,
    ops: EditOp[],
    cursorComputer: Monaco.editor.ICursorStateComputer,
  ) {
    const v = verdict(ops);
    if (!v.ok) {
      refuse(ops, v.reason);
      return null;
    }
    return push.call(this, before, ops, cursorComputer);
  } as typeof model.pushEditOperations;

  model.applyEdits = function (
    this: Monaco.editor.ITextModel,
    ops: EditOp[],
    computeUndo?: boolean,
  ) {
    const v = verdict(ops);
    if (!v.ok) {
      refuse(ops, v.reason);
      return computeUndo ? [] : undefined;
    }
    return (apply as (ops: EditOp[], undo?: boolean) => unknown).call(this, ops, computeUndo);
  } as typeof model.applyEdits;

  return () => {
    model.pushEditOperations = push;
    model.applyEdits = apply;
    guards.delete(model);
  };
}
