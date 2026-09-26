# إصلاح وحدات الباك-إند — Trips / Bookings / Users

التطبيق الكامل لوحدات Trips و Bookings و Users: الخدمات (Services) والمتحكمات (Controllers) و DTOs. جميعها تتبع نفس النمط: عزل المستأجرين (tenant isolation)، ترقيم الصفحات (pagination)، فلترة، انتقالات الحالة، وعمليات معاملاتية.

---

## 1. DTOs

### `libs/dto/src/trip.dto.ts`

```typescript
import { IsString, IsOptional, IsDateString, IsInt, IsEnum, Min, Max } from 'class-validator';
import { TripStatus, TripType } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTripDto {
  @ApiProperty({ example: 'NKC-NOU' })
  @IsString()
  origin: string;

  @ApiProperty({ example: 'Nouakchott Terminal' })
  @IsString()
  destination: string;

  @ApiProperty({ example: '2026-09-10T08:00:00.000Z' })
  @IsDateString()
  departureTime: string;

  @ApiPropertyOptional({ example: '2026-09-10T18:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  arrivalTime?: string;

  @ApiProperty({ enum: TripType, default: TripType.INTERCITY })
  @IsOptional()
  @IsEnum(TripType)
  type?: TripType;

  @ApiProperty({ example: 50 })
  @IsInt()
  @Min(1)
  @Max(500)
  totalSeats: number;

  @ApiProperty({ example: 3500, description: 'Price in minor units (ouguiya)' })
  @IsInt()
  @Min(0)
  priceMinor: number;

  @ApiProperty({ example: 'vehicle-uuid' })
  @IsString()
  vehicleId: string;

  @ApiProperty({ example: 'driver-uuid' })
  @IsString()
  driverId: string;

  @ApiPropertyOptional({ description: 'Notes for passengers' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateTripDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString() origin?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() destination?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString() departureTime?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString() arrivalTime?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsInt() @Min(0) priceMinor?: number;
}

export class UpdateTripStatusDto {
  @ApiProperty({ enum: TripStatus })
  @IsEnum(TripStatus)
  status: TripStatus;
}

export class TripQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @IsInt() @Min(1) page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number = 20;

  @ApiPropertyOptional()
  @IsOptional() @IsString() search?: string;

  @ApiPropertyOptional({ enum: TripStatus })
  @IsOptional() @IsEnum(TripStatus) status?: TripStatus;

  @ApiPropertyOptional({ enum: TripType })
  @IsOptional() @IsEnum(TripType) type?: TripType;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString() fromDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString() toDate?: string;

  @ApiPropertyOptional({ default: 'departureTime' })
  @IsOptional() @IsString() sortBy?: string = 'departureTime';

  @ApiPropertyOptional({ default: 'asc' })
  @IsOptional() @IsString() sortOrder?: 'asc' | 'desc' = 'asc';
}
```

### `libs/dto/src/booking.dto.ts`

```typescript
import { IsString, IsOptional, IsInt, IsEnum, IsArray, ArrayMinSize, Min, Max } from 'class-validator';
import { BookingStatus, PaymentStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SeatSelectionDto {
  @ApiProperty({ example: 12 })
  @IsInt() @Min(1) seatNumber: number;

  @ApiProperty({ example: 'A-12' })
  @IsString() seatLabel: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() passengerName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() passengerPhone?: string;
}

export class CreateBookingDto {
  @ApiProperty({ example: 'trip-uuid' })
  @IsString() tripId: string;

  @ApiProperty({ type: [SeatSelectionDto] })
  @IsArray() @ArrayMinSize(1) seats: SeatSelectionDto[];

  @ApiPropertyOptional()
  @IsOptional() @IsString() notes?: string;
}

export class UpdateBookingStatusDto {
  @ApiProperty({ enum: BookingStatus })
  @IsEnum(BookingStatus) status: BookingStatus;
}

export class BookingQueryDto {
  @IsOptional() @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
  @IsOptional() @IsEnum(BookingStatus) status?: BookingStatus;
  @IsOptional() @IsEnum(PaymentStatus) paymentStatus?: PaymentStatus;
  @IsOptional() @IsString() tripId?: string;
}
```

