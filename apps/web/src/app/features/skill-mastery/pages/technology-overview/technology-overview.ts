import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ScenarioProgress, SkillProgress } from '@pracstack/api-contracts';
import { buildRoadmap, type Roadmap } from '@pracstack/content-model';
import { tierLabel } from '@pracstack/scoring';
import { NotFound } from '../../../../core/not-found/not-found';
import { asyncResource } from '../../../../shared/async/async-state';
import { Alert } from '../../../../shared/ui/alert/alert';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import { ChallengeSubmissions } from '../../../challenges/data-access/challenge-submissions';
import { TrackMark } from '../../../home/track-mark';
import {
  RoleContent,
  resolveActivity,
  type ActivityView,
} from '../../../roles/data-access/role-content';
import { activityStatus, type ProgressData } from '../../../roles/data-access/role-progress';
import { ActivityList } from '../../../roles/ui/activity-list';
import { scenarioProgressSignal } from '../../../scenarios/data-access/scenario.service';
import { WebChallengesService } from '../../../web-challenges/data-access/web-challenges.service';
import { PracticeApi } from '../../data-access/practice-api';
import { SkillCatalog } from '../../data-access/skill-catalog';
import { topicPractice } from '../../data-access/topic-practice';
import { LearningRoadmap, type RoadmapTopicView, type TopicState } from '../../ui/learning-roadmap';
import { recommend } from '../../ui/recommend';
import { type SkillRow, SkillTable } from '../../ui/skill-table';

type View = 'roadmap' | 'all';

/**
 * One technology: its learning roadmap (topics in stages, left to right, with
 * the learner's mastery), the selected topic's skills and practical
 * assignments below it, and every skill in the All skills view. The view and
 * the selected topic are in the URL (`?view=all`, `?topic=…`), so they survive
 * reloads and the back button.
 */
