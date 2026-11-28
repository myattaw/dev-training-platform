import { checkRegions, migrateRegions, parseRegions } from '@pracstack/content-model';

/*
 * Restoring a saved draft into the current starter project. Protected code
 * always comes from the current template: a draft never brings back changes
 * outside the editable regions (an old template's, or a tampered one's).
 *
 * - Same version: each file must match the template outside its regions.
 * - Older version: each region's content moves to the region with the same id
 *   in the new template. When every edited file can be carried over that way,
 *   the work is restored and the learner is told the assignment changed.
 * - Otherwise the draft is "incompatible": nothing is applied or discarded
 *   silently, and the learner can view and copy the old code.
 */

export type DraftRestore =
  | { readonly kind: 'current'; readonly files: Readonly<Record<string, string>> }
  | {
      readonly kind: 'migrated';
      readonly files: Readonly<Record<string, string>>;
      readonly fromVersion: number;
      /** Old regions the new template no longer has (their code is offered to copy). */
      readonly dropped: readonly { readonly path: string; readonly region: string }[];
    }
  | { readonly kind: 'incompatible'; readonly fromVersion: number; readonly reason: string };

export function restoreDraft(
  draft: { readonly challengeVersion: number; readonly files: Readonly<Record<string, string>> },
  starter: Readonly<Record<string, string>>,
  editable: readonly string[],
  version: number,
): DraftRestore {
  const files: Record<string, string> = {};
  const dropped: { path: string; region: string }[] = [];
  const sameVersion = draft.challengeVersion === version;
  for (const [path, text] of Object.entries(draft.files)) {
    const template = starter[path];
    if (template === undefined || !editable.includes(path)) continue;
    if (text === template) continue;
    const parsed = parseRegions(template);
    if (!parsed.ok) continue;
    if (parsed.regions.length === 0) {
      // A file edited as a whole: only a draft of the same version fits it.
      if (!sameVersion) {
        return incompatible(draft.challengeVersion, `${path} changed in the new version.`);
      }
      files[path] = text;
      continue;
    }
    if (checkRegions(template, text, path).ok) {
      files[path] = text;
      continue;
    }
    const migrated = migrateRegions(template, text);
    if (!migrated || migrated.migrated.length === 0) {
      return incompatible(
        draft.challengeVersion,
        `${path} cannot be matched to the editable regions of the current assignment.`,
      );
    }
    files[path] = migrated.text;
    dropped.push(...migrated.dropped.map((region) => ({ path, region })));
  }
  if (sameVersion && dropped.length === 0) return { kind: 'current', files };
  return { kind: 'migrated', files, fromVersion: draft.challengeVersion, dropped };
}

const incompatible = (fromVersion: number, reason: string): DraftRestore => ({
  kind: 'incompatible',
  fromVersion,
  reason,
});
