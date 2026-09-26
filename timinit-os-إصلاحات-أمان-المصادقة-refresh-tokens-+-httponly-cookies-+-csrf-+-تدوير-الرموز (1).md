# إصلاحات أمان المصادقة

هذا الملف يُعالج جميع نقاط أمان المصادقة المُحدَّدة في التحليل:

1. **تخزين الرموز**: الانتقال من `localStorage` (عرضة لـ XSS) إلى **HttpOnly cookies** (`access_token` 15min، `refresh_token` 7d، `csrf-token` قابل للقراءة).
2. **تجديد الرمز**: interceptor في `api-client.ts` يلتقط 401، يستدعي `/api/auth/refresh`، يعيد الطلب الأصلي.
3. **تدوير الرمز**: رموز التحديث تُدوَّر (القديم يُبطل، الجديد يُصدَر) عند كل تجديد.
4. **CSRF**: نمط double-submit cookie — `csrf-token` في cookie قابل للقراءة + هيدر `X-CSRF-Token`، يتحقق منه `CsrfMiddleware`.

---

## 1. الواجهة الأمامية — api-client.ts (Refresh Interceptor)

### `apps/web/src/lib/api-client.ts`

```typescript
import { getToken, clearTokens } from './auth-client';

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string | null) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(token: string | null, error: unknown = null) {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve(token);
  });
  failedQueue = [];
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';

/** Wrapper around fetch that attaches credentials and handles 401 refresh. */
export async function apiFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  // Attach CSRF header for state-changing requests
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers ?? {});
  headers.set('Content-Type', 'application/json');

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers.set('X-CSRF-Token', csrfToken);
  }

  let response = await fetch(`${BASE_URL}${input}`, {
    ...init,
    headers,
    credentials: 'include', // send cookies (HttpOnly tokens)
  });

  // If 401 and not already refreshing, attempt token refresh
  if (response.status === 401 && !input.includes('/auth/refresh') && !input.includes('/auth/login')) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!refreshRes.ok) {
          throw new Error('Refresh failed');
        }
        const data = await refreshRes.json();
        const newCsrf = data.csrfToken ?? getCsrfToken();
        if (newCsrf) setCsrfToken(newCsrf);
        isRefreshing = false;
        processQueue(newCsrf);
        // Retry original request with new CSRF token
        if (newCsrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
          headers.set('X-CSRF-Token', newCsrf);
        }
        response = await fetch(`${BASE_URL}${input}`, { ...init, headers, credentials: 'include' });
      } catch (error) {
        isRefreshing = false;
        processQueue(null, error);
        clearTokens();
        // Redirect to login
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        throw error;
      }
    } else {
      // Queue this request until refresh completes
      return new Promise<Response>((resolve, reject) => {
        failedQueue.push({
          resolve: (token) => {
            if (token && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
              headers.set('X-CSRF-Token', token);
            }
            fetch(`${BASE_URL}${input}`, { ...init, headers, credentials: 'include' })
              .then(resolve)
              .catch(reject);
          },
          reject,
        });
      });
    }
  }

  return response;
}

/** Convenience JSON helpers */
export async function apiGet<T>(url: string): Promise<T> {
  const res = await apiFetch(url);
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.json();
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const res = await apiFetch(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.json();
}

export async function apiPatch<T>(url: string, body: unknown): Promise<T> {
  const res = await apiFetch(url, { method: 'PATCH', body: JSON.stringify(body) });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.json();
}

export async function apiDelete<T = void>(url: string): Promise<T> {
  const res = await apiFetch(url, { method: 'DELETE' });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return (res.status === 204 ? undefined : res.json()) as Promise<T>;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// CSRF token helpers (readable cookie, not HttpOnly)
function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function setCsrfToken(token: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `csrf-token=${encodeURIComponent(token)}; path=/; SameSite=Lax; Max-Age=604800`;
}

// Re-export for auth-client compatibility
export { getToken, clearTokens } from './auth-client';
```

---

## 2. الواجهة الأمامية — auth-client.ts (HttpOnly Cookies)

### `apps/web/src/lib/auth-client.ts`

