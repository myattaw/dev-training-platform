import {
  type ActivityRef,
  activityKey,
  type TaxonomyTerm,
  type WebChallengeSummary,
  type WebFramework,
} from '@pracstack/content-model';

/**
 * Practical assignments for a roadmap topic, from real curriculum links only:
 *
 * 1. Web Development Challenges that name one of the topic's skills as a
 *    prerequisite (`technology/skill`), in the technology's own framework;
 * 2. the coding challenges, web challenges and Enterprise Scenarios that the
 *    job taxonomy lists next to the topic's skills (a term of this technology
 *    whose practice includes them).
 *
 * Ranked by how many of the topic's skills each one relates to (direct links
 * first), then curriculum order; at most `limit`.
 */
export function topicPractice(
  technologyId: string,
  skillIds: readonly string[],
  sources: {
    readonly terms: readonly TaxonomyTerm[];
    readonly webChallenges: readonly WebChallengeSummary[];
  },
  limit = 6,
): ActivityRef[] {
  const skills = new Set(skillIds);
  const scored = new Map<string, { ref: ActivityRef; score: number; order: number }>();
  const add = (ref: ActivityRef, score: number) => {
    const key = activityKey(ref);
    const known = scored.get(key);
    if (known) known.score += score;
    else scored.set(key, { ref, score, order: scored.size });
  };

  for (const w of sources.webChallenges) {
    const hits = (w.prerequisiteSkills ?? []).filter((id) => {
      const [tech, skill] = id.split('/');
      return tech === technologyId && skill !== undefined && skills.has(skill);
    }).length;
    if (hits === 0) continue;
    const framework = frameworkFor(technologyId, w.frameworks);
    add(
      { kind: 'web-challenge', challengeId: w.id, ...(framework ? { framework } : {}) },
      10 * hits,
    );
  }

  for (const term of sources.terms) {
    if (!(term.tracks ?? []).includes(technologyId)) continue;
    const practice = term.practice ?? [];
    const hits = practice.filter((p) => p.kind === 'skill' && skills.has(p.skillId)).length;
    if (hits === 0) continue;
    for (const p of practice) if (p.kind !== 'skill') add(p, hits);
  }

  return [...scored.values()]
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((x) => x.ref);
}

/** The challenge's framework that is this technology (e.g. angular, django), if any. */
function frameworkFor(
  technologyId: string,
  frameworks: readonly WebFramework[],
): WebFramework | undefined {
  const plain = (s: string) => s.replace(/[^a-z]/g, '');
  return frameworks.find((f) => plain(f) === plain(technologyId)) ?? frameworks[0];
}
