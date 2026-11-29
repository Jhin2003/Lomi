FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

# Copy lockfile, workspace config, root and ALL workspace package.json files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile

# Copy Web source
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @lomi/web build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["pnpm", "--filter", "@lomi/web", "start"]