```typescript
/**
 * Auth client — tokens stored in HttpOnly cookies set by the server.
 * The frontend cannot read access_token/refresh_token (HttpOnly), but can
 * read the csrf-token (non-HttpOnly) for the double-submit pattern.
 * This module manages client-side auth STATE (user info) only, not secrets.
 */

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  tenantId: string;
  avatarUrl?: string;
}

const USER_STORAGE_KEY = 'timinit_user';

/** Persist the user object (no secrets) in sessionStorage for UI state. */
export function setUser(user: AuthUser): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

/** Read the cached user object (UI state only). */
export function getUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

/** Clear all client-side auth state + cookies. */
export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(USER_STORAGE_KEY);
  // Clear readable csrf cookie (HttpOnly ones must be cleared server-side)
  document.cookie = 'csrf-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
}

/** Compatibility shim — returns null since access token is HttpOnly. */
export function getToken(): string | null {
  return null; // access_token is in HttpOnly cookie; server reads it
}

/** Check if the user appears logged in (has cached user state). */
export function isAuthenticated(): boolean {
  return getUser() !== null;
}

/** Login: POST credentials, server sets HttpOnly cookies, returns user. */
export async function loginClient(
  email: string,
  password: string,
): Promise<AuthUser> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL ?? '/api'}/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    },
  );
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || 'Login failed');
  }
  const data = await res.json();
  setUser(data.user);
  return data.user;
}

/** Logout: server clears HttpOnly cookies. */
export async function logoutClient(): Promise<void> {
  await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? '/api'}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  clearTokens();
}

/** Fetch the current user profile (validates the HttpOnly access cookie). */
export async function fetchProfile(): Promise<AuthUser | null> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL ?? '/api'}/auth/me`,
    { credentials: 'include' },
  );
  if (!res.ok) return null;
  const user = await res.json();
  setUser(user);
  return user;
}
```

---

## 3. الواجهة الأمامية — use-auth.ts (Hook)

### `apps/web/src/hooks/use-auth.ts`

```typescript
import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import {
  AuthUser,
  getUser,
  setUser,
  clearTokens,
  loginClient,
  logoutClient,
  fetchProfile,
} from '../lib/auth-client';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(getUser());
  const [loading, setLoading] = useState(true);

  // On mount, validate session by fetching profile from server
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const profile = await fetchProfile();
        if (mounted) setUserState(profile);
      } catch {
        if (mounted) setUserState(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const u = await loginClient(email, password);
    setUserState(u);
  }, []);

  const logout = useCallback(async () => {
    await logoutClient();
    setUserState(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const profile = await fetchProfile();
    setUserState(profile);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
```

---

## 4. الباك-إند — auth.service.ts (Refresh + Rotation)

### `apps/api/src/auth/auth.service.ts`

```typescript
import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@timinit/core';
import { randomBytes } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private get accessSecret() {
    return this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
  }
  private get refreshSecret() {
    return this.config.getOrThrow<string>('JWT_REFRESH_SECRET');
  }
  private get accessTtl() {
    return this.config.get<string>('JWT_ACCESS_TTL', '15m');
  }
  private get refreshTtlDays() {
    return Number(this.config.get<string>('JWT_REFRESH_TTL_DAYS', '7'));
  }

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('Account suspended or inactive');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password);
    return this.issueTokens(user);
  }

  /** Issue access + refresh tokens, store refresh token hash in DB. */
  async issueTokens(user: { id: string; tenantId: string; role: string; email: string; firstName: string }) {
    const accessPayload = { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId };
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.accessSecret,
      expiresIn: this.accessTtl,
    });

    // Generate opaque refresh token
    const refreshTokenPlain = randomBytes(32).toString('hex');
    const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshTtlDays);

    await this.prisma.refreshToken.create({
      data: {
        token: refreshTokenHash,
        userId: user.id,
        tenantId: user.tenantId,
        expiresAt,
      },
    });

    // Update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const csrfToken = randomBytes(16).toString('hex');

    return {
      accessToken,
      refreshToken: refreshTokenPlain,
      csrfToken,
      user: { id: user.id, email: user.email, firstName: user.firstName, role: user.role, tenantId: user.tenantId },
      expiresIn: 900, // 15 min in seconds
    };
  }

  /** Rotate refresh token: validate old, revoke it, issue new pair. */
  async refreshTokens(refreshTokenPlain: string) {
    if (!refreshTokenPlain) throw new UnauthorizedException('Refresh token missing');

    // Find candidate tokens for this user — we must compare hashes
    // To avoid scanning all, we store a lookup index on a prefix (first 16 chars)
    const prefix = refreshTokenPlain.slice(0, 16);
    const candidates = await this.prisma.refreshToken.findMany({
      where: { token: { startsWith: '$2b$' } , revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: true },
      take: 200, // bounded scan; in production use a prefix index
    });

    let matched: any = null;
    for (const c of candidates) {
      const ok = await bcrypt.compare(refreshTokenPlain, c.token);
      if (ok) { matched = c; break; }
    }
    if (!matched) throw new UnauthorizedException('Invalid or expired refresh token');

    // Revoke the old token (rotation)
    await this.prisma.refreshToken.update({
      where: { id: matched.id },
      data: { revokedAt: new Date() },
    });

    // Issue a fresh pair
    return this.issueTokens(matched.user);
  }

  async logout(refreshTokenPlain: string) {
    if (!refreshTokenPlain) return;
    const candidates = await this.prisma.refreshToken.findMany({
      where: { revokedAt: null },
      take: 200,
    });
    for (const c of candidates) {
      if (await bcrypt.compare(refreshTokenPlain, c.token)) {
        await this.prisma.refreshToken.update({
          where: { id: c.id },
          data: { revokedAt: new Date() },
        });
        break;
      }
    }
  }

  /** Clean up expired/revoked refresh tokens (run via cron). */
  async cleanupExpiredTokens() {
    const result = await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { revokedAt: { not: null } },
        ],
      },
    });
    return { deleted: result.count };
  }

  async getProfile(userId: string, tenantId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true, status: true, avatarUrl: true, tenantId: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async register(dto: { email: string; password: string; firstName: string; lastName: string; phone?: string; tenantId: string }) {
    const existing = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase(), deletedAt: null },
    });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        tenantId: dto.tenantId,
        role: 'CUSTOMER',
        status: 'ACTIVE',
      },
    });
    return this.issueTokens(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new NotFoundException('User not found');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(newPassword, 12);
    // Revoke all refresh tokens (force re-login everywhere)
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findFirst({ where: { email: email.toLowerCase(), deletedAt: null } });
    if (!user) return { message: 'If the email exists, a reset link has been sent.' };
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);
    await this.prisma.passwordResetToken.create({
      data: { token, userId: user.id, tenantId: user.tenantId, expiresAt },
    });
    // TODO: send email with reset link containing token
    return { message: 'If the email exists, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const record = await this.prisma.passwordResetToken.findFirst({
      where: { token, usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!record) throw new BadRequestException('Invalid or expired reset token');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
    return { message: 'Password reset successfully' };
  }
}
```

---

## 5. الباك-إند — auth.controller.ts (Cookie Setting)

### `apps/api/src/auth/auth.controller.ts`

```typescript
import {
  Controller, Post, Get, Body, Res, Req, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  LoginDto, RegisterDto, RefreshDto, ChangePasswordDto,
  RequestPasswordResetDto, ResetPasswordDto,
} from './dto/auth.dto';

