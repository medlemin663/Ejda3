# الجزء 10

الرحلات والمقاعد (Trips + Seats) مع Bulk Operations

الملفات:

apps/api/src/modules/trips/dto/index.ts

apps/api/src/modules/trips/trips.service.ts

apps/api/src/modules/trips/trips.controller.ts

apps/api/src/modules/seats/seats.service.ts (محدث)

apps/api/src/modules/trips/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';
import { TripStatus } from '@prisma/client';

export const createTripSchema = z.object({
  vehicleId: z.string().cuid(),
  driverId: z.string().cuid().optional(),
  fromStationId: z.string().cuid(),
  toStationId: z.string().cuid(),
  departureTime: z.coerce.date(),
  arrivalTime: z.coerce.date(),
  date: z.coerce.date(),
  price: z.coerce.number().positive(),
  currency: z.string().default('MRU'),
  totalSeats: z.coerce.number().int().min(1).max(200).optional(),
  driverNotes: z.string().max(1000).optional(),
  passengerNotes: z.string().max(1000).optional(),
});

export const bulkCreateTripSchema = z.object({
  trips: z.array(createTripSchema).min(1).max(50),
});

export const updateTripSchema = createTripSchema.partial();

export const bulkUpdateStatusSchema = z.object({
  ids: z.array(z.string().cuid()).min(1).max(100),
  status: z.nativeEnum(TripStatus),
});

