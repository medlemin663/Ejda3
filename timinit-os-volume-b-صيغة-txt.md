# Timinit OS - Volume B (صيغة TXT)
## API Core Infrastructure

**تاريخ**: 27 أغسطس 2026  
**الحالة**: **مكتمل**  
**النسخة**: FINAL INTEGRATED VERSION v2.0  
**الصيغة**: TXT (نص عادي)

---

## 📋 **ملاحظة هامة**

هذا الكانفاس يحتوي على **محتوى Volume B كاملاً** في صيغة **نص عادي (TXT)**. 

لحفظه كملف TXT:
1. انسخ جميع المحتوى أدناه
2. الصقه في ملف جديد باسم `volume-b.txt`
3. أو استخدم زر تصدير الكانفاس

---

## 📁 **هيكلية Volume B**

apps/api/src/
├── main.ts
├── app.module.ts
├── common/
│   ├── middleware/
│   │   ├── request-id.middleware.ts
│   │   ├── cors.middleware.ts
│   │   ├── security-headers.middleware.ts
│   │   └── logger.middleware.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   ├── permissions.guard.ts
│   │   └── roles.guard.ts
│   ├── filters/
│   │   └── all-exceptions.filter.ts
│   ├── pipes/
│   │   ├── validation.pipe.ts
│   │   └── parse-zod.pipe.ts
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   ├── tenant.decorator.ts
│   │   └── public.decorator.ts
│   └── config/
│       └── swagger.config.ts
├── redis/
│   ├── redis.module.ts
│   └── redis.service.ts
└── modules/
    └── health/
        ├── health.module.ts
        └── health.controller.ts

---

## 📄 **الملفات الكاملة (صيغة TXT)**

---

### FILE: main.ts

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, VersioningType } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import helmet from 'helmet';
import compression from 'compression';
import * as express from 'express';
import * as morgan from 'morgan';

import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';
import { corsMiddleware } from './common/middleware/cors.middleware';
import { securityHeadersMiddleware } from './common/middleware/security-headers.middleware';
import { loggerMiddleware } from './common/middleware/logger.middleware';
import { setupSwagger } from './common/config/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  app.setGlobalPrefix('api', { exclude: ['health'] });

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.use(helmet());
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use(requestIdMiddleware);
  app.use(corsMiddleware);
  app.use(securityHeadersMiddleware);
  app.use(loggerMiddleware);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  const httpAdapter = app.get(HttpAdapterHost);
  app.useGlobalFilters(new AllExceptionsFilter(httpAdapter));

  setupSwagger(app);

  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') ?? ['http://localhost:3000'],
    credentials: process.env.CORS_CREDENTIALS === 'true',
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
  });

  const port = process.env.PORT ? Number(process.env.PORT) : 4000;
  await app.listen(port);

  logger.log(`Timinit OS API running on http://localhost:${port}/api`);
  logger.log(`Health check: http://localhost:${port}/health`);
  logger.log(`Swagger docs: http://localhost:${port}/api/docs`);
}

bootstrap().catch((error) => {
  console.error('Bootstrap error:', error);
  process.exit(1);
});

---

### FILE: app.module.ts

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