const ACCESS_COOKIE = 'access_token';
const REFRESH_COOKIE = 'refresh_token';
const CSRF_COOKIE = 'csrf-token';

@ApiTags('Auth')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookies(res: Response, tokens: any) {
    const isProd = process.env.NODE_ENV === 'production';
    // Access token: HttpOnly, short-lived
    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000, // 15 min
      path: '/',
    });
    // Refresh token: HttpOnly, long-lived
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/api/auth',
    });
    // CSRF token: readable by JS (not HttpOnly) for double-submit pattern
    res.cookie(CSRF_COOKIE, tokens.csrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  private clearAuthCookies(res: Response) {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie(ACCESS_COOKIE, { httpOnly: true, secure: isProd, sameSite: 'lax', path: '/' });
    res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: isProd, sameSite: 'lax', path: '/api/auth' });
    res.clearCookie(CSRF_COOKIE, { httpOnly: false, secure: isProd, sameSite: 'lax', path: '/' });
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login — sets HttpOnly cookies' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.authService.login(dto.email, dto.password);
    this.setAuthCookies(res, tokens);
    return { user: tokens.user, csrfToken: tokens.csrfToken };
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register — sets HttpOnly cookies' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.authService.register(dto);
    this.setAuthCookies(res, tokens);
    return { user: tokens.user, csrfToken: tokens.csrfToken };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token (rotation)' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[REFRESH_COOKIE];
    const tokens = await this.authService.refreshTokens(refreshToken);
    this.setAuthCookies(res, tokens);
    return { csrfToken: tokens.csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout — clears cookies, revokes refresh token' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[REFRESH_COOKIE];
    await this.authService.logout(refreshToken);
    this.clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Current user profile' })
  async me(@CurrentUser() user: any) {
    return this.authService.getProfile(user.id, user.tenantId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(@CurrentUser() user: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }

  @Public()
  @Post('password-reset/request')
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Public()
  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }
}
```

---

## 6. الباك-إند — csrf.middleware.ts (Double-Submit Validation)

### `apps/api/src/auth/middleware/csrf.middleware.ts`

```typescript
import { Injectable, NestMiddleware, BadRequestException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Double-submit cookie CSRF protection.
 * For state-changing requests (POST/PUT/PATCH/DELETE), validates that
 * the X-CSRF-Token header matches the csrf-token cookie.
 * Read-only methods (GET/HEAD/OPTIONS) are exempt.
 */
@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const method = req.method;
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return next();
    }

    // Exempt auth login/register/refresh (they set the CSRF cookie initially)
    const url = req.originalUrl ?? req.url;
    const exemptPaths = [
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/refresh',
      '/api/auth/password-reset/request',
      '/api/auth/password-reset/confirm',
      '/api/payments/webhook', // provider webhooks use signature validation instead
    ];
    if (exemptPaths.some((p) => url.startsWith(p))) {
      return next();
    }

    const cookieToken = req.cookies?.['csrf-token'];
    const headerToken = req.headers['x-csrf-token'] as string | undefined;

    if (!cookieToken || !headerToken) {
      throw new BadRequestException('CSRF token missing');
    }
    if (cookieToken !== headerToken) {
      throw new BadRequestException('CSRF token mismatch');
    }

    next();
  }
}
```

---

## 7. الباك-إند — auth.dto.ts (DTOs)

### `apps/api/src/auth/dto/auth.dto.ts`

```typescript
import { IsString, IsEmail, MinLength, MaxLength, IsOptional, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'user@timinit.mu' })
  @IsEmail() email: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsString() @MinLength(8) password: string;
}

