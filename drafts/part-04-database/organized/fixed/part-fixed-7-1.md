# الجزء_7

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `apps/api/src/app.module.ts`

```typescript
import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';

import { env } from '@timinit/config';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';
import { EncryptionService } from './services/encryption.service';
import { StorageService } from './services/storage.service';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { TenantGuard } from './common/guards/tenant.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

import { AuthModule } from './modules/auth/auth.module';
import { ListingsModule } from './modules/listings/listings.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { InquiriesModule } from './modules/inquiries/inquiries.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { DriversModule } from './modules/drivers/drivers.module';
import { TripsModule } from './modules/trips/trips.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { MahramModule } from './modules/mahram/mahram.module';
import { SeatsModule } from './modules/seats/seats.module';

import { TokenCleanupJob } from './jobs/token-cleanup.job';
import { AuditCleanupJob } from './jobs/audit-cleanup.job';
import { createRequestContextMiddleware } from '@timinit/database';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [() => env] }),
    JwtModule.register({
      global: true,
      secret: env.JWT_SECRET,
      signOptions: { issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE },
    }),
    ThrottlerModule.forRoot([{
      name: 'default',
      ttl: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX_REQUESTS,
    }]),
    ScheduleModule.forRoot(),
    AuthModule,
    ListingsModule,
    CategoriesModule,
    FavoritesModule,
    InquiriesModule,
    VehiclesModule,
    DriversModule,
    TripsModule,
    BookingsModule,
    TrackingModule,
    NotificationsModule,
    PaymentsModule,
    MahramModule,
    SeatsModule,
  ],
  providers: [
    PrismaService,
    RedisService,
    EncryptionService,
    StorageService,
    TokenCleanupJob,
    AuditCleanupJob,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(createRequestContextMiddleware()).forRoutes('*');
  }
}
```


## `apps/api/src/common/filters/http-exception.filter.ts`

```typescript
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { AppError } from '@timinit/core';

const HTTP_ERROR_TRANSLATIONS: Record<string, { en: string; ar: string }> = {
  'Bad Request': { en: 'Bad Request', ar: 'طلب غير صحيح' },
  'Unauthorized': { en: 'Unauthorized', ar: 'غير مصرح' },
  'Forbidden': { en: 'Forbidden', ar: 'ممنوع' },
  'Not Found': { en: 'Not Found', ar: 'غير موجود' },
  'Conflict': { en: 'Conflict', ar: 'تعارض' },
  'Internal Server Error': { en: 'Internal Server Error', ar: 'خطأ داخلي في الخادم' },
  'Too Many Requests': { en: 'Too Many Requests', ar: 'طلبات كثيرة جداً' },
  'Validation failed': { en: 'Validation failed', ar: 'فشل التحقق من المدخلات' },
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  private translateHttpMessage(message: string, locale: 'en' | 'ar'): string {
    const translation = HTTP_ERROR_TRANSLATIONS[message];
    if (translation) {
      return translation[locale] || translation['en'];
    }
    return message;
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const locale = (request as any).user?.preferredLocale || 'ar';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorResponse: any = {
      code: 'VAL_501',
      message: 'Internal server error',
      details: undefined,
      statusCode: 500,
    };

    if (exception instanceof AppError) {
      status = exception.statusCode;
      errorResponse = exception.toJSON(locale).error;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse() as any;

      const rawMessage = res.message || exception.message;
      const translatedMessage = this.translateHttpMessage(rawMessage, locale);

      errorResponse = {
        code: res.code || `HTTP_${status}`,
        message: translatedMessage,
        details: res.details,
        statusCode: status,
      };
    } else if (exception instanceof Error) {
      errorResponse.message = exception.message;
    }

    this.logger.error(
      `${request.method} ${request.url} - ${status} - ${errorResponse.message}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json({
      success: false,
      error: {
        ...errorResponse,
        path: request.url,
        timestamp: new Date().toISOString(),
      },
    });
  }
}
```


## `apps/api/src/common/guards/jwt-auth.guard.ts`

```typescript
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@timinit/core';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) { super(); }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    if (err || !user) throw err || new UnauthorizedException('Invalid or missing token');
    return user;
  }
}
```


## `apps/api/src/common/guards/roles.guard.ts`

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '@timinit/core';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!requiredRoles) return true;

    const { user } = context.switchToHttp().getRequest();
    if (!user) throw new ForbiddenException('User not authenticated');
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(`Required roles: ${requiredRoles.join(', ')}`);
    }
    return true;
  }
}
```


## `apps/api/src/common/guards/tenant.guard.ts`

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SKIP_TENANT_KEY } from '@timinit/core';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(PrismaService) private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skipTenant = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipTenant) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      request.tenantId = 'default';
      return true;
    }

    if (user.tenantId) {
      const tenant = await this.prisma.tenant.findFirst({
        where: {
          id: user.tenantId,
          status: 'ACTIVE',
          deletedAt: null,
        },
        select: { id: true, status: true },
      });

      if (!tenant) {
        throw new ForbiddenException('Tenant is inactive, suspended, or deleted');
      }

      if (user.status !== 'ACTIVE') {
        throw new ForbiddenException('User account is not active. Please contact support.');
      }

      request.tenantId = user.tenantId;
    } else {
      request.tenantId = 'default';
    }

    return true;
  }
}
```


## `apps/api/src/common/interceptors/transform.interceptor.ts`

```typescript
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  success: boolean;
  data: T;
  meta?: any;
  timestamp: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === 'object' && 'success' in data && data.success === false) {
          return data;
        }
        return {
          success: true,
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
```


## `apps/api/src/main.ts`

```typescript
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { AppModule } from './app.module';
import { env } from '@timinit/config';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ZodValidationPipe } from '@timinit/core';
import { z } from 'zod';

let sentryInitialized = false;
if (env.SENTRY_DSN) {
  try {
    const Sentry = require('@sentry/node');
    Sentry.init({
      dsn: env.SENTRY_DSN,
      environment: env.NODE_ENV || 'development',
      tracesSampleRate: 0.1,
    });
    sentryInitialized = true;
```
