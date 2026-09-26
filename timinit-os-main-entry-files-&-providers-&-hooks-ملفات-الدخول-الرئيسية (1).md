# Timinit OS - Main Entry Files & Providers & Hooks

**تاريخ**: 7 سبتمبر 2026  
**الحالة**: **مكتمل**

---

## 📄 الملفات

---

### FILE: apps/api/src/main.ts (Backend Main Entry)

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { CorsMiddleware } from './common/middleware/cors.middleware';
import { SecurityHeadersMiddleware } from './common/middleware/security-headers.middleware';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { parseEnvironment } from '@timinit/core';

async function bootstrap() {
  const env = parseEnvironment(process.env);
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    logger: ['log', 'error', 'warn', 'debug'],
  });

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(compression());
  app.use(rateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX_REQUESTS }));
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.use(new RequestIdMiddleware().use);
  app.use(new CorsMiddleware().use);
  app.use(new SecurityHeadersMiddleware().use);
  app.use(new LoggerMiddleware().use);
  app.enableShutdownHooks();

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Timinit OS API')
      .setDescription('منصة متكاملة للنقل والتجارة والخدمات اللوجستية')
      .setVersion('1.0.1')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(env.PORT);
  Logger.log('Timinit OS API running on port ' + env.PORT, 'Bootstrap');
}

bootstrap();
```

---

### FILE: apps/api/src/app.module.ts (Root Module)

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from '@timinit/database';
import { OutboxModule } from '@timinit/events';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { DriversModule } from './modules/drivers/drivers.module';
import { TripsModule } from './modules/trips/trips.module';
import { SeatBookingModule } from './modules/seat-booking/seat-booking.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { CommissionModule } from './modules/commission/commission.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { FilesModule } from './modules/files/files.module';
import { SearchModule } from './modules/search/search.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ReportsModule } from './modules/reports/reports.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { ReferralModule } from './modules/referral/referral.module';
import { TransfersModule } from './modules/transfers/transfers.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { CartModule } from './modules/cart/cart.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { SupportModule } from './modules/support/support.module';
import { StudentTransportModule } from './modules/student-transport/student-transport.module';
import { LivestockModule } from './modules/livestock/livestock.module';
import { ProductListingModule } from './modules/product-listing/product-listing.module';
import { TourismModule } from './modules/tourism/tourism.module';
import { DeliveriesModule } from './modules/deliveries/deliveries.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { AuditModule } from './modules/audit/audit.module';
import { EventLogsModule } from './modules/event-logs/event-logs.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ListingsModule } from './modules/listings/listings.module';
import { SavedSearchesModule } from './modules/saved-searches/saved-searches.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '.env.local'] }),
    PrismaModule,
    OutboxModule,
    RedisModule,
    AuthModule, UsersModule, CompaniesModule,
    VehiclesModule, DriversModule, TripsModule, SeatBookingModule,
    BookingsModule, PaymentsModule, CommissionModule,
    NotificationsModule, FilesModule, SearchModule, ReviewsModule,
    SettingsModule, AdminModule, AnalyticsModule, ReportsModule,
    CouponsModule, ReferralModule, TransfersModule, ProvidersModule,
    CartModule, LoyaltyModule, SupportModule,
    StudentTransportModule, LivestockModule, ProductListingModule, TourismModule,
    DeliveriesModule, WebhooksModule, AuditModule, EventLogsModule,
    CategoriesModule, ListingsModule, SavedSearchesModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
```

---

### FILE: apps/web/src/providers/theme-provider.tsx

```typescript
'use client';
import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
```

---

### FILE: apps/web/src/providers/auth-provider.tsx

```typescript
'use client';
import { SessionProvider } from 'next-auth/react';

interface AuthProviderProps { children: React.ReactNode; }

export function AuthProvider({ children }: AuthProviderProps) {
  return <SessionProvider>{children}</SessionProvider>;
}
```

---

### FILE: apps/web/src/providers/query-provider.tsx