export const tripQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(TripStatus).optional(),
  fromStationId: z.string().cuid().optional(),
  toStationId: z.string().cuid().optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  vehicleId: z.string().cuid().optional(),
  driverId: z.string().cuid().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  sortBy: z.enum(['departureTime', 'price', 'createdAt']).default('departureTime'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateTripDto = z.infer<typeof createTripSchema>;
export type BulkCreateTripDto = z.infer<typeof bulkCreateTripSchema>;
export type UpdateTripDto = z.infer<typeof updateTripSchema>;
export type BulkUpdateStatusDto = z.infer<typeof bulkUpdateStatusSchema>;
export type TripQueryDto = z.infer<typeof tripQuerySchema>;
apps/api/src/modules/trips/trips.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import { format } from 'date-fns';
import { CreateTripDto, BulkCreateTripDto, UpdateTripDto, BulkUpdateStatusDto, TripQueryDto } from './dto';

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async create(dto: CreateTripDto, tenantId: string, companyId: string) {
    await this.validateTripReferences(dto, tenantId, companyId);
    const dateStr = format(dto.date, 'yyyy-MM-dd');
    const reference = `TRP-${dateStr}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const totalSeats = dto.totalSeats || (await this.getVehicleSeats(dto.vehicleId, tenantId));
    const trip = await this.prisma.trip.create({
      data: {
        tenantId,
        companyId,
        vehicleId: dto.vehicleId,
        driverId: dto.driverId,
        fromStationId: dto.fromStationId,
        toStationId: dto.toStationId,
        departureTime: dto.departureTime,
        arrivalTime: dto.arrivalTime,
        date: dto.date,
        price: new Decimal(dto.price),
        currency: dto.currency || 'MRU',
        totalSeats,
        availableSeats: totalSeats,
        reference,
        status: 'SCHEDULED',
        version: 1,
      },
    });
    await this.prisma.seat.updateMany({
      where: { vehicleId: dto.vehicleId },
      data: { tripId: trip.id, status: 'AVAILABLE', bookingId: null, passengerId: null },
    });
    await this.invalidateCache(tenantId);
    return this.findOne(trip.id, tenantId);
  }

  async bulkCreate(dto: BulkCreateTripDto, tenantId: string, companyId: string) {
    for (const t of dto.trips) await this.validateTripReferences(t, tenantId, companyId);
    const created = await this.prisma.$transaction(
      dto.trips.map((t) =>
        this.prisma.trip.create({
          data: {
            tenantId,
            companyId,
            vehicleId: t.vehicleId,
            driverId: t.driverId,
            fromStationId: t.fromStationId,
            toStationId: t.toStationId,
            departureTime: t.departureTime,
            arrivalTime: t.arrivalTime,
            date: t.date,
            price: new Decimal(t.price),
            currency: t.currency || 'MRU',
            totalSeats: t.totalSeats || 50,
            availableSeats: t.totalSeats || 50,
            reference: `TRP-${format(t.date, 'yyyyMMdd')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
            status: 'SCHEDULED',
            version: 1,
          },
        })
      )
    );
    await this.invalidateCache(tenantId);
    return { count: created.length };
  }

  async findAll(tenantId: string, query: TripQueryDto) {
    const cacheKey = `trips:${tenantId}:${JSON.stringify(query)}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
    const { page, limit, status, fromStationId, toStationId, fromDate, toDate, vehicleId, driverId, minPrice, maxPrice, sortBy, sortOrder } = query;
    const where: any = { tenantId, deletedAt: null };
    if (status) where.status = status;
    if (fromStationId) where.fromStationId = fromStationId;
    if (toStationId) where.toStationId = toStationId;
    if (vehicleId) where.vehicleId = vehicleId;
    if (driverId) where.driverId = driverId;
    if (fromDate || toDate) {
      where.departureTime = {};
      if (fromDate) where.departureTime.gte = fromDate;
      if (toDate) where.departureTime.lte = toDate;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = new Decimal(minPrice);
      if (maxPrice !== undefined) where.price.lte = new Decimal(maxPrice);
    }
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          vehicle: { select: { id: true, plateNumber: true, make: true, model: true } },
          driver: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
          fromStation: { select: { id: true, name: true, city: true } },
          toStation: { select: { id: true, name: true, city: true } },
          _count: { select: { bookings: { where: { status: { in: ['PENDING', 'CONFIRMED'] } } } } },
        },
      }),
      this.prisma.trip.count({ where }),
    ]);
    const result = { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    await this.redis.set(cacheKey, JSON.stringify(result), 300);
    return result;
  }

  async findOne(id: string, tenantId: string) {
    const cacheKey = `trip:${tenantId}:${id}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
    const trip = await this.prisma.trip.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        vehicle: { select: { id: true, plateNumber: true, make: true, model: true, seats: true } },
        driver: { select: { id: true, user: { select: { firstName: true, lastName: true, phone: true } } } },
        fromStation: true,
        toStation: true,
        bookings: { where: { deletedAt: null }, select: { id: true, seatNumber: true, status: true, passenger: { select: { name: true } } } },
        seats: { orderBy: { seatNumber: 'asc' } },
      },
    });
    if (!trip) throw AppError.notFound('TRP_505');
    await this.redis.set(cacheKey, JSON.stringify(trip), 300);
    return trip;
  }

  async update(id: string, dto: UpdateTripDto, tenantId: string, companyId: string) {
    const trip = await this.prisma.trip.findFirst({ where: { id, tenantId, companyId, deletedAt: null } });
    if (!trip) throw AppError.notFound('TRP_505');
    if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') throw AppError.badRequest('TRN_806', 'Cannot modify completed or cancelled trip');
    const data: any = {};
    if (dto.departureTime) data.departureTime = dto.departureTime;
    if (dto.arrivalTime) data.arrivalTime = dto.arrivalTime;
    if (dto.price !== undefined) data.price = new Decimal(dto.price);
    if (dto.currency) data.currency = dto.currency;
    if (dto.driverNotes !== undefined) data.driverNotes = dto.driverNotes;
    if (dto.passengerNotes !== undefined) data.passengerNotes = dto.passengerNotes;
    if (dto.status) {
      data.status = dto.status;
      if (dto.status === 'COMPLETED') data.completedAt = new Date();
      if (dto.status === 'CANCELLED') {
        data.cancelledAt = new Date();
        await this.prisma.seat.updateMany({ where: { tripId: id }, data: { tripId: null, status: 'AVAILABLE', bookingId: null, passengerId: null } });
      }
    }
    const updated = await this.prisma.trip.update({ where: { id }, data });
    await this.invalidateCache(tenantId);
    return this.findOne(id, tenantId);
  }

  async bulkUpdateStatus(dto: BulkUpdateStatusDto, tenantId: string) {
    const trips = await this.prisma.trip.findMany({ where: { id: { in: dto.ids }, tenantId, deletedAt: null }, select: { id: true } });
    if (trips.length !== dto.ids.length) throw AppError.badRequest('GEN_901', 'Some trips not found');
    const updated = await this.prisma.trip.updateMany({ where: { id: { in: dto.ids }, tenantId }, data: { status: dto.status } });
    await this.invalidateCache(tenantId);
    return { updated: updated.count };
  }

  async remove(id: string, tenantId: string, companyId: string) {
    const trip = await this.prisma.trip.findFirst({ where: { id, tenantId, companyId, deletedAt: null } });
    if (!trip) throw AppError.notFound('TRP_505');
    if (trip.status === 'IN_PROGRESS') throw AppError.badRequest('TRN_806', 'Cannot delete trip in progress');
    await this.prisma.$transaction([
      this.prisma.seat.updateMany({ where: { tripId: id }, data: { tripId: null, status: 'AVAILABLE', bookingId: null, passengerId: null } }),
      this.prisma.trip.update({ where: { id }, data: { deletedAt: new Date(), status: 'CANCELLED' } }),
    ]);
    await this.invalidateCache(tenantId);
    return { success: true };
  }

  async getAvailableSeats(tripId: string, tenantId: string) {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, tenantId, deletedAt: null },
      include: { vehicle: { include: { seats: { orderBy: [{ rowNumber: 'asc' }, { columnNumber: 'asc' }] } } }, bookings: { where: { status: { in: ['PENDING', 'CONFIRMED'] } }, select: { seatId: true } } },
    });
    if (!trip) throw AppError.notFound('TRP_505');
    const bookedSeatIds = new Set(trip.bookings.map((b) => b.seatId));
    return trip.vehicle.seats.map((seat) => ({ ...seat, isAvailable: !bookedSeatIds.has(seat.id) }));
  }

  private async validateTripReferences(dto: CreateTripDto, tenantId: string, companyId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id: dto.vehicleId, tenantId, companyId, deletedAt: null, status: 'AVAILABLE' } });
    if (!vehicle) throw AppError.notFound('TRP_501');
    if (dto.driverId) {
      const driver = await this.prisma.driver.findFirst({ where: { id: dto.driverId, tenantId, deletedAt: null, status: 'AVAILABLE' } });
      if (!driver) throw AppError.notFound('TRP_504');
    }
    const fromStation = await this.prisma.station.findFirst({ where: { id: dto.fromStationId, tenantId, deletedAt: null } });
    if (!fromStation) throw AppError.notFound('TENANT_201');
    const toStation = await this.prisma.station.findFirst({ where: { id: dto.toStationId, tenantId, deletedAt: null } });
    if (!toStation) throw AppError.notFound('TENANT_201');
    if (dto.departureTime >= dto.arrivalTime) throw AppError.badRequest('VAL_502', 'Departure must be before arrival');
  }

  private async getVehicleSeats(vehicleId: string, tenantId: string): Promise<number> {
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId, deletedAt: null }, select: { seats: true } });
    return vehicle?.seats || 50;
  }

  private async invalidateCache(tenantId: string) {
    const keys = await this.redis.getClient().keys(`trips:${tenantId}:*`);
    if (keys.length) await this.redis.getClient().del(...keys);
  }
}
apps/api/src/modules/trips/trips.controller.ts
typescript
Copy
Download
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TripsService } from './trips.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public, CurrentUser, AuthUser } from '@timinit/core/decorators';
import { createTripSchema, bulkCreateTripSchema, updateTripSchema, bulkUpdateStatusSchema, tripQuerySchema } from './dto';