### `libs/dto/src/user.dto.ts`

```typescript
import { IsString, IsOptional, IsInt, IsEnum, Min, Max } from 'class-validator';
import { UserRole, UserStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional() @IsOptional() @IsString() firstName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() avatarUrl?: string;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: UserStatus }) @IsEnum(UserStatus) status: UserStatus;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: UserRole }) @IsEnum(UserRole) role: UserRole;
}

export class UserQueryDto {
  @IsOptional() @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsEnum(UserStatus) status?: UserStatus;
}
```

### `libs/dto/src/payment.dto.ts`

```typescript
import { IsString, IsOptional, IsInt, IsEnum, Min } from 'class-validator';
import { PaymentMethod, PaymentProvider } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiatePaymentDto {
  @ApiProperty({ example: 'booking-uuid' }) @IsString() bookingId: string;
  @ApiProperty({ enum: PaymentMethod }) @IsEnum(PaymentMethod) method: PaymentMethod;
  @ApiProperty({ enum: PaymentProvider }) @IsOptional() @IsEnum(PaymentProvider) provider?: PaymentProvider;
  @ApiPropertyOptional() @IsOptional() @IsString() payerPhone?: string;
}

export class PaymentWebhookDto {
  @ApiProperty() @IsString() providerReference: string;
  @ApiProperty() @IsString() status: string;
  @ApiPropertyOptional() @IsOptional() @IsString() transactionId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() signature?: string;
}

export class PaymentQueryDto {
  @IsOptional() @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @IsInt() @Min(1) pageSize?: number = 20;
  @IsOptional() @IsString() bookingId?: string;
  @IsOptional() @IsEnum(PaymentMethod) method?: PaymentMethod;
}
```

---

## 2. Trips Module

### `apps/api/src/trips/trips.service.ts`

