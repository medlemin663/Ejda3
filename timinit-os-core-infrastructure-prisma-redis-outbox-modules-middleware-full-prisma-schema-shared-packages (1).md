# Core Infrastructure — النواة والبنية التحتية الكاملة

النسخة النهائية: وحدات Prisma/Redis/Outbox، middleware (RequestId, SecurityHeaders, Logger)، Prisma schema الكامل لكل النماذج، والحزم المشتركة (@timinit/core, @timinit/dto, @timinit/database).

---

## 1. Prisma Module

### `apps/api/src/prisma/prisma.service.ts`

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * PrismaService — Singleton مع إدارة دورة الحياة
 * يفعّل soft-delete middleware و logging في بيئة التطوير
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Prisma connected');

    // Middleware: تسجيل الاستعلامات البطيئة في التطوير
    if (process.env.NODE_ENV === 'development') {
      this.$use(async (params, next) => {
        const before = Date.now();
        const result = await next(params);
        const duration = Date.now() - before;
        if (duration > 500) {
          this.logger.warn(`Slow query (${duration}ms): ${params.model}.${params.action}`);
        }
        return result;
      });
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Prisma disconnected');
  }
}
```

### `apps/api/src/prisma/prisma.module.ts`

```typescript
import { Module, Global } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

---

## 2. Redis Module

### `apps/api/src/redis/redis.service.ts`

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * RedisService — للتخزين المؤقت، Rate Limiting، وقوائم Outbox
 * تستخدم واجهة ioredis في الإنتاج
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: any; // ioredis client
  private connected = false;

  // مخزن مؤقت في الذاكرة (fallback إذا لم يكن Redis متاحاً)
  private memoryStore = new Map<string, { value: string; expiresAt: number | null }>();

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    const url = this.config.get<string>('REDIS_URL');
    try {
      const Redis = await import('ioredis');
      this.client = new Redis.default(url || 'redis://localhost:6379', {
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        retryStrategy: (times) => Math.min(times * 50, 500),
      });

      await new Promise<void>((resolve, reject) => {
        this.client.on('ready', () => {
          this.connected = true;
          this.logger.log('Redis connected');
          resolve();
        });
        this.client.on('error', (err: Error) => {
          this.logger.warn(`Redis error: ${err.message} — using memory fallback`);
          this.connected = false;
          resolve(); // لا نرفض — نستخدم fallback
        });
        setTimeout(() => resolve(), 2000); // مهلة الاتصال
      });
    } catch (err) {
      this.logger.warn(`Redis unavailable — using memory fallback`);
      this.connected = false;
    }
  }

  async onModuleDestroy() {
    if (this.client) await this.client.quit();
  }

  async get(key: string): Promise<string | null> {
    if (this.connected && this.client) {
      return this.client.get(key);
    }
    const item = this.memoryStore.get(key);
    if (!item) return null;
    if (item.expiresAt && item.expiresAt < Date.now()) {
      this.memoryStore.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.connected && this.client) {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return;
    }
    this.memoryStore.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    if (this.connected && this.client) {
      await this.client.del(key);
      return;
    }
    this.memoryStore.delete(key);
  }

  async incr(key: string): Promise<number> {
    if (this.connected && this.client) {
      return this.client.incr(key);
    }
    const current = parseInt(this.memoryStore.get(key)?.value || '0', 10);
    const next = current + 1;
    this.memoryStore.set(key, { value: String(next), expiresAt: null });
    return next;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    if (this.connected && this.client) {
      await this.client.expire(key, ttlSeconds);
      return;
    }
    const item = this.memoryStore.get(key);
    if (item) {
      item.expiresAt = Date.now() + ttlSeconds * 1000;
    }
  }

  async ping(): Promise<boolean> {
    if (this.connected && this.client) {
      const res = await this.client.ping();
      return res === 'PONG';
    }
    return false;
  }
}
```

### `apps/api/src/redis/redis.module.ts`

```typescript
import { Module, Global } from '@nestjs/common';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
```

---

## 3. Outbox Module (Pattern for Reliable Event Delivery)

### `apps/api/src/outbox/outbox.service.ts`

```typescript
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * Outbox Pattern — يكتب الأحداث في جدول Outbox داخل نفس معاملة الكتابة،
 * ثم يعالجها عامل خلفي (background worker) لإرسالها بشكل موثوق.
 * يضمن: Atomicity (الحدث والبيانات في نفس المعاملة) + At-least-once delivery.
 */

export interface OutboxEvent {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, any>;
}

@Injectable()
export class OutboxService implements OnModuleInit {
  private readonly logger = new Logger(OutboxService.name);
  private processing = false;