```typescript
'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 5, retry: 1, refetchOnWindowFocus: false } }
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

---

### FILE: apps/web/src/providers/i18n-provider.tsx

```typescript
'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const SUPPORTED_LOCALES = ['ar', 'fr', 'en', 'mey', 'ff', 'snk', 'wo'];
const RTL_LOCALES = ['ar', 'mey', 'ff', 'snk', 'wo'];

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [locale, setLocale] = useState<string>('ar');

  useEffect(() => {
    const saved = localStorage.getItem('locale') || 'ar';
    if (SUPPORTED_LOCALES.includes(saved)) {
      setLocale(saved);
      document.documentElement.lang = saved;
      document.documentElement.dir = RTL_LOCALES.includes(saved) ? 'rtl' : 'ltr';
    }
  }, []);

  const changeLocale = (newLocale: string) => {
    if (SUPPORTED_LOCALES.includes(newLocale)) {
      setLocale(newLocale);
      localStorage.setItem('locale', newLocale);
      document.documentElement.lang = newLocale;
      document.documentElement.dir = RTL_LOCALES.includes(newLocale) ? 'rtl' : 'ltr';
    }
  };

  return (
    <div dir={RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr'}>{children}</div>
  );
}
```

---

### FILE: apps/web/src/lib/utils.ts

```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('ar-MR', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleDateString('ar-MR', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatCurrency(amount: number, currency: string = 'MRU'): string {
  return new Intl.NumberFormat('ar-MR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount / 100);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('ar-MR').format(num);
}

export function truncate(str: string, length: number): string {
  if (!str || str.length <= length) return str;
  return str.slice(0, length) + '...';
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-()]{10,}$/.test(phone);
}
```

---

### FILE: apps/web/src/lib/constants.ts

```typescript
export const API_ENDPOINTS = {
  AUTH: { LOGIN: '/auth/login', REGISTER: '/auth/register', LOGOUT: '/auth/logout',
    FORGOT_PASSWORD: '/auth/forgot-password', RESET_PASSWORD: '/auth/reset-password',
    VERIFY_EMAIL: '/auth/verify-email', ME: '/auth/me' },
  USERS: '/users', TRIPS: '/trips', BOOKINGS: '/bookings', VEHICLES: '/vehicles',
  DRIVERS: '/drivers', PAYMENTS: '/payments', ANALYTICS: '/analytics',
  REPORTS: '/reports', SETTINGS: '/settings'
};

// SECURITY: AUTH_TOKEN/REFRESH_TOKEN removed — tokens now live in HttpOnly cookies.
export const STORAGE_KEYS = { USER: 'timinit_user', LOCALE: 'locale', THEME: 'theme' };

export const PAGINATION = { DEFAULT_PAGE: 1, DEFAULT_LIMIT: 20, MAX_LIMIT: 100 };

export const CURRENCIES = {
  MRU: { symbol: 'UM', code: 'MRU', name: 'Ouguiya' },
  USD: { symbol: '$', code: 'USD', name: 'US Dollar' },
  EUR: { symbol: '€', code: 'EUR', name: 'Euro' }
};

export const ERROR_MESSAGES = {
  REQUIRED: 'هذا الحقل مطلوب',
  INVALID_EMAIL: 'البريد الإلكتروني غير صالح',
  INVALID_PHONE: 'رقم الهاتف غير صالح',
  MIN_LENGTH: (min: number) => 'يجب أن يكون ' + min + ' أحرف على الأقل',
  PASSWORD_MISMATCH: 'كلمات المرور غير متطابقة',
  INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  UNAUTHORIZED: 'غير مصرح لك بالوصول إلى هذه الصفحة',
  NOT_FOUND: 'المورد غير موجود',
  SERVER_ERROR: 'حدث خطأ في الخادم'
};

export const SUCCESS_MESSAGES = {
  CREATED: 'تم الإنشاء بنجاح', UPDATED: 'تم التحديث بنجاح',
  DELETED: 'تم الحذف بنجاح', LOGIN_SUCCESS: 'تم تسجيل الدخول بنجاح',
  LOGOUT_SUCCESS: 'تم تسجيل الخروج بنجاح'
};
```

---

### FILE: apps/web/src/lib/api-client.ts

```typescript
import { ERROR_MESSAGES } from './constants';

class ApiClientError extends Error {
  constructor(public status: number, public data: any, public originalError?: Error) {
    super(data.message || ERROR_MESSAGES.SERVER_ERROR);
    this.name = 'ApiClientError';
  }
}

export class ApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string = process.env.NEXT_PUBLIC_API_URL || '/api') {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    this.defaultHeaders = { 'Content-Type': 'application/json' };
  }

  private buildUrl(path: string, params?: Record<string, any>): string {
    let url = this.baseUrl + (path.startsWith('/') ? '' : '/') + path;
    if (params && Object.keys(params).length > 0) {
      const sp = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null) sp.append(k, String(v)); });
      url += '?' + sp.toString();
    }
    return url;
  }

  // CSRF double-submit: readable cookie + X-CSRF-Token header
  private getCsrfToken(): string | null {
    if (typeof document === 'undefined') return null;
    const m = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  private buildHeaders(headers?: HeadersInit): HeadersInit {
    // Tokens are in HttpOnly cookies (credentials:'include' sends them).
    // No localStorage access — protects against XSS.
    const finalHeaders: any = { ...this.defaultHeaders, ...headers };
    const method = (this.pendingMethod ?? 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = this.getCsrfToken();
      if (csrf) finalHeaders['X-CSRF-Token'] = csrf;
    }
    return finalHeaders;
  }

  private pendingMethod: string = 'GET';

  private async handleResponse<T>(response: Response, path: string, options?: any): Promise<T> {
    // 401 refresh interceptor: catch expired access token, refresh, retry once
    if (response.status === 401 && !path.includes('/auth/refresh') && !path.includes('/auth/login') && !this.retrying) {
      this.retrying = true;
      try {
        const refreshRes = await fetch(this.baseUrl + '/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        });
        if (refreshRes.ok) {
          this.retrying = false;
          // Retry the original request with refreshed cookies
          const retryRes = await fetch(this.buildUrl(path), {
            method: this.pendingMethod,
            headers: this.buildHeaders(options?.headers),
            body: options?.body instanceof FormData ? options.body : (options?.body ? JSON.stringify(options.body) : undefined),
            credentials: 'include',
          });
          return this.handleResponse<T>(retryRes, path, options);
        }
      } catch { /* fall through to error */ }
      this.retrying = false;
      // Refresh failed — clear session, redirect to login
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('timinit_user');
        document.cookie = 'csrf-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        window.location.href = '/login';
      }
    }
    const ct = response.headers.get('content-type');
    let data: any = ct?.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) throw new ApiClientError(response.status, { message: data?.message, code: data?.code, details: data?.details });
    return data as T;
  }

  private retrying = false;

  async get<T>(path: string, options?: any): Promise<T> {
    this.pendingMethod = 'GET';
    const res = await fetch(this.buildUrl(path, options?.params), { method: 'GET', headers: this.buildHeaders(options?.headers), credentials: 'include' });
    return this.handleResponse<T>(res, path, options);
  }

  async post<T>(path: string, options?: any): Promise<T> {
    this.pendingMethod = 'POST';
    const res = await fetch(this.buildUrl(path), { method: 'POST', headers: this.buildHeaders(options?.headers), body: options?.body instanceof FormData ? options.body : JSON.stringify(options?.body), credentials: 'include' });
    return this.handleResponse<T>(res, path, options);
  }

  async put<T>(path: string, options?: any): Promise<T> {
    this.pendingMethod = 'PUT';
    const res = await fetch(this.buildUrl(path), { method: 'PUT', headers: this.buildHeaders(options?.headers), body: JSON.stringify(options?.body), credentials: 'include' });
    return this.handleResponse<T>(res, path, options);
  }

  async patch<T>(path: string, options?: any): Promise<T> {
    this.pendingMethod = 'PATCH';
    const res = await fetch(this.buildUrl(path), { method: 'PATCH', headers: this.buildHeaders(options?.headers), body: JSON.stringify(options?.body), credentials: 'include' });
    return this.handleResponse<T>(res, path, options);
  }

  async delete<T>(path: string, options?: any): Promise<T> {
    this.pendingMethod = 'DELETE';
    const res = await fetch(this.buildUrl(path, options?.params), { method: 'DELETE', headers: this.buildHeaders(options?.headers), credentials: 'include' });
    return this.handleResponse<T>(res, path, options);
  }
}