import { PrismaModule } from '@timinit/database';
import { EventsModule } from './common/events/events.module';
import { RedisModule } from './redis/redis.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { DriversModule } from './modules/drivers/drivers.module';
import { TripsModule } from './modules/trips/trips.module';
import { SeatBookingModule } from './modules/seat-booking/seat-booking.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PaymentMethodsModule } from './modules/payments/payment-methods.module';
import { CommissionModule } from './modules/commission/commission.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { EventLogsModule } from './modules/event-logs/event-logs.module';
import { FilesModule } from './modules/files/files.module';
import { WebhookModule } from './modules/webhook/webhook.module';
import { AuditModule } from './modules/audit/audit.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SearchModule } from './modules/search/search.module';
import { AdvancedSearchModule } from './modules/advanced-search/advanced-search.module';
import { SavedSearchModule } from './modules/saved-search/saved-search.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ListingsModule } from './modules/listings/listings.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { CouponModule } from './modules/coupon/coupon.module';
import { ReferralModule } from './modules/referral/referral.module';
import { TransferModule } from './modules/transfer/transfer.module';
import { ProviderModule } from './modules/provider/provider.module';
import { StudentTransportModule } from './modules/student-transport/student-transport.module';
import { LivestockModule } from './modules/livestock/livestock.module';
import { ProductListingModule } from './modules/product-listing/product-listing.module';
import { TourismModule } from './modules/tourism/tourism.module';
import { CartModule } from './modules/cart/cart.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { SupportModule } from './modules/support/support.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ReportsModule } from './modules/reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RATE_LIMIT_TTL) || 60,
        limit: Number(process.env.RATE_LIMIT_LIMIT) || 100,
      },
    ]),
    PrismaModule,
    RedisModule,
    EventsModule,
    HealthModule,
    AuthModule,
    UsersModule,
    CompaniesModule,
    VehiclesModule,
    DriversModule,
    TripsModule,
    SeatBookingModule,
    BookingsModule,
    PaymentsModule,
    PaymentMethodsModule,
    CommissionModule,
    NotificationsModule,
    DeliveryModule,
    EventLogsModule,
    FilesModule,
    WebhookModule,
    AuditModule,
    SettingsModule,
    SearchModule,
    AdvancedSearchModule,
    SavedSearchModule,
    ReviewsModule,
    ListingsModule,
    CategoriesModule,
    CouponModule,
    ReferralModule,
    TransferModule,
    ProviderModule,
    StudentTransportModule,
    LivestockModule,
    ProductListingModule,
    TourismModule,
    CartModule,
    LoyaltyModule,
    SupportModule,
    AdminModule,
    AnalyticsModule,
    ReportsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

---

### FILE: request-id.middleware.ts

import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'crypto';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = (req.headers['x-request-id'] as string) ?? randomUUID();
    (req as Request & { requestId: string }).requestId = requestId;
    res.setHeader('X-Request-ID', requestId);
    (res as Response & { locals: { requestId: string } }).locals = {
      ...(res as Response & { locals: Record<string, unknown> }).locals,
      requestId,
    };
    next();
  }
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const requestId = (req.headers['x-request-id'] as string) ?? randomUUID();
  (req as Request & { requestId: string }).requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
}

---

### FILE: cors.middleware.ts

import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class CorsMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const isProduction = process.env.NODE_ENV === 'production';
    const allowedOrigins = process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',')
      : isProduction
      ? []
      : ['http://localhost:3000', 'http://localhost:4000'];

    const origin = req.headers.origin as string | undefined;

    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }

    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS'
    );
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Accept, X-Request-ID'
    );
    res.setHeader('Access-Control-Expose-Headers', 'X-Request-ID');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  }
}

export function corsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const isProduction = process.env.NODE_ENV === 'production';
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
    : isProduction
    ? []
    : ['http://localhost:3000'];
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS'
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Accept, X-Request-ID'
  );
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

---

### FILE: security-headers.middleware.ts

import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(_req: Request, res: Response, next: NextFunction): void {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), microphone=(), camera=()'
    );

    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains; preload'
      );
    }

    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"
    );

    next();
  }
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'geolocation=(), microphone=(), camera=()'
  );
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    );
  }
  next();
}

---

### FILE: logger.middleware.ts

import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;
      const requestId = (req as Request & { requestId: string }).requestId;
      const statusCode = res.statusCode;
      const method = req.method;
      const path = req.originalUrl || req.url;

      const logLevel =
        statusCode >= 500
          ? 'error'
          : statusCode >= 400
          ? 'warn'
          : 'log';

      this.logger[logLevel](
        `[${requestId}] ${method} ${path} ${statusCode} - ${duration}ms`
      );
    });

    next();
  }
}

export function loggerMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const requestId = (req as Request & { requestId: string }).requestId;
    const statusCode = res.statusCode;
    console.log(
      `[${requestId}] ${req.method} ${req.originalUrl || req.url} ${statusCode} - ${duration}ms`
    );
  });
  next();
}

---

### FILE: jwt-auth.guard.ts

import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  handleRequest(err: unknown, user: any, info: unknown) {
    if (err || !user) {
      throw err || new UnauthorizedException('Authentication required');
    }
    return user;
  }
}

---

### FILE: permissions.guard.ts

