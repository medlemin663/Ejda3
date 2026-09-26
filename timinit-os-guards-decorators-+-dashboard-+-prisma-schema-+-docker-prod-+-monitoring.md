# Guards / Decorators + Dashboard + Prisma Schema + Docker Prod + Monitoring

يتضمن: الحواجز (Guards) والمزخرفات (Decorators) المُشار إليها في كل المتحكمات، وحدة Dashboard، إضافات Prisma schema (RefreshToken / PasswordResetToken / EmailVerificationToken / csrfToken)، إعدادات Docker للإنتاج، وإعداد المراقبة (Sentry / Prometheus).

---

## 1. Guards

### `apps/api/src/auth/guards/jwt-auth.guard.ts`

```typescript
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PrismaService } from '@timinit/core';

@Injectable()
export class JwtAuthGuard {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromCookies(request) ?? this.extractBearer(request);
    if (!token) throw new UnauthorizedException('Authentication token missing');

    try {
      const payload = await this.jwt.verifyAsync(token, { secret: process.env.JWT_ACCESS_SECRET });
      // Verify user still exists and is active
      const user = await this.prisma.user.findFirst({
        where: { id: payload.sub, deletedAt: null, status: 'ACTIVE' },
        select: { id: true, tenantId: true, role: true, email: true, firstName: true },
      });
      if (!user) throw new UnauthorizedException('User not found or inactive');
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractTokenFromCookies(request: any): string | undefined {
    return request?.cookies?.['access_token'];
  }

  private extractBearer(request: any): string | undefined {
    const header = request?.headers?.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7);
    return undefined;
  }
}
```

### `apps/api/src/auth/guards/roles.guard.ts`

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // No @Roles() decorator => any authenticated user is allowed
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) throw new ForbiddenException('User not authenticated');

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(`Insufficient role. Required: ${requiredRoles.join(', ')}`);
    }
    return true;
  }
}
```

### `apps/api/src/auth/guards/csrf.guard.ts` (إضافي - للحماية على الـ mutations)

```typescript
import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';

/**
 * Double-submit cookie CSRF protection.
 * Validates that X-CSRF-Token header matches the csrf-token cookie.
 * Applied to state-changing methods (POST/PUT/PATCH/DELETE).
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const method = request.method;
    // Read-only methods are exempt
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;

    const cookieToken = request?.cookies?.['csrf-token'];
    const headerToken = request?.headers?.['x-csrf-token'];
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      throw new BadRequestException('CSRF token mismatch');
    }
    return true;
  }
}
```

---

## 2. Decorators

### `apps/api/src/auth/decorators/public.decorator.ts`

```typescript
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

### `apps/api/src/auth/decorators/roles.decorator.ts`

```typescript
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
```

### `apps/api/src/auth/decorators/current-user.decorator.ts`

```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: keyof any | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
```

### `apps/api/src/auth/decorators/tenant.decorator.ts`

```typescript
import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';

/**
 * Extracts tenantId from the authenticated user attached by JwtAuthGuard.
 */
