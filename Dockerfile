# syntax=docker/dockerfile:1
# Images de l'application (voir docs/EXPLOITATION.md).
#   runner : le site, minimal, sans npm, utilisateur non root.
#   tools  : migrations, données de démonstration, purge, rôles (tâches ponctuelles).
ARG NODE_IMAGE=node:26.15.1-trixie-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
# Version déployée (commit git) : affichée par /api/health et utilisée par
# Next.js pour recharger les pages ouvertes après un déploiement.
ARG APP_VERSION=dev
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_DEPLOYMENT_ID=${APP_VERSION}
COPY . .
RUN npm run build

# Tâches ponctuelles : même code, sans droits d'administration.
FROM build AS tools
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
USER node

FROM ${NODE_IMAGE} AS runner
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    APP_VERSION=${APP_VERSION}
# Le serveur n'a besoin que de node : npm, npx et corepack sont retirés.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && mkdir -p /app/.next/cache && chown node:node /app/.next/cache
WORKDIR /app
COPY --from=build --chown=root:root /app/.next/standalone ./
COPY --from=build --chown=root:root /app/.next/static ./.next/static
COPY --from=build --chown=root:root /app/public ./public
# Le code appartient à root et reste en lecture seule pour l'utilisateur node.
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