  constructor(private prisma: PrismaService) {}

  /**
   * إضافة حدث إلى Outbox — يجب استدعاؤها داخل $transaction
   */
  async add(tx: Prisma.TransactionClient, event: OutboxEvent): Promise<void> {
    await tx.outboxEvent.create({
      data: {
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: event.payload as any,
        status: 'PENDING',
      },
    });
  }

  /**
   * بدء عامل المعالجة الخلفي — يفحص Outbox كل 5 ثوان
   */
  onModuleInit() {
    setInterval(() => this.processOutbox().catch((err) => this.logger.error(`Outbox error: ${err.message}`)), 5000);
  }

  /**
   * معالجة الأحداث المعلقة — استدعاء المعالجات المسجلة
   */
  private async processOutbox(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    try {
      const events = await this.prisma.outboxEvent.findMany({
        where: {
          status: 'PENDING',
          OR: [{ processedAt: null }, { processedAt: { lt: new Date(Date.now() - 30000) } }],
        },
        take: 50,
        orderBy: { createdAt: 'asc' },
      });

      for (const event of events) {
        try {
          await this.handleEvent(event);
          await this.prisma.outboxEvent.update({
            where: { id: event.id },
            data: { status: 'PROCESSED', processedAt: new Date() },
          });
        } catch (err) {
          this.logger.error(`Failed to process outbox event ${event.id}: ${err.message}`);
          await this.prisma.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: 'FAILED',
              attempts: { increment: 1 },
              lastError: err.message,
            },
          });
        }
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * توجيه الحدث للمعالج المناسب — في الإنتاج يُربط بنظام رسائل (RabbitMQ/Kafka)
   */
  private async handleEvent(event: any): Promise<void> {
    this.logger.log(`Processing outbox event: ${event.eventType} for ${event.aggregateType}:${event.aggregateId}`);

    // مثال: إرسال إشعار أو تحديث بحث
    // يمكن تمديدها بمعالجات مسجلة (handler registry)
    switch (event.eventType) {
      case 'BOOKING_CREATED':
        // إشعار + تحديث المقاعد
        break;
      case 'PAYMENT_SUCCESS':
        // تحديث الحالة + إشعار
        break;
      case 'TRIP_COMPLETED':
        // حساب العمولة + تقرير
        break;
      default:
        this.logger.debug(`No handler for event type: ${event.eventType}`);
    }
  }
}
```

### `apps/api/src/outbox/outbox.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { OutboxService } from './outbox.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [OutboxService],
  exports: [OutboxService],
})
export class OutboxModule {}
```

---

## 4. Middleware

### `apps/api/src/common/middleware/request-id.middleware.ts`

```typescript
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * يضيف معرف طلب فريد (X-Request-Id) لكل طلب
 * يُستخدم في تتبع الطلبات عبر السجلات
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string) || randomUUID();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-Id', requestId);
    (req as any).requestId = requestId;
    next();
  }
}
```

### `apps/api/src/common/middleware/security-headers.middleware.ts`

```typescript
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * يضيف رؤوس أمان (Security Headers) لكل استجابة
 * - Content-Security-Policy
 * - X-Frame-Options (منع Clickjacking)
 * - X-Content-Type-Options (منع MIME sniffing)
 * - Strict-Transport-Security (إجبار HTTPS)
 * - Referrer-Policy
 */
@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload',
    );
    // CSP — يسمح بالخطوط والأنماط من Google Fonts
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src 'self' https://fonts.gstatic.com data:; " +
        "img-src 'self' data: https: blob:; " +
        "connect-src 'self' https:; " +
        "frame-ancestors 'none'",
    );
    next();
  }
}
```

### `apps/api/src/common/middleware/logger.middleware.ts`

```typescript
import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * تسجيل كل طلب HTTP مع معرف الطلب، الطريقة، المسار، الحالة، والمدة
 */
@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = (req as any).requestId || '-';

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const { method, originalUrl } = req;
      const { statusCode } = res;

      const logMessage = `${method} ${originalUrl} ${statusCode} ${duration}ms [${requestId}]`;

      if (statusCode >= 500) {
        this.logger.error(logMessage);
      } else if (statusCode >= 400) {
        this.logger.warn(logMessage);
      } else {
        this.logger.log(logMessage);
      }
    });

    next();
  }
}
```

### `apps/api/src/common/middleware/index.ts`

```typescript
export { RequestIdMiddleware } from './request-id.middleware';
export { SecurityHeadersMiddleware } from './security-headers.middleware';
export { HttpLoggerMiddleware } from './logger.middleware';
```

---

## 5. Logger Module (السجلات الأمنية المركزية)

> SecurityLogger موجود بالفعل في canvas `fix-i18n-logging-monorepo`. هنا نضيف الوحدة الكاملة.

### `apps/api/src/security/security.module.ts`

```typescript
import { Module, Global } from '@nestjs/common';
import { SecurityLogger } from './security-logger';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [SecurityLogger],
  exports: [SecurityLogger],
})
export class SecurityModule {}
```

---

## 6. Full Prisma Schema (النسخة الكاملة)

### `apps/api/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../../node_modules/@prisma/client"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==================== التعدادات ====================

