# الجزء_3

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `packages/config/src/env.ts`

```typescript
import { z } from 'zod';
import { config } from 'dotenv';

config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  TZ: z.string().default('Africa/Nouakchott'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_MAX: z.coerce.number().default(20),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_TOKEN_TTL: z.string().default('15m'),
  JWT_REFRESH_TOKEN_TTL: z.string().default('7d'),
  JWT_ISSUER: z.string().default('timinit-os'),
  JWT_AUDIENCE: z.string().default('timinit-client'),

  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_PREFIX: z.string().default('timinit:'),

  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  CORS_CREDENTIALS: z.string().default('true').transform(s => s === 'true'),

  ENCRYPTION_MASTER_KEY: z.string().min(32, 'ENCRYPTION_MASTER_KEY must be at least 32 characters'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(12),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),

  STORAGE_PROVIDER: z.enum(['local', 'supabase']).default('local'),
  STORAGE_MAX_FILE_SIZE: z.coerce.number().default(10485760),
  STORAGE_LOCAL_PATH: z.string().default('./uploads'),

  SMTP_FROM: z.string().email().default('noreply@timinit.mr'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),

  API_URL: z.string().url().default('http://localhost:4000'),
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  NEXT_PUBLIC_APP_NAME: z.string().default('Timinit OS'),
  NEXT_PUBLIC_DEFAULT_LOCALE: z.string().default('ar'),
  NEXT_PUBLIC_DEFAULT_CURRENCY: z.string().default('MRU'),

  SENTRY_DSN: z.string().url().optional(),
  SENTRY_ENVIRONMENT: z.string().default('development'),
})
.refine(
  (data) => {
    if (data.SMTP_HOST) {
      return !!(data.SMTP_USER && data.SMTP_PASSWORD);
    }
    return true;
  },
  { message: 'SMTP_HOST requires SMTP_USER and SMTP_PASSWORD', path: ['SMTP_HOST'] }
)
.refine(
  (data) => {
    if (data.NODE_ENV === 'production') {
      const insecureSecrets = [
        'dev-secret-change-in-production-min-32-chars-long',
        'dev-refresh-secret-change-in-production-min-32-chars',
        'dev-encryption-key-32-chars-change-me',
      ];
      const secrets = [data.JWT_SECRET, data.JWT_REFRESH_SECRET, data.ENCRYPTION_MASTER_KEY];
      return !secrets.some((secret) => insecureSecrets.includes(secret));
    }
    return true;
  },
  { message: '❌ CRITICAL: Default secrets cannot be used in production!' }
);

let env: z.infer<typeof envSchema>;

try {
  env = envSchema.parse(process.env);
```


## `packages/config/src/index.ts`

```typescript
export { default as env } from './env';
```