@Component({
  selector: 'app-technology-overview',
  imports: [
    RouterLink,
    TrackMark,
    NotFound,
    Alert,
    LoadingState,
    PageHeader,
    Panel,
    LearningRoadmap,
    SkillTable,
    ActivityList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './technology-overview.html',
  styleUrl: './technology-overview.css',
})
export class TechnologyOverview {
  readonly technologyId = input.required<string>();
  /** Query parameters (component input binding). */
  readonly topic = input<string | undefined>(undefined);
  readonly view = input<string | undefined>(undefined);

  private readonly catalog = inject(SkillCatalog);
  private readonly api = inject(PracticeApi);
  private readonly router = inject(Router);
  private readonly roleContent = inject(RoleContent);
  private readonly submissions = inject(ChallengeSubmissions);
  private readonly webChallenges = inject(WebChallengesService);
  private readonly scenarioProgress = scenarioProgressSignal();

  protected readonly track = asyncResource(
    () => this.technologyId(),
    (id) => this.catalog.track(id),
  );
  /** Loaded separately: the catalog still shows if the API is unavailable. */
  protected readonly progress = asyncResource(
    () => ({ id: this.technologyId(), v: this.api.progressVersion() }),
    ({ id }) => this.api.progress(id),
  );
  /** Taxonomy and the activity index, for the topics' practical assignments. */
  protected readonly practiceContent = asyncResource(
    () => undefined,
    async () => {
      // Web challenge progress for statuses (signed out: nothing is tracked).
      void this.webChallenges.loadProgress().catch(() => undefined);
      return this.roleContent.load();
    },
  );

  protected readonly currentView = computed<View>(() =>
    this.view() === 'all' ? 'all' : 'roadmap',
  );

  private readonly progressBySkill = computed(() => {
    const state = this.progress.state();
    const map = new Map<string, SkillProgress>();
    if (state.status === 'ready') for (const s of state.value.skills) map.set(s.skillId, s);
    return map;
  });

  protected readonly roadmap = computed<Roadmap | undefined>(() => {
    const state = this.track.state();
    if (state.status !== 'ready' || !state.value) return undefined;
    const t = state.value;
    return buildRoadmap(t.technology, t.topics, t.skills);
  });

  /** Find skills by name, description or topic (All skills view). */
  protected readonly query = signal('');

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  private readonly allTopics = computed(() => {
    const state = this.track.state();
    if (state.status !== 'ready' || !state.value) return [];
    const track = state.value;
    return track.topics.map((topic) => ({
      topic,
      skills: track.skills
        .filter((s) => s.topicId === topic.id)
        .map((skill): SkillRow => {
          const progress = this.progressBySkill().get(skill.id);
          return {
            skill,
            progress,
            tierName: progress?.attempts ? tierLabel(progress.tier) : undefined,
            buildsOn: (skill.prerequisites ?? []).map(
              (id) => track.skills.find((s) => s.id === id) ?? { id, name: id },
            ),
          };
        }),
    }));
  });

  protected readonly topics = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.allTopics();
    return this.allTopics()
      .map((g) => ({
        ...g,
        skills: g.topic.name.toLowerCase().includes(q)
          ? g.skills
          : g.skills.filter(
              (r) =>
                r.skill.name.toLowerCase().includes(q) ||
                r.skill.description.toLowerCase().includes(q),
            ),
      }))
      .filter((g) => g.skills.length > 0);
  });

  /** A compact index of the topics (with mastered counts), for the All skills view. */
  protected readonly topicIndex = computed(() =>
    this.allTopics().map((g) => ({
      id: g.topic.id,
      name: g.topic.name,
      total: g.skills.length,
      mastered: g.skills.filter((r) => r.progress?.mastered).length,
    })),
  );

  protected readonly questionTotal = computed(() =>
    this.allTopics().reduce(
      (n, g) => n + g.skills.reduce((m, r) => m + r.skill.questionCount, 0),
      0,
    ),
  );

  /** What to practice next; only once progress has loaded, so it reflects the learner. */
  protected readonly recommendations = computed(() => {
    const state = this.track.state();
    if (state.status !== 'ready' || !state.value || this.progress.state().status !== 'ready')
      return undefined;
    return recommend(state.value.skills, this.progressBySkill());
  });

  /** The topic of the skill to continue (or start next). */
  protected readonly recommendedTopic = computed(() => {
    const rec = this.recommendations();
    return (rec?.resume ?? rec?.next?.skill)?.topicId;
  });

  /** Each topic's mastery for the roadmap's nodes. */
  protected readonly topicViews = computed<readonly RoadmapTopicView[]>(() =>
    this.allTopics().map((g) => {
      const total = g.skills.length;
      const mastered = g.skills.filter((r) => r.progress?.mastered).length;
      const questions = g.skills.reduce((n, r) => n + r.skill.questionCount, 0);
      const attempted = g.skills.some((r) => (r.progress?.attempts ?? 0) > 0);
      const state: TopicState =
        questions === 0
          ? 'coming-soon'
          : total > 0 && mastered === total
            ? 'mastered'
            : attempted
              ? 'in-progress'
              : 'not-started';
      const score = total
        ? Math.round(g.skills.reduce((n, r) => n + (r.progress?.score ?? 0), 0) / total)
        : 0;
      return { id: g.topic.id, name: g.topic.name, total, mastered, score, state };
    }),
  );

  /** The selected topic: from the URL, else the recommended one, else the first. */
  protected readonly selectedId = computed(() => {
    const ids = this.allTopics().map((g) => g.topic.id);
    const wanted = this.topic();
    if (wanted && ids.includes(wanted)) return wanted;
    return this.recommendedTopic() ?? ids[0];
  });

  protected readonly selected = computed(() => {
    const id = this.selectedId();
    const group = this.allTopics().find((g) => g.topic.id === id);
    const roadmap = this.roadmap();
    if (!group || !roadmap) return undefined;
    const name = (topicId: string) =>
      this.allTopics().find((g) => g.topic.id === topicId)?.topic.name ?? topicId;
    const leadsTo = roadmap.edges.filter((e) => e.from === group.topic.id).map((e) => e.to);
    return {
      ...group,
      view: this.topicViews().find((t) => t.id === id),
      stage: roadmap.stages.find((s) => s.topicIds.includes(group.topic.id)),
      buildsOn: (roadmap.buildsOn.get(group.topic.id) ?? []).map((t) => ({ id: t, name: name(t) })),
      leadsTo: leadsTo.map((t) => ({ id: t, name: name(t) })),
      questions: group.skills.reduce((n, r) => n + r.skill.questionCount, 0),
      lessons: group.skills.filter((r) => r.skill.lesson).length,
    };
  });

  /** The selected topic's practical assignments (coding, web, scenarios). */
  protected readonly practice = computed<readonly ActivityView[]>(() => {
    const content = this.practiceContent.state();
    const topic = this.selected();
    if (content.status !== 'ready' || !topic) return [];
    const data = content.value;
    const refs = topicPractice(
      this.technologyId(),
      topic.skills.map((r) => r.skill.id),
      {
        terms: data.taxonomy,
        webChallenges: [...(data.index.webChallenges?.values() ?? [])],
      },
    );
    return refs.map((ref) => resolveActivity(ref, data.index));
  });

  private readonly progressData = computed<ProgressData | undefined>(() => {
    if (this.progress.state().status !== 'ready') return undefined;
    const scenarios: ReadonlyMap<string, ScenarioProgress> | undefined = this.scenarioProgress();
    return {
      skills: this.progressBySkill(),
      challenges: this.submissions.progress(),
      ...(scenarios ? { scenarios } : {}),
      webChallenges: this.webChallenges.progress(),
    };
  });

  protected readonly statusOf = (a: ActivityView) => activityStatus(a.ref, this.progressData());

  protected readonly mastered = computed(
    () => [...this.progressBySkill().values()].filter((p) => p.mastered).length,
  );

  protected scoreOf(skillId: string): number {
    return this.progressBySkill().get(skillId)?.score ?? 0;
  }

  protected selectTopic(id: string): void {
    void this.router.navigate([], {
      queryParams: { topic: id },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected setView(view: View): void {
    void this.router.navigate([], {
      queryParams: { view: view === 'all' ? 'all' : null },
      queryParamsHandling: 'merge',
    });
  }
}
