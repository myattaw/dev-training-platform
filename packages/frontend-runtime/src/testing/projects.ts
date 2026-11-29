import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Frontend challenge projects from the built content (`npm run content:build`):
 * the full starter project (scaffold and challenge files) and the reference's
 * editable files. Test-only (private content never reaches the browser bundle).
 */

const DIST = join(fileURLToPath(new URL('.', import.meta.url)), '../../../../content/dist/private');

interface ChallengeFile {
  readonly challenge: {
    readonly id: string;
    readonly visibleTests: readonly unknown[];
    readonly frontend?: { readonly mockApi: unknown; readonly previewPath?: string };
  };
  readonly projects: readonly {
    readonly framework: string;
    readonly files: readonly { path: string; content: string; editable: boolean }[];
    readonly taskTests?: readonly unknown[];
  }[];
}

interface GradingFile {
  readonly hiddenTests: readonly unknown[];
  readonly implementations: readonly {
    readonly framework: string;
    readonly referenceFiles: Readonly<Record<string, string>>;
  }[];
}

function latest(id: string, suffix: string): string {
  const dir = join(DIST, 'web-challenges');
  const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8')) as {
    webChallenges?: readonly { id: string; version: number }[];
  };
  const version = manifest.webChallenges?.find((c) => c.id === id)?.version ?? 1;
  const path = join(dir, `${id}@${version}${suffix}`);
  if (!existsSync(path)) throw new Error(`${path} is missing: run npm run content:build first.`);
  return path;
}

export interface AngularTestProject {
  readonly id: string;
  readonly starter: Record<string, string>;
  readonly reference: Record<string, string>;
  readonly editable: readonly string[];
  readonly challenge: ChallengeFile['challenge'];
  readonly taskTests: readonly unknown[];
}

export function angularProject(id: string): AngularTestProject {
  const challenge = JSON.parse(readFileSync(latest(id, '.json'), 'utf8')) as ChallengeFile;
  const grading = JSON.parse(readFileSync(latest(id, '.grading.json'), 'utf8')) as GradingFile;
  const project = challenge.projects.find((p) => p.framework === 'angular');
  const impl = grading.implementations.find((i) => i.framework === 'angular');
  if (!project || !impl) throw new Error(`${id} has no Angular implementation`);
  const starter = Object.fromEntries(project.files.map((f) => [f.path, f.content]));
  return {
    id,
    starter,
    reference: { ...starter, ...impl.referenceFiles },
    editable: project.files.filter((f) => f.editable).map((f) => f.path),
    challenge: challenge.challenge,
    taskTests: project.taskTests ?? [],
  };
}

export const ANGULAR_CHALLENGES = [
  'shopping-cart',
  'employee-directory',
  'task-manager',
  'expense-tracker',
  'employee-registration-form',
  'reusable-data-table',
  'product-catalog',
  'autocomplete-search',
  'employee-management-portal',
  'http-interceptor',
] as const;
