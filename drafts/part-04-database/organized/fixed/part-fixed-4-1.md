# الجزء_4

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `packages/core/src/decorators/index.ts`

```typescript
import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const SKIP_TENANT_KEY = 'skipTenant';
export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const SkipTenant = () => SetMetadata(SKIP_TENANT_KEY, true);
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const RequirePermission = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return null;
    return data ? user[data] : user;
  }
);

export const CurrentTenant = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const tenant = request.tenant;
    if (!tenant) return null;
    return data ? tenant[data] : tenant;
  }
);

export const RequestId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.requestId;
  }
);

export const ClientIP = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.ip || request.connection?.remoteAddress;
  }
);

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  tenantId?: string;
  companyId?: string;
  name: string;
  mfaEnabled?: boolean;
  emailVerified?: boolean;
  preferredLocale?: 'en' | 'ar';
}

export interface TenantInfo {
  id: string;
  slug: string;
  name: string;
  status: string;
}
```


## `packages/core/src/errors/app-error.ts`

```typescript
import { ErrorCode, ErrorMessages } from './error-codes';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly isOperational: boolean;
  public readonly details?: any;
  public readonly locale: 'en' | 'ar';

  constructor(
    code: ErrorCode,
    statusCode: number = 500,
    isOperational: boolean = true,
    details?: any,
    locale: 'en' | 'ar' = 'ar'
  ) {
    const message = ErrorMessages[code]?.[locale] || ErrorMessages[code]?.['en'] || 'Unknown error';
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;
    this.locale = locale;
    Error.captureStackTrace(this, this.constructor);
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(code: ErrorCode, details?: any, locale?: 'en' | 'ar') {
    return new AppError(code, 400, true, details, locale);
  }

  static unauthorized(code: ErrorCode = 'AUTH_101' as ErrorCode, locale?: 'en' | 'ar') {
    return new AppError(code, 401, true, undefined, locale);
  }

  static forbidden(code: ErrorCode = 'USER_305' as ErrorCode, locale?: 'en' | 'ar') {
    return new AppError(code, 403, true, undefined, locale);
  }

  static notFound(code: ErrorCode, locale?: 'en' | 'ar') {
    return new AppError(code, 404, true, undefined, locale);
  }

  static conflict(code: ErrorCode, details?: any, locale?: 'en' | 'ar') {
    return new AppError(code, 409, true, details, locale);
  }

  static tooManyRequests(code: ErrorCode = 'RATE_701' as ErrorCode, locale?: 'en' | 'ar') {
    return new AppError(code, 429, true, undefined, locale);
  }

  static internal(code: ErrorCode = 'VAL_501' as ErrorCode, locale?: 'en' | 'ar') {
    return new AppError(code, 500, false, undefined, locale);
  }

  static translate(code: ErrorCode, locale: 'en' | 'ar' = 'ar'): string {
    const def = ErrorMessages[code];
    return def?.[locale] || def?.['en'] || 'Unknown error';
  }

  toJSON(locale: 'en' | 'ar' = 'ar') {
    return {
      success: false,
      error: {
        code: this.code,
        message: AppError.translate(this.code, locale),
        details: this.details,
        statusCode: this.statusCode,
      },
    };
  }
}
```


## `packages/core/src/errors/error-codes.ts`

