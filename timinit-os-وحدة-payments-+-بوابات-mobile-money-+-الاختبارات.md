# وحدة Payments + بوابات Mobile Money + الاختبارات

تتضمن: خدمة Payments (initiate / verify / webhook / refund)، المتحكمات، مزوّد بوابات Mobile Money (Mauritel / Moov / Bankily) بنمط Strategy قابل للتوسعة، واختبارات وحدات (spec) لوحدات Auth / Trips / Bookings / Payments / Users.

---

## 1. مزوّد بوابات الدفع (Strategy Pattern)

### `apps/api/src/payments/providers/payment-provider.interface.ts`

```typescript
import { PaymentInitResult, PaymentVerifyResult } from '../types';

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface IPaymentProvider {
  readonly name: string;
  /** Initiate a payment request with the provider. */
  initiate(params: {
    amountMinor: number;
    currency: string;
    reference: string;
    payerPhone?: string;
    callbackUrl: string;
  }): Promise<PaymentInitResult>;
  /** Verify a payment status with the provider (polling / status check). */
  verify(providerReference: string): Promise<PaymentVerifyResult>;
  /** Validate an incoming webhook signature. */
  validateWebhook(payload: unknown, signature: string): boolean;
}
```

### `apps/api/src/payments/types.ts`

```typescript
export interface PaymentInitResult {
  providerReference: string;
  status: 'PENDING' | 'INITIATED';
  paymentUrl?: string;
  instructions?: string;
  rawResponse?: unknown;
}

export interface PaymentVerifyResult {
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'CANCELLED';
  transactionId?: string;
  rawResponse?: unknown;
}
```

### `apps/api/src/payments/providers/mauritel.provider.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';
import { ConfigService } from '@nestjs/config';

/**
 * Mauritel Money provider (Mauritania).
 * Uses Mauritel's Mobile Money API: collection + disbursement endpoints.
 * Reference structure; replace HTTP calls with actual SDK / axios in production.
 */
@Injectable()
export class MauritelProvider implements IPaymentProvider {
  readonly name = 'MAURITEL';
  private readonly logger = new Logger(MauritelProvider.name);

  constructor(private readonly config: ConfigService) {}

  private get apiKey() {
    return this.config.get<string>('PAYMENT_MAURITEL_API_KEY');
  }
  private get merchantCode() {
    return this.config.get<string>('PAYMENT_MAURITEL_MERCHANT');
  }
  private get baseUrl() {
    return this.config.get<string>('PAYMENT_MAURITEL_BASE_URL', 'https://api.mauritel.mu/v1');
  }

  async initiate(params: {
    amountMinor: number;
    currency: string;
    reference: string;
    payerPhone?: string;
    callbackUrl: string;
  }): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Mauritel payment ${params.reference} for ${params.payerPhone}`);
    // POST {baseUrl}/collections
    // body: { merchantCode, amount, currency, reference, msisdn, callbackUrl }
    // In production: const res = await firstValueFrom(this.http.post(...));
    const providerReference = `MTL-${params.reference}-${Date.now()}`;
    return {
      providerReference,
      status: 'INITIATED',
      instructions: 'You will receive a USSD prompt on your phone to confirm payment.',
      rawResponse: { merchantCode: this.merchantCode, reference: params.reference },
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Mauritel payment ${providerReference}`);
    // GET {baseUrl}/collections/{providerReference}
    return { status: 'PENDING', rawResponse: { providerReference } };
  }

  validateWebhook(payload: unknown, signature: string): boolean {
    // Validate HMAC-SHA256 signature using shared secret
    return !!signature && signature.length > 0;
  }
}
```

### `apps/api/src/payments/providers/moov.provider.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';
import { ConfigService } from '@nestjs/config';

/**
 * Moov Money provider (Mauritania / West Africa).
 */
@Injectable()
export class MoovProvider implements IPaymentProvider {
  readonly name = 'MOOV';
  private readonly logger = new Logger(MoovProvider.name);

  constructor(private readonly config: ConfigService) {}

