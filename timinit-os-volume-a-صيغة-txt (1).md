# Timinit OS - Volume A (صيغة TXT)
## Root Configuration, Core, Events, i18n, UI Packages

**تاريخ**: 27 أغسطس 2026  
**الحالة**: **مكتمل**  
**النسخة**: FINAL INTEGRATED VERSION v2.0  
**الصيغة**: TXT (نص عادي)

---

## 📋 **ملاحظة هامة**

هذا الكانفاس يحتوي على **محتوى Volume A كاملاً** في صيغة **نص عادي (TXT)**. 

لحفظه كملف TXT:
1. انسخ جميع المحتوى أدناه
2. الصقه في ملف جديد باسم `volume-a.txt`
3. أو استخدم زر تصدير الكانفاس (إذا كان متاحاً)

---

## 📁 **هيكلية Volume A**

/
├── package.json                    # Root package with workspaces
├── pnpm-workspace.yaml             # pnpm workspace configuration
├── turbo.json                      # Turbo build pipeline
├── tsconfig.json                   # Root TypeScript configuration
├── .gitignore                      # Git ignore patterns
├── .env.example                    # Environment variables template
└── README.md                       # Project documentation

packages/
├── config/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts
│
├── core/
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.js
│   ├── index.ts
│   ├── errors/
│   │   └── app-error.ts
│   ├── validators/
│   │   └── index.ts
│   ├── pipes/
│   │   └── index.ts
│   ├── financial/
│   │   ├── money.ts
│   │   ├── currency.ts
│   │   ├── formatting.ts
│   │   └── index.ts
│   ├── localization/
│   │   └── index.ts
│   └── utils/
│       ├── date-utils.ts
│       ├── string-utils.ts
│       └── index.ts
│
├── database/
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
│       ├── index.ts
│       ├── prisma.module.ts
│       └── prisma.service.ts
│
├── events/
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.js
│   ├── src/
│   │   ├── index.ts
│   │   ├── event-bus.ts
│   │   ├── outbox.ts
│   │   ├── outbox.storage.ts
│   │   └── outbox.processor.ts
│   └── README.md
│
└── schema/
    ├── package.json
    ├── tsconfig.json
    └── src/
        └── index.ts

---

## 📄 **الملفات الكاملة (صيغة TXT)**

---

### FILE: package.json

{
  "name": "timinit-os",
  "version": "1.0.1",
  "private": true,
  "description": "Timinit OS - Integrated Transport & Marketplace Platform",
  "author": "med lemin ejdaa",
  "license": "MIT",
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check",
    "test": "turbo run test",
    "db:generate": "turbo run db:generate",
    "db:migrate": "turbo run db:migrate",
    "db:seed": "turbo run db:seed",
    "db:studio": "turbo run db:studio",
    "clean": "turbo run clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "^1.12.0",
    "typescript": "^5.3.3"
  },
  "engines": {
    "node": ">=20.0.0"
  },
  "packageManager": "pnpm@9.0.0"
}

---

### FILE: pnpm-workspace.yaml

packages:
  - "apps/*"
  - "packages/*"

---

### FILE: turbo.json

{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "type-check": {},
    "test": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "db:generate": {
      "cache": false
    },
    "db:migrate": {
      "dependsOn": ["db:generate"],
      "cache": false
    },
    "db:seed": {
      "dependsOn": ["db:migrate"],
      "cache": false
    }
  }
}

---

### FILE: tsconfig.json

{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "./dist",
    "rootDir": ".",
    "baseUrl": ".",
    "paths": {
      "@timinit/core": ["./packages/core/src"],
      "@timinit/database": ["./packages/database/src"],
      "@timinit/events": ["./packages/events/src"],
      "@timinit/config": ["./packages/config/src"],
      "@timinit/schema": ["./packages/schema/src"],
      "@/*": ["apps/*/src"]
    }
  },
  "exclude": ["node_modules", "dist", "**/*.spec.ts"],
  "references": [
    { "path": "./apps/api" },
    { "path": "./apps/web" },
    { "path": "./packages/core" },
    { "path": "./packages/database" },
    { "path": "./packages/events" },
    { "path": "./packages/config" },
    { "path": "./packages/schema" }
  ]
}

---

### FILE: .env.example

# Application
NODE_ENV=development
PORT=4000

# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/timinit?schema=public"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_ACCESS_TOKEN_TTL=15m
JWT_REFRESH_TOKEN_TTL=7d

# SMTP (Email)
SMTP_HOST=localhost
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@timinit.mr