export const apiClient = new ApiClient();
```

---

### FILE: apps/web/src/lib/auth-client.ts

```typescript
'use client';
import { apiClient } from './api-client';

// SECURITY: tokens are in HttpOnly cookies (server-set). The frontend only
// caches the user object (no secrets) in sessionStorage for UI state.
const USER_KEY = 'timinit_user';

function setUser(user: any) {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearUser() {
  if (typeof window !== 'undefined') sessionStorage.removeItem(USER_KEY);
}

export async function getCurrentUser(): Promise<any | null> {
  try {
    if (typeof window === 'undefined') return null;
    const cached = sessionStorage.getItem(USER_KEY);
    if (cached) return JSON.parse(cached);
    // Validate the HttpOnly access cookie against the server
    const res = await apiClient.get<{ user: any }>('/auth/me');
    setUser(res.user);
    return res.user;
  } catch { return null; }
}

export async function login(email: string, password: string) {
  // Server sets HttpOnly access_token + refresh_token cookies + readable csrf-token cookie
  const res = await apiClient.post<any>('/auth/login', { body: { email, password } });
  setUser(res.user);
  return res;
}

export async function logout() {
  try { await apiClient.post('/auth/logout'); }
  finally {
    clearUser();
    if (typeof document !== 'undefined') {
      document.cookie = 'csrf-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
    if (typeof window !== 'undefined') window.location.href = '/login';
  }
}

export async function register(data: { firstName: string; lastName: string; email: string; phone: string; password: string; tenantId: string }) {
  const res = await apiClient.post<any>('/auth/register', { body: data });
  setUser(res.user);
  return res;
}

export async function forgotPassword(email: string) {
  await apiClient.post('/auth/password-reset/request', { body: { email } });
}

export async function resetPassword(token: string, password: string) {
  await apiClient.post('/auth/password-reset/confirm', { body: { token, newPassword: password } });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await apiClient.post('/auth/change-password', { body: { currentPassword, newPassword } });
}
```

> **ملاحظة أمان**: تم حذف كل استخدام لـ `localStorage` مع الرموز (`AUTH_TOKEN` / `REFRESH_TOKEN`). الرموز الآن في كوكيز HttpOnly يضعها الخادم. الواجهة تخزّن كائن المستخدم فقط (بدون أسرار) في `sessionStorage`.```

---

### FILE: apps/web/src/hooks/use-auth.ts

```typescript
'use client';
import { useEffect, useState, useCallback } from 'react';
import { getCurrentUser, login, logout, register } from '@/lib/auth-client';

export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    getCurrentUser().then(u => {
      setUser(u); setIsAuthenticated(!!u); setIsLoading(false);
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await login(email, password);
    setUser(res.user); setIsAuthenticated(true);
    return res;
  }, []);

  const signUp = useCallback(async (data: any) => {
    const res = await register(data);
    setUser(res.user); setIsAuthenticated(true);
    return res;
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null); setIsAuthenticated(false);
  }, []);

  return { user, isLoading, isAuthenticated, signIn, signUp, signOut };
}
```

---

### FILE: apps/web/src/hooks/use-api.ts

```typescript
'use client';
import { useState, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';

export function useApi<T>() {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const request = useCallback(async (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, options?: any) => {
    setIsLoading(true); setError(null);
    try {
      const result = await apiClient[method]<T>(path, options);
      setData(result);
      return result;
    } catch (e) {
      const err = e as ApiClientError;
      setError(err.data?.message || err.message);
      throw e;
    } finally { setIsLoading(false); }
  }, []);

  return { data, error, isLoading, request, get: (p: string, o?: any) => request('get', p, o),
    post: (p: string, o?: any) => request('post', p, o), put: (p: string, o?: any) => request('put', p, o),
    patch: (p: string, o?: any) => request('patch', p, o), delete: (p: string, o?: any) => request('delete', p, o) };
}
```

---

### FILE: apps/web/src/hooks/use-toast.ts

```typescript
'use client';
import { useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';
export interface Toast { id: string; type: ToastType; message: string; }

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
  }, []);

  return {
    toasts,
    success: (msg: string) => addToast('success', msg),
    error: (msg: string) => addToast('error', msg),
    warning: (msg: string) => addToast('warning', msg),
    info: (msg: string) => addToast('info', msg),
    remove: (id: string) => setToasts(prev => prev.filter(t => t.id !== id))
  };
}
```

---

### FILE: apps/web/src/hooks/use-modal.ts

```typescript
'use client';
import { useState, useCallback } from 'react';

export function useModal(initialOpen = false) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen(prev => !prev), []);
  return { isOpen, open, close, toggle };
}
```

---

### FILE: apps/web/src/hooks/use-form.ts

```typescript
'use client';
import { useState, useCallback } from 'react';

export function useForm<T extends Record<string, any>>(initialValues: T) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});

  const handleChange = useCallback((name: keyof T, value: any) => {
    setValues(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: undefined }));
  }, []);

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
  }, [initialValues]);

  const setFieldError = useCallback((name: keyof T, error: string) => {
    setErrors(prev => ({ ...prev, [name]: error }));
  }, []);

  return { values, errors, handleChange, reset, setFieldError, setValues, setErrors };
}
```

---

### FILE: apps/web/src/hooks/use-local-storage.ts

```typescript
'use client';
import { useState, useEffect, useCallback } from 'react';

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [stored, setStored] = useState<T>(initialValue);

  useEffect(() => {
    try {
      const item = localStorage.getItem(key);
      if (item) setStored(JSON.parse(item));
    } catch {}
  }, [key]);

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    setStored(prev => {
      const next = value instanceof Function ? value(prev) : value;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [key]);

  return [stored, setValue] as const;
}
```

---

### FILE: apps/web/src/hooks/use-media-query.ts

```typescript
'use client';
import { useState, useEffect } from 'react';

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    if (media.matches !== matches) setMatches(media.matches);
    const listener = () => setMatches(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [query, matches]);

  return matches;
}
```

---

### FILE: apps/web/src/types/index.ts

```typescript
export interface User {
  id: string; email: string; firstName?: string; lastName?: string;
  phone?: string; role?: UserRole; status?: UserStatus; avatar?: string;
  createdAt?: string; updatedAt?: string;
}
export type UserRole = 'ADMIN' | 'USER' | 'DRIVER' | 'COMPANY_ADMIN' | 'SUPER_ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING';

export interface LoginCredentials { email: string; password: string; }
export interface RegisterCredentials { firstName: string; lastName: string; email: string; phone: string; password: string; }
export interface AuthTokens { accessToken: string; refreshToken: string; }
export interface AuthState { user: User | null; tokens: AuthTokens | null; isAuthenticated: boolean; isLoading: boolean; }

export interface ApiResponse<T> { success: boolean; data?: T; error?: ApiError; message?: string; }
export interface ApiError { code: string; message: string; details?: any; }
export interface PaginationParams { page?: number; limit?: number; sortBy?: string; sortOrder?: 'asc' | 'desc'; }
export interface PaginationMeta { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean; }
export interface PaginatedResponse<T> { items: T[]; pagination: PaginationMeta; }

export interface Trip {
  id: string; reference: string; origin: string; destination: string;
  departureTime: string; arrivalTime: string; status: TripStatus; type: TripType;
  vehicleId?: string; driverId?: string; companyId?: string; capacity: number;
  bookedSeats: number; pricePerSeatMinor: number; totalAmountMinor: number;
  notes?: string; createdAt: string; updatedAt: string;
}
export type TripStatus = 'DRAFT' | 'SCHEDULED' | 'BOARDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DELAYED';
export type TripType = 'ONE_WAY' | 'ROUND_TRIP' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface Booking {
  id: string; reference: string; tripId: string; userId: string; seatNumber?: number;
  status: BookingStatus; totalAmountMinor: number; paymentStatus: PaymentStatus;
  notes?: string; createdAt: string; updatedAt: string; trip?: Trip; user?: User;
}
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'BOARDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type PaymentStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'REFUNDED' | 'FAILED' | 'CANCELLED';

export interface Vehicle {
  id: string; plateNumber: string; make?: string; model?: string; year?: number;
  color?: string; capacity: number; type: VehicleType; status: VehicleStatus;
  driverId?: string; companyId?: string; createdAt: string; updatedAt: string;
}
export type VehicleType = 'BUS' | 'MINIBUS' | 'VAN' | 'CAR' | 'TRUCK' | 'MOTORCYCLE';
export type VehicleStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE' | 'DELETED';

export interface DashboardStats {
  totalTrips: number; activeTrips: number; completedTrips: number;
  totalBookings: number; confirmedBookings: number; totalVehicles: number;
  activeVehicles: number; totalDrivers: number; activeDrivers: number;
  totalRevenueMinor: number; pendingPayments: number;
}

export interface Notification {
  id: string; title: string; message: string; type: NotificationType;
  isRead: boolean; createdAt: string; data?: any;
}
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'PROMOTION';
```

---

### FILE: apps/web/middleware.ts

```typescript
import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('auth_token')?.value;
  const { pathname } = request.nextUrl;

  const publicPaths = ['/', '/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email'];
  const isPublic = publicPaths.some(p => pathname.startsWith(p));

  if (!token && !isPublic && (pathname.startsWith('/dashboard') || pathname.startsWith('/admin'))) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  if (token && isPublic && pathname !== '/') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon).*)']
};
```

---

### FILE: apps/web/next.config.js

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: { domains: ['localhost', 'timinit.mr', '*.amazonaws.com'], minimumCacheTTL: 60, formats: ['image/avif', 'image/webp'] },
  async rewrites() {
    return [{ source: '/api/:path*', destination: (process.env.API_INTERNAL_URL || 'http://localhost:4000/api') + '/:path*' }];
  },
  async redirects() {
    return [
      { source: '/', has: [{ type: 'cookie', key: 'auth_token' }], destination: '/dashboard', permanent: false },
      { source: '/dashboard', has: [{ type: 'cookie', key: 'auth_token', value: ':' }], destination: '/auth/login', permanent: false }
    ];
  },
  experimental: { serverActions: true, serverComponentsExternalPackages: ['@prisma/client'] },
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'X-DNS-Prefetch-Control', value: 'on' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'X-Content-Type-Options', value: 'nosniff' }
  ]}]
};
module.exports = nextConfig;
```

---

### FILE: apps/web/.env.local.example

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_APP_NAME=Timinit OS
NEXT_PUBLIC_DEFAULT_LOCALE=ar
NEXT_PUBLIC_DEFAULT_CURRENCY=MRU
NEXT_PUBLIC_SUPPORT_WHATSAPP=+22200000000
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
API_INTERNAL_URL=http://localhost:4000/api
NODE_ENV=development
```