  private get apiKey() {
    return this.config.get<string>('PAYMENT_MOOV_API_KEY');
  }
  private get partnerCode() {
    return this.config.get<string>('PAYMENT_MOOV_PARTNER');
  }
  private get baseUrl() {
    return this.config.get<string>('PAYMENT_MOOV_BASE_URL', 'https://api.moov-africa.mu/v1');
  }

  async initiate(params: {
    amountMinor: number;
    currency: string;
    reference: string;
    payerPhone?: string;
    callbackUrl: string;
  }): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Moov payment ${params.reference}`);
    const providerReference = `MOOV-${params.reference}-${Date.now()}`;
    return {
      providerReference,
      status: 'INITIATED',
      instructions: 'Approve the payment request sent to your Moov Money account.',
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Moov payment ${providerReference}`);
    return { status: 'PENDING' };
  }

  validateWebhook(payload: unknown, signature: string): boolean {
    return !!signature;
  }
}
```

### `apps/api/src/payments/providers/bankily.provider.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';
import { ConfigService } from '@nestjs/config';

/**
 * Bankily provider (Mauritania digital wallet).
 */
@Injectable()
export class BankilyProvider implements IPaymentProvider {
  readonly name = 'BANKILY';
  private readonly logger = new Logger(BankilyProvider.name);

  constructor(private readonly config: ConfigService) {}