@ApiTags('transport/trips')
@Controller('transport/trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(createTripSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.tripsService.create(dto, tenantId || 'default', userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  bulkCreate(@Body(new ZodValidationPipe(bulkCreateTripSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.tripsService.bulkCreate(dto, tenantId || 'default', userId);
  }

  @Public()
  @Get()
  findAll(@Query(new ZodValidationPipe(tripQuerySchema)) query: any, @Headers('x-tenant-id') tenantId: string) {
    return this.tripsService.findAll(tenantId || 'default', query);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string) {
    return this.tripsService.findOne(id, tenantId || 'default');
  }

  @Public()
  @Get(':id/seats')
  getAvailableSeats(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string) {
    return this.tripsService.getAvailableSeats(id, tenantId || 'default');
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateTripSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.tripsService.update(id, dto, tenantId || 'default', userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('bulk/status')
  @HttpCode(HttpStatus.OK)
  bulkUpdateStatus(@Body(new ZodValidationPipe(bulkUpdateStatusSchema)) dto: any, @Headers('x-tenant-id') tenantId: string) {
    return this.tripsService.bulkUpdateStatus(dto, tenantId || 'default');
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.tripsService.remove(id, tenantId || 'default', userId);
  }
}
apps/api/src/modules/seats/seats.service.ts (محدث)
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AppError } from '@timinit/core';

