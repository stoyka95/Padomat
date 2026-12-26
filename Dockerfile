FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY packages ./packages
COPY data ./data

RUN npm ci && npm run build

FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PADOMAT_HOST=0.0.0.0
ENV PADOMAT_PORT=8787
ENV AUTH_MODE=static-key
ENV PADOMAT_DB_PATH=/data/padomat.sqlite

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/data ./data

RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://127.0.0.1:8787/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "packages/cli/dist/index.js", "serve"]