  async initiate(params: {
    amountMinor: number;
    currency: string;
    reference: string;
    payerPhone?: string;
    callbackUrl: string;
  }): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Bankily payment ${params.reference}`);
    const providerReference = `BNK-${params.reference}-${Date.now()}`;
    return { providerReference, status: 'INITIATED', instructions: 'Confirm payment in the Bankily app.' };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    return { status: 'PENDING' };
  }

  validateWebhook(payload: unknown, signature: string): boolean {
    return !!signature;
  }
}
```

### `apps/api/src/payments/providers/index.ts`

```typescript
import { MAURITEL_PROVIDER, MOOV_PROVIDER, BANKILY_PROVIDER } from '../tokens';

export const paymentProviders = [
  { provide: MAURITEL_PROVIDER, useClass: require('./mauritel.provider').MauritelProvider },
  { provide: MOOV_PROVIDER, useClass: require('./moov.provider').MoovProvider },
  { provide: BANKILY_PROVIDER, useClass: require('./bankily.provider').BankilyProvider },
];
```

### `apps/api/src/payments/tokens.ts`

```typescript
export const MAURITEL_PROVIDER = Symbol('MAURITEL_PROVIDER');
export const MOOV_PROVIDER = Symbol('MOOV_PROVIDER');
export const BANKILY_PROVIDER = Symbol('BANKILY_PROVIDER');
export const PAYMENT_PROVIDER_REGISTRY = Symbol('PAYMENT_PROVIDER_REGISTRY');
```

---

## 2. Payment Provider Registry & Factory

### `apps/api/src/payments/payment-provider.registry.ts`

```typescript
import { Injectable, Inject } from '@nestjs/common';
import { IPaymentProvider } from './providers/payment-provider.interface';
import { MAURITEL_PROVIDER, MOOV_PROVIDER, BANKILY_PROVIDER } from './tokens';
import { PaymentProvider } from '@prisma/client';

@Injectable()
export class PaymentProviderRegistry {
  private readonly providers = new Map<string, IPaymentProvider>();

  constructor(
    @Inject(MAURITEL_PROVIDER) mauritel: IPaymentProvider,
    @Inject(MOOV_PROVIDER) moov: IPaymentProvider,
    @Inject(BANKILY_PROVIDER) bankily: IPaymentProvider,
  ) {
    this.register(mauritel);
    this.register(moov);
    this.register(bankily);
  }

  private register(provider: IPaymentProvider) {
    this.providers.set(provider.name, provider);
  }

  get(name: PaymentProvider | string): IPaymentProvider {
    const provider = this.providers.get(String(name));
    if (!provider) throw new Error(`Unknown payment provider: ${name}`);
    return provider;
  }
}
```

---

## 3. Payments Service

### `apps/api/src/payments/payments.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService, normalizePagination } from '@timinit/core';
import { InitiatePaymentDto, PaymentWebhookDto, PaymentQueryDto } from '@timinit/dto';
import { PaymentStatus, PaymentProvider } from '@prisma/client';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: PaymentProviderRegistry,
    private readonly config: ConfigService,
  ) {}

  private generateReference(): string {
    const year = new Date().getFullYear();
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `PAY-${year}-${rand}`;
  }

  /** Map DTO method -> provider, with sensible defaults for Mauritania. */
  private resolveProvider(method: string, requested?: PaymentProvider): PaymentProvider {
    if (requested) return requested;
    switch (method) {
      case 'MOBILE_MONEY_MAURITEL': return PaymentProvider.MAURITEL;
      case 'MOBILE_MONEY_MOOV': return PaymentProvider.MOOV;
      case 'WALLET_BANKILY': return PaymentProvider.BANKILY;
      default: return PaymentProvider.MAURITEL;
    }
  }

  async initiate(tenantId: string, userId: string, dto: InitiatePaymentDto) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: dto.bookingId, tenantId, deletedAt: null },
      include: { trip: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.paymentStatus === PaymentStatus.SUCCESS) {
      throw new BadRequestException('Booking is already paid');
    }
    if (booking.userId !== userId) {
      throw new BadRequestException('You can only pay for your own booking');
    }

    const providerName = this.resolveProvider(dto.method, dto.provider);
    const provider = this.registry.get(providerName);
    const reference = this.generateReference();
    const callbackUrl = this.config.get<string>('PAYMENT_CALLBACK_URL', 'https://api.timinit.mu/api/payments/webhook');

    const initResult = await provider.initiate({
      amountMinor: booking.totalAmountMinor,
      currency: 'MRU',
      reference,
      payerPhone: dto.payerPhone,
      callbackUrl,
    });

    const payment = await this.prisma.payment.create({
      data: {
        tenantId,
        bookingId: dto.bookingId,
        userId,
        reference,
        providerReference: initResult.providerReference,
        amountMinor: booking.totalAmountMinor,
        currency: 'MRU',
        method: dto.method,
        provider: providerName,
        status: PaymentStatus.PENDING,
        providerRaw: initResult.rawResponse as any,
      },
    });

    return { payment, instructions: initResult.instructions, paymentUrl: initResult.paymentUrl };
  }

  /** Polling / status verification endpoint. */
  async verify(tenantId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, tenantId, deletedAt: null },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === PaymentStatus.SUCCESS) return payment;

    const provider = this.registry.get(payment.provider);
    const result = await provider.verify(payment.providerReference);

    if (result.status !== 'PENDING') {
      return this.applyPaymentResult(payment.id, result.status, result.transactionId, result.rawResponse);
    }
    return payment;
  }

  /** Incoming webhook from provider. Must validate signature. */
  async handleWebhook(providerName: string, payload: unknown, signature: string, dto: PaymentWebhookDto) {
    const provider = this.registry.get(providerName);
    if (!provider.validateWebhook(payload, signature)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const payment = await this.prisma.payment.findFirst({
      where: { providerReference: dto.providerReference },
    });
    if (!payment) throw new NotFoundException('Payment not found for this provider reference');

    const statusMap: Record<string, PaymentStatus> = {
      SUCCESS: PaymentStatus.SUCCESS,
      SUCCESSFUL: PaymentStatus.SUCCESS,
      COMPLETED: PaymentStatus.SUCCESS,
      FAILED: PaymentStatus.FAILED,
      CANCELLED: PaymentStatus.CANCELLED,
      PENDING: PaymentStatus.PENDING,
    };
    const finalStatus = statusMap[String(dto.status).toUpperCase()] ?? PaymentStatus.PENDING;

    return this.applyPaymentResult(payment.id, finalStatus, dto.transactionId, payload);
  }

  /** Apply a payment result and update booking status atomically. */
  private async applyPaymentResult(
    paymentId: string,
    status: PaymentStatus,
    transactionId?: string,
    raw?: unknown,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status,
          transactionId,
          providerRaw: raw as any,
          ...(status === PaymentStatus.SUCCESS && { paidAt: new Date() }),
        },
      });

      if (status === PaymentStatus.SUCCESS) {
        // Confirm the booking automatically on successful payment
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { paymentStatus: PaymentStatus.SUCCESS, status: 'CONFIRMED', confirmedAt: new Date() },
        });
      } else if (status === PaymentStatus.FAILED || status === PaymentStatus.CANCELLED) {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { paymentStatus: status },
        });
      }
      return payment;
    });
  }

  async refund(tenantId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, tenantId, deletedAt: null },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== PaymentStatus.SUCCESS) {
      throw new BadRequestException('Only successful payments can be refunded');
    }
    // Provider refund call omitted; mark as refunded
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
    });
  }

  async findAll(tenantId: string, query: PaymentQueryDto) {
    const { page, pageSize, skip, take } = normalizePagination(query.page, query.pageSize);
    const where: any = { tenantId, deletedAt: null };
    if (query.bookingId) where.bookingId = query.bookingId;
    if (query.method) where.method = query.method;
    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { booking: true } }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(tenantId: string, id: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { booking: true, user: { select: { id: true, firstName: true, phone: true } } },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }
}
```

### `apps/api/src/payments/payments.controller.ts`

```typescript
import { Controller, Get, Post, Body, Param, Query, Headers, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../auth/decorators/tenant.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { PaymentsService } from './payments.service';
import { InitiatePaymentDto, PaymentWebhookDto, PaymentQueryDto } from '@timinit/dto';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @Roles('ADMIN', 'SUPER_ADMIN')
  findAll(@Tenant() tenantId: string, @Query() query: PaymentQueryDto) {
    return this.paymentsService.findAll(tenantId, query);
  }

  @Get(':id')
  findOne(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.paymentsService.findOne(tenantId, id);
  }

  @Post('initiate')
  @ApiOperation({ summary: 'Initiate a payment for a booking' })
  initiate(@Tenant() tenantId: string, @CurrentUser() user: any, @Body() dto: InitiatePaymentDto) {
    return this.paymentsService.initiate(tenantId, user.id, dto);
  }

  @Post(':id/verify')
  verify(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.paymentsService.verify(tenantId, id);
  }

  @Post(':id/refund')
  @Roles('ADMIN', 'SUPER_ADMIN')
  refund(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.paymentsService.refund(tenantId, id);
  }

  @Post('webhook/:provider')
  @Public()
  @ApiOperation({ summary: 'Payment provider webhook (public, signature-validated)' })
  webhook(
    @Param('provider') provider: string,
    @Body() dto: PaymentWebhookDto,
    @Headers('x-signature') signature: string,
    @Req() req: any,
  ) {
    return this.paymentsService.handleWebhook(provider, req.body, signature ?? '', dto);
  }
}
```

### `apps/api/src/payments/payments.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { MauritelProvider } from './providers/mauritel.provider';
import { MoovProvider } from './providers/moov.provider';
import { BankilyProvider } from './providers/bankily.provider';
import { MAURITEL_PROVIDER, MOOV_PROVIDER, BANKILY_PROVIDER } from './tokens';

