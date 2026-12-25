# الجزء 2

التكوين والمكونات المشتركة (Config + Core)

الملفات:

.env.example

packages/config/src/env.ts

packages/config/src/index.ts

packages/core/src/errors/error-codes.ts

packages/core/src/errors/app-error.ts

packages/core/src/decorators/index.ts

packages/core/src/validators/index.ts

packages/core/src/pipes/zod-validation.pipe.ts

packages/core/src/index.ts

.env.example
env
Copy
Download
NODE_ENV=development
PORT=3001
LOG_LEVEL=debug
DATABASE_URL=postgresql://timinit:timinit_secret@localhost:5432/timinit_db
DB_POOL_MIN=2
DB_POOL_MAX=10
REDIS_URL=redis://localhost:6379
JWT_SECRET=change_me_in_production_use_openssl_rand_hex_32
JWT_REFRESH_SECRET=change_me_refresh_use_openssl_rand_hex_32
JWT_ACCESS_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
ENCRYPTION_KEY=change_me_encryption_use_openssl_rand_hex_32
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=100
STORAGE_PROVIDER=local
STORAGE_BUCKET=timinit-uploads
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@timinit.com
NEXT_PUBLIC_API_URL=http://localhost:3001
packages/config/src/env.ts
typescript
Copy
Download
import { z } from 'zod';
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3001'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z.string().min(1),
  DB_POOL_MIN: z.string().transform(Number).default('2'),
  DB_POOL_MAX: z.string().transform(Number).default('10'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRATION: z.string().default('15m'),
  JWT_REFRESH_EXPIRATION: z.string().default('7d'),
  ENCRYPTION_KEY: z.string().min(32),
  CORS_ORIGINS: z.string().transform((val) => val.split(',')),
  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default('60000'),
  RATE_LIMIT_MAX: z.string().transform(Number).default('100'),
  STORAGE_PROVIDER: z.enum(['local', 'supabase']).default('local'),
  STORAGE_BUCKET: z.string().default('timinit-uploads'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().transform(Number).default('587'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('noreply@timinit.com'),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) { console.error(parsed.error.format()); process.exit(1); }
export const env = parsed.data;
if (env.NODE_ENV === 'production') {
  const defaults = ['change_me', 'secret', 'default', 'password'];
  const secrets = [env.JWT_SECRET, env.JWT_REFRESH_SECRET, env.ENCRYPTION_KEY];
  for (const secret of secrets) {
    if (defaults.some((d) => secret.toLowerCase().includes(d))) {
      console.error('ERROR: Default secrets detected in production!');
      process.exit(1);
    }
  }
}
packages/config/src/index.ts
typescript
Copy
Download
export { env } from './env';
packages/core/src/errors/error-codes.ts
typescript
Copy
Download
export const ErrorCodes = {
  AUTH_101: { code: 'AUTH_101', message: { en: 'Invalid credentials', ar: 'بيانات الدخول غير صحيحة' }, status: 401 },
  AUTH_102: { code: 'AUTH_102', message: { en: 'Account locked', ar: 'الحساب مغلق' }, status: 403 },
  AUTH_103: { code: 'AUTH_103', message: { en: 'Session expired', ar: 'انتهت الجلسة' }, status: 401 },
  AUTH_104: { code: 'AUTH_104', message: { en: 'Invalid token', ar: 'التوكن غير صالح' }, status: 401 },
  AUTH_105: { code: 'AUTH_105', message: { en: 'MFA required', ar: 'المصادقة الثنائية مطلوبة' }, status: 403 },
  AUTH_106: { code: 'AUTH_106', message: { en: 'MFA invalid', ar: 'رمز المصادقة الثنائية غير صحيح' }, status: 401 },
  AUTH_107: { code: 'AUTH_107', message: { en: 'Too many MFA attempts', ar: 'محاولات المصادقة الثنائية كثيرة' }, status: 429 },
  AUTH_108: { code: 'AUTH_108', message: { en: 'Email not verified', ar: 'البريد الإلكتروني غير مؤكد' }, status: 403 },
  AUTH_109: { code: 'AUTH_109', message: { en: 'Password reuse not allowed', ar: 'إعادة استخدام كلمة المرور غير مسموحة' }, status: 400 },
  TENANT_201: { code: 'TENANT_201', message: { en: 'Tenant not found', ar: 'المستأجر غير موجود' }, status: 404 },
  TENANT_202: { code: 'TENANT_202', message: { en: 'Tenant inactive', ar: 'المستأجر غير نشط' }, status: 403 },
  TENANT_203: { code: 'TENANT_203', message: { en: 'Invalid tenant header', ar: 'هيدر المستأجر غير صالح' }, status: 400 },
  USER_301: { code: 'USER_301', message: { en: 'User not found', ar: 'المستخدم غير موجود' }, status: 404 },
  USER_302: { code: 'USER_302', message: { en: 'Email already exists', ar: 'البريد الإلكتروني مستخدم' }, status: 409 },
  USER_303: { code: 'USER_303', message: { en: 'Phone already exists', ar: 'رقم الهاتف مستخدم' }, status: 409 },
  MKT_401: { code: 'MKT_401', message: { en: 'Listing not found', ar: 'الإعلان غير موجود' }, status: 404 },
  MKT_402: { code: 'MKT_402', message: { en: 'Listing quota exceeded (max 50 active)', ar: 'تجاوزت الحصة (50 إعلان نشط كحد أقصى)' }, status: 429 },
  MKT_403: { code: 'MKT_403', message: { en: 'Invalid listing status transition', ar: 'انتقال الحالة غير صالح' }, status: 400 },
  MKT_404: { code: 'MKT_404', message: { en: 'Category not found', ar: 'التصنيف غير موجود' }, status: 404 },
  MKT_405: { code: 'MKT_405', message: { en: 'Cannot delete category with children', ar: 'لا يمكن حذف تصنيف له فرعيات' }, status: 400 },
  TRP_501: { code: 'TRP_501', message: { en: 'Vehicle not found', ar: 'المركبة غير موجودة' }, status: 404 },
  TRP_502: { code: 'TRP_502', message: { en: 'Plate number already exists', ar: 'رقم اللوحة مستخدم' }, status: 409 },
  TRP_503: { code: 'TRP_503', message: { en: 'VIN already exists', ar: 'رقم الهيكل مستخدم' }, status: 409 },
  TRP_504: { code: 'TRP_504', message: { en: 'Driver not found', ar: 'السائق غير موجود' }, status: 404 },
  TRP_505: { code: 'TRP_505', message: { en: 'Trip not found', ar: 'الرحلة غير موجودة' }, status: 404 },
  TRP_506: { code: 'TRP_506', message: { en: 'Seat not found', ar: 'المقعد غير موجود' }, status: 404 },
  TRP_507: { code: 'TRP_507', message: { en: 'Seat already booked', ar: 'المقعد محجوز' }, status: 409 },
  TRP_508: { code: 'TRP_508', message: { en: 'Cannot reconfigure seats with active bookings', ar: 'لا يمكن إعادة تكوين المقاعد مع وجود حجوزات نشطة' }, status: 400 },
  TRP_509: { code: 'TRP_509', message: { en: 'Mahram rule violated', ar: 'مخالفة قاعدة المحارم' }, status: 403 },
  BKG_601: { code: 'BKG_601', message: { en: 'Booking not found', ar: 'الحجز غير موجود' }, status: 404 },
  BKG_602: { code: 'BKG_602', message: { en: 'Booking already cancelled', ar: 'الحجز ملغى بالفعل' }, status: 400 },
  BKG_603: { code: 'BKG_603', message: { en: 'Duplicate booking', ar: 'حجز مكرر' }, status: 409 },
  PAY_701: { code: 'PAY_701', message: { en: 'Payment failed', ar: 'فشل الدفع' }, status: 400 },
  PAY_702: { code: 'PAY_702', message: { en: 'Refund not allowed', ar: 'الاسترداد غير مسموح' }, status: 400 },
  GEN_901: { code: 'GEN_901', message: { en: 'Validation error', ar: 'خطأ في التحقق' }, status: 400 },
  GEN_902: { code: 'GEN_902', message: { en: 'Internal server error', ar: 'خطأ داخلي في الخادم' }, status: 500 },
  GEN_903: { code: 'GEN_903', message: { en: 'Too many requests', ar: 'طلبات كثيرة جداً' }, status: 429 },
  GEN_904: { code: 'GEN_904', message: { en: 'Forbidden', ar: 'غير مسموح' }, status: 403 },
  GEN_905: { code: 'GEN_905', message: { en: 'Not found', ar: 'غير موجود' }, status: 404 },
} as const;
export type ErrorCode = keyof typeof ErrorCodes;
packages/core/src/errors/app-error.ts
typescript
Copy
Download
import { ErrorCodes, ErrorCode } from './error-codes';
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;
  public readonly lang: 'en' | 'ar';
  constructor(errorCode: ErrorCode, options?: { details?: Record<string, unknown>; lang?: 'en' | 'ar'; cause?: Error }) {
    const def = ErrorCodes[errorCode];
    const lang = options?.lang ?? 'en';
    super(def.message[lang], { cause: options?.cause });
    this.statusCode = def.status;
    this.code = def.code;
    this.details = options?.details;
    this.lang = lang;
    Error.captureStackTrace(this, this.constructor);
  }
  static badRequest(code: ErrorCode, details?: Record<string, unknown>) { return new AppError(code, { details }); }
  static unauthorized(code: ErrorCode = 'AUTH_101') { return new AppError(code); }
  static forbidden(code: ErrorCode = 'GEN_904') { return new AppError(code); }
  static notFound(code: ErrorCode = 'GEN_905') { return new AppError(code); }
  static conflict(code: ErrorCode, details?: Record<string, unknown>) { return new AppError(code, { details }); }
  static tooManyRequests(code: ErrorCode = 'GEN_903') { return new AppError(code); }
}
packages/core/src/decorators/index.ts
typescript
Copy
Download
import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const CurrentUser = createParamDecorator((data: keyof any | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return data ? request.user?.[data] : request.user;
});
export const CurrentTenant = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.tenant;
});
export const RequestId = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.requestId;
});
packages/core/src/validators/index.ts
typescript
Copy
Download
import { z } from 'zod';
export const emailSchema = z.string().email().min(5).max(255);
export const passwordSchema = z.string().min(8).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/);
export const phoneSchema = z.string().regex(/^\+?[1-9]\d{7,14}$/);
export const paginationSchema = z.object({
  page: z.string().or(z.number()).transform(Number).default('1'),
  limit: z.string().or(z.number()).transform(Number).default('20'),
  sort: z.string().optional(),
});
export function sanitizeText(input: string): string { return input.replace(/[<>]/g, '').trim(); }
export function sanitizeHtml(input: string): string {
  return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').trim();
}
packages/core/src/pipes/zod-validation.pipe.ts
typescript
Copy
Download
import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { ZodSchema } from 'zod';
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodSchema) {}
  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: result.error.errors.map((e) => ({ path: e.path, message: e.message })),
      });
    }
    return result.data;
  }
}
packages/core/src/index.ts
typescript
Copy
Download
export * from './errors/error-codes';
export * from './errors/app-error';
export * from './decorators';
export * from './validators';
export * from './pipes/zod-validation.pipe';