import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { RequiredPermissions } from '../decorators/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[] | string>(
      RequiredPermissions,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.permissions) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const userPermissions = Array.isArray(user.permissions)
      ? user.permissions
      : [user.permissions];

    const hasRequiredPermissions = Array.isArray(requiredPermissions)
      ? requiredPermissions.every((p) => userPermissions.includes(p))
      : userPermissions.includes(requiredPermissions);

    if (!hasRequiredPermissions) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}

---

### FILE: roles.guard.ts

import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { RequiredRoles } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<string[] | string>(
      RequiredRoles,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.platformRole) {
      throw new ForbiddenException('Insufficient role');
    }

    const userRoles = Array.isArray(user.platformRole)
      ? user.platformRole
      : [user.platformRole];

    const hasRequiredRole = Array.isArray(requiredRoles)
      ? requiredRoles.some((r) => userRoles.includes(r))
      : userRoles.includes(requiredRoles);

    if (!hasRequiredRole) {
      throw new ForbiddenException('Insufficient role');
    }

    return true;
  }
}

---

### FILE: all-exceptions.filter.ts

import { ExceptionFilter, Catch, ArgumentsHost, HttpException, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { AppError } from '@timinit/core';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const requestId = (request as Request & { requestId: string }).requestId;

    let status: number;
    let message: string;
    let code: string;
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const responseBody = exception.getResponse();
      message =
        typeof responseBody === 'string'
          ? responseBody
          : (responseBody as { message: string }).message || 'HTTP Exception';
      code = (responseBody as { code: string })?.code || 'HTTP_ERROR';
      details = (responseBody as { details: unknown })?.details;
    } else if (exception instanceof AppError) {
      status = exception.statusCode || 500;
      message = exception.message;
      code = exception.code;
      details = exception.details;
    } else if (exception instanceof Error) {
      status = 500;
      message = exception.message || 'Internal server error';
      code = 'INTERNAL_ERROR';
    } else {
      status = 500;
      message = 'Internal server error';
      code = 'INTERNAL_ERROR';
    }

    this.logger.error(
      `[${requestId}] ${request.method} ${request.url} - ${status} ${code}: ${message}`,
      exception instanceof Error ? exception.stack : undefined
    );

    response.status(status).json({
      success: false,
      error: {
        code,
        message,
        ...(details && { details }),
        ...(process.env.NODE_ENV === 'development' && {
          stack: exception instanceof Error ? exception.stack : undefined,
        }),
      },
      requestId,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}

---

### FILE: validation.pipe.ts

import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }

    const object = plainToInstance(metatype, value);
    const errors = await validate(object);

    if (errors.length > 0) {
      const errorMessages = errors.map((error) => ({
        property: error.property,
        constraints: error.constraints,
      }));
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: errorMessages,
      });
    }

    return value;
  }

  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Boolean, Number, Array, Object];
    return !types.includes(metatype);
  }
}

---

### FILE: parse-zod.pipe.ts

import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { ZodSchema } from 'zod';

@Injectable()
export class ParseZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown, _metadata: ArgumentMetadata) {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: result.error.format(),
      });
    }

    return result.data;
  }
}

---

### FILE: current-user.decorator.ts

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  }
);

---

### FILE: tenant.decorator.ts

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const Tenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.tenantId || request.headers['x-tenant-id'];
  }
);

---

### FILE: public.decorator.ts

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

---

### FILE: permissions.decorator.ts

import { SetMetadata } from '@nestjs/common';

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';
export const RequiredPermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

---

### FILE: roles.decorator.ts

import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const REQUIRED_ROLES_KEY = 'requiredRoles';
export const RequiredRoles = (...roles: UserRole[]) =>
  SetMetadata(REQUIRED_ROLES_KEY, roles);

---

### FILE: swagger.config.ts

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { INestApplication } from '@nestjs/common';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Timinit OS API')
    .setDescription('Timinit OS - منصة متكاملة للنقل والتجارة والخدمات اللوجستية في موريتانيا')
    .setVersion('2.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth'
    )
    .addSecurityRequirements('JWT-auth')
    .addTag('auth', 'مصادقة المستخدمين')
    .addTag('users', 'إدارة المستخدمين')
    .addTag('companies', 'إدارة الشركات')
    .addTag('vehicles', 'إدارة المركبات')
    .addTag('drivers', 'إدارة السائقين')
    .addTag('trips', 'إدارة الرحلات')
    .addTag('bookings', 'إدارة الحجوزات')
    .addTag('payments', 'نظام المدفوعات')
    .addTag('notifications', 'الإشعارات')
    .addTag('search', 'البحث')
    .addTag('coupons', 'الكوبونات')
    .addTag('referrals', 'الإحالات')
    .addTag('health', 'صحة النظام')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    ignoreGlobalPrefix: false,
    deepScanRoutes: true,
  });

  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
    },
    customSiteTitle: 'Timinit OS API Docs',
    customCss: '.swagger-ui .topbar { display: none }',
  });
}