export const Tenant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    const tenantId = request.user?.tenantId;
    if (!tenantId) throw new UnauthorizedException('Tenant context missing');
    return tenantId;
  },
);
```

---

## 3. Dashboard Module

### `apps/api/src/dashboard/dashboard.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '@timinit/core';
import { BookingStatus, PaymentStatus, TripStatus, UserStatus } from '@prisma/client';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(tenantId: string) {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());

    const [
      totalUsers, activeUsers, totalTrips, activeTrips, completedTrips,
      totalBookings, pendingBookings, confirmedBookings,
      totalPaymentsMinor, successfulPayments, pendingPayments,
      tripsThisWeek, bookingsThisWeek, revenueThisMonthMinor,
    ] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.user.count({ where: { tenantId, deletedAt: null, status: UserStatus.ACTIVE } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, status: { in: [TripStatus.SCHEDULED, TripStatus.BOARDING, TripStatus.IN_PROGRESS] } } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, status: TripStatus.COMPLETED } }),
      this.prisma.booking.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.booking.count({ where: { tenantId, deletedAt: null, status: BookingStatus.PENDING } }),
      this.prisma.booking.count({ where: { tenantId, deletedAt: null, status: BookingStatus.CONFIRMED } }),
      this.prisma.payment.aggregate({ where: { tenantId, status: PaymentStatus.SUCCESS }, _sum: { amountMinor: true } }),
      this.prisma.payment.count({ where: { tenantId, status: PaymentStatus.SUCCESS } }),
      this.prisma.payment.count({ where: { tenantId, status: PaymentStatus.PENDING } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, createdAt: { gte: startOfWeek } } }),
      this.prisma.booking.count({ where: { tenantId, deletedAt: null, createdAt: { gte: startOfWeek } } }),
      this.prisma.payment.aggregate({
        where: { tenantId, status: PaymentStatus.SUCCESS, paidAt: { gte: startOfMonth } },
        _sum: { amountMinor: true },
      }),
    ]);

    return {
      users: { total: totalUsers, active: activeUsers },
      trips: { total: totalTrips, active: activeTrips, completed: completedTrips, thisWeek: tripsThisWeek },
      bookings: { total: totalBookings, pending: pendingBookings, confirmed: confirmedBookings, thisWeek: bookingsThisWeek },
      payments: {
        totalRevenueMinor: totalPaymentsMinor._sum.amountMinor ?? 0,
        successful: successfulPayments,
        pending: pendingPayments,
        revenueThisMonthMinor: revenueThisMonthMinor._sum.amountMinor ?? 0,
      },
    };
  }

  async getRevenueTrend(tenantId: string, days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const rows = await this.prisma.payment.findMany({
      where: { tenantId, status: PaymentStatus.SUCCESS, paidAt: { gte: since } },
      select: { amountMinor: true, paidAt: true },
    });
    const byDay = new Map<string, number>();
    for (const r of rows) {
      const key = (r.paidAt as Date).toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) ?? 0) + r.amountMinor);
    }
    return Array.from(byDay.entries())
      .map(([date, totalMinor]) => ({ date, totalMinor }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getRecentActivity(tenantId: string, limit = 10) {
    const [recentBookings, recentTrips] = await Promise.all([
      this.prisma.booking.findMany({
        where: { tenantId, deletedAt: null },
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, reference: true, status: true, createdAt: true, trip: { select: { origin: true, destination: true } } },
      }),
      this.prisma.trip.findMany({
        where: { tenantId, deletedAt: null },
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, reference: true, origin: true, destination: true, status: true, createdAt: true },
      }),
    ]);
    return { recentBookings, recentTrips };
  }
}
```

### `apps/api/src/dashboard/dashboard.controller.ts`

```typescript
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../auth/decorators/tenant.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  @ApiOperation({ summary: 'Aggregate dashboard stats' })
  getStats(@Tenant() tenantId: string) {
    return this.dashboardService.getStats(tenantId);
  }

  @Get('revenue-trend')
  @Roles('ADMIN', 'SUPER_ADMIN')
  getRevenueTrend(@Tenant() tenantId: string, @Query('days') days?: number) {
    return this.dashboardService.getRevenueTrend(tenantId, days ? Number(days) : 30);
  }

  @Get('recent-activity')
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  getRecentActivity(@Tenant() tenantId: string, @Query('limit') limit?: number) {
    return this.dashboardService.getRecentActivity(tenantId, limit ? Number(limit) : 10);
  }
}
```

### `apps/api/src/dashboard/dashboard.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
```

---

## 4. Prisma Schema (إضافات الأمان)

### `packages/db/schema.prisma` — النماذج المضافة

أضِف هذه النماذج داخل ملف `schema.prisma` الموجود (لا تحذف النماذج الحالية):

```prisma
model RefreshToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tenantId  String
  expiresAt DateTime
  revokedAt DateTime?
  replacedBy String?
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([token])
  @@index([tenantId, expiresAt])
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tenantId  String
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([token])
}

model EmailVerificationToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tenantId  String
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([token])
}

// أضِف هذه الحقول إلى نموذج User الموجود:
//   csrfToken        String?
//   lastLoginAt      DateTime?
//   emailVerified    Boolean @default(false)
//   phoneVerified    Boolean @default(false)
//   refreshTokens     RefreshToken[]
//   passwordResetTokens PasswordResetToken[]
//   emailVerificationTokens EmailVerificationToken[]
//   payments         Payment[]
```

**ملاحظة**: نموذج `Payment` يجب أن يحتوي على الحقول المستخدمة في `PaymentsService`:

```prisma
model Payment {
  id               String        @id @default(uuid())
  tenantId         String
  bookingId        String
  booking          Booking       @relation(fields: [bookingId], references: [id])
  userId           String
  user             User          @relation(fields: [userId], references: [id])
  reference        String        @unique
  providerReference String?
  amountMinor      Int
  currency         String        @default("MRU")
  method           PaymentMethod
  provider         PaymentProvider
  status           PaymentStatus @default(PENDING)
  transactionId    String?
  providerRaw       Json?
  paidAt           DateTime?
  refundedAt       DateTime?
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt
  deletedAt        DateTime?

  @@index([tenantId, status])
  @@index([bookingId])
  @@index([providerReference])
}

enum PaymentMethod {
  MOBILE_MONEY_MAURITEL
  MOBILE_MONEY_MOOV
  WALLET_BANKILY
  CARD
  CASH
  BANK_TRANSFER
}

enum PaymentProvider {
  MAURITEL
  MOOV
  BANKILY
  STRIPE
  MANUAL
}

enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
  CANCELLED
  REFUNDED
}
```

ونموذج `BookingSeat` المرتبط:

```prisma
model BookingSeat {
  id            String   @id @default(uuid())
  bookingId     String
  booking       Booking  @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  seatNumber    Int
  seatLabel     String
  passengerName String?
  passengerPhone String?

  @@unique([bookingId, seatNumber])
  @@index([bookingId])
}
```

---

## 5. Docker للإنتاج

### `docker-compose.prod.yml`

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    container_name: timinit-postgres-prod
    restart: always
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-timinit}
      POSTGRES_USER: ${POSTGRES_USER:-timinit}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER:-timinit}']
      interval: 10s
      timeout: 5s
      retries: 5
    networks: [timinit-net]

  redis:
    image: redis:7-alpine
    container_name: timinit-redis-prod
    restart: always
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', '-a', '${REDIS_PASSWORD}', 'ping']
      interval: 10s
      timeout: 5s
      retries: 5
    networks: [timinit-net]

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
      target: production
    container_name: timinit-api-prod
    restart: always
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER:-timinit}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-timinit}
      REDIS_URL: redis://default:${REDIS_PASSWORD}@redis:6379
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      JWT_ACCESS_TTL: 15m
      JWT_REFRESH_TTL: 7d
      PAYMENT_MAURITEL_API_KEY: ${PAYMENT_MAURITEL_API_KEY}
      PAYMENT_MOOV_API_KEY: ${PAYMENT_MOOV_API_KEY}
      SENTRY_DSN: ${SENTRY_DSN}
      CORS_ORIGIN: ${CORS_ORIGIN:-https://timinit.mu}
    ports:
      - '3001:3001'
    networks: [timinit-net]

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
      target: production
    container_name: timinit-web-prod
    restart: always
    depends_on: [api]
    environment:
      NODE_ENV: production
      NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-https://api.timinit.mu}
      SENTRY_DSN: ${SENTRY_DSN}
    ports:
      - '3000:3000'
    networks: [timinit-net]

  prometheus:
    image: prom/prometheus:latest
    container_name: timinit-prometheus
    restart: always
    volumes:
      - ./infra/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - prometheus_data:/prometheus
    ports:
      - '9090:9090'
    networks: [timinit-net]

  grafana:
    image: grafana/grafana:latest
    container_name: timinit-grafana
    restart: always
    depends_on: [prometheus]
    volumes:
      - grafana_data:/var/lib/grafana
    ports:
      - '3002:3000'
    networks: [timinit-net]

networks:
  timinit-net:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
  prometheus_data:
  grafana_data:
```