```typescript
export const ErrorCodes = {
  AUTH_INVALID_CREDENTIALS: 'AUTH_101',
  AUTH_TOKEN_EXPIRED: 'AUTH_102',
  AUTH_TOKEN_INVALID: 'AUTH_103',
  AUTH_TOKEN_REUSE: 'AUTH_104',
  AUTH_ACCOUNT_LOCKED: 'AUTH_105',
  AUTH_MFA_REQUIRED: 'AUTH_106',
  AUTH_MFA_INVALID: 'AUTH_107',
  AUTH_EMAIL_NOT_VERIFIED: 'AUTH_108',
  AUTH_PASSWORD_REUSE: 'AUTH_109',
  AUTH_PASSWORD_WEAK: 'AUTH_110',
  AUTH_RESET_TOKEN_INVALID: 'AUTH_111',
  AUTH_REFRESH_FAILED: 'AUTH_112',

  TENANT_NOT_FOUND: 'TENANT_201',
  TENANT_SUSPENDED: 'TENANT_202',
  TENANT_MISMATCH: 'TENANT_203',
  TENANT_CROSS_ACCESS: 'TENANT_204',
  TENANT_INACTIVE: 'TENANT_205',

  USER_NOT_FOUND: 'USER_301',
  USER_ALREADY_EXISTS: 'USER_302',
  USER_INACTIVE: 'USER_303',
  USER_UNAUTHORIZED: 'USER_304',
  USER_FORBIDDEN: 'USER_305',

  LISTING_NOT_FOUND: 'MKT_401',
  LISTING_NOT_ACTIVE: 'MKT_402',
  LISTING_OWN_REQUIRED: 'MKT_403',
  LISTING_CLOSED: 'MKT_404',
  LISTING_QUOTA_EXCEEDED: 'MKT_405',
  CATEGORY_NOT_FOUND: 'MKT_406',
  CATEGORY_HAS_CHILDREN: 'MKT_407',
  CATEGORY_HAS_LISTINGS: 'MKT_408',
  INQUIRY_DUPLICATE: 'MKT_409',
  INQUIRY_OWN_LISTING: 'MKT_410',
  FAVORITE_EXISTS: 'MKT_411',
  VEHICLE_NOT_FOUND: 'MKT_412',

  VALIDATION_ERROR: 'VAL_501',
  INVALID_INPUT: 'VAL_502',
  INVALID_UUID: 'VAL_503',
  INVALID_EMAIL: 'VAL_504',
  INVALID_PHONE: 'VAL_505',

  FILE_TOO_LARGE: 'STO_601',
  INVALID_FILE_TYPE: 'STO_602',
  UPLOAD_FAILED: 'STO_603',
  FILE_NOT_FOUND: 'STO_604',

  RATE_LIMIT_EXCEEDED: 'RATE_701',

  TRIP_NOT_FOUND: 'TRN_801',
  TRIP_FULL: 'TRN_802',
  BOOKING_NOT_FOUND: 'TRN_803',
  BOOKING_DUPLICATE: 'TRN_804',
  SEAT_UNAVAILABLE: 'TRN_805',
  TRIP_ALREADY_STARTED: 'TRN_806',

  PAYMENT_FAILED: 'PAY_901',
  PAYMENT_INSUFFICIENT: 'PAY_902',
  PAYMENT_METHOD_INVALID: 'PAY_903',

  DRIVER_NOT_FOUND: 'DRV_001',
  DRIVER_UNAVAILABLE: 'DRV_002',
  VEHICLE_NOT_AVAILABLE: 'VEH_001',
  VEHICLE_PLATE_EXISTS: 'VEH_002',
  MAINTENANCE_OVERDUE: 'VEH_003',
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];

export const ErrorMessages: Record<ErrorCode, { en: string; ar: string }> = {
  AUTH_101: { en: 'Invalid credentials', ar: 'بيانات الاعتماد غير صحيحة' },
  AUTH_102: { en: 'Token expired', ar: 'انتهت صلاحية الرمز' },
  AUTH_103: { en: 'Invalid token', ar: 'رمز غير صالح' },
  AUTH_104: { en: 'Token reuse detected', ar: 'تم اكتشاف إعادة استخدام الرمز' },
  AUTH_105: { en: 'Account locked', ar: 'الحساب مقفل' },
  AUTH_106: { en: 'MFA required', ar: 'المصادقة الثنائية مطلوبة' },
  AUTH_107: { en: 'Invalid MFA code', ar: 'رمز MFA غير صالح' },
  AUTH_108: { en: 'Email not verified', ar: 'البريد الإلكتروني غير موثق' },
  AUTH_109: { en: 'Cannot reuse recent password', ar: 'لا يمكن إعادة استخدام كلمة مرور سابقة' },
  AUTH_110: { en: 'Password too weak', ar: 'كلمة المرور ضعيفة' },
  AUTH_111: { en: 'Invalid reset token', ar: 'رمز إعادة التعيين غير صالح' },
  AUTH_112: { en: 'Token refresh failed', ar: 'فشل تجديد الرمز' },

  TENANT_201: { en: 'Tenant not found', ar: 'المستأجر غير موجود' },
  TENANT_202: { en: 'Tenant suspended', ar: 'المستأجر موقوف' },
  TENANT_203: { en: 'Tenant mismatch', ar: 'عدم تطابق المستأجر' },
  TENANT_204: { en: 'Cross-tenant access denied', ar: 'الوصول عبر المستأجرين مرفوض' },
  TENANT_205: { en: 'Tenant inactive', ar: 'المستأجر غير نشط' },

  USER_301: { en: 'User not found', ar: 'المستخدم غير موجود' },
  USER_302: { en: 'User already exists', ar: 'المستخدم موجود بالفعل' },
  USER_303: { en: 'User inactive', ar: 'المستخدم غير نشط' },
  USER_304: { en: 'Unauthorized', ar: 'غير مصرح' },
  USER_305: { en: 'Forbidden', ar: 'ممنوع' },

  MKT_401: { en: 'Listing not found', ar: 'الإعلان غير موجود' },
  MKT_402: { en: 'Listing not active', ar: 'الإعلان غير نشط' },
  MKT_403: { en: 'Only owner can modify', ar: 'المالك فقط يمكنه التعديل' },
  MKT_404: { en: 'Listing is closed', ar: 'الإعلان مغلق' },
  MKT_405: { en: 'Listing quota exceeded', ar: 'تم تجاوز الحد الأقصى للإعلانات' },
  MKT_406: { en: 'Category not found', ar: 'التصنيف غير موجود' },
  MKT_407: { en: 'Category has children', ar: 'التصنيف يحتوي على تصنيفات فرعية' },
  MKT_408: { en: 'Category has listings', ar: 'التصنيف يحتوي على إعلانات' },
  MKT_409: { en: 'Inquiry already sent', ar: 'تم إرسال الاستفسار بالفعل' },
  MKT_410: { en: 'Cannot inquire own listing', ar: 'لا يمكن الاستفسار عن إعلانك' },
  MKT_411: { en: 'Already favorited', ar: 'تمت الإضافة للمفضلة بالفعل' },
  MKT_412: { en: 'Vehicle not found', ar: 'المركبة غير موجودة' },

  VAL_501: { en: 'Validation error', ar: 'خطأ في التحقق' },
  VAL_502: { en: 'Invalid input', ar: 'مدخلات غير صالحة' },
  VAL_503: { en: 'Invalid UUID', ar: 'UUID غير صالح' },
  VAL_504: { en: 'Invalid email', ar: 'بريد إلكتروني غير صالح' },
  VAL_505: { en: 'Invalid phone', ar: 'رقم هاتف غير صالح' },

  STO_601: { en: 'File too large', ar: 'الملف كبير جداً' },
  STO_602: { en: 'Invalid file type', ar: 'نوع ملف غير صالح' },
  STO_603: { en: 'Upload failed', ar: 'فشل الرفع' },
  STO_604: { en: 'File not found', ar: 'الملف غير موجود' },

  RATE_701: { en: 'Rate limit exceeded', ar: 'تم تجاوز الحد الأقصى للطلبات' },

  TRN_801: { en: 'Trip not found', ar: 'الرحلة غير موجودة' },
  TRN_802: { en: 'Trip is full', ar: 'الرحلة ممتلئة' },
  TRN_803: { en: 'Booking not found', ar: 'الحجز غير موجود' },
  TRN_804: { en: 'Duplicate booking', ar: 'حجز مكرر' },
  TRN_805: { en: 'Seat unavailable', ar: 'المقعد غير متاح' },
  TRN_806: { en: 'Trip already started', ar: 'الرحلة بدأت بالفعل' },

  PAY_901: { en: 'Payment failed', ar: 'فشل الدفع' },
  PAY_902: { en: 'Insufficient funds', ar: 'رصيد غير كافٍ' },
  PAY_903: { en: 'Payment method invalid', ar: 'طريقة الدفع غير صالحة' },

  DRV_001: { en: 'Driver not found', ar: 'السائق غير موجود' },
  DRV_002: { en: 'Driver unavailable', ar: 'السائق غير متاح' },
  VEH_001: { en: 'Vehicle not available', ar: 'المركبة غير متاحة' },
  VEH_002: { en: 'Plate number already exists', ar: 'رقم اللوحة مسجل مسبقاً' },
  VEH_003: { en: 'Maintenance overdue', ar: 'الصيانة متأخرة' },
};
```


