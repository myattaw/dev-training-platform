import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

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
];
