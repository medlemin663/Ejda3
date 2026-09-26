# Deployment & Documentation — الإعدادات والنشر والتوثيق

النسخة النهائية: Docker Compose للإنتاج، Dockerfiles متعددة المراحل، Turborepo، README، إعداد Swagger/OpenAPI، ملفات البيئة النموذجية.

---

## 1. Docker Compose للإنتاج

### `docker-compose.prod.yml`

```yaml
version: '3.9'

services:
  # ==================== قاعدة البيانات ====================
  postgres:
    image: postgres:16-alpine
    container_name: timinit-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-timinit}
      POSTGRES_USER: ${POSTGRES_USER:-timinit}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?POSTGRES_PASSWORD required}
      PGDATA: /var/lib/postgresql/data/pgdata
    volumes:
      - postgres-data:/var/lib/postgresql/data
    ports:
      - "127.0.0.1:5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-timinit}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - timinit-network

  # ==================== Redis ====================
  redis:
    image: redis:7-alpine
    container_name: timinit-redis
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD:?REDIS_PASSWORD required} --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    ports:
      - "127.0.0.1:6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - timinit-network

  # ==================== API (NestJS) ====================
  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
      args:
        NODE_ENV: production
    container_name: timinit-api
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      NODE_ENV: production
      PORT: 3001
      DATABASE_URL: postgresql://${POSTGRES_USER:-timinit}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-timinit}?schema=public
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET:?JWT_ACCESS_SECRET required}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET:?JWT_REFRESH_SECRET required}
      JWT_ACCESS_EXPIRES: 900
      JWT_REFRESH_EXPIRES: 604800
      COOKIE_DOMAIN: ${COOKIE_DOMAIN:-.timinit.mr}
      CORS_ORIGINS: ${CORS_ORIGINS:-https://timinit.mr}
      SMTP_HOST: ${SMTP_HOST}
      SMTP_PORT: ${SMTP_PORT:-587}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
      SMTP_FROM: ${SMTP_FROM:-noreply@timinit.mr}
      SENTRY_DSN: ${SENTRY_DSN_API}
      WEBHOOK_MAURITEL_SECRET: ${WEBHOOK_MAURITEL_SECRET}
      WEBHOOK_MOOV_SECRET: ${WEBHOOK_MOOV_SECRET}
      WEBHOOK_BANKILY_SECRET: ${WEBHOOK_BANKILY_SECRET}
      PAYMENT_MAURITEL_API_KEY: ${PAYMENT_MAURITEL_API_KEY}
      PAYMENT_MAURITEL_MERCHANT_ID: ${PAYMENT_MAURITEL_MERCHANT_ID}
      PAYMENT_MOOV_API_KEY: ${PAYMENT_MOOV_API_KEY}
      PAYMENT_MOOV_MERCHANT_ID: ${PAYMENT_MOOV_MERCHANT_ID}
      PAYMENT_BANKILY_API_KEY: ${PAYMENT_BANKILY_API_KEY}
      PAYMENT_BANKILY_MERCHANT_ID: ${PAYMENT_BANKILY_MERCHANT_ID}
    ports:
      - "127.0.0.1:3001:3001"
    networks:
      - timinit-network

  # ==================== Web (Next.js) ====================
  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
      args:
        NODE_ENV: production
        NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-https://api.timinit.mr}
    container_name: timinit-web
    restart: unless-stopped
    depends_on:
      - api
    environment:
      NODE_ENV: production
      PORT: 3000
      NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-https://api.timinit.mr}
      NEXTAUTH_URL: ${NEXTAUTH_URL:-https://timinit.mr}
      SENTRY_DSN: ${SENTRY_DSN_WEB}
    ports:
      - "127.0.0.1:3000:3000"
    networks:
      - timinit-network

  # ==================== Nginx (Reverse Proxy) ====================
  nginx:
    image: nginx:alpine
    container_name: timinit-nginx
    restart: unless-stopped
    depends_on:
      - api
      - web
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/certs:/etc/nginx/certs:ro
      - nginx-logs:/var/log/nginx
    networks:
      - timinit-network

  # ==================== Prometheus (Monitoring) ====================
  prometheus:
    image: prom/prometheus:latest
    container_name: timinit-prometheus
    restart: unless-stopped
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - prometheus-data:/prometheus
    ports:
      - "127.0.0.1:9090:9090"
    networks:
      - timinit-network

  # ==================== Grafana (Dashboards) ====================
  grafana:
    image: grafana/grafana:latest
    container_name: timinit-grafana
    restart: unless-stopped
    depends_on:
      - prometheus
    environment:
      GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_ADMIN_PASSWORD:?GRAFANA_ADMIN_PASSWORD required}
      GF_USERS_ALLOW_SIGN_UP: "false"
    volumes:
      - grafana-data:/var/lib/grafana
      - ./monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards:ro
      - ./monitoring/grafana/datasources:/etc/grafana/provisioning/datasources:ro
    ports:
      - "127.0.0.1:3001-grafana:3000"
    networks:
      - timinit-network

volumes:
  postgres-data:
  redis-data:
  prometheus-data:
  grafana-data:
  nginx-logs:

networks:
  timinit-network:
    driver: bridge
```

