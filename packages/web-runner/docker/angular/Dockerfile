# Web-challenge runner for Angular applications (UNTRUSTED code runs here).
# Built by `npm run web-runners:build`. Holds Node.js and the pinned Angular
# toolchain only: no secrets, no expected values, no network at run time.
#
# The learner's project is built with the Angular CLI (AOT, strict templates)
# against the preinstalled node_modules, then served as static files on
# 127.0.0.1:8080. Learner code is compiled here but never executed here: it
# runs in the trusted browser probe's Chromium (pracstack-web-browser) and in
# the learner's own sandboxed preview frame.
#
# Versions are pinned: Node.js 22.23, Angular 22.3.0, TypeScript 6.0.3, RxJS 7.8.2.
FROM node:22.23-bookworm-slim
WORKDIR /opt/workspace
COPY workspace/package.json workspace/package-lock.json ./
RUN npm ci --no-audit --no-fund \
    && npm cache clean --force \
    && rm -rf /root/.npm /tmp/*
COPY run.sh serve.mjs preview-bundle.mjs /opt/pracstack/
RUN chmod 555 /opt/pracstack/run.sh && chmod 444 /opt/pracstack/*.mjs
ENV HOME=/tmp \
    NG_CLI_ANALYTICS=false \
    NG_FORCE_TTY=false \
    NO_COLOR=1 \
    NODE_ENV=production
USER 10001:10001
ENTRYPOINT ["/opt/pracstack/run.sh"]