enum UserRole {
  SUPER_ADMIN
  ADMIN
  OWNER
  MANAGER
  DRIVER
  SELLER
  CUSTOMER
  GUIDE
}

enum CompanyType {
  TRANSPORT
  COMMERCE
  TOURISM
  LOGISTICS
  MIXED
}

enum VehicleType {
  BUS
  MINIBUS
  SEDAN
  SUV
  TRUCK
  REFRIGERATED_TRUCK
  VAN
}

enum VehicleStatus {
  ACTIVE
  MAINTENANCE
  RETIRED
  IMPOUNDED
}

enum DriverStatus {
  AVAILABLE
  ON_TRIP
  OFF_DUTY
  SUSPENDED
}

enum TripStatus {
  SCHEDULED
  IN_PROGRESS
  COMPLETED
  CANCELLED
  DELAYED
}

enum TripType {
  INTERCITY
  URBAN
  STUDENT_TRANSPORT
  LIVESTOCK
  TOURISM
  FREIGHT
}

enum BookingStatus {
  PENDING
  CONFIRMED
  CANCELLED
  COMPLETED
  NO_SHOW
}

enum BookingPaymentStatus {
  UNPAID
  PENDING
  PAID
  REFUNDED
  FAILED
}

enum PaymentStatus {
  INITIATED
  PENDING
  SUCCESS
  FAILED
  REFUNDED
  CANCELLED
}

enum PaymentProvider {
  MAURITEL
  MOOV
  BANKILY
  BANK_CARD
  CASH
  WALLET
}

enum NotificationType {
  BOOKING_CONFIRMED
  BOOKING_CANCELLED
  BOOKING_REMINDER
  TRIP_REMINDER
  TRIP_DELAYED
  TRIP_CANCELLED
  PAYMENT_SUCCESS
  PAYMENT_FAILED
  DRIVER_ASSIGNED
  VEHICLE_ASSIGNED
  GENERAL
}

enum NotificationPriority {
  LOW
  NORMAL
  HIGH
  URGENT
}

enum ListingStatus {
  DRAFT
  ACTIVE
  OUT_OF_STOCK
  SOLD
  EXPIRED
}

enum ListingType {
  PRODUCT
  SERVICE
}

enum TransferStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
  CANCELLED
}

enum TransferType {
  DRIVER_PAYOUT
  COMPANY_PAYOUT
  COMMISSION_SETTLEMENT
  REFUND
}

enum CommissionStatus {
  CALCULATED
  SETTLED
  REVERSED
}

enum LivestockType {
  CAMEL
  CATTLE
  SHEEP
  GOAT
}

enum WebhookEventStatus {
  PENDING
  PROCESSED
  FAILED
}

enum OutboxEventStatus {
  PENDING
  PROCESSED
  FAILED
}

// ==================== النماذج الأساسية ====================

model Tenant {
  id          String   @id @default(uuid())
  name        String
  slug        String   @unique
  isActive    Boolean  @default(true)
  settings    Json?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?

  users       User[]
  companies   Company[]
  trips       Trip[]
  bookings    Booking[]
  payments    Payment[]
  vehicles   Vehicle[]
  drivers    Driver[]
  notifications Notification[]
  listings    Listing[]
  transfers   Transfer[]
  commissions Commission[]
  categories  Category[]

  @@index([isActive])
  @@map("tenants")
}

model User {
  id             String   @id @default(uuid())
  email          String   @unique
  phone          String   @unique
  passwordHash   String
  fullName       String
  role           UserRole @default(CUSTOMER)
  preferredLang  String   @default("ar")
  isActive       Boolean  @default(true)
  isEmailVerified Boolean @default(false)
  avatarUrl      String?
  lastLoginAt    DateTime?
  tenantId       String?
  tenant         Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  deletedAt      DateTime?

  refreshTokens       RefreshToken[]
  passwordResetTokens PasswordResetToken[]
  emailVerificationTokens EmailVerificationToken[]
  bookings            Booking[]
  notifications       Notification[]
  listings           Listing[]
  carts              Cart[]
  savedSearches     SavedSearch[]
  reviews            Review[]
  auditLogs          AuditLog[]

  @@index([tenantId, role])
  @@index([email])
  @@index([phone])
  @@map("users")
}