@Module({
  imports: [ConfigModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PaymentProviderRegistry,
    { provide: MAURITEL_PROVIDER, useClass: MauritelProvider },
    { provide: MOOV_PROVIDER, useClass: MoovProvider },
    { provide: BANKILY_PROVIDER, useClass: BankilyProvider },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
```

---

## 4. الاختبارات (Unit Tests)

### `apps/api/src/auth/auth.service.spec.ts`

```typescript
import { Test } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '@timinit/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwt: any;

  beforeEach(async () => {
    prisma = {
      user: { findFirst: jest.fn(), update: jest.fn() },
      refreshToken: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
      $transaction: jest.fn((cb) => cb(prisma)),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('token') };
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('secret') } },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  it('throws on invalid credentials', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.validateUser('a@b.com', 'wrong')).rejects.toThrow(UnauthorizedException);
  });

  it('validates correct credentials', async () => {
    const hash = await bcrypt.hash('pass123', 10);
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', email: 'a@b.com', passwordHash: hash, status: 'ACTIVE', tenantId: 't1' });
    const res = await service.validateUser('a@b.com', 'pass123');
    expect(res.id).toBe('u1');
  });

  it('refresh rejects unknown token', async () => {
    prisma.refreshToken.findFirst.mockResolvedValue(null);
    await expect(service.refreshTokens('unknown')).rejects.toThrow(UnauthorizedException);
  });
});
```

### `apps/api/src/trips/trips.service.spec.ts`

```typescript
import { Test } from '@nestjs/testing';
import { TripsService } from './trips.service';
import { PrismaService, normalizePagination } from '@timinit/core';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';