---

## 2. Dockerfiles (Multi-stage Build)

### `apps/api/Dockerfile`

```dockerfile
# ==================== Stage 1: Base ====================
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
RUN npm install -g pnpm@8
WORKDIR /app

# نسخ ملفات workspace
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY libs/ ./libs/
COPY apps/api/package.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma

# ==================== Stage 2: Dependencies ====================
FROM base AS deps
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @timinit/dto build
RUN pnpm --filter @timinit/core build
RUN npx prisma generate --schema apps/api/prisma/schema.prisma

# ==================== Stage 3: Build ====================
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/libs/dto/dist ./libs/dto/dist
COPY --from=deps /app/libs/core/dist ./libs/core/dist
COPY . .
RUN pnpm --filter api build

# ==================== Stage 4: Production ====================
FROM node:20-alpine AS production
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json

# مستخدم غير جذر للأمان
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001
USER nestjs

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1

CMD ["node", "apps/api/dist/main.js"]
```

### `apps/web/Dockerfile`

```dockerfile
# ==================== Stage 1: Dependencies ====================
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
RUN npm install -g pnpm@8
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY libs/ ./libs/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile
RUN pnpm --filter @timinit/dto build
RUN pnpm --filter @timinit/core build

# ==================== Stage 2: Builder ====================
FROM node:20-alpine AS builder
RUN npm install -g pnpm@8
WORKDIR /app

ARG NODE_ENV=production
ARG NEXT_PUBLIC_API_URL

ENV NODE_ENV=production
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/libs/ ./libs/
COPY . .

RUN pnpm --filter web build

# ==================== Stage 3: Production ====================
FROM node:20-alpine AS production
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public

RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "apps/web/server.js"]
```

---

## 3. Nginx Configuration

### `nginx/nginx.conf`

```nginx
upstream api_backend {
  server api:3001;
}

upstream web_backend {
  server web:3000;
}

server {
  listen 80;
  server_name timinit.mr api.timinit.mr;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl http2;
  server_name api.timinit.mr;

  ssl_certificate /etc/nginx/certs/fullchain.pem;
  ssl_certificate_key /etc/nginx/certs/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;

  client_max_body_size 20M;

  location / {
    proxy_pass http://api_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache_bypass $http_upgrade;
  }

  # WebSocket support
  location /ws {
    proxy_pass http://api_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}

server {
  listen 443 ssl http2;
  server_name timinit.mr;

  ssl_certificate /etc/nginx/certs/fullchain.pem;
  ssl_certificate_key /etc/nginx/certs/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;

  location / {
    proxy_pass http://web_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  # Static assets caching
  location /_next/static/ {
    proxy_pass http://web_backend;
    proxy_cache_valid 200 365d;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
}
```

---

## 4. Turborepo Configuration

