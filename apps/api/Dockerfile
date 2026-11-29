FROM node:22-alpine AS base
RUN apk add --no-cache openssl
RUN corepack enable
WORKDIR /app

# Copy lockfile, workspace config, root and ALL workspace package.json files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile

# Copy API source and Prisma schema/migrations
COPY apps/api ./apps/api

# Generate Prisma Client and build NestJS app
RUN pnpm --filter @lomi/api prisma:generate
RUN pnpm --filter @lomi/api build

ENV NODE_ENV=production
EXPOSE 4000

CMD ["sh", "-c", "pnpm --filter @lomi/api prisma:migrate && node apps/api/dist/main"]
