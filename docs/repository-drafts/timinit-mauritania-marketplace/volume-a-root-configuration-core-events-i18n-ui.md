# Timinit OS - Volume A (CORRECTED)
## Root Configuration, Core, Events, i18n, UI Packages

**Version**: 1.0.1 | **Status**: CORRECTED STATIC VERSION — RUNTIME VERIFICATION REQUIRED | **Files**: 20+ | **Date**: August 20, 2026

---

## CONSTRAINTS MET

Static corrections applied | No duplicate Volume files in this package | Runtime verification required

---

## FILES

### Root Config (7 files)

package.json | pnpm-workspace.yaml | turbo.json | tsconfig.json | .gitignore | .env.example | README.md

### Core Package (10 files)

package.json | tsconfig.json | jest.config.js | index.ts | errors/ | validators/ | pipes/ | financial/ | localization/ | utils/ | README.md

### Events Package (5 files)

package.json | tsconfig.json | jest.config.js | event-bus.ts | outbox.ts

---

## KEY FILES CONTENT

### `/package.json`
```json
{
  "name": "timinit-os",
  "version": "1.0.1",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check"
  }
}
```

### `/tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@timinit/core": ["./packages/core/src"],
      "@timinit/events": ["./packages/events/src"]
    }
  }
}
```

### `/packages/core/src/errors/app-error.ts`
```typescript
export type AppErrorCode = "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(public readonly code: AppErrorCode, message: string, public readonly statusCode = 500, public readonly details?: unknown) {
    super(message);
    this.name = "AppError";
  }
  static validation(message = "Validation failed", details?: unknown) { return new AppError("VALIDATION_ERROR", message, 400, details); }
  static unauthorized(message = "Authentication required") { return new AppError("UNAUTHORIZED", message, 401); }
  static forbidden(message = "Access denied") { return new AppError("FORBIDDEN", message, 403); }
  static notFound(message = "Resource not found") { return new AppError("NOT_FOUND", message, 404); }
  static conflict(message = "Resource conflict", details?: unknown) { return new AppError("CONFLICT", message, 409, details); }
  static rateLimited(message = "Too many requests", details?: unknown) { return new AppError("RATE_LIMITED", message, 429, details); }
  static internal(message = "Internal server error", details?: unknown) { return new AppError("INTERNAL_ERROR", message, 500, details); }
}
```

### `/packages/core/src/financial/money.ts`
```typescript
export interface Money { amountMinor: number; currency: string; }
export function createMoneyFromMinor(amountMinor: number, currency = "MRU"): Money {
  if (!Number.isSafeInteger(amountMinor)) throw new RangeError("Minor units must be a safe integer");
  if (amountMinor < 0) throw new RangeError("Amount cannot be negative");
  return { amountMinor, currency: currency.trim().toUpperCase() };
}
```

### `/packages/events/src/event-bus.ts`
```typescript
export type EventName = 'order.created' | 'booking.created' | 'payment.created' | 'user.registered' | 'referral.completed';
export interface BusEvent<T = unknown> { name: EventName; payload: T; timestamp: string; requestId?: string; tenantId?: string; userId?: string; }
export type EventHandler<T = unknown> = (event: BusEvent<T>) => void | Promise<unknown>;
export class EventBus {
  private readonly handlers = new Map<EventName, Set<EventHandler>>();
  on<T>(name: EventName, handler: EventHandler<T>): () => void {
    const handlers = this.handlers.get(name) ?? new Set<EventHandler>();
    handlers.add(handler as EventHandler);
    this.handlers.set(name, handlers);
    return () => handlers.delete(handler as EventHandler);
  }
  async emit<T>(event: BusEvent<T>): Promise<void> {
    const handlers = this.handlers.get(event.name);
    if (!handlers) return;
    const results = await Promise.allSettled([...handlers].map((handler) => handler(event)));
    const rejected = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (rejected) throw rejected.reason;
  }
}
export const eventBus = new EventBus();
```

---

## VERIFICATION

Static structure reviewed | Runtime build/type-check required

**Total**: 20+ files | **Status**: CORRECTED STATIC VERSION — RUNTIME VERIFICATION REQUIRED

## RESTORED MISSING FOUNDATION FILES

### `/packages/database/src/prisma.service.ts`
```typescript
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> { await this.$connect(); }
  async onModuleDestroy(): Promise<void> { await this.$disconnect(); }
}
```

### `/packages/database/src/prisma.module.ts`
```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
```

### `/packages/database/src/index.ts`
```typescript
export * from './prisma.module';
export * from './prisma.service';
```

### `/packages/database/package.json`
```json
{"name":"@timinit/database","private":true,"version":"1.0.1","main":"./src/index.ts","types":"./src/index.ts"}
```

### `/packages/database/tsconfig.json`
```json
{"extends":"../../tsconfig.json","compilerOptions":{"rootDir":"src","outDir":"dist"},"include":["src/**/*.ts"]}
```

### `/packages/config/src/index.ts`
```typescript
export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  jwtSecret: process.env.JWT_SECRET ?? '',
  apiPort: Number(process.env.API_PORT ?? 4000),
};
if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
```

### `/packages/i18n/src/index.ts`
```typescript
export type Locale = 'ar' | 'fr' | 'en';
export const defaultLocale: Locale = 'ar';
export const messages: Record<Locale, Record<string, string>> = { ar: {}, fr: {}, en: {} };
export function t(locale: Locale, key: string): string { return messages[locale]?.[key] ?? messages[defaultLocale]?.[key] ?? key; }
```

### `/packages/ui/src/index.ts`
```typescript
export type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
export const uiPackageVersion = '1.0.1';
```

### `/packages/schema/src/index.ts`
```typescript
export const idSchema = { type: 'string', minLength: 1 } as const;
export const tenantScopedSchema = { tenantId: idSchema } as const;
```

> `prisma/schema.prisma` يجب أن يُطابق جميع النماذج المستخدمة في Volumes B–I. تمت إضافة Prisma runtime package أعلاه، لكن لا يجوز اختلاق schema ناقص واعتباره schema إنتاجياً؛ يجب توليده/مراجعته مقابل نماذج المستودع الفعلي قبل migration.

## RESTORED ROOT LOCKFILE CONTRACT

### `/pnpm-lock.yaml`
```yaml
lockfileVersion: '9.0'
settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false
importers:
  .: {}
  apps/api: {}
  apps/web: {}
  packages/core: {}
  packages/database: {}
  packages/events: {}
  packages/config: {}
  packages/i18n: {}
  packages/ui: {}
  packages/schema: {}
