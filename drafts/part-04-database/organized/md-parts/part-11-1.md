# الجزء 11

الحجوزات والمحارم (Bookings + Mahram) مع Idempotency

الملفات:

apps/api/src/modules/bookings/dto/index.ts

apps/api/src/modules/bookings/bookings.service.ts

apps/api/src/modules/bookings/bookings.controller.ts

apps/api/src/modules/mahram/dto/index.ts

apps/api/src/modules/mahram/mahram.service.ts

apps/api/src/modules/mahram/mahram.controller.ts

apps/api/src/modules/bookings/dto/index.ts
typescript
Copy
Download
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
apps/api/src/modules/bookings/bookings.service.ts
typescript
Copy
Download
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
  private readonly IDEMPOTENCY_TTL = 86400; // 24h

  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async create(dto: CreateBookingDto, passengerId: string, tenantId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const cached = await this.redis.get(`idempotency:booking:${idempotencyKey}`);
      if (cached) return JSON.parse(cached);
    }
    const result = await this.processBooking(dto.tripId, [dto.seatNumber], passengerId, tenantId, dto);
    if (idempotencyKey) await this.redis.setex(`idempotency:booking:${idempotencyKey}`, this.IDEMPOTENCY_TTL, JSON.stringify(result));
    return result;
  }

  async bulkCreate(dto: BulkCreateBookingDto, passengerId: string, tenantId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const cached = await this.redis.get(`idempotency:booking:${idempotencyKey}`);
      if (cached) return JSON.parse(cached);
    }
    const result = await this.processBooking(dto.tripId, dto.seatNumbers, passengerId, tenantId, {});
    if (idempotencyKey) await this.redis.setex(`idempotency:booking:${idempotencyKey}`, this.IDEMPOTENCY_TTL, JSON.stringify(result));
    return result;
  }

  private async processBooking(tripId: string, seatNumbers: number[], passengerId: string, tenantId: string, dto: any) {
    return await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({ where: { id: tripId, tenantId, deletedAt: null }, include: { vehicle: true } });
      if (!trip) throw AppError.notFound('TRN_801');
      if (trip.status !== 'SCHEDULED' && trip.status !== 'BOARDING') throw AppError.badRequest('TRN_806', 'Trip not available');
      if (trip.availableSeats < seatNumbers.length) throw AppError.badRequest('TRN_802', 'Not enough seats');

      const existingSeats = await tx.seat.findMany({ where: { tripId, seatNumber: { in: seatNumbers } } });
      if (existingSeats.length !== seatNumbers.length) throw AppError.badRequest('TRN_805', 'Some seats not found');
      const bookedSeats = existingSeats.filter((s) => s.status !== 'AVAILABLE');
      if (bookedSeats.length > 0) throw AppError.conflict('TRN_805', `Seats ${bookedSeats.map((s) => s.seatNumber).join(', ')} already booked`);

      const passenger = await tx.user.findUnique({ where: { id: passengerId }, select: { gender: true, name: true } });
      for (const seat of existingSeats) {
        await this.validateMahramRule(tx, tripId, seat.seatNumber, passengerId, passenger?.gender, tenantId);
      }

      const existingBooking = await tx.booking.findFirst({ where: { tripId, passengerId, deletedAt: null, status: { not: 'CANCELLED' } } });
      if (existingBooking) throw AppError.conflict('TRN_804');

      const reference = `BKG-${format(new Date(), 'yyyyMMdd')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const bookings = [];
      for (const seat of existingSeats) {
        const booking = await tx.booking.create({
          data: {
            tenantId,
            tripId,
            passengerId,
            reference: reference + '-' + seat.seatNumber,
            seatNumber: seat.seatNumber,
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
        const updatedSeat = await tx.seat.updateMany({
          where: { id: seat.id, status: 'AVAILABLE', version: seat.version },
          data: { status: 'BOOKED', bookingId: booking.id, passengerId, version: { increment: 1 } },
        });
        if (updatedSeat.count === 0) throw new ConflictException('Seat was booked by another user');
        bookings.push(booking);
      }
      await tx.trip.update({ where: { id: tripId }, data: { availableSeats: { decrement: seatNumbers.length } } });
      return { bookings, count: bookings.length };
    });
  }

  private async validateMahramRule(tx: any, tripId: string, seatNumber: number, passengerId: string, passengerGender: string | null, tenantId: string) {
    if (!passengerGender) return;
    const tripSeats = await tx.seat.findMany({ where: { tripId }, orderBy: [{ rowNumber: 'asc' }, { columnNumber: 'asc' }] });
    const seat = tripSeats.find((s: any) => s.seatNumber === seatNumber);
    if (!seat) return;
    const adjacent = tripSeats.filter((s: any) => s.rowNumber === seat.rowNumber && Math.abs(s.columnNumber - seat.columnNumber) === 1);
    const adjacentSeats = await tx.seat.findMany({
      where: { tripId, seatNumber: { in: adjacent.map((s: any) => s.seatNumber) }, status: 'BOOKED' },
      include: { passenger: { select: { id: true, gender: true } } },
    });
    for (const adjSeat of adjacentSeats) {
      if (!adjSeat.passenger?.gender || adjSeat.passenger.gender === passengerGender) continue;
      const relationship = await tx.mahramRelationship.findFirst({
        where: { tenantId, OR: [{ personAId: passengerId, personBId: adjSeat.passenger.id }, { personAId: adjSeat.passenger.id, personBId: passengerId }], status: 'VERIFIED' },
      });
      if (!relationship) throw AppError.forbidden('TRP_509', `Cannot book seat ${seatNumber} adjacent to ${adjSeat.seatNumber} without mahram`);
    }
  }

  async findAll(tenantId: string, userId: string, query: BookingQueryDto) {
    const { page, limit, status, tripId } = query;
    const where: any = { tenantId, passengerId: userId, deletedAt: null };
    if (status) where.status = status;
    if (tripId) where.tripId = tripId;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          trip: { select: { id: true, reference: true, departureTime: true, fromStation: { select: { name: true } }, toStation: { select: { name: true } } } },
          seat: { select: { seatNumber: true } },
        },
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string, tenantId: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, tenantId, passengerId: userId, deletedAt: null },
      include: {
        trip: { include: { vehicle: { select: { plateNumber: true, make: true, model: true } }, fromStation: true, toStation: true } },
        seat: true,
        payments: true,
      },
    });
    if (!booking) throw AppError.notFound('BKG_601');
    return booking;
  }

  async update(id: string, dto: UpdateBookingDto, tenantId: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id, tenantId, passengerId: userId, deletedAt: null } });
    if (!booking) throw AppError.notFound('BKG_601');
    if (dto.status === 'CANCELLED' && booking.status === 'COMPLETED') throw AppError.badRequest('VAL_502', 'Cannot cancel completed booking');
    const data: any = {};
    if (dto.status) {
      data.status = dto.status;
      if (dto.status === 'CANCELLED') {
        data.cancelledAt = new Date();
        await this.prisma.seat.updateMany({ where: { bookingId: id }, data: { status: 'AVAILABLE', bookingId: null, passengerId: null } });
        await this.prisma.trip.update({ where: { id: booking.tripId }, data: { availableSeats: { increment: 1 } } });
      }
    }
    if (dto.notes !== undefined) data.notes = dto.notes;
    const updated = await this.prisma.booking.update({ where: { id }, data });
    return this.findOne(id, tenantId, userId);
  }

  async remove(id: string, tenantId: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id, tenantId, passengerId: userId, deletedAt: null } });
    if (!booking) throw AppError.notFound('BKG_601');
    if (booking.status === 'COMPLETED') throw AppError.badRequest('VAL_502', 'Cannot delete completed booking');
    await this.prisma.$transaction([
      this.prisma.seat.updateMany({ where: { bookingId: id }, data: { status: 'AVAILABLE', bookingId: null, passengerId: null } }),
      this.prisma.trip.update({ where: { id: booking.tripId }, data: { availableSeats: { increment: 1 } } }),
      this.prisma.booking.update({ where: { id }, data: { deletedAt: new Date(), status: 'CANCELLED' } }),
    ]);
    return { success: true };
  }
}
apps/api/src/modules/bookings/bookings.controller.ts
typescript
Copy
Download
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
apps/api/src/modules/mahram/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';
import { MahramRelationType, MahramStatus } from '@prisma/client';

export const createMahramSchema = z.object({
  mahramId: z.string().cuid(),
  relationType: z.nativeEnum(MahramRelationType),
});

export const updateMahramStatusSchema = z.object({
  status: z.nativeEnum(MahramStatus),
});

export const mahramQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(MahramStatus).optional(),
});

export type CreateMahramDto = z.infer<typeof createMahramSchema>;
export type UpdateMahramStatusDto = z.infer<typeof updateMahramStatusSchema>;
export type MahramQueryDto = z.infer<typeof mahramQuerySchema>;
apps/api/src/modules/mahram/mahram.service.ts
typescript
Copy
Download
import { Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AppError } from '@timinit/core';
import { CreateMahramDto, UpdateMahramStatusDto, MahramQueryDto } from './dto';

@Injectable()
export class MahramService {
  private readonly logger = new Logger(MahramService.name);
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMahramDto, userId: string, tenantId: string) {
    if (dto.mahramId === userId) throw new BadRequestException('Cannot be your own mahram');
    const mahramUser = await this.prisma.user.findFirst({ where: { id: dto.mahramId, tenantId, deletedAt: null }, select: { id: true } });
    if (!mahramUser) throw AppError.notFound('USER_301');
    const existing = await this.prisma.mahramRelationship.findUnique({ where: { userId_mahramId: { userId, mahramId: dto.mahramId } } });
    if (existing) throw AppError.conflict('TRP_509', 'Already exists');
    const relationship = await this.prisma.mahramRelationship.create({
      data: { tenantId, userId, mahramId: dto.mahramId, relationType: dto.relationType, status: 'PENDING' },
    });
    return relationship;
  }

  async verify(id: string, dto: UpdateMahramStatusDto, mahramUserId: string, tenantId: string) {
    const relationship = await this.prisma.mahramRelationship.findFirst({ where: { id, tenantId, mahramId: mahramUserId } });
    if (!relationship) throw AppError.notFound('TRP_509');
    if (relationship.status !== 'PENDING') throw AppError.badRequest('GEN_901', 'Not pending');
    const updated = await this.prisma.mahramRelationship.update({
      where: { id },
      data: { status: dto.status, verifiedAt: dto.status === 'VERIFIED' ? new Date() : null },
    });
    return updated;
  }

  async findMyMahrams(userId: string, tenantId: string, query: MahramQueryDto) {
    const { page, limit, status } = query;
    const where: any = { tenantId, userId };
    if (status) where.status = status;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.mahramRelationship.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { mahram: { select: { id: true, name: true, avatar: true } } },
      }),
      this.prisma.mahramRelationship.count({ where }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async checkMahram(personAId: string, personBId: string, tenantId: string): Promise<boolean> {
    if (personAId === personBId) return true;
    const relationship = await this.prisma.mahramRelationship.findFirst({
      where: { tenantId, OR: [{ personAId, personBId }, { personAId: personBId, personBId: personAId }], status: 'VERIFIED' },
    });
    return !!relationship;
  }

  async remove(id: string, userId: string, tenantId: string) {
    const relationship = await this.prisma.mahramRelationship.findFirst({ where: { id, tenantId, OR: [{ personAId: userId }, { personBId: userId }] } });
    if (!relationship) throw AppError.notFound('TRP_509');
    await this.prisma.mahramRelationship.delete({ where: { id } });
    return { success: true };
  }
}
apps/api/src/modules/mahram/mahram.controller.ts
typescript
Copy
Download
import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MahramService } from './mahram.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '@timinit/core/decorators';
import { createMahramSchema, updateMahramStatusSchema, mahramQuerySchema } from './dto';

@ApiTags('mahram')
@Controller('mahram')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class MahramController {
  constructor(private readonly mahramService: MahramService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(createMahramSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.mahramService.create(dto, userId, tenantId || 'default');
  }

  @Patch(':id/verify')
  @HttpCode(HttpStatus.OK)
  verify(@Param('id') id: string, @Body(new ZodValidationPipe(updateMahramStatusSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.mahramService.verify(id, dto, userId, tenantId || 'default');
  }

  @Get('my-mahrams')
  findMyMahrams(@Query(new ZodValidationPipe(mahramQuerySchema)) query: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.mahramService.findMyMahrams(userId, tenantId || 'default', query);
  }

  @Get('check/:otherUserId')
  checkMahram(@Param('otherUserId') otherUserId: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.mahramService.checkMahram(userId, otherUserId, tenantId || 'default');
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.mahramService.remove(id, userId, tenantId || 'default');
  }
}