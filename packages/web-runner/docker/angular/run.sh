#!/bin/sh
# Web-challenge application runner for Angular. Runs INSIDE an isolated
# container (no network, read-only root, unprivileged; see
# docs/execution-security.md).
#
# stdin:  a tar of the project (trusted template + the learner's editable files)
# stdout: build output, then the static server's output. Status lines start
#         with the per-run marker the API passes in PRACSTACK_MARKER.
#
# The build uses the image's pinned node_modules (the project's package.json
# and angular.json are protected configuration, rebuilt by the API from the
# trusted template). No install step, no scripts from the project.
set -u
M="${PRACSTACK_MARKER:-}"
unset PRACSTACK_MARKER
mkdir -p /tmp/app && cd /tmp/app || exit 1
if ! tar -x -f - -C /tmp/app 2>/dev/null || [ ! -f angular.json ] || [ ! -f src/main.ts ]; then
  echo "${M}project-invalid"
  exit 3
fi
ln -s /opt/workspace/node_modules /tmp/app/node_modules
echo "${M}building"
# Production build (AOT, strict templates from tsconfig), no source maps.
if ! node /opt/workspace/node_modules/@angular/cli/bin/ng.js build --configuration production --progress=false 2>&1; then
  echo "${M}build-failed"
  exit 2
fi
# One self-contained file for the learner's sandboxed preview frame.
if ! node /opt/pracstack/preview-bundle.mjs /tmp/app/dist/app/browser /tmp/app/dist/preview.json 2>&1; then
  echo "${M}build-failed"
  exit 2
fi
echo "${M}build-ok"
echo "${M}starting"
exec node /opt/pracstack/serve.mjs /tmp/app/dist 8080
