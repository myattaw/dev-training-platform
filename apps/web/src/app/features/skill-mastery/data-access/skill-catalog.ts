import { inject, Injectable } from '@angular/core';
import type {
  CatalogSkill,
  Lesson,
  Technology,
  Topic,
  TrackCatalog,
} from '@pracstack/content-model';
import { ApiClient } from '../../../core/api/api-client';
import { ContentRepository } from '../../../core/content/content-repository';

export interface SkillLocation {
  readonly technology: Technology;
  readonly topic: Topic;
  readonly skill: CatalogSkill;
  /** The skill's prerequisites, resolved to catalog skills (same track). */
  readonly prerequisites: readonly CatalogSkill[];
}

/** Public Skill Mastery catalog: technologies → topics → skills. No questions. */
@Injectable({ providedIn: 'root' })
export class SkillCatalog {
  private readonly repository = inject(ContentRepository);
  private readonly api = inject(ApiClient);
  /** Lessons from the API, kept for the session like the public ones. */
  private readonly privateLessons = new Map<string, Promise<Lesson>>();

  async technologies(): Promise<readonly (Technology & { readonly skillCount: number })[]> {
    return (await this.repository.manifest()).technologies;
  }

  /** `undefined` when the technology does not exist. */
  async track(technologyId: string): Promise<TrackCatalog | undefined> {
    const technologies = await this.technologies();
    return technologies.some((t) => t.id === technologyId)
      ? this.repository.track(technologyId)
      : undefined;
  }

  /** `undefined` when the technology or skill does not exist. */
  async locate(technologyId: string, skillId: string): Promise<SkillLocation | undefined> {
    const track = await this.track(technologyId);
    const skill = track?.skills.find((s) => s.id === skillId);
    const topic = track?.topics.find((t) => t.id === skill?.topicId);
    if (!track || !skill || !topic) return undefined;
    const prerequisites = (skill.prerequisites ?? []).flatMap((id) => {
      const found = track.skills.find((s) => s.id === id);
      return found ? [found] : [];
    });
    return { technology: track.technology, topic, skill, prerequisites };
  }

  /**
   * The skill's lesson, or `undefined` when it has none (never a placeholder).
   * Lessons a certification uses come from the API and need a signed-in user.
   */
  async lesson(skill: CatalogSkill): Promise<Lesson | undefined> {
    if (!skill.lesson) return undefined;
    if (!skill.lesson.signInRequired) return this.repository.lesson(skill.id, skill.lesson.version);
    let request = this.privateLessons.get(skill.id);
    if (!request) {
      request = this.api.get<Lesson>(`/skill-mastery/lessons/${encodeURIComponent(skill.id)}`);
      request.catch(() => this.privateLessons.delete(skill.id));
      this.privateLessons.set(skill.id, request);
    }
    return request;
  }
}