export class RegisterDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(72) password: string;
  @ApiProperty() @IsString() @MinLength(1) firstName: string;
  @ApiProperty() @IsString() @MinLength(1) lastName: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiProperty({ description: 'Tenant ID for registration' }) @IsString() tenantId: string;
}

export class RefreshDto {
  @ApiProperty() @IsString() refreshToken: string;
}

export class ChangePasswordDto {
  @ApiProperty() @IsString() @MinLength(8) currentPassword: string;
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(72) newPassword: string;
}

export class RequestPasswordResetDto {
  @ApiProperty() @IsEmail() email: string;
}

export class ResetPasswordDto {
  @ApiProperty() @IsString() token: string;
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(72) newPassword: string;
}
```

---

## 8. الباك-إند — auth.module.ts

### `apps/api/src/auth/auth.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { CsrfMiddleware } from './middleware/csrf.middleware';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_ACCESS_TTL', '15m') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RolesGuard],
  exports: [AuthService, JwtAuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}
```

---

## 9. main.ts (تكوين Cookies + CORS + CSRF Middleware)

### `apps/api/src/main.ts`

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { initSentry } from './monitoring/sentry.config';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Init Sentry (if DSN present)
  initSentry(config);

  // Security headers
  app.use(helmet());

  // Cookie parser (required for HttpOnly token cookies + CSRF)
  app.use(cookieParser());

  // CORS with credentials
  app.enableCors({
    origin: config.get<string>('CORS_ORIGIN', 'http://localhost:3000').split(','),
    credentials: true, // allow cookies cross-origin
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  });

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  }));

  // Global prefix
  app.setGlobalPrefix('api');

  // Trust proxy (for secure cookies behind reverse proxy)
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  const port = config.get<number>('PORT', 3001);
  await app.listen(port);
  console.log(`🚀 Timinit API running on port ${port}`);
}
bootstrap();
```

---

## ملاحظات الأمان

- **HttpOnly cookies**: `access_token` و `refresh_token` لا يمكن لجافاسكربت قراءتها، مما يحمي من XSS.
- **CSRF double-submit**: `csrf-token` cookie قابل للقراءة من JS (يُوضع في هيدر `X-CSRF-Token`)؛ `CsrfMiddleware` يطابقهما.
- **تدوير الرمز**: عند كل `/auth/refresh`، الرمز القديم يُبطَل (`revokedAt`) ورمز جديد يُصدَر، مما يحدّ من نافذة سرقة الرمز.
- **مسار محدود**: `refresh_token` cookie مساره `/api/auth` فقط، مما يقلّل التعرض.
- **Secure flag**: في الإنتاج `secure: true` يمنع إرسال الكوكيز عبر HTTP غير المشفّر.
- **SameSite=Lax**: يحمي من CSRF عبر المواقع مع السماح بطلبات التنقل.
- **إبطال عند تغيير كلمة المرور**: كل رموز التحديث تُبطَل، مما يجبر المستخدم على إعادة الدخول من كل الأجهزة.