---

### FILE: apps/web/src/components/layout/dashboard-layout.tsx

```typescript
'use client';
import { useState } from 'react';
import { Header } from './header';
import { Sidebar } from './sidebar';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background">
      <Header onMenuClick={() => setMobileOpen(true)} />
      <div className="flex">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden fixed top-4 left-4 z-50">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[280px] sm:w-[300px] p-0">
            <Sidebar />
          </SheetContent>
        </Sheet>
        <Sidebar className="hidden md:flex w-[280px] border-r" />
        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
```

---

### FILE: apps/web/src/components/layout/header.tsx

```typescript
'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Menu, Bell, Search } from 'lucide-react';

export function Header({ onMenuClick }: { onMenuClick?: () => void }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/auth')) return null;

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="container flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onMenuClick} className="hidden md:flex">
            <Menu className="h-5 w-5" />
          </Button>
          <Button variant="outline" size="sm" className="hidden md:flex">
            <Search className="h-4 w-4 mr-2" /> بحث
          </Button>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon"><Bell className="h-5 w-5" /></Button>
        </div>
      </div>
    </header>
  );
}
```

---

### FILE: apps/web/src/components/layout/sidebar.tsx

```typescript
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LayoutDashboard, Bus, Calendar, Car, Users, CreditCard, BarChart3, FileText, Settings, User, HelpCircle } from 'lucide-react';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'لوحة التحكم' },
  { href: '/dashboard/trips', icon: Bus, label: 'الرحلات' },
  { href: '/dashboard/bookings', icon: Calendar, label: 'الحجوزات' },
  { href: '/dashboard/vehicles', icon: Car, label: 'المركبات' },
  { href: '/dashboard/drivers', icon: Users, label: 'السائقين' },
  { href: '/dashboard/payments', icon: CreditCard, label: 'المدفوعات' },
  { href: '/dashboard/analytics', icon: BarChart3, label: 'التحليلات' },
  { href: '/dashboard/reports', icon: FileText, label: 'التقارير' },
  { href: '/dashboard/settings', icon: Settings, label: 'الإعدادات' },
  { href: '/dashboard/profile', icon: User, label: 'الملف الشخصي' },
  { href: '/dashboard/help', icon: HelpCircle, label: 'المساعدة' }
];

export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav className={cn('flex flex-col gap-2 p-4', className)}>
      <div className="mb-6"><h2 className="text-lg font-bold">Timinit OS</h2></div>
      <div className="flex flex-col gap-1">
        {navItems.map(item => {
          const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
          return (
            <Link key={item.href} href={item.href}
              className={cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                'hover:bg-accent hover:text-accent-foreground',
                isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground')}>
              <item.icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
```

---

### FILE: apps/web/public/robots.txt

```
User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard/
Disallow: /admin/
Sitemap: https://timinit.mr/sitemap.xml
```

---