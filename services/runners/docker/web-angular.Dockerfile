# Angular web runner function (AWS Lambda container image) for the authoritative
# grading of frontend challenges. PREPARED, NOT DEPLOYED BY DEFAULT: the CDK
# creates this function only with `-c angularGrading=true` (see
# docs/browser-execution.md). Built from services/runners/dist/web-angular.
#
# What runs here (src/web-angular.ts): the pinned Angular compiler (the same
# files learners' browsers download from /runtime/) compiles the project in a
# worker thread; Chromium (Playwright's headless shell, pinned like the local
# probe image) runs the learner's application on loopback and the shared probe
# performs the scenarios. Learner JavaScript runs only in Chromium's renderer;
# the function has no network route out and no permissions, and the
# entrypoint removes its credentials before the runtime starts.
FROM public.ecr.aws/lambda/nodejs:22@sha256:42246b73ef598cf22bdb44e136cf21ff72f283426ba1b2da695f19293cf744d6
# util-linux, tar, findutils: what isolate.ts uses to clean up between runs.
# The rest: the shared libraries Chromium's headless shell links against.
RUN microdnf -y install util-linux tar findutils \
      nss nspr atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage \
      libXext libXfixes libXrandr mesa-libgbm pango cairo alsa-lib libxshmfence \
      dbus-libs expat glib2 \
    && microdnf clean all
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/chromium
# playwright-core next to the handler (ES modules resolve from their own folder).
COPY package.json ${LAMBDA_TASK_ROOT}/package.json
RUN cd ${LAMBDA_TASK_ROOT} \
    && npm install --omit=dev --no-audit --no-fund \
    && node node_modules/playwright-core/cli.js install chromium-headless-shell \
    && chmod -R a+rX /opt/chromium ${LAMBDA_TASK_ROOT} \
    && npm cache clean --force && rm -rf /root/.npm /tmp/*
ENV WEB_FRAMEWORK=angular
ENV PRACSTACK_ANGULAR_ENVIRONMENT=/opt/pracstack/angular/environment.json
COPY angular/ /opt/pracstack/angular/
COPY handler.mjs angular-compile-worker.mjs ${LAMBDA_TASK_ROOT}/
COPY web-entrypoint.sh /opt/pracstack/entrypoint.sh
RUN chmod 0555 /opt/pracstack/entrypoint.sh && chmod -R a+rX /opt/pracstack/angular
ENTRYPOINT ["/opt/pracstack/entrypoint.sh"]
CMD ["handler.handler"]