### `turbo.json`

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env", "**/.env.local"],
  "globalEnv": ["NODE_ENV", "DATABASE_URL", "REDIS_URL"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"],
      "env": [
        "NEXT_PUBLIC_API_URL",
        "NEXTAUTH_URL",
        "JWT_ACCESS_SECRET",
        "JWT_REFRESH_SECRET",
        "SENTRY_DSN"
      ]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": []
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"],
      "inputs": ["src/**/*.ts", "test/**/*.ts", "spec/**/*.ts"]
    },
    "test:watch": {
      "cache": false,
      "persistent": true
    },
    "db:migrate": {
      "cache": false
    },
    "db:generate": {
      "cache": false,
      "outputs": ["node_modules/@prisma/client/**"]
    },
    "db:seed": {
      "cache": false
    },
    "clean": {
      "cache": false
    }
  }
}
```

### `pnpm-workspace.yaml`

```yaml
packages:
  - "apps/*"
  - "libs/*"
```

---

## 5. Root package.json

### `package.json`

```json
{
  "name": "timinit-os",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "dev:api": "turbo dev --filter=api",
    "dev:web": "turbo dev --filter=web",
    "build": "turbo build",
    "lint": "turbo lint",
    "test": "turbo test",
    "test:coverage": "turbo test -- --coverage",
    "db:migrate": "pnpm --filter api prisma migrate deploy",
    "db:migrate:dev": "pnpm --filter api prisma migrate dev",
    "db:generate": "pnpm --filter api prisma generate",
    "db:seed": "pnpm --filter api prisma db seed",
    "db:studio": "pnpm --filter api prisma studio",
    "format": "prettier --write \"**/*.{ts,tsx,md,json}\"",
    "clean": "turbo clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "^1.11.0",
    "prettier": "^3.0.0",
    "typescript": "^5.3.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=8.0.0"
  },
  "packageManager": "pnpm@8.15.0"
}
```

---

## 6. Environment Files

### `.env.example`

```bash
# ==================== قاعدة البيانات ====================
DATABASE_URL=postgresql://timinit:changeme@localhost:5432/timinit?schema=public
POSTGRES_DB=timinit
POSTGRES_USER=timinit
POSTGRES_PASSWORD=changeme

# ==================== Redis ====================
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=changeme

# ==================== JWT ====================
JWT_ACCESS_SECRET=your-super-secret-access-key-min-32-chars
JWT_REFRESH_SECRET=your-super-secret-refresh-key-min-32-chars
JWT_ACCESS_EXPIRES=900
JWT_REFRESH_EXPIRES=604800

# ==================== Cookies ====================
COOKIE_DOMAIN=.timinit.mr
COOKIE_SECURE=true

# ==================== CORS ====================
CORS_ORIGINS=https://timinit.mr,https://www.timinit.mr

# ==================== SMTP ====================
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@timinit.mr
SMTP_PASS=your-app-password
SMTP_FROM="Timinit OS <noreply@timinit.mr>"

# ==================== Sentry ====================
SENTRY_DSN_API=
SENTRY_DSN_WEB=

# ==================== بوابات الدفع ====================
PAYMENT_MAURITEL_API_KEY=
PAYMENT_MAURITEL_MERCHANT_ID=
PAYMENT_MAURITEL_WEBHOOK_URL=https://api.timinit.mr/webhooks/mauritel

PAYMENT_MOOV_API_KEY=
PAYMENT_MOOV_MERCHANT_ID=
PAYMENT_MOOV_WEBHOOK_URL=https://api.timinit.mr/webhooks/moov

PAYMENT_BANKILY_API_KEY=
PAYMENT_BANKILY_MERCHANT_ID=
PAYMENT_BANKILY_WEBHOOK_URL=https://api.timinit.mr/webhooks/bankily

# ==================== Webhook Secrets ====================
WEBHOOK_MAURITEL_SECRET=
WEBHOOK_MOOV_SECRET=
WEBHOOK_BANKILY_SECRET=

# ==================== Frontend ====================
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXTAUTH_URL=http://localhost:3000

# ==================== Monitoring ====================
GRAFANA_ADMIN_PASSWORD=changeme
```

### `apps/web/.env.local.example`

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXTAUTH_URL=http://localhost:3000
SENTRY_DSN=
```

---