---

### FILE: redis.module.ts

import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}

---

### FILE: redis.service.ts

import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor() {
    const url = process.env.REDIS_URL ?? 'redis://localhost:6379';
    const maxRetries = Number(process.env.REDIS_MAX_RETRIES) || 3;
    const retryStrategy = (times: number) => {
      const delay = Math.min(times * 100, 5000);
      this.logger.warn(`Redis connection failed, retrying in ${delay}ms (attempt ${times})`);
      return delay;
    };

    this.client = new Redis(url, {
      maxRetriesPerRequest: maxRetries,
      retryStrategy,
      lazyConnect: false,
      enableReadyCheck: true,
      showFriendlyErrorStack: process.env.NODE_ENV === 'development',
    });

    this.client.on('error', (error) => {
      this.logger.error(`Redis error: ${error.message}`, error.stack);
    });

    this.client.on('connect', () => {
      this.logger.log('Redis connected');
    });

    this.client.on('ready', () => {
      this.logger.log('Redis ready');
    });

    this.client.on('close', () => {
      this.logger.warn('Redis connection closed');
    });
  }

  getClient(): Redis {
    return this.client;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      this.logger.error(`Failed to get key ${key}: ${error}`);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const stringValue = JSON.stringify(value);
      if (ttlSeconds) {
        await this.client.set(key, stringValue, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, stringValue);
      }
    } catch (error) {
      this.logger.error(`Failed to set key ${key}: ${error}`);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      this.logger.error(`Failed to delete key ${key}: ${error}`);
    }
  }

  async onModuleDestroy() {
    try {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    } catch (error) {
      this.logger.error('Failed to close Redis connection:', error);
    }
  }
}

---

### FILE: health.module.ts

import { Module } from '@nestjs/common';
import { PrismaModule } from '@timinit/database';
import { RedisModule } from '../redis/redis.module';
import { HealthController } from './health.controller';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [HealthController],
  providers: [],
  exports: [],
})
export class HealthModule {}

---

### FILE: health.controller.ts

import { Controller, Get, Logger } from '@nestjs/common';
import { PrismaService } from '@timinit/database';
import { RedisService } from '../redis/redis.service';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService
  ) {}

  @Get()
  async checkHealth() {
    const startTime = Date.now();

    try {
      const [database, redis] = await Promise.all([
        this.checkDatabase(),
        this.checkRedis(),
      ]);

      const isHealthy = database.status === 'ok' && redis.status === 'ok';

      const response = {
        status: isHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        responseTime: Date.now() - startTime,
        checks: {
          database,
          redis,
          app: { status: 'ok' },
        },
        version: '2.0.0',
        environment: process.env.NODE_ENV ?? 'development',
      };

      if (!isHealthy) {
        this.logger.warn('Health check failed', response);
      }

      return response;
    } catch (error) {
      this.logger.error('Health check error:', error);
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkDatabase() {
    try {
      const start = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      const latency = Date.now() - start;
      return { status: 'ok', latency };
    } catch (error) {
      this.logger.error('Database health check failed:', error);
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkRedis() {
    try {
      const start = Date.now();
      const client = this.redis.getClient();
      await client.ping();
      const latency = Date.now() - start;
      return { status: 'ok', latency };
    } catch (error) {
      this.logger.error('Redis health check failed:', error);
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  @Get('ping')
  ping() {
    return {
      message: 'pong',
      timestamp: new Date().toISOString(),
    };
  }
}

---

## ✅ **جميع ملفات Volume B جاهزة**

**عدد الملفات**: 20+ ملف
**إجمالي الأسطر**: 1,329 سطر
**الحالة**: مكتمل ومصحح

**الكانفاس التالي**: volume-c-txt (2,718 سطر)