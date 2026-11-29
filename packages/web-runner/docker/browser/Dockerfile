# Browser probe for frontend web challenges (TRUSTED image). Built by
# `npm run web-runners:build`. Joins the application container's network
# namespace (`--network container:<app>`, loopback only), opens the learner's
# built application in Chromium (headless shell), performs the scenario's
# actions and reports what the page showed and which API requests it made.
# It never receives expected values: the API grades the observations.
#
# The mock API answers in the driver (Playwright request interception), so
# page code cannot reach or change its records; every other origin is blocked.
# Learner JavaScript runs only inside Chromium's renderer.
FROM node:22.17-bookworm-slim
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /probe
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund \
    && node node_modules/playwright-core/cli.js install --with-deps chromium-headless-shell \
    && chmod -R a+rX /ms-playwright \
    && npm cache clean --force \
    && rm -rf /var/lib/apt/lists/* /root/.npm /tmp/*
COPY browser-probe.mjs browser-probe-lib.mjs mock-api.mjs ./
ENV HOME=/tmp
USER 10001:10001
ENTRYPOINT ["node", "/probe/browser-probe.mjs"]
