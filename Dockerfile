# ─── Bun stage ────────────────────────────────────────────────────────
FROM oven/bun:1.3.9 AS bun
WORKDIR /app
COPY tests/ ./tests/

# ─── Node stage ───────────────────────────────────────────────────────
FROM node:24-slim AS node
WORKDIR /app
COPY tests/ ./tests/
RUN npm install -g tsx > /dev/null 2>&1