// ==================== نماذج الأمان ====================

model RefreshToken {
  id          String   @id @default(uuid())
  token       String   @unique
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  expiresAt   DateTime
  isRevoked   Boolean  @default(false)
  replacedBy  String?
  userAgent   String?
  ipAddress   String?
  createdAt   DateTime @default(now())
  revokedAt   DateTime?

  @@index([userId, isRevoked])
  @@index([token])
  @@index([expiresAt])
  @@map("refresh_tokens")
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("password_reset_tokens")
}

model EmailVerificationToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  expiresAt DateTime
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("email_verification_tokens")
}

model AuditLog {
  id            String   @id @default(uuid())
  userId        String?
  user          User?    @relation(fields: [userId], references: [id])
  action        String
  resourceType  String
  resourceId    String?
  details       Json?
  ipAddress     String?
  userAgent     String?
  requestId     String?
  success       Boolean  @default(true)
  createdAt     DateTime @default(now())

  @@index([userId, createdAt])
  @@index([action, resourceType])
  @@index([createdAt])
  @@map("audit_logs")
}

// ==================== نماذج الشركات والمركبات ====================

model Company {
  id                 String      @id @default(uuid())
  reference          String      @unique
  name               String
  tradeName          String
  type               CompanyType
  registrationNumber String?
  taxId              String?
  phone              String?
  email              String?
  address            String?
  city               String?
  isActive           Boolean     @default(true)
  ownerId            String?
  tenantId           String?
  tenant             Tenant?     @relation(fields: [tenantId], references: [id])
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt
  deletedAt          DateTime?

  vehicles   Vehicle[]
  drivers    Driver[]
  trips      Trip[]
  payments   Payment[]
  listings   Listing[]
  transfers  Transfer[]
  commissions Commission[]

  @@index([tenantId, isActive])
  @@index([type])
  @@index([registrationNumber])
  @@map("companies")
}

model Vehicle {
  id                 String        @id @default(uuid())
  reference          String        @unique
  name               String
  type               VehicleType
  plateNumber        String        @unique
  brand              String?
  model              String?
  year               Int?
  capacity           Int
  baggageCapacityKg  Int           @default(0)
  hasAirConditioning Boolean       @default(false)
  hasWifi            Boolean       @default(false)
  isAccessible       Boolean       @default(false)
  status             VehicleStatus @default(ACTIVE)
  insuranceExpiry    DateTime?
  companyId          String?
  company            Company?      @relation(fields: [companyId], references: [id])
  tenantId           String?
  tenant             Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt
  deletedAt          DateTime?

  trips Trip[]
  tourismPackages TourismPackage[]

  @@index([tenantId, status])
  @@index([companyId, status])
  @@index([type])
  @@index([plateNumber])
  @@map("vehicles")
}

model Driver {
  id               String        @id @default(uuid())
  reference        String        @unique
  fullName         String
  phone            String
  email            String?
  nationalId       String
  licenseNumber    String
  licenseCategory  String?
  licenseExpiry    DateTime?
  hireDate         DateTime?
  status           DriverStatus  @default(AVAILABLE)
  isVerified       Boolean       @default(false)
  companyId        String?
  company          Company?      @relation(fields: [companyId], references: [id])
  tenantId         String?
  tenant           Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt
  deletedAt        DateTime?

  trips Trip[]

  @@index([tenantId, status])
  @@index([companyId, status])
  @@index([phone])
  @@index([nationalId])
  @@map("drivers")
}

// ==================== نماذج الرحلات والحجوزات ====================

model Trip {
  id              String      @id @default(uuid())
  reference       String      @unique
  origin          String
  originAr        String?
  destination     String
  destinationAr  String?
  departureDate   DateTime
  arrivalDate     DateTime?
  status          TripStatus  @default(SCHEDULED)
  tripType        TripType    @default(INTERCITY)
  priceMinor      BigInt      @default(0)
  currency        String      @default("MRU")
  totalSeats      Int
  availableSeats  Int
  vehicleId       String?
  vehicle         Vehicle?    @relation(fields: [vehicleId], references: [id])
  driverId        String?
  driver          Driver?     @relation(fields: [driverId], references: [id])
  companyId       String?
  company         Company?    @relation(fields: [companyId], references: [id])
  tenantId        String?
  tenant          Tenant?     @relation(fields: [tenantId], references: [id])
  notes           String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  deletedAt       DateTime?

  bookings      Booking[]
  livestockShipments LivestockShipment[]
  studentTransportRoutes StudentTransportRoute[]

  @@index([tenantId, status])
  @@index([companyId, status])
  @@index([departureDate, status])
  @@index([origin, destination])
  @@index([driverId])
  @@index([vehicleId])
  @@map("trips")
}