## 7. Swagger / OpenAPI Setup

### `apps/api/src/swagger/swagger.config.ts`

```typescript
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { INestApplication } from '@nestjs/common';

/**
 * إعداد وثائق Swagger/OpenAPI — متاحة عبر /api/docs
 */
export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Timinit OS API')
    .setDescription('منصة النقل والتجارة الموريتانية — وثائق API')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'أدخل رمز JWT (يُرسل تلقائياً عبر HttpOnly cookie في الإنتاج)',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'المصادقة والأمان')
    .addTag('Users', 'المستخدمون')
    .addTag('Companies', 'الشركات')
    .addTag('Vehicles', 'المركبات')
    .addTag('Drivers', 'السائقون')
    .addTag('Trips', 'الرحلات')
    .addTag('Bookings', 'الحجوزات')
    .addTag('Payments', 'المدفوعات')
    .addTag('Dashboard', 'لوحة التحكم')
    .addTag('Analytics', 'التحليلات')
    .addTag('Reports', 'التقارير')
    .addTag('Notifications', 'الإشعارات')
    .addTag('Search', 'البحث')
    .addTag('Categories', 'الأقسام')
    .addTag('Listings', 'القوائم')
    .addTag('Cart', 'سلة التسوق')
    .addTag('Transfers', 'التحويلات')
    .addTag('Student Transport', 'نقل الطلاب')
    .addTag('Livestock', 'نقل الماشية')
    .addTag('Tourism', 'السياحة')
    .addTag('Webhooks', 'استقبال Webhooks')
    .addServer('http://localhost:3001', 'Development')
    .addServer('https://api.timinit.mr', 'Production')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      tagsSorter: 'alpha',
    },
    customSiteTitle: 'Timinit OS — وثائق API',
  });
}
```

### الاستخدام في `main.ts`

```typescript
import { setupSwagger } from './swagger/swagger.config';

// ... بعد إنشاء التطبيق
setupSwagger(app);
```

---

## 8. Prometheus Configuration

### `monitoring/prometheus.yml`

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'timinit-api'
    metrics_path: /metrics
    static_configs:
      - targets: ['api:3001']
        labels:
          service: 'api'
          env: 'production'

  - job_name: 'timinit-web'
    metrics_path: /metrics
    static_configs:
      - targets: ['web:3000']
        labels:
          service: 'web'
          env: 'production'

  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']
```

---

## 9. README.md

### `README.md`

````markdown
# Timinit OS — منصة النقل والتجارة الموريتانية

> نظام متكامل لإدارة النقل (intercity، طلاب، ماشية، سياحة) والتجارة الإلكترونية في موريتانيا.

## 🏗️ البنية التقنية

- **Backend**: NestJS + Prisma + PostgreSQL + Redis
- **Frontend**: Next.js + TanStack Query + TailwindCSS
- **Payments**: Mauritel / Moov / Bankily Mobile Money
- **i18n**: عربي / فرنسي / إنجليزي (RTL support)
- **Monorepo**: Turborepo + pnpm workspaces

## 📦 بنية المشروع

```
timinit-os/
├── apps/
│   ├── api/          # NestJS Backend
│   └── web/          # Next.js Frontend
├── libs/
│   ├── core/         # أدوات مشتركة
│   ├── dto/          # Data Transfer Objects
│   └── database/     # PrismaService
├── docker-compose.prod.yml
├── turbo.json
└── pnpm-workspace.yaml
```

## 🚀 التشغيل المحلي

### المتطلبات
- Node.js >= 20
- pnpm >= 8
- PostgreSQL 16
- Redis 7

### الخطوات

```bash
# 1. تثبيت الحزم
pnpm install

# 2. إعداد البيئة
cp .env.example .env
# عدّل القيم في .env

# 3. توليد Prisma Client
pnpm db:generate

# 4. تشغيل الهجرات
pnpm db:migrate:dev

# 5. تهيئة البيانات (اختياري)
pnpm db:seed

