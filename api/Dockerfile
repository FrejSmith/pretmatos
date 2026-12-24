# Image de l'API PrêtMatos.
# Base : version majeure de Node figée (22), variante alpine (légère).
FROM node:26-alpine

# Correctifs de sécurité du système de l'image (scan Trivy)
RUN apk upgrade --no-cache

WORKDIR /app

# Les dépendances d'abord : cette couche reste en cache tant que package*.json ne change pas.
COPY package.json package-lock.json ./
# npm ci : installation exacte du lockfile ; --omit=dev : sans les outils de test ;
# puis on retire npm, yarn et corepack, inutiles pour exécuter l'API (moins de surface d'attaque).
RUN npm ci --omit=dev --ignore-scripts \
 && npm cache clean --force \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
           /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*

# Le code seulement ensuite : une modification du code ne refait pas l'installation.
COPY src ./src

# La version est gravée dans l'image : /api/health la renvoie.
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    PORT=3000

# L'API ne tourne pas en root. Aucun secret n'est gravé dans l'image :
# DB_* arrivent à l'exécution (docker compose, environnement GitHub).
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

# Forme exec : node est le processus 1 et reçoit SIGTERM (arrêt propre).
CMD ["node", "src/server.js"]