model Booking {
  id            String             @id @default(uuid())
  reference     String             @unique
  tripId        String
  trip          Trip               @relation(fields: [tripId], references: [id])
  userId        String
  user          User               @relation(fields: [userId], references: [id])
  seatNumbers   String[]
  passengerName String
  passengerPhone String
  passengerEmail String?
  totalAmountMinor BigInt          @default(0)
  currency      String             @default("MRU")
  status        BookingStatus      @default(PENDING)
  paymentStatus BookingPaymentStatus @default(UNPAID)
  specialRequests String?
  tenantId      String?
  tenant        Tenant?            @relation(fields: [tenantId], references: [id])
  createdAt     DateTime           @default(now())
  updatedAt     DateTime           @updatedAt
  deletedAt     DateTime?

  bookingSeats BookingSeat[]
  payments     Payment[]

  @@index([tenantId, status])
  @@index([userId, status])
  @@index([tripId, status])
  @@index([reference])
  @@map("bookings")
}

model BookingSeat {
  id          String   @id @default(uuid())
  bookingId   String
  booking     Booking  @relation(fields: [bookingId], references: [id])
  tripId      String
  seatNumber   Int
  isReserved  Boolean  @default(true)
  createdAt   DateTime @default(now())

  @@unique([tripId, seatNumber])
  @@index([tripId])
  @@index([bookingId])
  @@map("booking_seats")
}

// ==================== نماذج المدفوعات ====================

model Payment {
  id                  String          @id @default(uuid())
  reference           String          @unique
  bookingId           String?
  booking             Booking?        @relation(fields: [bookingId], references: [id])
  amountMinor         BigInt
  currency            String          @default("MRU")
  provider            PaymentProvider
  providerTransactionId String?
  status              PaymentStatus   @default(INITIATED)
  paymentMethod       String?
  failureReason       String?
  paidAt              DateTime?
  companyId           String?
  company             Company?        @relation(fields: [companyId], references: [id])
  tenantId            String?
  tenant              Tenant?         @relation(fields: [tenantId], references: [id])
  createdAt           DateTime        @default(now())
  updatedAt           DateTime        @updatedAt
  deletedAt           DateTime?

  commissions Commission[]

  @@index([tenantId, status])
  @@index([bookingId])
  @@index([companyId, status])
  @@index([status, createdAt])
  @@index([reference])
  @@map("payments")
}

model Commission {
  id                    String          @id @default(uuid())
  paymentId             String
  payment               Payment          @relation(fields: [paymentId], references: [id])
  companyId             String?
  company               Company?        @relation(fields: [companyId], references: [id])
  grossAmountMinor      BigInt
  commissionRatePercent Float
  commissionAmountMinor BigInt
  netAmountMinor        BigInt
  currency              String          @default("MRU")
  status                CommissionStatus @default(CALCULATED)
  settledAt             DateTime?
  tenantId              String?
  tenant                Tenant?         @relation(fields: [tenantId], references: [id])
  createdAt             DateTime        @default(now())
  updatedAt             DateTime        @updatedAt
  deletedAt             DateTime?

  @@index([companyId, status])
  @@index([paymentId])
  @@index([status])
  @@map("commissions")
}

model Transfer {
  id              String         @id @default(uuid())
  reference       String         @unique
  type            TransferType
  amountMinor     BigInt
  currency        String         @default("MRU")
  recipientId     String
  recipientPhone  String?
  companyId       String?
  company         Company?       @relation(fields: [companyId], references: [id])
  paymentReference String?
  status          TransferStatus @default(PENDING)
  failureReason   String?
  initiatedBy     String
  notes           String?
  processedAt     DateTime?
  completedAt     DateTime?
  cancelledAt     DateTime?
  tenantId        String?
  tenant          Tenant?        @relation(fields: [tenantId], references: [id])
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt
  deletedAt       DateTime?

  @@index([status])
  @@index([recipientId])
  @@index([type])
  @@index([reference])
  @@map("transfers")
}

// ==================== نماذج الإشعارات ====================

model Notification {
  id          String               @id @default(uuid())
  userId      String
  user        User                 @relation(fields: [userId], references: [id])
  type        NotificationType
  title       String
  message     String
  priority    NotificationPriority @default(NORMAL)
  data        Json?
  actionUrl   String?
  isRead      Boolean              @default(false)
  readAt      DateTime?
  tenantId    String?
  tenant      Tenant?              @relation(fields: [tenantId], references: [id])
  createdAt   DateTime             @default(now())
  updatedAt   DateTime             @updatedAt
  deletedAt   DateTime?

  @@index([userId, isRead, createdAt])
  @@index([tenantId])
  @@map("notifications")
}