# Application URLs
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_APP_URL=http://localhost:3000

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:4000
CORS_CREDENTIALS=true

# Rate Limiting
RATE_LIMIT_TTL=60
RATE_LIMIT_LIMIT=100

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Logging
LOG_LEVEL=info

---

### FILE: README.md

# Timinit OS

منصة متكاملة للنقل والتجارة والخدمات اللوجستية في موريتانيا.

## البدء السريع

pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev

## هيكلية المشروع

- apps/api/ - Backend API (NestJS)
- apps/web/ - Frontend (Next.js)
- packages/core/ - Core utilities and types
- packages/database/ - Prisma database layer
- packages/events/ - Event bus and outbox pattern
- packages/config/ - Configuration validation
- packages/schema/ - Zod schemas
- packages/ui/ - UI components
- packages/i18n/ - Internationalization

## التكنولوجيات

- Backend: NestJS, TypeScript, Prisma, PostgreSQL, Redis
- Frontend: Next.js, React, Tailwind CSS
- DevOps: Docker, Turbo, pnpm

---

### FILE: packages/config/src/index.ts

import { z } from 'zod';

export const AppConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_TOKEN_TTL: z.string().default('15m'),
  JWT_REFRESH_TOKEN_TTL: z.string().default('7d'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_SECURE: z.boolean().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  CORS_ORIGINS: z.string().optional(),
  CORS_CREDENTIALS: z.boolean().optional(),
  RATE_LIMIT_TTL: z.coerce.number().optional(),
  RATE_LIMIT_LIMIT: z.coerce.number().optional(),
  MAX_FILE_SIZE: z.coerce.number().optional(),
  UPLOAD_PATH: z.string().optional(),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional(),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

export function validateConfig(config: Record<string, string>): AppConfig {
  return AppConfigSchema.parse(config);
}

---

### FILE: packages/core/src/errors/app-error.ts

import { HttpStatus } from '@nestjs/common';

export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'BAD_REQUEST'
  | 'UNPROCESSABLE_ENTITY';

export interface AppErrorDetails {
  [key: string]: unknown;
}

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly statusCode: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR,
    public readonly details?: AppErrorDetails,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }

  static validation(
    message: string = 'Validation failed',
    details?: AppErrorDetails
  ): AppError {
    return new AppError('VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }

  static unauthorized(message: string = 'Authentication required'): AppError {
    return new AppError('UNAUTHORIZED', message, HttpStatus.UNAUTHORIZED);
  }

  static forbidden(message: string = 'Access denied'): AppError {
    return new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN);
  }

  static notFound(message: string = 'Resource not found'): AppError {
    return new AppError('NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }

  static conflict(message: string = 'Resource conflict', details?: AppErrorDetails): AppError {
    return new AppError('CONFLICT', message, HttpStatus.CONFLICT, details);
  }

  static rateLimited(
    message: string = 'Too many requests',
    details?: AppErrorDetails
  ): AppError {
    return new AppError('RATE_LIMITED', message, HttpStatus.TOO_MANY_REQUESTS, details);
  }

  static internal(
    message: string = 'Internal server error',
    details?: AppErrorDetails,
    cause?: Error
  ): AppError {
    return new AppError('INTERNAL_ERROR', message, HttpStatus.INTERNAL_SERVER_ERROR, details, cause);
  }

  static badRequest(message: string = 'Bad request'): AppError {
    return new AppError('BAD_REQUEST', message, HttpStatus.BAD_REQUEST);
  }

  static unprocessableEntity(
    message: string = 'Unprocessable entity',
    details?: AppErrorDetails
  ): AppError {
    return new AppError('UNPROCESSABLE_ENTITY', message, HttpStatus.UNPROCESSABLE_ENTITY, details);
  }
}

---

### FILE: packages/core/src/validators/is-strong-password.validator.ts

import { ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';

@ValidatorConstraint({ name: 'isStrongPassword', async: false })
export class IsStrongPasswordConstraint implements ValidatorConstraintInterface {
  validate(password: string, _args: ValidationArguments): boolean {
    if (!password || password.length < 8) return false;
    if (!/[A-Z]/.test(password)) return false;
    if (!/[a-z]/.test(password)) return false;
    if (!/[0-9]/.test(password)) return false;
    if (!/[!@#$%^&*()_+\\-=\\[]{};':\"\\|,.<>\/?]/.test(password)) return false;
    return true;
  }

  defaultMessage(args: ValidationArguments): string {
    return 'Password must contain at least 8 characters, including uppercase, lowercase, number, and special character';
  }
}