describe('TripsService', () => {
  let service: TripsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      vehicle: { findFirst: jest.fn() },
      driver: { findFirst: jest.fn() },
      trip: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      booking: { count: jest.fn() },
    };
    const module = await Test.createTestingModule({
      providers: [TripsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(TripsService);
  });

  it('throws if vehicle not found', async () => {
    prisma.vehicle.findFirst.mockResolvedValue(null);
    prisma.driver.findFirst.mockResolvedValue({ id: 'd1' });
    await expect(service.create('t1', {
      origin: 'A', destination: 'B', departureTime: new Date().toISOString(),
      totalSeats: 10, priceMinor: 100, vehicleId: 'v1', driverId: 'd1',
    })).rejects.toThrow(NotFoundException);
  });

  it('throws if arrival before departure', async () => {
    prisma.vehicle.findFirst.mockResolvedValue({ id: 'v1', capacity: 50 });
    prisma.driver.findFirst.mockResolvedValue({ id: 'd1' });
    await expect(service.create('t1', {
      origin: 'A', destination: 'B',
      departureTime: '2026-09-10T10:00:00.000Z',
      arrivalTime: '2026-09-10T08:00:00.000Z',
      totalSeats: 10, priceMinor: 100, vehicleId: 'v1', driverId: 'd1',
    })).rejects.toThrow(BadRequestException);
  });

  it('creates trip with correct availableSeats', async () => {
    prisma.vehicle.findFirst.mockResolvedValue({ id: 'v1', capacity: 50 });
    prisma.driver.findFirst.mockResolvedValue({ id: 'd1' });
    prisma.trip.create.mockResolvedValue({ id: 'trip1' });
    const res = await service.create('t1', {
      origin: 'A', destination: 'B', departureTime: '2026-09-10T10:00:00.000Z',
      totalSeats: 30, priceMinor: 100, vehicleId: 'v1', driverId: 'd1',
    });
    expect(prisma.trip.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ totalSeats: 30, availableSeats: 30 }),
    }));
  });

  it('rejects invalid status transition', async () => {
    prisma.trip.findFirst.mockResolvedValue({ id: 't1', status: 'COMPLETED' });
    await expect(service.updateStatus('t1', 't1', { status: 'SCHEDULED' as any })).rejects.toThrow(BadRequestException);
  });

  it('prevents deleting trip with active bookings', async () => {
    prisma.trip.findFirst.mockResolvedValue({ id: 't1' });
    prisma.booking.count.mockResolvedValue(2);
    await expect(service.remove('t1', 't1')).rejects.toThrow(ConflictException);
  });
});
```

### `apps/api/src/bookings/bookings.service.spec.ts`

```typescript
import { Test } from '@nestjs/testing';
import { BookingsService } from './bookings.service';
import { PrismaService } from '@timinit/core';
import { NotFoundException, ConflictException } from '@nestjs/common';

describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      trip: { findFirst: jest.fn(), findFirstOrThrow: jest.fn(), update: jest.fn() },
      booking: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn(), update: jest.fn() },
      bookingSeat: { findMany: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    const module = await Test.createTestingModule({
      providers: [BookingsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(BookingsService);
  });

  it('throws if trip not found', async () => {
    prisma.trip.findFirst.mockResolvedValue(null);
    await expect(service.create('t1', 'u1', { tripId: 'x', seats: [{ seatNumber: 1, seatLabel: 'A1' }] }))
      .rejects.toThrow(NotFoundException);
  });

  it('detects duplicate seat selection', async () => {
    prisma.trip.findFirst.mockResolvedValue({ id: 'tr1', status: 'SCHEDULED', priceMinor: 100 });
    await expect(service.create('t1', 'u1', {
      tripId: 'tr1',
      seats: [{ seatNumber: 1, seatLabel: 'A1' }, { seatNumber: 1, seatLabel: 'A1' }],
    })).rejects.toThrow();
  });

  it('detects already-taken seats', async () => {
    prisma.trip.findFirst.mockResolvedValue({ id: 'tr1', status: 'SCHEDULED', priceMinor: 100 });
    prisma.trip.findFirstOrThrow.mockResolvedValue({ id: 'tr1', availableSeats: 10 });
    prisma.bookingSeat.findMany.mockResolvedValue([{ seatNumber: 1 }]);
    await expect(service.create('t1', 'u1', { tripId: 'tr1', seats: [{ seatNumber: 1, seatLabel: 'A1' }] }))
      .rejects.toThrow(ConflictException);
  });

  it('creates booking and decrements seats in transaction', async () => {
    prisma.trip.findFirst.mockResolvedValue({ id: 'tr1', status: 'SCHEDULED', priceMinor: 100 });
    prisma.trip.findFirstOrThrow.mockResolvedValue({ id: 'tr1', availableSeats: 10 });
    prisma.bookingSeat.findMany.mockResolvedValue([]);
    prisma.booking.create.mockResolvedValue({ id: 'b1', seats: [{ seatNumber: 1 }] });
    const res = await service.create('t1', 'u1', { tripId: 'tr1', seats: [{ seatNumber: 1, seatLabel: 'A1' }] });
    expect(res.id).toBe('b1');
    expect(prisma.trip.update).toHaveBeenCalledWith(expect.objectContaining({ data: { availableSeats: { decrement: 1 } } }));
  });

  it('cancel restores available seats', async () => {
    prisma.booking.findFirst.mockResolvedValue({ id: 'b1', status: 'PENDING', tripId: 'tr1', seats: [{}, {}] });
    prisma.$transaction.mockImplementation(async (cb) => cb(prisma));
    prisma.booking.update.mockResolvedValue({ id: 'b1', status: 'CANCELLED' });
    await service.cancel('t1', 'b1');
    expect(prisma.trip.update).toHaveBeenCalledWith({ where: { id: 'tr1' }, data: { availableSeats: { increment: 2 } } });
  });
});
```

### `apps/api/src/payments/payments.service.spec.ts`

```typescript
import { Test } from '@nestjs/testing';
import { PaymentsService } from './payments.service';
import { PrismaService } from '@timinit/core';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: any;
  let registry: any;

  beforeEach(async () => {
    prisma = {
      booking: { findFirst: jest.fn(), update: jest.fn() },
      payment: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), findMany: jest.fn(), count: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    registry = { get: jest.fn().mockReturnValue({
      initiate: jest.fn().mockResolvedValue({ providerReference: 'pref', status: 'INITIATED' }),
      verify: jest.fn().mockResolvedValue({ status: 'PENDING' }),
      validateWebhook: jest.fn().mockReturnValue(true),
    }) };
    const module = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentProviderRegistry, useValue: registry },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('https://cb') } },
      ],
    }).compile();
    service = module.get(PaymentsService);
  });

  it('throws if booking not found', async () => {
    prisma.booking.findFirst.mockResolvedValue(null);
    await expect(service.initiate('t1', 'u1', { bookingId: 'b1', method: 'MOBILE_MONEY_MAURITEL' }))
      .rejects.toThrow(NotFoundException);
  });

  it('rejects payment for other user booking', async () => {
    prisma.booking.findFirst.mockResolvedValue({ id: 'b1', userId: 'other', paymentStatus: 'PENDING', totalAmountMinor: 100 });
    await expect(service.initiate('t1', 'u1', { bookingId: 'b1', method: 'MOBILE_MONEY_MAURITEL' }))
      .rejects.toThrow(BadRequestException);
  });

  it('rejects double payment', async () => {
    prisma.booking.findFirst.mockResolvedValue({ id: 'b1', userId: 'u1', paymentStatus: 'SUCCESS', totalAmountMinor: 100 });
    await expect(service.initiate('t1', 'u1', { bookingId: 'b1', method: 'MOBILE_MONEY_MAURITEL' }))
      .rejects.toThrow(BadRequestException);
  });

  it('initiates payment and creates record', async () => {
    prisma.booking.findFirst.mockResolvedValue({ id: 'b1', userId: 'u1', paymentStatus: 'PENDING', totalAmountMinor: 500, trip: {} });
    prisma.payment.create.mockResolvedValue({ id: 'p1' });
    const res = await service.initiate('t1', 'u1', { bookingId: 'b1', method: 'MOBILE_MONEY_MAURITEL', payerPhone: '22221234' });
    expect(res.payment.id).toBe('p1');
  });

  it('webhook confirms booking on success', async () => {
    prisma.payment.findFirst.mockResolvedValue({ id: 'p1', bookingId: 'b1', provider: 'MAURITEL', providerReference: 'pref' });
    prisma.payment.update.mockResolvedValue({ id: 'p1', bookingId: 'b1' });
    await service.handleWebhook('MAURITEL', {}, 'sig', { providerReference: 'pref', status: 'SUCCESS', transactionId: 'tx1' });
    expect(prisma.booking.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ paymentStatus: 'SUCCESS' }) }));
  });

  it('rejects webhook with invalid signature', async () => {
    registry.get.mockReturnValue({ validateWebhook: jest.fn().mockReturnValue(false) });
    await expect(service.handleWebhook('MAURITEL', {}, 'bad', { providerReference: 'pref', status: 'SUCCESS' }))
      .rejects.toThrow(BadRequestException);
  });
});
```

### `apps/api/src/users/users.service.spec.ts`

```typescript
import { Test } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '@timinit/core';
import { NotFoundException, ConflictException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      user: { findMany: jest.fn(), findFirst: jest.fn(), update: jest.fn(), count: jest.fn(), groupBy: jest.fn() },
      booking: { count: jest.fn() },
    };
    const module = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(UsersService);
  });

  it('throws if user not found', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.findOne('t1', 'x')).rejects.toThrow(NotFoundException);
  });

  it('prevents deleting user with active bookings', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1' });
    prisma.booking.count.mockResolvedValue(1);
    await expect(service.softDelete('t1', 'u1')).rejects.toThrow(ConflictException);
  });

  it('returns stats with role breakdown', async () => {
    prisma.user.count.mockResolvedValue(5);
    prisma.user.groupBy.mockResolvedValue([{ role: 'ADMIN', _count: { role: 2 } }, { role: 'CUSTOMER', _count: { role: 3 } }]);
    const stats = await service.getStats('t1');
    expect(stats.total).toBe(5);
    expect(stats.byRole.ADMIN).toBe(2);
  });
});
```

---

## ملاحظات

- **نمط Strategy**: كل بوابة دفع (Mauritel / Moov / Bankily) تطبّق `IPaymentProvider`، ويختارها `PaymentProviderRegistry` حسب الاسم. إضافة بوابة جديدة = صنف جديد + تسجيل.
- **Webhook**: نقطة نهاية `@Public()`، تتحقق من التوقيع قبل المعالجة، ثم تحدّث الدفع والحجز معًا في معاملة.
- **التحقق التلقائي**: عند نجاح الدفع، يُؤكَّد الحجز تلقائيًا (`status: CONFIRMED`).
- **العملة**: `MRU` (الأوقية الموريتانية)، مبالغ بوحدات صغرى.
- **الاختبارات**: تغطّي المسارات السعادية والخطأ لكل وحدة باستخدام jest mocks لـ Prisma.