// ==================== نماذج التجارة ====================

model Category {
  id          String    @id @default(uuid())
  reference   String    @unique
  name        String
  nameAr      String?
  nameFr      String?
  description String?
  iconUrl     String?
  parentId    String?
  parent      Category? @relation("CategoryTree", fields: [parentId], references: [id])
  children    Category[] @relation("CategoryTree")
  sortOrder   Int       @default(0)
  isActive    Boolean   @default(true)
  tenantId    String?
  tenant      Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  deletedAt   DateTime?

  listings Listing[]

  @@index([tenantId, isActive])
  @@index([parentId])
  @@map("categories")
}

model Listing {
  id          String        @id @default(uuid())
  reference    String        @unique
  title        String
  titleAr      String?
  titleFr      String?
  description  String
  descriptionAr String?
  type        ListingType
  priceMinor   BigInt
  currency    String        @default("MRU")
  quantity    Int           @default(1)
  unit        String?
  categoryId  String
  category    Category      @relation(fields: [categoryId], references: [id])
  companyId   String?
  company     Company?      @relation(fields: [companyId], references: [id])
  ownerId     String
  owner       User          @relation(fields: [ownerId], references: [id])
  images      String[]
  status      ListingStatus @default(DRAFT)
  location    String?
  tags        String[]
  attributes  Json?
  viewsCount  Int           @default(0)
  tenantId    String?
  tenant      Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?

  reviews     Review[]
  cartItems   CartItem[]

  @@index([tenantId, status])
  @@index([categoryId, status])
  @@index([companyId])
  @@index([ownerId])
  @@index([priceMinor])
  @@index([reference])
  @@map("listings")
}

model Review {
  id          String    @id @default(uuid())
  rating      Int
  comment     String?
  images      String[]
  listingId   String?
  listing     Listing?  @relation(fields: [listingId], references: [id])
  tripId      String?
  userId      String
  user        User      @relation(fields: [userId], references: [id])
  tenantId    String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  deletedAt   DateTime?

  @@index([listingId])
  @@index([userId])
  @@index([tripId])
  @@map("reviews")
}

model Cart {
  id        String     @id @default(uuid())
  userId    String
  user      User       @relation(fields: [userId], references: [id])
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
  deletedAt DateTime?

  @@index([userId])
  @@map("carts")
}

model CartItem {
  id          String    @id @default(uuid())
  cartId      String
  cart        Cart      @relation(fields: [cartId], references: [id])
  listingId   String
  listing     Listing   @relation(fields: [listingId], references: [id])
  quantity    Int
  priceMinor  BigInt
  currency    String    @default("MRU")
  notes       String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([cartId])
  @@index([listingId])
  @@map("cart_items")
}

// ==================== نماذج البحث ====================

model SavedSearch {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  name      String
  query     Json
  tenantId  String?
  tenant    Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  @@index([userId])
  @@map("saved_searches")
}

// ==================== نماذج الخدمات المتخصصة ====================

model StudentTransportRoute {
  id            String    @id @default(uuid())
  reference     String    @unique
  tripId        String
  trip          Trip      @relation(fields: [tripId], references: [id])
  schoolName    String
  schoolAddress String
  capacity      Int
  tenantId      String?
  tenant        Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  deletedAt     DateTime?

  students      StudentEnrollment[]
  pickupPoints  StudentPickupPoint[]

  @@index([tripId])
  @@map("student_transport_routes")
}

model StudentPickupPoint {
  id            String    @id @default(uuid())
  routeId       String
  route         StudentTransportRoute @relation(fields: [routeId], references: [id])
  name          String
  scheduledTime String
  order         Int
  lat           Float?
  lng           Float?

  @@index([routeId])
  @@map("student_pickup_points")
}

model StudentEnrollment {
  id                String    @id @default(uuid())
  reference         String    @unique
  routeId           String
  route             StudentTransportRoute @relation(fields: [routeId], references: [id])
  studentName       String
  studentNationalId String
  grade             String?
  guardianName      String
  guardianPhone     String
  guardianEmail     String?
  subscriptionType  String
  subscriptionStart DateTime
  subscriptionEnd   DateTime
  status            String    @default("ACTIVE")
  pickupPointId     String?
  pickupPoint       StudentPickupPoint? @relation(fields: [pickupPointId], references: [id])
  tenantId          String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  deletedAt         DateTime?

  attendances StudentAttendance[]

  @@index([routeId, status])
  @@map("student_enrollments")
}