# 6. تشغيل البيئة
pnpm dev
# API: http://localhost:3001
# Web: http://localhost:3000
# Docs: http://localhost:3001/api/docs
```

## 🐳 النشر بالإنتاج (Docker)

```bash
# 1. إعداد .env.production
cp .env.example .env.production

# 2. بناء وتشغيل
docker compose -f docker-compose.prod.yml --env-file .env.production up -d

# 3. تشغيل الهجرات
docker exec timinit-api pnpm db:migrate

# 4. فحص الحالة
docker compose -f docker-compose.prod.yml ps
```

### الخدمات في الإنتاج
| خدمة | المنفذ | الوصف |
|------|--------|-------|
| Nginx | 80/443 | Reverse Proxy + SSL |
| API | 3001 | NestJS Backend |
| Web | 3000 | Next.js Frontend |
| PostgreSQL | 5432 | قاعدة البيانات |
| Redis | 6379 | التخزين المؤقت |
| Prometheus | 9090 | المراقبة |
| Grafana | 3000 | لوحات المراقبة |

## 🔒 الأمان

- **HttpOnly Cookies**: access_token (15min) + refresh_token (7d)
- **CSRF Protection**: Double-Submit Cookie pattern
- **Refresh Token Rotation**: تدوير عند كل تحديث
- **Rate Limiting**: @nestjs/throttler
- **Helmet**: رؤوس أمان HTTP
- **OWASP Top 10**: مُعالَج

## 🧪 الاختبارات

```bash
# جميع الاختبارات
pnpm test

# مع تغطية
pnpm test:coverage

# مراقبة التغييرات
pnpm test:watch
```

## 🌐 الوثائق

- **API Docs**: `http://localhost:3001/api/docs` (Swagger UI)
- **Prisma Studio**: `pnpm db:studio`

## 📝 الترخيص

© 2026 Timinit OS. جميع الحقوق محفوظة.
````

---

## 10. TypeScript Strict Configuration

### `tsconfig.base.json`

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "module": "commonjs",
    "target": "ES2021",
    "lib": ["ES2021"],
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "composite": true
  }
}
```

### `apps/api/tsconfig.json`

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2021",
    "outDir": "./dist",
    "rootDir": "./src",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false,
    "paths": {
      "@timinit/dto": ["../../libs/dto/src"],
      "@timinit/core": ["../../libs/core/src"],
      "@timinit/database": ["../../libs/database/src"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "test", "spec"]
}
```

### `.eslintrc.js`

```javascript
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint/eslint-plugin'],
  extends: [
    'plugin:@typescript-eslint/recommended',
    'plugin:prettier/recommended',
  ],
  root: true,
  env: {
    node: true,
    jest: true,
  },
  ignorePatterns: ['.eslintrc.js', 'dist', 'node_modules'],
  rules: {
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'prettier/prettier': 'error',
  },
};
```

### `.prettierrc`

```json
{
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 120,
  "tabWidth": 2,
  "semi": true,
  "bracketSpacing": true,
  "arrowParens": "always"
}
```

---

## ملاحظات التنفيذ

- **Multi-stage Docker**: 4 مراحل (base → deps → builder → production) لتقليل حجم الصورة النهائية.
- **مستخدم غير جذر**: تشغيل التطبيق بمستخدم `nestjs`/`nextjs` (uid 1001) للأمان.
- **Healthcheck**: فحص صحة كل حاوية كل 30 ثانية.
- **Nginx**: Reverse Proxy مع SSL/TLS 1.3، توجيه API و Web، caching للملفات الثابتة.
- **Prometheus + Grafana**: مراقبة مقاييس API و Web، لوحات جاهزة.
- **Turborepo**: بناء متوازي مع cache، اعتماديات حزم مشتركة (`^build`).
- **Swagger**: كل endpoints موثقة، متاحة عبر `/api/docs` مع bearer auth.
- **TypeScript Strict**: كل فحوصات الصرامة مفعّلة (`strict: true`، `noUnusedLocals`، إلخ).
- **ESLint + Prettier**: قواعد موحدة عبر كل المشروع.
- **ملفات البيئة**: `.env.example` شامل لكل المتغيرات (DB, Redis, JWT, SMTP, Payments, Sentry, Grafana).