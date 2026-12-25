# الجزء 1

البنية التحتية (Monorepo + Docker + البيئة)

الملفات:

/package.json

/turbo.json

/tsconfig.json

/docker-compose.yml

/.dockerignore

/Dockerfile (API)

/Dockerfile (Web)

package.json
json
Copy
Download
{
  "name": "timinit-os",
  "version": "1.0.0",
  "private": true,
  "description": "Timinit OS - Integrated Transport & Marketplace",
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev --parallel",
    "lint": "turbo run lint",
    "test": "turbo run test",
    "db:generate": "turbo run db:generate",
    "db:migrate": "turbo run db:migrate",
    "db:seed": "turbo run db:seed",
    "db:studio": "turbo run db:studio",
    "docker:up": "docker-compose -f infrastructure/docker/docker-compose.yml up -d",
    "docker:down": "docker-compose -f infrastructure/docker/docker-compose.yml down",
    "clean": "turbo run clean && rm -rf node_modules"
  },
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.4.0"
  },
  "packageManager": "pnpm@8.15.0",
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=8.0.0"
  }
}
turbo.json
json
Copy
Download
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "pipeline": {
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "!.next/cache/**", "dist/**"] },
    "dev": { "cache": false, "persistent": true },
    "lint": {},
    "test": {},
    "db:generate": { "cache": false },
    "db:migrate": { "cache": false },
    "db:seed": { "cache": false },
    "db:studio": { "cache": false },
    "clean": { "cache": false }
  }
}
tsconfig.json
json
Copy
Download
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "declaration": true,
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noImplicitThis": true,
    "alwaysStrict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": false,
    "inlineSourceMap": true,
    "inlineSources": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strictPropertyInitialization": false,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "baseUrl": ".",
    "paths": {
      "@timinit/core": ["packages/core/src"],
      "@timinit/core/*": ["packages/core/src/*"],
      "@timinit/config": ["packages/config/src"],
      "@timinit/database": ["packages/database/src"]
    }
  },
  "exclude": ["node_modules", "dist", ".next"]
}
docker-compose.yml (infrastructure/docker/)
yaml
Copy
Download
version: '3.8'
services:
  postgres:
    image: postgres:15-alpine
    container_name: timinit-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER:-timinit}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-timinit_secret}
      POSTGRES_DB: ${DB_NAME:-timinit_db}
    ports:
      - "${DB_PORT:-5432}:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-timinit} -d ${DB_NAME:-timinit_db}"]
      interval: 10s
      timeout: 5s
      retries: 5
  redis:
    image: redis:7-alpine
    container_name: timinit-redis
    restart: unless-stopped
    ports:
      - "${REDIS_PORT:-6379}:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
volumes:
  postgres_data:
  redis_data:
.dockerignore
text
Copy
Download
node_modules
npm-debug.log
Dockerfile
.dockerignore
.env
.env.*
.git
.gitignore
README.md
logs
coverage
.next
dist
*.md
apps/api/Dockerfile
dockerfile
Copy
Download
FROM node:20-alpine AS base
RUN npm install -g pnpm@8.15.0
WORKDIR /app
FROM base AS deps
COPY package.json pnpm-lock.yaml* turbo.json tsconfig.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/config/package.json ./packages/config/
COPY packages/core/package.json ./packages/core/
COPY packages/database/package.json ./packages/database/
RUN pnpm install --frozen-lockfile
FROM deps AS builder
COPY . .
RUN pnpm build
FROM node:20-alpine AS api-runner
WORKDIR /app
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
EXPOSE 3001
CMD ["node", "dist/main.js"]
apps/web/Dockerfile
dockerfile
Copy
Download
FROM node:20-alpine AS base
RUN npm install -g pnpm@8.15.0
WORKDIR /app
FROM base AS deps
COPY package.json pnpm-lock.yaml* turbo.json tsconfig.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/config/package.json ./packages/config/
COPY packages/core/package.json ./packages/core/
COPY packages/database/package.json ./packages/database/
RUN pnpm install --frozen-lockfile
FROM deps AS builder
COPY . .
RUN pnpm build
FROM node:20-alpine AS web-runner
WORKDIR /app
COPY --from=builder /app/apps/web/.next ./.next
COPY --from=builder /app/apps/web/package.json ./
COPY --from=builder /app/apps/web/public ./public
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3000
CMD ["npx", "next", "start"]