```typescript
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService, normalizePagination } from '@timinit/core';
import { CreateTripDto, UpdateTripDto, UpdateTripStatusDto, TripQueryDto } from '@timinit/dto';
import { TripStatus } from '@prisma/client';

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Generate a human-readable reference: TRIP-YYYY-NNNNN */
  private generateReference(): string {
    const year = new Date().getFullYear();
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `TRIP-${year}-${rand}`;
  }

  async create(tenantId: string, dto: CreateTripDto) {
    const [vehicle, driver] = await Promise.all([
      this.prisma.vehicle.findFirst({ where: { id: dto.vehicleId, tenantId, deletedAt: null } }),
      this.prisma.driver.findFirst({ where: { id: dto.driverId, tenantId, deletedAt: null } }),
    ]);
    if (!vehicle) throw new NotFoundException('Vehicle not found in this tenant');
    if (!driver) throw new NotFoundException('Driver not found in this tenant');
    if (dto.totalSeats > vehicle.capacity) {
      throw new BadRequestException('Total seats exceed vehicle capacity');
    }
    if (dto.arrivalTime && new Date(dto.arrivalTime) <= new Date(dto.departureTime)) {
      throw new BadRequestException('Arrival time must be after departure time');
    }

    return this.prisma.trip.create({
      data: {
        tenantId,
        reference: this.generateReference(),
        origin: dto.origin,
        destination: dto.destination,
        departureTime: new Date(dto.departureTime),
        arrivalTime: dto.arrivalTime ? new Date(dto.arrivalTime) : null,
        type: dto.type ?? 'INTERCITY',
        totalSeats: dto.totalSeats,
        availableSeats: dto.totalSeats,
        priceMinor: dto.priceMinor,
        vehicleId: dto.vehicleId,
        driverId: dto.driverId,
        notes: dto.notes,
        status: TripStatus.SCHEDULED,
      },
      include: { vehicle: true, driver: true, bookings: { where: { deletedAt: null } } },
    });
  }

  async findAll(tenantId: string, query: TripQueryDto) {
    const { page, pageSize, skip, take } = normalizePagination(query.page, query.pageSize);
    const where: any = { tenantId, deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    if (query.search) {
      where.OR = [
        { origin: { contains: query.search, mode: 'insensitive' } },
        { destination: { contains: query.search, mode: 'insensitive' } },
        { reference: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.fromDate || query.toDate) {
      where.departureTime = {};
      if (query.fromDate) where.departureTime.gte = new Date(query.fromDate);
      if (query.toDate) where.departureTime.lte = new Date(query.toDate);
    }
    const orderBy = { [query.sortBy ?? 'departureTime']: query.sortOrder ?? 'asc' };

    const [items, total] = await Promise.all([
      this.prisma.trip.findMany({
        where, skip, take, orderBy,
        include: { vehicle: true, driver: true, _count: { select: { bookings: { where: { deletedAt: null, status: { notIn: ['CANCELLED'] } } } } } },
      }),
      this.prisma.trip.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(tenantId: string, id: string) {
    const trip = await this.prisma.trip.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { vehicle: true, driver: true, bookings: { where: { deletedAt: null } } },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    return trip;
  }

  async update(tenantId: string, id: string, dto: UpdateTripDto) {
    await this.findOne(tenantId, id);
    const activeBookings = await this.prisma.booking.count({
      where: { tripId: id, deletedAt: null, status: { in: ['CONFIRMED', 'PENDING'] } },
    });
    if (activeBookings > 0 && (dto.departureTime || dto.totalSeats !== undefined)) {
      throw new ConflictException('Cannot change departure time or seats on a trip with active bookings');
    }
    return this.prisma.trip.update({
      where: { id },
      data: {
        origin: dto.origin,
        destination: dto.destination,
        departureTime: dto.departureTime ? new Date(dto.departureTime) : undefined,
        arrivalTime: dto.arrivalTime ? new Date(dto.arrivalTime) : undefined,
        notes: dto.notes,
        priceMinor: dto.priceMinor,
      },
    });
  }

  async updateStatus(tenantId: string, id: string, dto: UpdateTripStatusDto) {
    const trip = await this.findOne(tenantId, id);
    const validTransitions: Record<string, string[]> = {
      SCHEDULED: ['BOARDING', 'CANCELLED'],
      BOARDING: ['IN_PROGRESS', 'CANCELLED'],
      IN_PROGRESS: ['COMPLETED'],
      COMPLETED: [],
      CANCELLED: [],
    };
    const allowed = validTransitions[trip.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(`Cannot transition from ${trip.status} to ${dto.status}`);
    }
    if (dto.status === TripStatus.CANCELLED) {
      return this.prisma.$transaction(async (tx) => {
        const updated = await tx.trip.update({ where: { id }, data: { status: dto.status } });
        await tx.booking.updateMany({
          where: { tripId: id, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } },
          data: { status: 'CANCELLED', cancelledAt: new Date() },
        });
        return updated;
      });
    }
    return this.prisma.trip.update({ where: { id }, data: { status: dto.status } });
  }

  async remove(tenantId: string, id: string) {
    await this.findOne(tenantId, id);
    const activeBookings = await this.prisma.booking.count({
      where: { tripId: id, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    if (activeBookings > 0) {
      throw new ConflictException('Cannot delete trip with active bookings');
    }
    return this.prisma.trip.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async getStats(tenantId: string) {
    const [total, active, completed, cancelled] = await Promise.all([
      this.prisma.trip.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, status: { in: ['SCHEDULED', 'BOARDING', 'IN_PROGRESS'] } } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, status: 'COMPLETED' } }),
      this.prisma.trip.count({ where: { tenantId, deletedAt: null, status: 'CANCELLED' } }),
    ]);
    return { total, active, completed, cancelled };
  }
}
```

### `apps/api/src/trips/trips.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../auth/decorators/tenant.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { TripsService } from './trips.service';
import { CreateTripDto, UpdateTripDto, UpdateTripStatusDto, TripQueryDto } from '@timinit/dto';

