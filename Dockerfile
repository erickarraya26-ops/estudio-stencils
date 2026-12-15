# syntax=docker/dockerfile:1
# ---- construcción: convierte el código para que funcione en navegadores antiguos ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY public ./public
RUN npm run build

# ---- imagen final ----
FROM node:22-alpine
# parches de seguridad del sistema y quitar npm/corepack (no se usan en producción)
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && mkdir -p /data && chown node:node /data && chmod 700 /data
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
WORKDIR /app
COPY server ./server
COPY --from=build /app/public ./public
USER node
EXPOSE 8080
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/server.js"]
