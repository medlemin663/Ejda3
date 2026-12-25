# الجزء_11

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `apps/api/src/modules/bookings/bookings.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '@timinit/core/decorators';
import { createBookingSchema, bulkCreateBookingSchema, updateBookingSchema, bookingQuerySchema } from './dto';

@ApiTags('transport/bookings')
@Controller('transport/bookings')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createBookingSchema)) dto: any,
    @Headers('x-tenant-id') tenantId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.bookingsService.create(dto, userId, tenantId || 'default', idempotencyKey);
  }

  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  bulkCreate(
    @Body(new ZodValidationPipe(bulkCreateBookingSchema)) dto: any,
    @Headers('x-tenant-id') tenantId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.bookingsService.bulkCreate(dto, userId, tenantId || 'default', idempotencyKey);
  }

  @Get()
  findAll(@Query(new ZodValidationPipe(bookingQuerySchema)) query: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.bookingsService.findAll(tenantId || 'default', userId, query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.bookingsService.findOne(id, tenantId || 'default', userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateBookingSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.bookingsService.update(id, dto, tenantId || 'default', userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.bookingsService.remove(id, tenantId || 'default', userId);
  }
}
```


## `apps/api/src/modules/bookings/bookings.service.ts`

```typescript
import { Injectable, Logger, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import { format } from 'date-fns';
import { CreateBookingDto, BulkCreateBookingDto, UpdateBookingDto, BookingQueryDto } from './dto';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  private readonly IDEMPOTENCY_TTL = 86400;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async invalidateTripCache(tripId: string, tenantId: string) {
    await this.redis.del(`trip:${tenantId}:${tripId}`);
    await this.redis.incr(`cache:version:trips:${tenantId}`);
  }

  async create(dto: CreateBookingDto, passengerId: string, tenantId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const cached = await this.redis.get(`idempotency:booking:${idempotencyKey}`);
      if (cached) return JSON.parse(cached);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const tripResult = await tx.$queryRaw<{ availableSeats: number; price: number; currency: string }[]>`
        SELECT availableSeats, price, currency FROM trips
        WHERE id = ${dto.tripId} AND "tenantId" = ${tenantId}
        FOR UPDATE
      `;

      if (!tripResult || tripResult.length === 0) {
        throw AppError.notFound('TRN_801');
      }

      const trip = tripResult[0];

      if (trip.availableSeats <= 0) {
        throw AppError.badRequest('TRN_802', 'Trip is full');
      }

      const seat = await tx.seat.findFirst({
        where: {
          tripId: dto.tripId,
          seatNumber: dto.seatNumber,
          status: 'AVAILABLE',
        },
        select: { id: true, version: true, rowNumber: true, columnNumber: true },
      });

      if (!seat) {
        throw AppError.badRequest('TRN_805', 'Seat not found');
      }

      const passenger = await tx.user.findUnique({
        where: { id: passengerId },
        select: { gender: true, name: true },
      });

      await this.validateMahramRule(tx, dto.tripId, dto.seatNumber, passengerId, passenger?.gender, tenantId);

      const updatedSeat = await tx.seat.updateMany({
        where: {
          id: seat.id,
          status: 'AVAILABLE',
          version: seat.version,
        },
        data: {
          status: 'BOOKED',
          passengerId,
          version: { increment: 1 },
        },
      });

      if (updatedSeat.count === 0) {
        throw new ConflictException('Seat was already booked by another user.');
      }

      const reference = `BKG-${format(new Date(), 'yyyyMMdd')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      const booking = await tx.booking.create({
        data: {
          tenantId,
          tripId: dto.tripId,
          passengerId,
          reference,
          seatNumber: dto.seatNumber,
          price: trip.price,
          currency: trip.currency,
          status: 'PENDING',
          paymentStatus: 'PENDING',
          paymentMethod: dto.paymentMethod || 'CASH',
          passengerName: dto.passengerName || passenger?.name,
          passengerPhone: dto.passengerPhone,
          notes: dto.notes,
          version: 1,
        },
      });

      await tx.seat.update({
        where: { id: seat.id },
        data: { bookingId: booking.id },
      });

      await tx.trip.update({
        where: { id: dto.tripId },
        data: { availableSeats: { decrement: 1 } },
      });

      return booking;
    });

    if (idempotencyKey) {
      await this.redis.setex(
        `idempotency:booking:${idempotencyKey}`,
        this.IDEMPOTENCY_TTL,
        JSON.stringify(result),
      );
    }
```


## `apps/api/src/modules/bookings/bookings.spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ConflictException } from '@nestjs/common';
import { AppError } from '@timinit/core';

describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: jest.fn(),
            booking: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
            seat: { findFirst: jest.fn(), updateMany: jest.fn(), update: jest.fn() },
            trip: { update: jest.fn() },
            user: { findUnique: jest.fn() },
            mahramRelationship: { findFirst: jest.fn() },
          },
        },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), setex: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should not allow double booking on same seat', async () => {
    const dto = { tripId: 'trip-1', seatNumber: 1, paymentMethod: 'CASH' };
    const passenger1 = 'user-1';
    const passenger2 = 'user-2';
    const tenantId = 'tenant-1';

    jest.spyOn(prisma.seat, 'findFirst').mockResolvedValue({
      id: 'seat-1',
      version: 1,
    } as any);

    jest.spyOn(prisma.seat, 'updateMany').mockResolvedValue({ count: 0 } as any);

    await expect(service.create(dto, passenger2, tenantId)).rejects.toThrow(ConflictException);
  });

  it('should enforce mahram rule for adjacent opposite gender seats', async () => {
    const dto = { tripId: 'trip-2', seatNumber: 2, paymentMethod: 'CASH' };
    const malePassenger = 'user-male';
    const tenantId = 'tenant-1';

    jest.spyOn(prisma.user, 'findUnique').mockResolvedValue({ gender: 'MALE' } as any);

    jest.spyOn(prisma.seat, 'findMany').mockResolvedValue([
      { rowNumber: 1, columnNumber: 1, seatNumber: 1, passenger: { id: 'user-female', gender: 'FEMALE' } },
    ] as any);

    jest.spyOn(prisma.mahramRelationship, 'findFirst').mockResolvedValue(null);

    await expect(service.create(dto, malePassenger, tenantId)).rejects.toThrow(AppError);
  });
});
```


## `apps/api/src/modules/bookings/dto/index.ts`

```typescript
import { z } from 'zod';
import { BookingStatus } from '@prisma/client';

export const createBookingSchema = z.object({
  tripId: z.string().cuid(),
  seatNumber: z.coerce.number().int().min(1).max(200),
  passengerName: z.string().min(2).max(100).optional(),
  passengerPhone: z.string().regex(/^\+?[0-9]{8,15}$/).optional(),
  notes: z.string().max(1000).optional(),
  paymentMethod: z.enum(['CASH', 'CARD', 'WALLET', 'BANK_TRANSFER']).default('CASH'),
});

export const bulkCreateBookingSchema = z.object({
  tripId: z.string().cuid(),
  seatNumbers: z.array(z.coerce.number().int().min(1).max(200)).min(1).max(10),
});

export const updateBookingSchema = z.object({
  status: z.nativeEnum(BookingStatus).optional(),
  notes: z.string().max(1000).optional(),
});

export const bookingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(BookingStatus).optional(),
  tripId: z.string().cuid().optional(),
});

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
export type BulkCreateBookingDto = z.infer<typeof bulkCreateBookingSchema>;
export type UpdateBookingDto = z.infer<typeof updateBookingSchema>;
export type BookingQueryDto = z.infer<typeof bookingQuerySchema>;
```