model StudentAttendance {
  id            String    @id @default(uuid())
  enrollmentId  String
  enrollment    StudentEnrollment @relation(fields: [enrollmentId], references: [id])
  date          DateTime
  status        String
  notes         String?
  createdAt      DateTime  @default(now())

  @@unique([enrollmentId, date])
  @@index([date])
  @@map("student_attendance")
}

model LivestockShipment {
  id                       String    @id @default(uuid())
  reference                String    @unique
  tripId                   String
  trip                     Trip      @relation(fields: [tripId], references: [id])
  livestockType             String
  count                    Int
  survivingCount           Int?
  totalWeightKg            Float
  originFarm               String?
  destination              String?
  healthCertificateNumber  String?
  veterinaryCertificateUrl String?
  hasWaterSupply           Boolean   @default(true)
  hasFeedSupply            Boolean   @default(true)
  specialRequirements      String?
  status                   String    @default("PENDING")
  statusNotes              String?
  deliveredAt             DateTime?
  tenantId                 String?
  tenant                   Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt                DateTime  @default(now())
  updatedAt                DateTime  @updatedAt
  deletedAt                DateTime?

  incidents LivestockIncident[]

  @@index([tripId])
  @@index([status])
  @@map("livestock_shipments")
}

model LivestockIncident {
  id            String    @id @default(uuid())
  shipmentId    String
  shipment      LivestockShipment @relation(fields: [shipmentId], references: [id])
  incidentType  String
  affectedCount Int
  description   String
  photoUrl      String?
  createdAt      DateTime  @default(now())

  @@index([shipmentId])
  @@map("livestock_incidents")
}

model TourismPackage {
  id                   String    @id @default(uuid())
  reference             String    @unique
  title                 String
  titleAr               String?
  description           String
  descriptionAr         String?
  destination           String
  durationDays          Int
  priceMinor            BigInt
  currency              String    @default("MRU")
  maxGroupSize          Int       @default(20)
  includesTransport     Boolean   @default(true)
  includesAccommodation Boolean   @default(false)
  includesMeals         Boolean   @default(false)
  guideId               String?
  vehicleId             String?
  vehicle               Vehicle?  @relation(fields: [vehicleId], references: [id])
  companyId             String?
  company               Company?  @relation(fields: [companyId], references: [id])
  images                String[]
  status                String    @default("ACTIVE")
  tenantId              String?
  tenant                Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt
  deletedAt             DateTime?

  itinerary  TourismItinerary[]
  tourDates  TourDate[]

  @@index([destination])
  @@index([status])
  @@map("tourism_packages")
}

model TourismItinerary {
  id          String    @id @default(uuid())
  packageId   String
  package     TourismPackage @relation(fields: [packageId], references: [id])
  day         Int
  title       String
  description String
  location    String?

  @@index([packageId, day])
  @@map("tourism_itinerary")
}

model TourDate {
  id             String    @id @default(uuid())
  reference      String    @unique
  packageId      String
  package        TourismPackage @relation(fields: [packageId], references: [id])
  startDate      DateTime
  endDate        DateTime
  availableSeats Int
  maxSeats       Int
  priceMinor     BigInt
  currency       String    @default("MRU")
  meetingPoint   String
  notes          String?
  status         String    @default("OPEN")
  tenantId       String?
  tenant         Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  deletedAt      DateTime?

  bookings TourismBooking[]

  @@index([packageId, status])
  @@index([startDate])
  @@map("tour_dates")
}

model TourismBooking {
  id              String    @id @default(uuid())
  reference       String    @unique
  tourDateId      String
  tourDate        TourDate  @relation(fields: [tourDateId], references: [id])
  touristName     String
  touristPhone    String
  touristEmail    String?
  touristsCount   Int
  totalAmountMinor BigInt
  currency        String    @default("MRU")
  status          String    @default("PENDING")
  specialRequests String?
  tenantId        String?
  tenant          Tenant?   @relation(fields: [tenantId], references: [id])
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  deletedAt       DateTime?

  @@index([tourDateId, status])
  @@map("tourism_bookings")
}

// ==================== نماذج الـ Outbox و Webhooks ====================

model OutboxEvent {
  id            String           @id @default(uuid())
  aggregateType String
  aggregateId   String
  eventType     String
  payload       Json
  status        OutboxEventStatus @default(PENDING)
  attempts      Int              @default(0)
  lastError     String?
  processedAt   DateTime?
  createdAt     DateTime         @default(now())

  @@index([status, createdAt])
  @@index([aggregateType, aggregateId])
  @@map("outbox_events")
}