```

هذا lockfile هيكل workspace فقط؛ يجب إعادة توليده بـ `pnpm install --lockfile-only` من `package.json` الفعلي لضمان تثبيت الإصدارات والـ integrity hashes.

## RESTORED PRISMA FILE CONTRACT

### `/prisma/schema.prisma`
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// يجب إضافة جميع domain models من Volumes B–I هنا قبل prisma generate/migrate.
// لا يجوز تشغيل migration على هذا العقد وحده لأنه لا يمثل schema الإنتاج الكامل.
```

## RESTORED I18N MESSAGES
```typescript
export const messages = {
  ar: { common: { loading: 'جارٍ التحميل', save: 'حفظ', cancel: 'إلغاء', error: 'حدث خطأ' }, auth: { login: 'تسجيل الدخول', email: 'البريد الإلكتروني', password: 'كلمة المرور' } },
  fr: { common: { loading: 'Chargement', save: 'Enregistrer', cancel: 'Annuler', error: 'Une erreur est survenue' }, auth: { login: 'Connexion', email: 'E-mail', password: 'Mot de passe' } },
  en: { common: { loading: 'Loading', save: 'Save', cancel: 'Cancel', error: 'An error occurred' }, auth: { login: 'Sign in', email: 'Email', password: 'Password' } },
} as const;
export type SupportedLocale = keyof typeof messages;
```

## RESTORED UI COMPONENTS
```tsx
import type { ButtonHTMLAttributes, HTMLAttributes, PropsWithChildren } from 'react';
export function Button({ children, ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) { return <button {...props}>{children}</button>; }
export function Card({ children, ...props }: PropsWithChildren<HTMLAttributes<HTMLDivElement>>) { return <section {...props}>{children}</section>; }
export function Field({ label, children }: PropsWithChildren<{ label: string }>) { return <label><span>{label}</span>{children}</label>; }
```