## `packages/core/src/index.ts`

```typescript
export * from './errors/error-codes';
export * from './errors/app-error';
export * from './decorators';
export * from './validators';
export * from './pipes/zod-validation.pipe';
```


## `packages/core/src/pipes/zod-validation.pipe.ts`

```typescript
import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodSchema) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException(
        result.error.errors.map(e => ({ path: e.path.join('.'), message: e.message }))
      );
    }
    return result.data;
  }
}
```


## `packages/core/src/validators/index.ts`

```typescript
import { z } from 'zod';

export const emailSchema = z
  .string()
  .email('Invalid email format')
  .min(5)
  .max(255)
  .toLowerCase()
  .trim();

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must contain uppercase letter')
  .regex(/[a-z]/, 'Password must contain lowercase letter')
  .regex(/[0-9]/, 'Password must contain number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain special character');

export const phoneSchema = z
  .string()
  .regex(/^\+?[0-9]{8,15}$/, 'Invalid phone format')
  .optional();

export const uuidSchema = z.string().uuid('Invalid UUID format');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const sanitizeText = (value: string): string => {
  if (!value) return '';
  return value
    .trim()
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .substring(0, 10000);
};

export const sanitizeHtml = (value: string): string => {
  if (!value) return '';
  return value
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

export const slugSchema = z
  .string()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens');
```