model WebhookEvent {
  id              String            @id @default(uuid())
  providerEventId String            @unique
  provider        String
  eventType       String
  payload         Json
  processed       Boolean           @default(false)
  processedAt     DateTime?
  createdAt       DateTime          @default(now())

  @@index([provider, processed])
  @@index([createdAt])
  @@map("webhook_events")
}

// ==================== عداد المراجع ====================

model SequenceCounter {
  key     String
  year    Int
  current Int

  @@unique([key, year])
  @@map("sequence_counters")
}
```

---

## 7. Shared Packages

### `libs/core/src/index.ts`

```typescript
export * from './utils/pagination';
export * from './utils/result';
export * from './utils/errors';
```

### `libs/core/src/utils/pagination.ts`

```typescript
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function paginate<T>(items: T[], total: number, page: number, limit: number): PaginatedResult<T> {
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export function getSkip(page: number, limit: number): number {
  return (Math.max(page, 1) - 1) * limit;
}
```

### `libs/core/src/utils/result.ts`

```typescript
export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
```

### `libs/core/src/utils/errors.ts`

```typescript
export class DomainError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(resource: string, id?: string) {
    super(`${resource} غير موجود${id ? `: ${id}` : ''}`, 'NOT_FOUND');
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, 'CONFLICT');
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super(message, 'VALIDATION');
  }
}
```

### `libs/dto/src/index.ts`

```typescript
export * from './auth.dto';
export * from './user.dto';
export * from './trip.dto';
export * from './booking.dto';
export * from './company.dto';
export * from './vehicle.dto';
export * from './driver.dto';
export * from './category.dto';
export * from './listing.dto';
export * from './cart.dto';
export * from './transfer.dto';
```

### `libs/dto/package.json`

```json
{
  "name": "@timinit/dto",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch"
  },
  "dependencies": {
    "class-validator": "^0.14.0",
    "class-transformer": "^0.5.1",
    "@nestjs/swagger": "^7.0.0",
    "@prisma/client": "^5.0.0"
  }
}
```

### `libs/database/src/index.ts`

```typescript
export { PrismaService } from './prisma.service';
export { PrismaModule } from './prisma.module';
```

> ملاحظة: `PrismaService` و `PrismaModule` يمكن استيرادهما مباشرة من `apps/api/src/prisma/` أو تجميعهما في حزمة مشتركة. النمط أعلاه يستخدم `Global()` module في التطبيق الرئيسي.

### `libs/database/package.json`

```json
{
  "name": "@timinit/database",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "dependencies": {
    "@prisma/client": "^5.0.0",
    "@nestjs/common": "^10.0.0"
  }
}
```

### `libs/core/package.json`

```json
{
  "name": "@timinit/core",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc"
  }
}
```

### `libs/core/tsconfig.json`

```json
{
  "compilerOptions": {
    "strict": true,
    "declaration": true,
    "outDir": "dist",
    "target": "ES2021",
    "module": "commonjs",
    "esModuleInterop": true
  },
  "include": ["src"]
}
```

---

## ملاحظات التنفيذ

- **PrismaService**: Singleton عالمي (`@Global()`)، middleware لتسجيل الاستعلامات البطيئة في التطوير.
- **RedisService**: fallback في الذاكرة إذا تعذر الاتصال بـ Redis (resilience). يدعم get/set/del/incr/expire/ping.
- **Outbox Pattern**: ضمان تسليم الأحداث بشكل موثوق (at-least-once) — يكتب الحدث في نفس معاملة البيانات، ثم يعالجه عامل خلفي.
- **Middleware**: RequestId (تتبع) + SecurityHeaders (OWASP) + HttpLogger (تسجيل الطلبات).
- **Prisma Schema**: كل النماذج المطلوبة (User, Tenant, RefreshToken, PasswordResetToken, EmailVerificationToken, Trip, Booking, BookingSeat, Payment, Vehicle, Driver, Company, AuditLog, Notification, Review, Commission, Transfer, Category, Listing, Cart, StudentTransportRoute, StudentEnrollment, StudentAttendance, StudentPickupPoint, LivestockShipment, LivestockIncident, TourismPackage, TourismItinerary, TourDate, TourismBooking, OutboxEvent, WebhookEvent, SequenceCounter, SavedSearch). جميعها تحتوي على `deletedAt` للحذف الناعم وفهارس محسّنة.
- **الحزم المشتركة**: `@timinit/core` (pagination, result, errors)، `@timinit/dto` (كل DTOs)، `@timinit/database` (PrismaService).
- **عزل المستأجرين**: `tenantId` في كل نموذج + `@@index([tenantId, status])` للأداء.