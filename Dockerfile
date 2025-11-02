# --------------------------
# 1) Builder image
# --------------------------
FROM node:20-alpine AS builder
WORKDIR /app

# Install deps
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./
RUN   if [ -f package-lock.json ]; then npm ci;   elif [ -f pnpm-lock.yaml ]; then corepack enable && pnpm i --frozen-lockfile;   elif [ -f yarn.lock ]; then yarn --frozen-lockfile;   else npm i; fi

# Copy source and build
COPY tsconfig.json vitest.config.ts ./
COPY src ./src
COPY test ./test
RUN npm run build

# --------------------------
# 2) Runtime image
# --------------------------
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Copy only production deps
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./
RUN   if [ -f package-lock.json ]; then npm ci --omit=dev;   elif [ -f pnpm-lock.yaml ]; then corepack enable && pnpm i --frozen-lockfile --prod;   elif [ -f yarn.lock ]; then yarn --frozen-lockfile --production;   else npm i --omit=dev; fi

# Copy build artifacts
COPY --from=builder /app/dist ./dist

# Default envs
ENV PORT=3000
ENV REFRESH_CRON="0 */6 * * *"
ENV CACHE_PATH="/data/prizebond-cache.json"

# data volume for persistent cache
VOLUME ["/data"]

EXPOSE 3000
CMD ["node", "dist/index.js"]
