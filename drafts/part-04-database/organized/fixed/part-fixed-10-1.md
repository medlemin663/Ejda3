# الجزء_10

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `apps/api/src/modules/trips/trips.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TripsService } from './trips.service';
import { createTripSchema, updateTripSchema, tripQuerySchema } from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe, Public, CurrentUser, AuthUser, Roles } from '@timinit/core';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';

@ApiTags('transport/trips')
@Controller('transport/trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'COMPANY_ADMIN')
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(createTripSchema))
  async create(@Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.tripsService.create(dto, user.tenantId!, user.companyId!, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(tripQuerySchema))
  async findAll(@Query() query: any, @CurrentUser() user: AuthUser) {
    return this.tripsService.findAll(query, user.tenantId!, user.companyId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.tripsService.findOne(id, user.tenantId!);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'COMPANY_ADMIN')
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(updateTripSchema))
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.tripsService.update(id, dto, user.tenantId!, user.companyId!);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'COMPANY_ADMIN')
  @ApiBearerAuth('JWT-auth')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.tripsService.remove(id, user.tenantId!, user.companyId!);
  }
}
```


## `apps/api/src/modules/trips/trips.service.ts`

```typescript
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async getCacheVersion(tenantId: string): Promise<number> {
    const key = `cache:version:trips:${tenantId}`;
    let version = await this.redis.get(key);
    if (!version) {
      version = '1';
      await this.redis.set(key, version);
    }
    return parseInt(version);
  }

  private async invalidateCache(tenantId: string) {
    await this.redis.incr(`cache:version:trips:${tenantId}`);
  }

  async create(dto: CreateTripDto, tenantId: string, companyId: string, userId: string) {
    return await this.prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findFirst({
        where: { id: dto.vehicleId, tenantId, companyId, deletedAt: null },
        include: { seats: true },
      });
      if (!vehicle) throw AppError.notFound('VEH_001');
      if (vehicle.status !== 'AVAILABLE') throw AppError.badRequest('VEH_001', 'Vehicle not available');

      const fromStation = await tx.station.findFirst({
        where: { id: dto.fromStationId, tenantId, deletedAt: null },
      });
      if (!fromStation) throw AppError.notFound('TRN_801');

      const toStation = await tx.station.findFirst({
        where: { id: dto.toStationId, tenantId, deletedAt: null },
      });
      if (!toStation) throw AppError.notFound('TRN_801');

      if (dto.driverId) {
        const driver = await tx.driver.findFirst({
          where: { id: dto.driverId, tenantId, deletedAt: null },
          include: { user: true },
        });
        if (!driver) throw AppError.notFound('DRV_001');
        if (driver.user.companyId !== companyId) throw AppError.forbidden('USER_305');
        if (driver.status !== 'AVAILABLE') throw AppError.badRequest('DRV_002', 'Driver not available');
      }

      if (dto.departureTime >= dto.arrivalTime) {
        throw AppError.badRequest('VAL_502', 'Departure time must be before arrival time');
      }

      const dateStr = format(dto.date, 'yyyy-MM-dd');
      const reference = `TRP-${dateStr}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const totalSeats = dto.totalSeats || vehicle.seats;

      const trip = await tx.trip.create({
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
          currency: dto.currency,
          totalSeats,
          availableSeats: totalSeats,
          reference,
          status: 'SCHEDULED',
          version: 1,
        },
      });

      await tx.seat.updateMany({
        where: { vehicleId: dto.vehicleId },
        data: { tripId: trip.id, status: 'AVAILABLE', bookingId: null, passengerId: null },
      });

      await this.invalidateCache(tenantId);
```
