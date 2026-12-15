import type { LessonSource } from '@pracstack/content-model';
import { dataFormatsLessons } from './data-formats';
import { analysisDocsLessons } from './analysis-docs';
import { doc, fragment, text, ts, yaml } from '../helpers';

export const engineeringLessons: readonly LessonSource[] = [
  {
    skillId: 'eng-git-workflow',
    version: 1,
    versions: 'Git 2.40 and later, GitHub pull requests and rulesets as of 2026',
    summary:
      'Working with Git as a team: reading what Git tells you, integrating work by merging or rebasing, resolving conflicts, undoing changes safely, and using pull requests and a branching strategy that keep `main` releasable.',
    objectives: [
      'Read `git status` and `git log --graph` to know what will be committed and how branches relate.',
      'Choose between merge and rebase, and update a rebased branch safely.',
      'Resolve conflicts by understanding both sides, including how "ours" and "theirs" swap during a rebase.',
      'Undo changes with `revert`, `reset`, `restore` and the reflog, depending on whether they were shared.',
      'Backport a fix with `cherry-pick`, and write commits and pull requests that are easy to review.',
      'Choose a branching strategy and branch protection rules for how the team releases.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Git keeps three versions of your work in view. The working tree is the files on disk. The staging area (the index) is the snapshot you are preparing. Commits are permanent snapshots, each pointing at its parent, and a branch is just a movable name for one commit. `git add` copies a file’s current content into the staging area; `git commit` records exactly what is staged, nothing more.',
      },
      {
        kind: 'code',
        caption: 'Read status top to bottom: staged, then unstaged, then untracked.',
        code: text(`$ git status
On branch feature/export
Your branch is ahead of 'origin/feature/export' by 1 commit.

Changes to be committed:
        modified:   src/export/csv.ts

Changes not staged for commit:
        modified:   src/export/csv.ts
        modified:   package.json

Untracked files:
        src/export/csv.test.ts

$ git diff --staged     # exactly what the next commit will contain
$ git diff              # edits made since staging`),
      },
      {
        kind: 'paragraph',
        text: 'A file listed both as staged and as not staged was added, then edited again: only the staged snapshot goes into the next commit. "Ahead by 1" means one local commit is not pushed. After a `git fetch`, "have diverged" means both sides have commits the other lacks; integrate the remote ones first, then push. "HEAD detached" means you checked out a commit rather than a branch: new commits there belong to no branch until you create one with `git switch -c`.',
      },
      {
        kind: 'paragraph',
        text: 'Integrating a branch can be done two ways. `git merge` keeps both histories and, when both sides moved on, adds a merge commit with two parents (when only one side moved, Git just fast-forwards the branch name). `git rebase` replays your commits on top of another branch as new commits with new hashes, producing a straight line. Both end with the same files; they differ in the history they leave and in whether existing commits are rewritten.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never rewrite commits that others already have: no rebase, amend or reset-and-force-push on a shared branch such as `main`. Rewrite only your own unpushed or private work.',
      },
    ],
    concepts: [
      {
        term: 'Conflict markers',
        text: 'Between `<<<<<<<` and `=======` is the version already on the branch being built (in a merge, the branch you are on, labeled `HEAD`); between `=======` and `>>>>>>>` is the incoming change. Git never picks a side for you: edit the file to the correct result, remove the markers, run the tests, `git add` the file and continue.',
      },
      {
        term: 'Ours and theirs in a rebase',
        text: 'A rebase builds a new branch starting from the target and replays your commits onto it. So during a rebase "ours" is the target branch plus what was already replayed, and "theirs" is your commit being applied: the reverse of a merge. `git checkout --theirs FILE` keeps your version.',
      },
      {
        term: 'Revert versus reset',
        text: '`git revert C` adds a new commit that undoes `C`, leaving history intact: the safe choice for anything pushed. `git reset` moves the branch name to another commit: `--soft` keeps changes staged, the default `--mixed` keeps them in the working tree, `--hard` discards them. Use reset only on local, unshared commits.',
      },
      {
        term: 'The reflog',
        text: 'Git records every position `HEAD` has had in the reflog. Commits that seem lost after a hard reset, a bad rebase or a detached-HEAD session are still there for weeks (reflog entries expire after 30 to 90 days by default) and can be restored with `git reset --hard HEAD@{n}` or a new branch.',
      },
      {
        term: 'Cherry-pick',
        text: '`git cherry-pick C` applies the change introduced by commit `C` as a new commit on the current branch. It is the tool for backporting a fix to a release branch without bringing along everything else on `main`. `-x` records the original commit id in the message.',
      },
      {
        term: 'Branching strategies',
        text: 'Trunk-based development keeps branches short-lived (hours to a day or two) and merges small changes to `main` continuously, with unfinished features behind flags: the fit for teams that deploy often. Release branches (as in GitFlow) earn their cost when several released versions must be supported in parallel.',
      },
    ],
    syntax: [
      {
        title: 'Everyday commands',
        code: text(`git switch -c fix/rounding              # create a branch and switch to it
git add -p                              # stage chosen hunks interactively
git commit -m "Round totals half-up"    # commit what is staged
git fetch && git rebase origin/main     # replay local work on the latest main
git push --force-with-lease             # update your rebased branch safely
git log --oneline --graph --all         # see how branches relate
git restore src/app.ts                  # discard unstaged edits to a file
git restore --staged src/app.ts         # unstage, keep the edits`),
      },
    ],
    examples: [
      {
        title: 'Bringing your pull request branch up to date',
        goal: 'Your private feature branch is behind `main` after review; replay it on the latest `main` and update the pull request.',
        code: text(`$ git switch feature/export
$ git fetch origin
$ git rebase origin/main
Auto-merging src/export/csv.ts
CONFLICT (content): Merge conflict in src/export/csv.ts
error: could not apply 4d1e2b7... Quote fields that contain commas

$ git status                       # lists the conflicted file
  ... edit src/export/csv.ts: keep both intentions, remove the markers ...
$ npm test
$ git add src/export/csv.ts
$ git rebase --continue
Successfully rebased and updated refs/heads/feature/export.

$ git push --force-with-lease`),
        steps: [
          'Only you work on this branch, so rewriting its commits is acceptable; on a shared branch you would merge `origin/main` instead.',
          'The conflict is resolved by understanding both changes: often the right result is a combination, not one side.',
          'After a rebase, the remote branch is no longer an ancestor of yours, so a plain push is rejected. `--force-with-lease` overwrites it only if it still points where you last fetched it, so it refuses instead of deleting a commit someone else pushed in the meantime.',
        ],
      },
      {
        title: 'Undoing, depending on who has the commit',
        goal: 'Pick the right undo for three situations.',
        code: text(`# A pushed commit on main broke checkout: undo it with a new commit
$ git revert 7c41a9e
$ git push

# Your last local commit was premature: remove it, keep the edits
$ git reset HEAD~1

# You hard-reset too far on a local branch: find and restore the old tip
$ git reflog
5b90c3e HEAD@{0}: reset: moving to HEAD~2
e2a7f18 HEAD@{1}: commit: Add totals row
$ git reset --hard e2a7f18`),
        steps: [
          'Pushed and pulled by others: revert. Everyone simply pulls one more commit, and nobody’s history breaks.',
          'Local only: a mixed reset moves the branch back one commit and leaves its changes in your files, ready to rework.',
          'The reflog shows where the branch was before the reset; resetting back to that commit restores it. The remote cannot help here, because it never had those commits.',
          'Reverting a merge needs `-m 1` to say which parent is the mainline. Git still considers the merged commits merged, so to bring the feature back later you revert the revert, not merge again.',
        ],
      },
      {
        title: 'Backporting a security fix',
        goal: 'Ship a fix that landed on `main` to customers on `release/4.2`, without the unreleased features also on `main`.',
        code: text(`$ git log --oneline main -3
c93f0d1 Add bulk export (unreleased)
a81e4c2 Escape user input in report titles
6f2b7e9 New dashboard layout (unreleased)

$ git switch release/4.2
$ git cherry-pick -x a81e4c2
[release/4.2 0be1d55] Escape user input in report titles
$ npm test && git push`),
        steps: [
          'Merging or rebasing `main` into the release branch would ship both unreleased features.',
          'Cherry-pick copies only the change from `a81e4c2` as a new commit on `release/4.2`; `-x` appends "cherry picked from commit a81e4c2" to the message for traceability.',
          'Test on the release branch: the surrounding code may differ from `main`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Force-pushing a rebased shared branch',
        text: 'Everyone who pulled the old commits still has them. Their next pull tries to combine both histories, producing duplicate commits and conflicts, and someone may push the old commits back. Integrate shared branches with merges.',
      },
      {
        title: 'Resolving a conflict by picking a side',
        text: 'Taking "ours" or "theirs" wholesale throws away the other change’s intent, and deleting only the marker lines usually leaves broken code with duplicated statements. Read both sides, write the combined result, and run the tests before committing.',
      },
      {
        title: 'Reset and force-push to undo a public commit',
        text: 'Teammates still have the commit and anything built on it, and history on the server no longer matches theirs. Use `git revert`, which is designed for shared history.',
      },
      {
        title: 'Huge, mixed pull requests',
        text: 'A pull request that refactors, adds a feature and upgrades dependencies is hard to review well and hard to revert. Split it into focused pull requests with one purpose each, and write commit subjects in the imperative ("Validate coupon end dates") with a body explaining why.',
      },
      {
        title: 'Long-lived feature branches',
        text: 'Conflicts grow with the time branches spend apart. Weeks-old branches lead to days of merging. Integrate small increments at least daily and hide unfinished work behind feature flags.',
      },
    ],
    api: [
      {
        name: 'git merge',
        signature: 'git merge [--no-ff | --ff-only | --squash] BRANCH',
        summary: 'Integrates another branch, with a merge commit when both sides moved on.',
      },
      {
        name: 'git rebase',
        signature: 'git rebase UPSTREAM    git rebase --continue | --abort | --skip',
        summary: 'Replays your commits on top of another branch as new commits.',
      },
      {
        name: 'git revert',
        signature: 'git revert COMMIT    git revert -m 1 MERGE_COMMIT',
        summary: 'Adds a commit that undoes an earlier one, without rewriting history.',
      },
      {
        name: 'git reset',
        signature: 'git reset [--soft | --mixed | --hard] COMMIT',
        summary:
          'Moves the current branch to another commit; the mode decides what happens to changes.',
      },
      {
        name: 'git cherry-pick',
        signature: 'git cherry-pick [-x] COMMIT...',
        summary: 'Applies the changes of specific commits onto the current branch.',
      },
      {
        name: 'git reflog',
        signature: 'git reflog [BRANCH]',
        summary: 'Lists where HEAD (or a branch) has pointed, for recovering lost commits.',
      },
    ],
    patterns: [
      {
        title: 'Protect the main branch',
        text: 'On GitHub, a branch protection rule or ruleset for `main` should require a pull request with at least one approval, require the CI status checks to pass, dismiss stale approvals when new commits are pushed, block force pushes and deletion, and apply to administrators too. Then "every change is reviewed and tested" is enforced, not hoped for.',
      },
      {
        title: 'Release branches only where they pay off',
        text: 'A continuously deployed service needs only `main` and short-lived branches. A product with several supported versions keeps a maintenance branch per release line (`release/3.x`), fixes once and cherry-picks between lines.',
      },
    ],
    docs: [
      doc('Pro Git: Rebasing', 'https://git-scm.com/book/en/v2/Git-Branching-Rebasing'),
      doc('Pro Git: Undoing things', 'https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things'),
      doc('git-reset documentation', 'https://git-scm.com/docs/git-reset'),
      doc(
        'GitHub Docs: About protected branches',
        'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches',
      ),
    ],
  },
  {
    skillId: 'eng-ci-cd',
    version: 1,
    versions: 'GitHub Actions as of 2026',
    summary:
      'Automating build, test and deployment with GitHub Actions: when workflows run, how jobs depend on each other and share files, least-privilege tokens, secrets and OIDC, environments with approvals, caching and matrices, and release strategies that limit the damage of a bad change.',
    objectives: [
      'Write triggers with branch and path filters, manual inputs and pull request events.',
      'Order jobs with `needs`, pass build output with artifacts, and control when jobs run with `if`.',
      'Grant the `GITHUB_TOKEN` least privilege and authenticate to cloud providers with OIDC instead of stored keys.',
      'Handle secrets safely, including for pull requests from forks.',
      'Gate deployments with environments, and speed up pipelines with caches and matrices.',
      'Choose between rolling, blue-green and canary releases and feature flags.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A workflow is a YAML file in `.github/workflows/`. Its `on:` block lists the events that start it. Its `jobs:` run in parallel by default, each on a fresh runner (a new virtual machine or container), and each job is a list of `steps` that either run a shell command (`run:`) or use an action (`uses:`). Nothing on disk survives from one job to the next unless you pass it explicitly.',
      },
      {
        kind: 'code',
        caption: 'Continuous integration for pull requests and `main`.',
        code: yaml(`name: CI
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
    paths-ignore:
      - 'docs/**'

permissions:
  contents: read

jobs:
  test:
    strategy:
      fail-fast: false
      matrix:
        node: [22, 24]
        os: [ubuntu-latest, windows-latest]
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test`),
      },
      {
        kind: 'paragraph',
        text: 'Here `pull_request` with `branches: [main]` filters on the pull request’s base branch, so the tests report on every pull request targeting `main` before it merges. With both a branch filter and a path filter, an event must match both. The matrix expands to one job per combination (2 Node versions times 2 operating systems is 4 jobs), and `fail-fast: false` lets all of them finish so you can see which combination fails.',
      },
      {
        kind: 'paragraph',
        text: 'Every job receives a `GITHUB_TOKEN` scoped to the repository. The `permissions` key sets what it may do; any scope you do not list becomes `none`. Start the workflow with `contents: read` and grant more only to the job that needs it.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Log masking replaces exact secret values with `***`, but a secret printed encoded, split or inside escaped JSON is not masked. Never print secrets; pass them to tools through environment variables.',
      },
    ],
    concepts: [
      {
        term: 'Triggers',
        text: '`push` and `pull_request` (with `branches`, `tags` and `paths` filters) for CI; `workflow_dispatch` for manual runs with typed `inputs` (string, boolean, choice, environment); `schedule` with cron for periodic jobs; `workflow_call` to make a workflow reusable from other workflows.',
      },
      {
        term: '`needs` and conditions',
        text: '`needs: [build, test]` makes a job wait for both. A job with `needs` has an implicit `if: success()`, so it is skipped when a needed job fails. `if: always()` runs it regardless, `if: failure()` only after a failure, and `needs.test.result` tells you what happened.',
      },
      {
        term: 'Artifacts and caches',
        text: 'Artifacts (`actions/upload-artifact` and `actions/download-artifact`) pass files such as build output between jobs of a run and keep them afterwards. Caches (`actions/cache`, or the `cache:` option of setup actions) speed up later runs by restoring dependencies. A cache entry is immutable and is saved only when its key missed, so the key must change when the inputs change, typically with `hashFiles(...)` of the lockfile.',
      },
      {
        term: 'OIDC to the cloud',
        text: 'With `permissions: id-token: write`, a job can request a short-lived signed token from GitHub. AWS, Azure and Google Cloud can trust that token for a specific repository, branch or environment and exchange it for temporary credentials, so no long-lived cloud key is stored in GitHub at all.',
      },
      {
        term: 'Environments',
        text: 'A job with `environment: production` deploys to a named environment that can require reviewers, restrict which branches may deploy and hold its own secrets. The job waits for approval before it starts, and the environment’s secrets are only available after that.',
      },
      {
        term: 'Forks and `pull_request_target`',
        text: 'Pull requests from forks run code you have not reviewed, so `pull_request` runs from forks get no repository secrets and a read-only token. `pull_request_target` runs with the base repository’s secrets and a writable token, which is only safe as long as it never checks out and runs the pull request’s code.',
      },
    ],
    examples: [
      {
        title: 'Build once, deploy with OIDC behind an approval',
        goal: 'Build a static site, then deploy the same build output to AWS from a protected environment, without stored cloud keys.',
        code: yaml(`name: Deploy site
on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      target:
        description: Environment to deploy to
        type: choice
        options: [staging, production]
        default: staging

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: site
          path: dist/

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: \${{ inputs.target || 'staging' }}
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: site
          path: dist
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: \${{ vars.DEPLOY_ROLE_ARN }}
          aws-region: us-east-1
      - run: aws s3 sync dist/ "s3://\${{ vars.SITE_BUCKET }}" --delete`),
        steps: [
          '`build` and `deploy` run on different machines. The build output (`dist/`, which is not committed) travels as an artifact; a checkout in `deploy` would not bring it.',
          'Only `deploy` gets `id-token: write`, the permission to request an OIDC token. Without it, the credentials action fails before AWS is even contacted.',
          'On a push there are no inputs, so the expression falls back to `staging`; a manual run can choose `production`, whose required reviewers must approve before the job starts.',
          'The role ARN and bucket are environment variables (`vars`), not secrets: they are not sensitive, and each environment can define its own values. The AWS role’s trust policy should accept only this repository’s token for that environment.',
        ],
      },
      {
        title: 'A cache that stays fresh',
        goal: 'Cache downloaded packages so that the cache updates whenever dependencies change.',
        code: yaml(`- uses: actions/cache@v4
  with:
    path: ~/.npm
    key: npm-\${{ runner.os }}-\${{ hashFiles('**/package-lock.json') }}
    restore-keys: |
      npm-\${{ runner.os }}-`),
        steps: [
          'The key includes a hash of the lockfile, so changing a dependency produces a new key, a cache miss, and a new entry saved at the end of the job.',
          'On a miss, `restore-keys` restores the most recent entry whose key starts with the prefix, so most packages are still local.',
          'A key without the hash would hit forever and never be updated, because existing cache entries are never overwritten.',
        ],
      },
      {
        title: 'Report results whether tests pass or fail',
        goal: 'Run a notification job after the tests in every case, and tell it the outcome.',
        code: yaml(`jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm test

  notify:
    needs: test
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: echo "Tests finished with result \${{ needs.test.result }}"`),
        steps: [
          'Without `if: always()`, the implicit `success()` would skip `notify` whenever the tests fail, which is exactly when the message matters.',
          '`needs.test.result` is `success`, `failure`, `cancelled` or `skipped`, so the step can report the actual outcome.',
          'Removing `needs` instead would start `notify` in parallel, before the tests finish.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Broad tokens and personal access tokens',
        text: '`permissions: write-all`, or a maintainer’s personal access token stored as a secret, lets any compromised step push code, publish packages or change releases. Grant the single scope a job needs (for example `contents: write` only on the job that pushes a tag) and use the `GITHUB_TOKEN`, which expires when the job ends.',
      },
      {
        title: 'Long-lived cloud keys in secrets',
        text: 'A static cloud access key stored in GitHub is valid until someone notices it leaked. Rotation shortens the window but does not close it. Use OIDC so every run gets credentials that expire minutes later and work only for the repository and environment the cloud role trusts.',
      },
      {
        title: 'Running pull request code with secrets',
        text: 'A `pull_request_target` workflow that checks out the pull request head and runs `npm install` or the tests executes a stranger’s code with your secrets and a writable token. Use `pull_request` for untrusted code and run secret-dependent tests only after review.',
      },
      {
        title: 'Expecting files to carry over between jobs',
        text: 'Each job starts on a fresh runner. Files built in one job are gone in the next unless they are uploaded as an artifact and downloaded again; giving both jobs the same `runs-on` label only means the same kind of machine.',
      },
      {
        title: 'Rollbacks that the database cannot follow',
        text: 'Blue-green and rolling rollbacks assume the old version still works against the current database. A migration that renames or drops a column breaks the old version immediately. Use expand-and-contract migrations: add the new column, ship code that handles both, and remove the old column in a later release.',
      },
    ],
    api: [
      {
        name: 'on',
        signature: 'on: { push: { branches, paths }, pull_request, workflow_dispatch: { inputs } }',
        summary: 'The events that start a workflow, with filters.',
      },
      {
        name: 'needs / if',
        signature: 'needs: [build]    if: always() | success() | failure() | cancelled()',
        summary: 'Job ordering and the conditions under which a job or step runs.',
      },
      {
        name: 'permissions',
        signature: 'permissions: { contents: read, id-token: write, packages: write }',
        summary: 'What the `GITHUB_TOKEN` may do; unlisted scopes are none.',
      },
      {
        name: 'environment',
        signature: 'environment: production',
        summary: 'Deploys to a named environment with its protection rules, secrets and variables.',
      },
      {
        name: 'strategy.matrix',
        signature: 'strategy: { matrix: { os: [...], node: [...] }, fail-fast: false }',
        summary: 'Runs one job per combination of values, in parallel.',
      },
      {
        name: 'concurrency',
        signature: 'concurrency: { group: deploy-production, cancel-in-progress: false }',
        summary:
          'Ensures only one run in a group is active at a time, such as one deployment per environment.',
      },
    ],
    patterns: [
      {
        title: 'Release strategies by risk',
        text: 'A rolling deployment replaces instances a few at a time and stops (and rolls back) when health checks fail. Blue-green keeps the old version running beside the new one and switches all traffic at once, with an instant switch back. A canary sends a small share of real traffic (say 5%) to the new version and widens it only while error rates and latency stay healthy, limiting how many users a bad change can reach.',
      },
      {
        title: 'Deploy is not release',
        text: 'Feature flags let trunk-based teams merge and deploy unfinished work daily with the feature switched off, then turn it on for a few users, then everyone. Remove the flag and the old code path once the feature is fully on, so flags do not pile up as untested branches in the code.',
      },
    ],
    docs: [
      doc(
        'GitHub Docs: Workflow syntax for GitHub Actions',
        'https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions',
      ),
      doc(
        'GitHub Docs: Controlling permissions for GITHUB_TOKEN',
        'https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/controlling-permissions-for-github_token',
      ),
      doc(
        'GitHub Docs: About security hardening with OpenID Connect',
        'https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect',
      ),
      doc(
        'GitHub Docs: Managing environments for deployment',
        'https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment',
      ),
    ],
  },
  {
    skillId: 'eng-testing',
    version: 1,
    versions: 'Language-independent practices; samples in TypeScript 6 with a minimal test helper',
    summary:
      'How to write automated tests that catch real problems quickly and keep passing for the right reasons: the test pyramid, clear Arrange-Act-Assert tests, the right test doubles, deterministic tests, test-first workflows, and what coverage can and cannot tell you.',
    objectives: [
      'Choose the level for a test (unit, integration, end-to-end) using the test pyramid.',
      'Write focused tests with Arrange, Act and Assert, one behavior per test and descriptive names.',
      'Pick a stub, fake, spy or mock for a dependency, and assert on outcomes rather than internal calls.',
      'Find and remove the causes of flaky tests: shared state, time, timing and networks.',
      'Work in red-green-refactor steps, express behavior as concrete examples, and test boundaries.',
      'Use coverage and mutation testing as signals, and add a regression test for every bug fix.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A test suite earns its keep by failing when behavior breaks, and only then, and by doing so fast enough that people run it all the time. The test pyramid is the usual guide to getting there:',
      },
      {
        kind: 'list',
        items: [
          'Many unit tests at the bottom: one piece of logic, in memory, milliseconds each. Rules with many cases (pricing, validation, date calculations) belong here.',
          'Fewer integration tests in the middle: code together with the real thing it talks to, such as a database, a message broker or an HTTP API in a container. Repositories and queries need these, because a mocked connection never runs the SQL.',
          'A handful of end-to-end tests at the top: the deployed system through its UI or public API, for the most important journeys only. They are slow and have many reasons to fail.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Each test has three parts. Arrange puts the system into the state the test needs, Act performs the one behavior under test, and Assert checks the outcome. One behavior per test, named after that behavior, means a failure tells you what broke without reading the code.',
      },
      {
        kind: 'code',
        caption: 'Arrange, Act, Assert with a tiny test helper.',
        code: ts(
          `const results: string[] = [];
function test(name: string, body: () => void): void {
  try {
    body();
    results.push(\`pass  \${name}\`);
  } catch (e) {
    results.push(\`FAIL  \${name}: \${(e as Error).message}\`);
  }
}
function expectEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) throw new Error(\`expected \${String(expected)}, got \${String(actual)}\`);
}

// Code under test: 0.50 per day late after a 3-day grace period, capped at 10.
function lateFee(daysLate: number): number {
  if (daysLate <= 3) return 0;
  return Math.min((daysLate - 3) * 0.5, 10);
}

test('no fee on the last day of the grace period', () => {
  const daysLate = 3; // Arrange
  const fee = lateFee(daysLate); // Act
  expectEqual(fee, 0); // Assert
});
test('fee starts the day after the grace period', () => expectEqual(lateFee(4), 0.5));
test('fee reaches the cap exactly on day 23', () => expectEqual(lateFee(23), 10));
test('fee never exceeds the cap', () => expectEqual(lateFee(90), 10));

for (const line of results) console.log(line);`,
          `pass  no fee on the last day of the grace period
pass  fee starts the day after the grace period
pass  fee reaches the cap exactly on day 23
pass  fee never exceeds the cap`,
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Test at the boundaries of every rule: the last value inside, the first value outside. "More than" versus "at least" mistakes live exactly there, and values far from the edge cannot reveal them.',
      },
    ],
    concepts: [
      {
        term: 'Test doubles',
        text: 'A stub returns canned answers so the code sees a controlled input (a fixed clock). A fake is a simple working implementation (an in-memory repository). A spy records how it was called so the test can inspect it afterwards (a recording email sender). A mock is created with expectations about calls and verifies them itself. A dummy only fills a parameter.',
      },
      {
        term: 'Outcomes over interactions',
        text: 'Assert what the code produced: the return value, the saved state, the message that left the system. Verifying how often an internal collaborator was called couples the test to the implementation, so a harmless refactor breaks it. Interaction checks are worth it at real boundaries, such as a payment or an email going out.',
      },
      {
        term: 'Flaky tests',
        text: 'A test that passes and fails on the same code has a hidden input: shared state between tests (static fields, one database for parallel tests), the current time or time zone, fixed sleeps racing background work, randomness, or a real network service. Make each input explicit and controlled; retries only hide the problem.',
      },
      {
        term: 'Red, green, refactor',
        text: 'Test-driven development works in small loops: write one failing test (and see it fail, which proves it can detect the missing behavior), write the simplest code that passes, then improve the design while all tests stay green. A new test that passes immediately usually tests nothing.',
      },
      {
        term: 'Behavior-driven examples',
        text: 'BDD expresses rules as concrete scenarios in the language of the business: Given a specific context, When one action happens, Then an observable outcome. Agreeing such examples with the business before coding catches misunderstandings that unit tests and code review would only confirm.',
      },
      {
        term: 'Coverage and mutation testing',
        text: 'Coverage shows which code ran during the tests, not whether the results were checked. A suite can reach 100% branch coverage and still miss a wrong comparison at a boundary. Mutation testing changes the code slightly (a `>` into `>=`) and expects a test to fail; surviving mutants reveal code that runs without being verified.',
      },
    ],
    examples: [
      {
        title: 'Stub, fake and spy in one test',
        goal: 'Test a renewal reminder that depends on the current time, a member store and a notifier, without any real infrastructure.',
        code: ts(
          `interface Member { id: string; email: string; expires: Date; renewed: boolean }
interface Clock { now(): Date }
interface MemberStore { find(id: string): Member | undefined; save(member: Member): void }
interface Notifier { send(to: string, text: string): void }

class RenewalReminder {
  private readonly clock: Clock;
  private readonly members: MemberStore;
  private readonly notifier: Notifier;
  constructor(clock: Clock, members: MemberStore, notifier: Notifier) {
    this.clock = clock;
    this.members = members;
    this.notifier = notifier;
  }
  run(id: string): boolean {
    const member = this.members.find(id);
    if (!member || member.renewed) return false;
    const daysLeft = (member.expires.getTime() - this.clock.now().getTime()) / 86_400_000;
    if (daysLeft < 0 || daysLeft > 7) return false;
    this.notifier.send(member.email, \`Your membership ends in \${Math.ceil(daysLeft)} days\`);
    return true;
  }
}

// Stub: a canned answer for "now"
const fixedClock: Clock = { now: () => new Date('2026-05-10T00:00:00Z') };

// Fake: a working, in-memory store
class InMemoryMembers implements MemberStore {
  private readonly rows = new Map<string, Member>();
  find(id: string) { return this.rows.get(id); }
  save(member: Member) { this.rows.set(member.id, member); }
}

// Spy: records what was sent
class RecordingNotifier implements Notifier {
  readonly sent: string[] = [];
  send(to: string, text: string) { this.sent.push(\`\${to}: \${text}\`); }
}

const members = new InMemoryMembers();
members.save({ id: 'm1', email: 'kai@example.com', expires: new Date('2026-05-15T00:00:00Z'), renewed: false });
members.save({ id: 'm2', email: 'noor.k@example.org', expires: new Date('2026-08-01T00:00:00Z'), renewed: false });
const notifier = new RecordingNotifier();
const reminder = new RenewalReminder(fixedClock, members, notifier);

console.log(reminder.run('m1'), reminder.run('m2'));
console.log(notifier.sent.length, notifier.sent[0]);`,
          `true false
1 kai@example.com: Your membership ends in 5 days`,
        ),
        steps: [
          'The clock is an explicit dependency, so the test chooses "now". Code that reads the system clock directly passes or fails depending on the day the suite runs.',
          'The fake store really stores members, so the test can set up two realistic cases instead of scripting return values call by call.',
          'The spy captures the outgoing notification, which has no return value to assert on. The test checks what was sent, not how the service called its collaborators.',
          'Every test builds its own instances, so no state leaks from one test into the next, whatever order they run in.',
        ],
      },
      {
        title: 'Waiting for an outcome, not a time',
        goal: 'Fix a test that races a background job with a fixed sleep.',
        code: fragment(
          'typescript',
          `// Flaky: assumes the job always finishes within 100 ms
await signUp('noor@example.com');
await new Promise((resolve) => setTimeout(resolve, 100));
expect(outbox.sent).toHaveLength(1);

// Deterministic: wait for the outcome itself, with a generous timeout (Vitest)
await signUp('noor@example.com');
await vi.waitFor(() => expect(outbox.sent).toHaveLength(1), { timeout: 5000 });`,
        ),
        steps: [
          'The sleep is a guess about timing. On a loaded CI machine the job sometimes takes longer, and the test fails although nothing is wrong.',
          'A longer sleep slows every run and still fails under enough load.',
          '`vi.waitFor` retries the assertion until it passes or the timeout expires, so the test is as fast as the job and only fails when the email never arrives. Running the job synchronously in tests, or awaiting a completion signal, works too.',
        ],
      },
      {
        title: 'Boundaries catch what coverage misses',
        goal: 'See a correct and a buggy implementation pass the same fully covered tests until a boundary example is added.',
        code: ts(
          `// Rule: members who borrowed at least 10 books this year get priority holds.
const correct = (borrowed: number) => borrowed >= 10;
const buggy = (borrowed: number) => borrowed > 10;

type Case = [borrowed: number, priority: boolean];
const typical: Case[] = [[3, false], [25, true]];
const boundary: Case[] = [[9, false], [10, true]];

const passes = (rule: (n: number) => boolean, cases: Case[]) =>
  cases.every(([borrowed, priority]) => rule(borrowed) === priority);

console.log('typical examples: ', passes(correct, typical), passes(buggy, typical));
console.log('boundary examples:', passes(correct, boundary), passes(buggy, boundary));`,
          `typical examples:  true true
boundary examples: true false`,
        ),
        steps: [
          'With the typical examples, both versions return both `true` and `false`, so every line and branch is covered, and both pass. Coverage cannot tell them apart.',
          'The boundary pair (the last value outside the rule, the first value inside) fails the buggy version at exactly 10.',
          'Mutation testing finds such gaps automatically: it would change `>=` to `>`, run the typical tests, and report a surviving mutant.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'An inverted pyramid',
        text: 'A suite made mostly of browser tests takes hours and fails at random, so people stop trusting red builds. Move rule checks down to unit tests and data access to integration tests, and keep end-to-end tests for a few key journeys.',
      },
      {
        title: 'Mocking the thing you need to test',
        text: 'A repository tested with a mocked database connection never executes its SQL, so typos and wrong joins pass. Test data access against a real database (for example in a container), and use fakes only for the code that calls the repository.',
      },
      {
        title: 'Several behaviors in one test',
        text: 'A test that checks five rules stops at the first failure and hides the state of the other four, and its name cannot say what broke. Write one test per behavior; parameterized tests keep the repetition low.',
      },
      {
        title: 'Retrying flaky tests until they pass',
        text: 'Automatic retries turn a real signal (a race, leaked state, a hidden dependency on time) into noise and slow the suite down. Find the varying input and control it: fresh state per test, an injected clock, waits on outcomes, and stubbed external services.',
      },
      {
        title: 'Fixing a bug without a test',
        text: 'Write a test that reproduces the bug first and watch it fail. It proves you understood the problem, shows the fix works when it turns green, and stops the bug from returning unnoticed.',
      },
    ],
    api: [
      {
        name: 'Arrange-Act-Assert',
        summary: 'Set up state, perform one action, check the outcome.',
      },
      {
        name: 'Given-When-Then',
        signature: 'Given <context> When <action> Then <outcome>',
        summary: 'A behavior example in business language, the BDD form of Arrange-Act-Assert.',
      },
      {
        name: 'Test doubles',
        signature: 'dummy | stub | fake | spy | mock',
        summary: 'Stand-ins for dependencies, from passive to verifying.',
      },
      {
        name: 'Red-green-refactor',
        summary: 'The TDD loop: a failing test, the simplest passing code, then clean-up.',
      },
    ],
    patterns: [
      {
        title: 'Seams for time and randomness',
        text: 'Production code receives a clock (in .NET, `TimeProvider`; elsewhere a small interface) and random sources as dependencies. Tests pass fixed implementations, so date and random rules are tested on any day with fixed values.',
      },
      {
        title: 'Real dependencies in containers',
        text: 'Integration tests start the real database or broker with Testcontainers or a Docker Compose service in CI, run migrations, and isolate tests with a fresh schema or a transaction rolled back after each test.',
      },
    ],
    docs: [
      doc(
        'Unit testing best practices for .NET',
        'https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices',
      ),
      doc(
        'Integration tests in ASP.NET Core',
        'https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests',
      ),
      doc(
        'Testing in .NET (overview, including code coverage)',
        'https://learn.microsoft.com/en-us/dotnet/core/testing/',
      ),
    ],
  },
  {
    skillId: 'eng-secure-coding',
    version: 1,
    versions: 'OWASP Top 10 (2025) and OWASP Cheat Sheet Series as of 2026; samples in TypeScript',
    summary:
      'How to write application code that resists the most common attacks: keeping input out of query structure, encoding output, protecting cookie-authenticated requests, checking authorization on the server, handling secrets, dependencies and passwords correctly, logging safely, and thinking about threats before an incident forces you to.',
    objectives: [
      'Prevent injection with parameterized queries and allow-lists for identifiers.',
      'Prevent XSS with contextual output encoding, safe DOM APIs and a strict Content Security Policy.',
      'Explain when CSRF applies and defend with anti-forgery tokens and SameSite cookies.',
      'Enforce access control on the server for every request and every field a client can set.',
      'Handle leaked secrets, vulnerable dependencies and password storage correctly, and log without leaking.',
      'Use STRIDE to find threats in a design, and know the first steps when an incident happens.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most vulnerabilities in the OWASP Top 10 come from a handful of habits: trusting data that came from the client, mixing data with code (SQL text, HTML, shell commands), and assuming that what the user interface hides cannot be reached. The fixes are equally few and very repeatable.',
      },
      {
        kind: 'list',
        items: [
          'Keep data out of code: parameterized queries for SQL, encoding for HTML, argument arrays for processes.',
          'Decide on the server: authentication says who the caller is; authorization must check, on every request, what that caller may do with that specific record.',
          'Accept only what you expect: allow-lists of values and fields beat blocklists of dangerous characters.',
          'Assume compromise: secrets will leak and dependencies will have vulnerabilities, so make rotation and upgrades routine.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A parameterized query sends the SQL text and the values separately, so the database never parses a value as SQL, whatever characters it contains. Escaping quotes by hand and filtering keywords both fail on encodings and edge cases. Parameters cannot supply identifiers such as column names, so those come from a fixed list the developer wrote.',
      },
      {
        kind: 'code',
        caption: 'Values as parameters, identifiers from an allow-list.',
        code: ts(
          `const sortColumns = new Map([
  ['title', 'title'],
  ['published', 'published_at'],
  ['rating', 'avg_rating'],
]);

function bookSearch(term: string, sort: string | null): { text: string; values: string[] } {
  const column = (sort !== null && sortColumns.get(sort)) || 'id';
  return {
    text: \`SELECT id, title FROM books WHERE title ILIKE $1 ORDER BY \${column}\`,
    values: [\`%\${term}%\`],
  };
}

console.log(JSON.stringify(bookSearch("o'brien", 'rating')));
console.log(bookSearch('x', 'title; DROP TABLE books').text);`,
          `{"text":"SELECT id, title FROM books WHERE title ILIKE $1 ORDER BY avg_rating","values":["%o'brien%"]}
SELECT id, title FROM books WHERE title ILIKE $1 ORDER BY id`,
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'ORMs are only safe while you use their parameterized APIs. Raw SQL methods that receive a string you already built with concatenation or interpolation are as injectable as hand-written queries.',
      },
    ],
    concepts: [
      {
        term: 'Cross-site scripting (XSS)',
        text: 'XSS happens when user-controlled text is interpreted as HTML or script in another user’s browser. Template engines (Razor, Angular, React) encode output by default; the danger is the escape hatches: `Html.Raw`, `bypassSecurityTrustHtml`, `dangerouslySetInnerHTML`, and DOM sinks such as `innerHTML`. Use `textContent` for text, sanitize HTML you must render, and add a Content Security Policy with nonces or hashes and without `unsafe-inline` as a second layer.',
      },
      {
        term: 'Cross-site request forgery (CSRF)',
        text: 'CSRF works because browsers attach cookies automatically, even to requests started by another site. Cookie-authenticated apps need an anti-forgery token on every state-changing request plus `SameSite` cookies. `SameSite=Lax` still sends cookies on top-level GET navigations, so never change state on GET. Apps that send a bearer token in a header are not exposed in the same way, but must protect that token from XSS.',
      },
      {
        term: 'Broken access control',
        text: 'The most common risk in the Top 10. Typical forms are changing an id in a URL to read someone else’s record (an insecure direct object reference), endpoints that only check that the user is signed in, and mass assignment, where binding a request straight onto an entity lets the client set fields like `isAdmin`. Check ownership or permission on the server for each request, deny by default, and bind requests to models that contain only the fields a client may set.',
      },
      {
        term: 'Secrets and dependencies',
        text: 'A secret pushed to a repository must be treated as compromised: rotate or revoke it first, then remove it and enable secret scanning with push protection. For dependencies, commit the lockfile and install with `npm ci` so builds use reviewed versions; let Dependabot or a similar tool report vulnerable direct and transitive packages, and upgrade them deliberately with tests.',
      },
      {
        term: 'Password storage',
        text: 'Store passwords with a slow, salted password hashing function: Argon2id (OWASP suggests at least 19 MiB of memory, 2 iterations), scrypt, bcrypt, or PBKDF2 with a high iteration count. Each password gets its own random salt, stored with the hash. Fast hashes such as SHA-256 are wrong for passwords, and encryption is worse, because the key unlocks every password. Compare hashes in constant time.',
      },
      {
        term: 'Security logging',
        text: 'Log security events (sign-ins, failures, permission denials, admin actions) with user id, correlation id, source and outcome, so attacks can be detected and investigated. Never log passwords, even wrong ones, session tokens, reset links, API keys or full card numbers; mask sensitive fields in the logging layer.',
      },
      {
        term: 'Threat modeling with STRIDE',
        text: 'For each component and data flow, ask about Spoofing (pretending to be someone), Tampering (changing data), Repudiation (denying an action without proof), Information disclosure, Denial of service and Elevation of privilege. Server-side request forgery, where a user-supplied URL makes the server call internal addresses such as a cloud metadata endpoint, is a common finding.',
      },
    ],
    examples: [
      {
        title: 'Encoding output for HTML',
        goal: 'Show a user’s review on a page so that markup in it is displayed, not executed.',
        code: ts(
          `function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const review = '<img src=x onerror="alert(1)">Great read!';
console.log(\`<p class="review">\${escapeHtml(review)}</p>\`);`,
          `<p class="review">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;Great read!</p>`,
        ),
        steps: [
          'Encoding turns the characters that HTML treats as syntax into entities, so the browser displays the text instead of creating an image element with an event handler.',
          'This payload has no `<script>` tag at all, which is why stripping script tags is not a defense.',
          'HTML element content and quoted attributes need this encoding; JavaScript strings, URLs and CSS need their own. In practice let the template engine encode, and in browser code assign to `textContent` rather than `innerHTML`.',
        ],
      },
      {
        title: 'Checking ownership on every request',
        goal: 'Let users download only their own documents, whatever id they put in the URL.',
        code: ts(
          `interface StoredDocument { id: number; ownerId: string; title: string }

const documents = new Map<number, StoredDocument>([
  [41, { id: 41, ownerId: 'u-1', title: 'Lease' }],
  [42, { id: 42, ownerId: 'u-2', title: 'Payslip' }],
]);

type Result = { status: 200; body: StoredDocument } | { status: 404 };

function getDocument(id: number, currentUserId: string): Result {
  const found = documents.get(id);
  // Same answer for "missing" and "not yours", so ids cannot be probed.
  if (!found || found.ownerId !== currentUserId) return { status: 404 };
  return { status: 200, body: found };
}

for (const id of [41, 42, 99]) {
  const result = getDocument(id, 'u-1');
  console.log(result.status === 200 ? \`\${id} 200 \${result.body.title}\` : \`\${id} \${result.status}\`);
}`,
          `41 200 Lease
42 404
99 404`,
        ),
        steps: [
          '`currentUserId` comes from the authenticated session or token on the server, never from the request body or query string.',
          'The ownership check runs in the server-side function itself, so it protects the API whether the request came from the app, `curl` or a script. Hiding links in the user interface protects nothing.',
          'Random ids make guessing harder but are not access control: ids leak through logs, shared links and browser history.',
          'In a real service, the check usually lives in the query (`WHERE id = $1 AND owner_id = $2`) or in a policy layer, so no endpoint can forget it.',
        ],
      },
      {
        title: 'A first-hour incident checklist',
        goal: 'Respond to a compromised server in a way that limits damage and keeps evidence.',
        code: text(`1. Contain    isolate the host from the network; revoke exposed credentials and tokens
2. Preserve   snapshot disks and memory, export logs before retention or the attacker removes them
3. Assess     what was accessed, from where, since when; which other systems trust this one
4. Eradicate  remove the foothold and fix the entry point (patch, config, code)
5. Recover    rebuild from known-good images, restore data, monitor closely
6. Learn      blameless review, concrete follow-ups, update runbooks and threat models`),
        steps: [
          'Containment comes first because every hour of access lets the attacker go further.',
          'Rebuilding immediately feels decisive but destroys the evidence needed to learn how the attacker got in and what else they touched.',
          'Credential rotation is part of containment, because anything the compromised host could read must be assumed stolen.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Blocklisting dangerous characters',
        text: 'Stripping quotes, semicolons or `<script>` looks like a defense, but attackers use encodings, other tags and event handlers, and legitimate data (names like O’Brien) breaks. Use parameters and output encoding, and allow-lists where structure must come from input.',
      },
      {
        title: 'Changing state on GET requests',
        text: 'A GET that transfers money or deletes data defeats `SameSite=Lax`, gets triggered by link previews and prefetching, and ends up in logs and browser history. Use POST, PUT or DELETE with anti-forgery protection for every state change.',
      },
      {
        title: 'Binding requests onto entities',
        text: 'Accepting the full entity from the request body lets a client set fields it should never control, such as a role or an owner. Bind to a request model with only the editable fields and map them explicitly.',
      },
      {
        title: 'Cleaning history instead of rotating a leaked key',
        text: 'Rewriting Git history or making the repository private does not reach clones and scrapers that already copied the secret. Revoke or rotate it first; clean up afterwards.',
      },
      {
        title: 'Logging what users typed at sign-in',
        text: 'A failed password is often one character away from the real one, and logs are copied to many systems and read by many people. Log the user id, source address and outcome, never the password or tokens.',
      },
    ],
    api: [
      {
        name: 'Parameterized query',
        signature: "query('... WHERE email = $1', [email])",
        summary: 'SQL text and values travel separately; values are never parsed as SQL.',
      },
      {
        name: 'Content-Security-Policy',
        signature: "script-src 'self' 'nonce-RANDOM'; object-src 'none'; base-uri 'none'",
        summary: 'Limits which scripts may run; a second layer against XSS.',
      },
      {
        name: 'Set-Cookie attributes',
        signature: 'HttpOnly; Secure; SameSite=Lax',
        summary:
          'Keeps session cookies away from scripts, plain HTTP and most cross-site requests.',
      },
      {
        name: 'STRIDE',
        signature:
          'Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege',
        summary: 'Threat categories to walk through for each component and data flow.',
      },
    ],
    patterns: [
      {
        title: 'Security in the pipeline',
        text: 'Teams run dependency scanning, secret scanning with push protection, and static analysis (for example GitHub code scanning with CodeQL) on every pull request, and treat new high-severity findings like failing tests.',
      },
      {
        title: 'Threat modeling in design reviews',
        text: 'A short STRIDE session on the data-flow diagram of each new feature, recorded next to the design, finds most access control, trust boundary and SSRF problems before they are coded, when they are cheapest to fix.',
      },
    ],
    docs: [
      doc('OWASP Top 10', 'https://owasp.org/Top10/'),
      doc(
        'OWASP Cross Site Scripting Prevention Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html',
      ),
      doc(
        'OWASP Cross-Site Request Forgery Prevention Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html',
      ),
      doc(
        'OWASP Password Storage Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
      ),
    ],
  },
  {
    skillId: 'eng-agile-sdlc',
    version: 1,
    versions: 'The 2020 Scrum Guide, Kanban practices and common agile techniques as of 2026',
    summary:
      'How software teams plan, deliver and improve in short cycles: Scrum’s accountabilities, events and commitments, Kanban flow and WIP limits, user stories with testable acceptance criteria, honest estimation and forecasting, retrospectives that change things, and requirements, decisions and changes handled deliberately.',
    objectives: [
      'Describe Scrum’s accountabilities, events, artifacts and commitments, and apply them to everyday situations.',
      'Use WIP limits and Little’s Law to improve flow on a Kanban board.',
      'Write user stories with testable acceptance criteria and split large stories into vertical slices.',
      'Estimate relatively, and forecast with ranges from a team’s own velocity.',
      'Run retrospectives that lead to owned actions, and turn vague wishes into measurable requirements.',
      'Record architecture decisions and manage risky changes deliberately.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Agile delivery replaces one big plan with short cycles of building, showing and adjusting. Scrum is the most widely used framework for it. It defines three accountabilities: the Product Owner, accountable for maximizing the product’s value and for the Product Backlog, including its order; the Developers, who plan and do the work of each Sprint; and the Scrum Master, accountable for the team’s effectiveness by helping everyone understand and use Scrum (a servant leader, not a project manager).',
      },
      {
        kind: 'list',
        items: [
          'The Sprint: a fixed length of one month or less, containing all the other events.',
          'Sprint Planning: why this Sprint is valuable (the Sprint Goal), what can be done, and how.',
          'Daily Scrum: 15 minutes for the Developers to inspect progress toward the Sprint Goal and adapt their plan. Planning, not status reporting.',
          'Sprint Review: the team and stakeholders inspect the Increment and adapt the Product Backlog.',
          'Sprint Retrospective: the team inspects how it worked and picks improvements.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Each artifact has a commitment. The Product Backlog has the Product Goal, the Sprint Backlog has the Sprint Goal, and the Increment has the Definition of Done, the quality bar every item must meet to count as part of the Increment. Work that misses it is not shown as done and goes back to the Product Backlog. The Sprint Goal is the commitment; the selected items are a forecast that can be renegotiated with the Product Owner as the team learns.',
      },
      {
        kind: 'paragraph',
        text: 'Kanban focuses on flow rather than iterations. The board makes work visible, and work-in-progress (WIP) limits per column stop the team from starting more than it can finish. When a column is full, people help clear it instead of starting new work. Little’s Law ties the numbers together: average cycle time equals average work in progress divided by average throughput.',
      },
      {
        kind: 'code',
        caption: 'Flow and forecasting arithmetic.',
        code: ts(
          `// Little's Law: cycle time = WIP / throughput
const throughputPerWeek = 4;
for (const wip of [10, 6]) {
  console.log(\`WIP \${wip}: about \${wip / throughputPerWeek} weeks per item\`);
}

// Forecast a range from the team's own recent velocity
const velocities = [30, 26, 34, 28, 32];
const remainingPoints = 150;
const average = velocities.reduce((sum, v) => sum + v, 0) / velocities.length;
const slowest = Math.min(...velocities);
console.log(\`average \${average}, slowest \${slowest}\`);
console.log(\`forecast: \${Math.ceil(remainingPoints / average)} to \${Math.ceil(remainingPoints / slowest)} sprints\`);`,
          `WIP 10: about 2.5 weeks per item
WIP 6: about 1.5 weeks per item
average 30, slowest 26
forecast: 5 to 6 sprints`,
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Starting work early feels productive but lengthens every item’s cycle time. To deliver sooner, start less and finish more.',
      },
    ],
    concepts: [
      {
        term: 'User stories',
        text: 'A story describes value from a user’s point of view: As a (who), I want (what), so that (why). The why helps the team find the simplest solution and the Product Owner order the work. Good stories are small enough to finish in a few days, and are split vertically (a thin path that works end to end) rather than by layers or activities.',
      },
      {
        term: 'Acceptance criteria',
        text: 'Criteria state measurable outcomes and conditions so anyone can check them and get the same answer, including the rules that matter for security and edge cases. Writing them as concrete Given-When-Then examples with the business, before development, tests the shared understanding when fixing it is cheapest.',
      },
      {
        term: 'Relative estimation',
        text: 'Story points compare work with the team’s own reference stories, so they are not comparable between teams. In planning poker, a wide spread of votes is information: the highest and lowest voters explain their reasoning before a second vote. Averaging hides the risk or shortcut someone saw.',
      },
      {
        term: 'Velocity is not a target',
        text: 'Velocity is a planning aid for the team that produced it. Forecast with ranges from recent Sprints, not from the best one. When velocity becomes a target, estimates inflate and the number rises while delivered value does not (Goodhart’s law).',
      },
      {
        term: 'Retrospectives that work',
        text: 'Choose one or two improvements, make them concrete actions with an owner, put them in the next Sprint Backlog as real work, and check them at the next retrospective. A list of recurring complaints with no follow-through teaches the team that retrospectives change nothing.',
      },
      {
        term: 'Requirements',
        text: 'Functional requirements say what the system does; non-functional requirements say how well (performance, availability, security, accessibility, data residency) and need numbers to be testable. Vague words such as "real-time", "fast" or "secure" are the start of a conversation about the underlying need, not a specification.',
      },
      {
        term: 'Decisions and changes',
        text: 'An architecture decision record (ADR) captures the context, options, decision and consequences of a significant choice, in the repository; a later change gets a new record that supersedes the old one. Risky production changes, even "just an index" on a large table, are rehearsed on production-like data, scheduled, communicated, and come with a rollback plan.',
      },
    ],
    examples: [
      {
        title: 'A story with testable criteria',
        goal: 'Turn a stakeholder wish into a story the team can build, demo and verify.',
        code: text(`Story
  As a library member, I want to renew a borrowed book online,
  so that I can keep reading without visiting the branch.

Acceptance criteria
  Scenario: Renewing a book nobody has reserved
    Given I have borrowed "The Left Hand of Darkness", due on June 12
    And nobody has reserved it
    When I renew it on June 10
    Then the new due date is June 26

  Scenario: Renewing a reserved book
    Given another member has reserved the book I borrowed
    When I try to renew it
    Then the renewal is refused and I see who to contact

  Rule: a book can be renewed at most twice in a row`),
        steps: [
          'The story names a user, a capability and the value, so the Product Owner can order it and the team can look for the simplest solution.',
          'Each scenario has one concrete context, one action and an observable outcome. Dates are specific, so there is no debate about what "two weeks later" means.',
          'The refusal scenario and the renewal limit capture the rules that would otherwise surface as bugs during acceptance testing.',
          'If the story is too large, split it by behavior: plain renewal first, the reservation rule and the limit as follow-up stories, each usable on its own.',
        ],
      },
      {
        title: 'An architecture decision record',
        goal: 'Record why the team chose a message broker, so future members do not reopen the debate blindly.',
        code: text(`# ADR 0007: Use a managed message broker for order events

Status: Accepted (2026-04-14). Supersedes ADR 0003.

Context
  Order events reach four consumers through direct HTTP calls. Outages of one consumer
  fail checkout, and adding a consumer requires changing the order service.

Options considered
  1. Keep HTTP calls, add retries
  2. A managed broker with one subscription per consumer
  3. A shared database table polled by consumers

Decision
  Option 2. The order service publishes events; each consumer owns a subscription.

Consequences
  + Consumer outages no longer affect checkout; new consumers need no order-service change
  - Consumers must be idempotent; we operate a dead-letter queue and alerts`),
        steps: [
          'The context explains the problem in terms of forces, which code alone cannot show.',
          'Listing rejected options answers the question new members will ask first: did you consider X?',
          'Consequences include the costs, so they are owned rather than discovered.',
          'The record lives in the repository next to the code and is never edited to say something different; a new ADR supersedes it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Taking requests straight to the Developers',
        text: 'A stakeholder who asks Developers mid-Sprint for an unrelated feature bypasses the Product Owner and endangers the Sprint Goal. Route the request to the Product Owner, who orders it in the Product Backlog.',
      },
      {
        title: 'Hardening Sprints',
        text: 'A recurring Sprint for testing and bug fixing means the earlier Increments were not really done. Strengthen the Definition of Done and build quality into every Sprint instead.',
      },
      {
        title: 'Raising WIP limits whenever they are hit',
        text: 'A full column signals a bottleneck. Raising the limit removes the signal and lets queues grow. Swarm on the bottleneck and look at why work piles up there.',
      },
      {
        title: 'Comparing teams by velocity',
        text: 'Points mean whatever each team’s reference stories make them mean, so 40 points in one team and 25 in another can be the same work. Comparing or targeting velocity invites inflation; look at outcomes and cycle time instead.',
      },
      {
        title: 'Splitting stories by layer',
        text: 'Separate stories for the database, the API and the UI deliver nothing usable until all are done, so feedback and integration problems come late. Split by user-visible behavior.',
      },
    ],
    api: [
      {
        name: 'Scrum commitments',
        signature: 'Product Goal | Sprint Goal | Definition of Done',
        summary: 'What the Product Backlog, Sprint Backlog and Increment commit to.',
      },
      {
        name: 'Little’s Law',
        signature: 'cycle time = WIP / throughput',
        summary: 'Fewer items in progress means each finishes sooner.',
      },
      {
        name: 'User story template',
        signature: 'As a <role>, I want <capability>, so that <benefit>',
        summary: 'Who, what and why of a backlog item.',
      },
      {
        name: 'INVEST',
        signature: 'Independent, Negotiable, Valuable, Estimable, Small, Testable',
        summary: 'A checklist for well-formed stories.',
      },
    ],
    patterns: [
      {
        title: 'Example mapping before refinement ends',
        text: 'For each story, the Product Owner, a developer and a tester spend a short session writing the rules on cards with concrete examples under each, and the open questions in a separate column. Stories with many questions are not ready; the examples become the acceptance tests.',
      },
      {
        title: 'Flow metrics on the team board',
        text: 'Teams track cycle time and throughput from their board alongside velocity, and use a cycle time percentile ("85% of items finish within 6 days") to answer "when will it be done" for single items.',
      },
    ],
    docs: [
      doc('What is Scrum?', 'https://learn.microsoft.com/en-us/devops/plan/what-is-scrum'),
      doc('What is Kanban?', 'https://learn.microsoft.com/en-us/devops/plan/what-is-kanban'),
      doc(
        'Architecture decision record',
        'https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record',
      ),
    ],
  },
  ...analysisDocsLessons,
  ...dataFormatsLessons,
];
