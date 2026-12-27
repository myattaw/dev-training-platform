import type {
  CertificationObjective,
  ObjectiveDepth,
  ObjectiveSkill,
} from '@pracstack/content-model';

/** The date the official exam pages were last read for every certification here. */
export const CHECKED_AT = '2026-12-27';

/** A skill that teaches an objective to the given depth. */
export const skill = (skillId: string, depth: ObjectiveDepth): ObjectiveSkill => ({
  skillId,
  depth,
});

/** Shorthand for an objective. */
export const objective = (
  id: string,
  officialReference: string,
  title: string,
  summary: string,
  requiredDepth: ObjectiveDepth,
  skills: readonly ObjectiveSkill[] = [],
): CertificationObjective => ({ id, officialReference, title, summary, requiredDepth, skills });