@ApiTags('Trips')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  @ApiOperation({ summary: 'List trips (paginated, filterable)' })
  findAll(@Tenant() tenantId: string, @Query() query: TripQueryDto) {
    return this.tripsService.findAll(tenantId, query);
  }

  @Get('stats')
  @Roles('ADMIN', 'SUPER_ADMIN')
  getStats(@Tenant() tenantId: string) {
    return this.tripsService.getStats(tenantId);
  }

  @Get(':id')
  findOne(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.tripsService.findOne(tenantId, id);
  }

  @Post()
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  create(@Tenant() tenantId: string, @CurrentUser() user: any, @Body() dto: CreateTripDto) {
    return this.tripsService.create(tenantId, dto);
  }

  @Patch(':id')
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  update(@Tenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateTripDto) {
    return this.tripsService.update(tenantId, id, dto);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  updateStatus(@Tenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateTripStatusDto) {
    return this.tripsService.updateStatus(tenantId, id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.tripsService.remove(tenantId, id);
  }
}
```

### `apps/api/src/trips/trips.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { TripsService } from './trips.service';
import { TripsController } from './trips.controller';

@Module({
  controllers: [TripsController],
  providers: [TripsService],
  exports: [TripsService],
})
export class TripsModule {}
```

---

## 3. Bookings Module

### `apps/api/src/bookings/bookings.service.ts`

```typescript
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService, normalizePagination } from '@timinit/core';
import { CreateBookingDto, UpdateBookingStatusDto, BookingQueryDto } from '@timinit/dto';
import { BookingStatus, PaymentStatus, TripStatus } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  private generateReference(): string {
    const year = new Date().getFullYear();
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `BKG-${year}-${rand}`;
  }

  async create(tenantId: string, userId: string, dto: CreateBookingDto) {
    const trip = await this.prisma.trip.findFirst({
      where: { id: dto.tripId, tenantId, deletedAt: null },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    if (trip.status !== TripStatus.SCHEDULED && trip.status !== TripStatus.BOARDING) {
      throw new BadRequestException('This trip is no longer bookable');
    }

    const seatNumbers = dto.seats.map((s) => s.seatNumber);
    const uniqueSeats = new Set(seatNumbers);
    if (uniqueSeats.size !== seatNumbers.length) {
      throw new BadRequestException('Duplicate seat selection');
    }

    return this.prisma.$transaction(async (tx) => {
      const freshTrip = await tx.trip.findFirstOrThrow({ where: { id: dto.tripId } });
      if (freshTrip.availableSeats < seatNumbers.length) {
        throw new ConflictException('Not enough available seats');
      }
      const existing = await tx.bookingSeat.findMany({
        where: {
          booking: { tripId: dto.tripId, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } },
          seatNumber: { in: seatNumbers },
        },
      });
      if (existing.length > 0) {
        const taken = existing.map((s) => s.seatNumber).join(', ');
        throw new ConflictException(`Seats already taken: ${taken}`);
      }

      const totalAmountMinor = dto.seats.length * trip.priceMinor;
      const booking = await tx.booking.create({
        data: {
          tenantId,
          reference: this.generateReference(),
          tripId: dto.tripId,
          userId,
          totalAmountMinor,
          status: BookingStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          notes: dto.notes,
          seats: {
            create: dto.seats.map((s) => ({
              seatNumber: s.seatNumber,
              seatLabel: s.seatLabel,
              passengerName: s.passengerName,
              passengerPhone: s.passengerPhone,
            })),
          },
        },
        include: { seats: true, trip: true },
      });
      await tx.trip.update({
        where: { id: dto.tripId },
        data: { availableSeats: { decrement: dto.seats.length } },
      });
      return booking;
    });
  }

  async findAll(tenantId: string, query: BookingQueryDto) {
    const { page, pageSize, skip, take } = normalizePagination(query.page, query.pageSize);
    const where: any = { tenantId, deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;
    if (query.tripId) where.tripId = query.tripId;

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where, skip, take, orderBy: { createdAt: 'desc' },
        include: { seats: true, trip: true, user: { select: { id: true, firstName: true, lastName: true, phone: true } } },
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findByUser(tenantId: string, userId: string, query: BookingQueryDto) {
    const { page, pageSize, skip, take } = normalizePagination(query.page, query.pageSize);
    const where: any = { tenantId, userId, deletedAt: null };
    if (query.status) where.status = query.status;
    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { seats: true, trip: true } }),
      this.prisma.booking.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(tenantId: string, id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { seats: true, trip: true, user: { select: { id: true, firstName: true, phone: true } }, payments: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  async confirm(tenantId: string, id: string) {
    const booking = await this.findOne(tenantId, id);
    if (booking.status !== BookingStatus.PENDING) {
      throw new BadRequestException('Only pending bookings can be confirmed');
    }
    return this.prisma.booking.update({ where: { id }, data: { status: BookingStatus.CONFIRMED, confirmedAt: new Date() } });
  }

  async cancel(tenantId: string, id: string) {
    const booking = await this.findOne(tenantId, id);
    if (booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed or already-cancelled booking');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({ where: { id }, data: { status: BookingStatus.CANCELLED, cancelledAt: new Date() } });
      await tx.trip.update({ where: { id: booking.tripId }, data: { availableSeats: { increment: booking.seats.length } } });
      return updated;
    });
  }

  async updateStatus(tenantId: string, id: string, dto: UpdateBookingStatusDto) {
    switch (dto.status) {
      case BookingStatus.CONFIRMED: return this.confirm(tenantId, id);
      case BookingStatus.CANCELLED: return this.cancel(tenantId, id);
      case BookingStatus.COMPLETED: return this.markCompleted(tenantId, id);
      default: throw new BadRequestException('Unsupported status transition via this endpoint');
    }
  }

  async markCompleted(tenantId: string, id: string) {
    const booking = await this.findOne(tenantId, id);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be completed');
    }
    return this.prisma.booking.update({ where: { id }, data: { status: BookingStatus.COMPLETED, completedAt: new Date() } });
  }
}
```

### `apps/api/src/bookings/bookings.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../auth/decorators/tenant.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { BookingsService } from './bookings.service';
import { CreateBookingDto, UpdateBookingStatusDto, BookingQueryDto } from '@timinit/dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  findAll(@Tenant() tenantId: string, @Query() query: BookingQueryDto) {
    return this.bookingsService.findAll(tenantId, query);
  }

  @Get('me')
  @ApiOperation({ summary: 'Current user bookings' })
  findMyBookings(@Tenant() tenantId: string, @CurrentUser() user: any, @Query() query: BookingQueryDto) {
    return this.bookingsService.findByUser(tenantId, user.id, query);
  }

  @Get(':id')
  findOne(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.bookingsService.findOne(tenantId, id);
  }

  @Post()
  create(@Tenant() tenantId: string, @CurrentUser() user: any, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(tenantId, user.id, dto);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'SUPER_ADMIN', 'DISPATCHER')
  updateStatus(@Tenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateBookingStatusDto) {
    return this.bookingsService.updateStatus(tenantId, id, dto);
  }

  @Post(':id/cancel')
  cancel(@Tenant() tenantId: string, @CurrentUser() user: any, @Param('id') id: string) {
    return this.bookingsService.cancel(tenantId, id);
  }
}
```

### `apps/api/src/bookings/bookings.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
```

---

## 4. Users Module

### `apps/api/src/users/users.service.ts`

```typescript
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService, normalizePagination } from '@timinit/core';
import { UpdateUserDto, UpdateUserStatusDto, UpdateUserRoleDto, UserQueryDto } from '@timinit/dto';
import { UserStatus } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, query: UserQueryDto) {
    const { page, pageSize, skip, take } = normalizePagination(query.page, query.pageSize);
    const where: any = { tenantId, deletedAt: null };
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where, skip, take, orderBy: { createdAt: 'desc' },
        select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true, status: true, avatarUrl: true, createdAt: true, lastLoginAt: true },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(tenantId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true, status: true, avatarUrl: true, emailVerified: true, phoneVerified: true, createdAt: true, lastLoginAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(tenantId: string, id: string, dto: UpdateUserDto) {
    await this.findOne(tenantId, id);
    return this.prisma.user.update({
      where: { id },
      data: { firstName: dto.firstName, lastName: dto.lastName, phone: dto.phone, avatarUrl: dto.avatarUrl },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true },
    });
  }

  async updateStatus(tenantId: string, id: string, dto: UpdateUserStatusDto) {
    await this.findOne(tenantId, id);
    return this.prisma.user.update({ where: { id }, data: { status: dto.status, updatedAt: new Date() }, select: { id: true, status: true } });
  }

  async updateRole(tenantId: string, id: string, dto: UpdateUserRoleDto) {
    await this.findOne(tenantId, id);
    return this.prisma.user.update({ where: { id }, data: { role: dto.role }, select: { id: true, role: true } });
  }

  async softDelete(tenantId: string, id: string) {
    await this.findOne(tenantId, id);
    const activeBookings = await this.prisma.booking.count({
      where: { userId: id, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    if (activeBookings > 0) {
      throw new ConflictException('Cannot delete user with active bookings');
    }
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: UserStatus.INACTIVE, email: `deleted+${id}@timinit.local` },
    });
  }

  async getStats(tenantId: string) {
    const [total, active, suspended, byRole] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.user.count({ where: { tenantId, deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { tenantId, deletedAt: null, status: 'SUSPENDED' } }),
      this.prisma.user.groupBy({ by: ['role'], where: { tenantId, deletedAt: null }, _count: { role: true } }),
    ]);
    return { total, active, suspended, byRole: byRole.reduce((acc, r) => ({ ...acc, [r.role]: r._count.role }), {}) };
  }
}
```

### `apps/api/src/users/users.controller.ts`

```typescript
import { Controller, Get, Patch, Delete, Body, Param, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../auth/decorators/tenant.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateUserDto, UpdateUserStatusDto, UpdateUserRoleDto, UserQueryDto } from '@timinit/dto';
import { UserStatus } from '@prisma/client';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles('ADMIN', 'SUPER_ADMIN')
  findAll(@Tenant() tenantId: string, @Query() query: UserQueryDto) {
    return this.usersService.findAll(tenantId, query);
  }

  @Get('stats')
  @Roles('ADMIN', 'SUPER_ADMIN')
  getStats(@Tenant() tenantId: string) {
    return this.usersService.getStats(tenantId);
  }

  @Get('me')
  @ApiOperation({ summary: 'Current user profile' })
  findMe(@Tenant() tenantId: string, @CurrentUser() user: any) {
    return this.usersService.findOne(tenantId, user.id);
  }

  @Get(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  findOne(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.usersService.findOne(tenantId, id);
  }

  @Patch('me')
  updateMe(@Tenant() tenantId: string, @CurrentUser() user: any, @Body() dto: UpdateUserDto) {
    return this.usersService.update(tenantId, user.id, dto);
  }

  @Patch(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  update(@Tenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(tenantId, id, dto);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'SUPER_ADMIN')
  updateStatus(
    @Tenant() tenantId: string,
    @CurrentUser() caller: any,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    if (caller.id === id && dto.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('You cannot suspend your own account');
    }
    return this.usersService.updateStatus(tenantId, id, dto);
  }

  @Patch(':id/role')
  @Roles('SUPER_ADMIN')
  updateRole(@Tenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateUserRoleDto) {
    return this.usersService.updateRole(tenantId, id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Tenant() tenantId: string, @Param('id') id: string) {
    return this.usersService.softDelete(tenantId, id);
  }
}
```

### `apps/api/src/users/users.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

---

## ملاحظات التنفيذ

- **عزل المستأجرين**: كل دالة تأخذ `tenantId` كأول وسيط عبر `@Tenant()` decorator.
- **المراجع**: توليد بصيغة `PREFIX-YYYY-NNNNN`.
- **المال**: يُخزَّن كـ `amountMinor` (وحدات صغرى)، يُقسَم على 100 في الواجهة عبر `formatCurrency`.
- **المعاملات**: `this.prisma.$transaction()` لكل عملية متعددة الجداول (إنشاء حجز + تحديث المقاعد).
- **الحذف الناعم**: `deletedAt: new Date()` بدل الحذف الفعلي.
- **انتقالات الحالة**: قاموس `validTransitions` يمنع الانتقالات غير الصالحة.