### `infra/prometheus/prometheus.yml`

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

  - job_name: 'node'
    static_configs:
      - targets: ['node-exporter:9100']
```

---

## 6. المراقبة (Sentry + Prometheus)

### `apps/api/src/monitoring/sentry.config.ts`

```typescript
import * as Sentry from '@sentry/node';
import { ConfigService } from '@nestjs/config';

export function initSentry(config: ConfigService) {
  const dsn = config.get<string>('SENTRY_DSN');
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: config.get<string>('NODE_ENV', 'development'),
    tracesSampleRate: 0.1,
    profilesSampleRate: 0.1,
    integrations: [Sentry.httpIntegration(), Sentry.prismaIntegration()],
  });
}
```

### `apps/api/src/monitoring/metrics.ts`

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrometheusModule, makeHistogramProvider } from '@willsoto/nestjs-prometheus';

export const httpDurationHistogram = makeHistogramProvider({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});

export const bookingCounter = makeHistogramProvider({
  name: 'bookings_total',
  help: 'Total bookings created',
  labelNames: ['tenant_id', 'status'],
  buckets: [1, 5, 10, 50, 100],
});

export const paymentHistogram = makeHistogramProvider({
  name: 'payment_amount_minor',
  help: 'Payment amounts in minor units',
  labelNames: ['provider', 'status'],
  buckets: [100, 500, 1000, 5000, 10000, 50000],
});

@Injectable()
export class MetricsSetup implements OnModuleInit {
  onModuleInit() {
    // Register metrics module in app.module via PrometheusModule.register()
  }
}

// في app.module.ts أضِف:
// imports: [PrometheusModule.register({ path: '/metrics' }), ...]
// providers: [httpDurationHistogram, bookingCounter, paymentHistogram]
```

---

## 7. تحديث AppModule (لربط كل الوحدات)

### `apps/api/src/app.module.ts` — التحديث

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PrismaModule } from '@timinit/core';
import { AuthModule } from './auth/auth.module';
import { TripsModule } from './trips/trips.module';
import { BookingsModule } from './bookings/bookings.module';
import { UsersModule } from './users/users.module';
import { PaymentsModule } from './payments/payments.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { CsrfMiddleware } from './auth/middleware/csrf.middleware';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_ACCESS_TTL', '15m') },
      }),
    }),
    PrismaModule,
    AuthModule,
    TripsModule,
    BookingsModule,
    UsersModule,
    PaymentsModule,
    DashboardModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
```

---

## ملاحظات

- **الـ Guards عمومية**: تسجيل `JwtAuthGuard` كـ `APP_GUARD` يجعله يطبَّق على كل المتحكمات، وتستثني نقاط `@Public()` (webhook الدفع، تسجيل الدخول، إلخ).
- **CSRF**: `CsrfMiddleware` يُسجَّل عموميًا في `main.ts` عبر `app.use(new CsrfMiddleware())`.
- **عزل المستأجرين**: `@Tenant()` يجلب `tenantId` من المستخدم المُصادَق عليه، ولا حاجة لتمريره يدويًا.
- **Dashboard**: يعمل بتجميعات Prisma، مع اتجاه إيراد يومي لآخر 30 يومًا.
- **Docker prod**: يشمل Postgres + Redis + API + Web + Prometheus + Grafana، مع healthchecks وشبكة معزولة.
- **Sentry**: يلتقط الأخطاء والـ traces، مع تكامل Prisma.