export interface SeatConfig {
  totalSeats: number;
  rows: number;
  columns: number;
  layout: ('SEAT' | 'AISLE' | 'DOOR' | 'TOILET' | 'EMPTY')[][];
}

@Injectable()
export class SeatsService {
  private readonly logger = new Logger(SeatsService.name);
  constructor(private readonly prisma: PrismaService) {}

  async configureVehicleSeats(vehicleId: string, config: SeatConfig, tenantId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId, deletedAt: null }, include: { seats: true } });
    if (!vehicle) throw AppError.notFound('VEH_001');
    const activeBookings = await this.prisma.booking.count({ where: { trip: { vehicleId, deletedAt: null }, status: { notIn: ['CANCELLED', 'COMPLETED'] } } });
    if (activeBookings > 0) throw AppError.badRequest('TRP_508', 'Cannot reconfigure with active bookings');
    const futureTrips = await this.prisma.trip.count({ where: { vehicleId, deletedAt: null, date: { gt: new Date() }, status: { notIn: ['CANCELLED', 'COMPLETED'] } } });
    if (futureTrips > 0) throw AppError.badRequest('TRP_508', 'Cannot reconfigure with future trips');
    await this.prisma.$transaction(async (tx) => {
      await tx.seat.deleteMany({ where: { vehicleId } });
      const seatData = [];
      let seatNumber = 1;
      for (let row = 0; row < config.rows; row++) {
        for (let col = 0; col < config.columns; col++) {
          const cellType = config.layout[row]?.[col] || 'EMPTY';
          if (cellType === 'SEAT') {
            seatData.push({ vehicleId, seatNumber: seatNumber++, rowNumber: row + 1, columnNumber: col + 1, type: 'REGULAR', status: 'AVAILABLE' });
          }
        }
      }
      if (seatData.length) await tx.seat.createMany({ data: seatData });
      await tx.vehicle.update({ where: { id: vehicleId }, data: { seats: seatData.length } });
    });
    return { success: true, totalSeats: config.totalSeats };
  }

  getAdjacentSeatNumbers(seats: any[], seatNumber: number): number[] {
    const seat = seats.find((s) => s.seatNumber === seatNumber);
    if (!seat) return [];
    return seats.filter((s) => s.rowNumber === seat.rowNumber && Math.abs(s.columnNumber - seat.columnNumber) === 1).map((s) => s.seatNumber);
  }
}