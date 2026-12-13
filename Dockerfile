# syntax=docker/dockerfile:1

FROM oven/bun:1.3.10-slim AS deps
WORKDIR /app

# Copy lockfile and workspace manifests first so dependency installation is cached cleanly.
COPY package.json bun.lock ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/asistente/package.json ./packages/asistente/
COPY packages/catalogo/package.json ./packages/catalogo/
COPY packages/domain/package.json ./packages/domain/
COPY packages/infra/package.json ./packages/infra/
COPY packages/juez/package.json ./packages/juez/
COPY packages/simulador/package.json ./packages/simulador/
COPY packages/ui/package.json ./packages/ui/
COPY packages/utils/package.json ./packages/utils/
COPY packages/whatsapp/package.json ./packages/whatsapp/

RUN bun install --frozen-lockfile --production \
  && rm -rf apps/web packages/ui packages/infra

FROM oven/bun:1.3.10-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

# Preserves Bun's isolated workspace symlinks without failing on workspaces with zero prod deps.
COPY --from=deps /app ./

COPY tsconfig.json ./
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/src ./apps/api/src
COPY packages/asistente/tsconfig.json ./packages/asistente/
COPY packages/asistente/src ./packages/asistente/src
COPY packages/catalogo/tsconfig.json ./packages/catalogo/
COPY packages/catalogo/src ./packages/catalogo/src
COPY packages/catalogo/scripts ./packages/catalogo/scripts
COPY packages/catalogo/semilla ./packages/catalogo/semilla
COPY packages/domain/tsconfig.json ./packages/domain/
COPY packages/domain/src ./packages/domain/src
COPY packages/juez/tsconfig.json ./packages/juez/
COPY packages/juez/src ./packages/juez/src
COPY packages/simulador/tsconfig.json ./packages/simulador/
COPY packages/simulador/src ./packages/simulador/src
COPY packages/utils/tsconfig.json ./packages/utils/
COPY packages/utils/src ./packages/utils/src
COPY packages/whatsapp/tsconfig.json ./packages/whatsapp/
COPY packages/whatsapp/src ./packages/whatsapp/src

USER bun
EXPOSE 3001

# Exec form ensures Bun runs as PID 1 and receives SIGTERM directly from Azure Container Apps.
CMD ["bun", "run", "apps/api/src/produccion.ts"]
