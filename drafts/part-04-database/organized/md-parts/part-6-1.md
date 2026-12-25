# الجزء 6

النقل والحجوزات (Vehicles, Drivers, Trips, Seats, Bookings, Mahram)
apps/api/src/modules/bookings/bookings.service.ts (مختصر مع الإصلاحات)
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import { format } from 'date-fns';
@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}
  async create(dto: CreateBookingDto, passengerId: string, tenantId: string) {
    return await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({ where: { id: dto.tripId, tenantId, deletedAt: null }, include: { vehicle: true } });
      if (!trip) throw AppError.notFound('TRN_801');
      if (trip.status !== 'SCHEDULED' && trip.status !== 'BOARDING') throw AppError.badRequest('TRN_806', 'Trip is not available for booking');
      if (trip.availableSeats <= 0) throw AppError.badRequest('TRN_802', 'Trip is full');
      if (dto.seatNumber > trip.vehicle.seats) throw AppError.badRequest('TRN_805', `Seat number must be between 1 and ${trip.vehicle.seats}`);
      const existingSeat = await tx.seat.findFirst({ where: { tripId: dto.tripId, seatNumber: dto.seatNumber } });
      if (!existingSeat) throw AppError.badRequest('TRN_805', 'Seat not found');
      if (existingSeat.status !== 'AVAILABLE') throw AppError.badRequest('TRN_805', 'Seat already booked');
      const passenger = await tx.user.findUnique({ where: { id: passengerId }, select: { gender: true, name: true } });
      await this.validateMahramRule(tx, dto.tripId, dto.seatNumber, passengerId, passenger?.gender, tenantId);
      const existingBooking = await tx.booking.findFirst({ where: { tripId: dto.tripId, passengerId, deletedAt: null, status: { not: 'CANCELLED' } } });
      if (existingBooking) throw AppError.conflict('TRN_804');
      const reference = `BKG-${format(new Date(), 'yyyyMMdd')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const booking = await tx.booking.create({
        data: { tenantId, tripId: dto.tripId, passengerId, reference, seatNumber: dto.seatNumber, price: trip.price, currency: trip.currency, status: 'PENDING', paymentStatus: 'PENDING', paymentMethod: dto.paymentMethod, passengerName: dto.passengerName || passenger?.name, passengerPhone: dto.passengerPhone, notes: dto.notes, version: 1 },
      });
      // تحديث المقعد مع قفل متفائل (Optimistic Locking)
      const updatedSeat = await tx.seat.updateMany({
        where: { id: existingSeat.id, status: 'AVAILABLE', version: existingSeat.version },
        data: { status: 'BOOKED', bookingId: booking.id, passengerId, version: { increment: 1 } },
      });
      if (updatedSeat.count === 0) throw new ConflictException('Seat was already booked by another user.');
      await tx.trip.update({ where: { id: dto.tripId }, data: { availableSeats: { decrement: 1 }, reservedSeats: { increment: 1 } } });
      this.logger.log(`✅ Booking created: ${booking.id} (${reference})`);
      return this.findOne(booking.id, tenantId);
    });
  }
  private async validateMahramRule(tx: any, tripId: string, seatNumber: number, passengerId: string, passengerGender: string | null, tenantId: string) {
    if (!passengerGender) return;
    const tripSeats = await tx.seat.findMany({ where: { tripId }, orderBy: [{ rowNumber: 'asc' }, { columnNumber: 'asc' }] });
    const seat = tripSeats.find((s: any) => s.seatNumber === seatNumber);
    if (!seat) return;
    const adjacent = tripSeats.filter((s: any) => s.rowNumber === seat.rowNumber && Math.abs(s.columnNumber - seat.columnNumber) === 1);
    const adjacentSeats = await tx.seat.findMany({ where: { tripId, seatNumber: { in: adjacent.map((s: any) => s.seatNumber) }, status: 'BOOKED' }, include: { passenger: { select: { id: true, gender: true } } } });
    for (const adjSeat of adjacentSeats) {
      if (!adjSeat.passenger?.gender || adjSeat.passenger.gender === passengerGender) continue;
      const relationship = await tx.mahramRelationship.findFirst({
        where: { tenantId, OR: [{ personAId: passengerId, personBId: adjSeat.passenger.id }, { personAId: adjSeat.passenger.id, personBId: passengerId }], status: 'VERIFIED' },
      });
      if (!relationship) throw AppError.forbidden('TRP_509', `Cannot book adjacent seat ${seatNumber}. Seat ${adjSeat.seatNumber} is occupied by opposite gender without verified mahram relationship.`);
    }
  }
  async cancel(id: string, tenantId: string, userId: string) {
    return await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id, tenantId, passengerId: userId, status: { notIn: ['COMPLETED', 'CANCELLED'] } },
        data: { status: 'CANCELLED', deletedAt: new Date() },
      });
      await tx.seat.update({ where: { id: booking.seatId }, data: { status: 'AVAILABLE', bookingId: null, passengerId: null } });
      await tx.trip.update({ where: { id: booking.tripId }, data: { availableSeats: { increment: 1 } } });
      return { success: true };
    });
  }
  // باقي الدوال (findAll, findOne, update, remove, validateMahramRule, getAdjacentSeatNumbers) مشابهة مع استخدام row/column
}
apps/api/src/modules/seats/seats.service.ts (مختصر مع منع إعادة التكوين)
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AppError } from '@timinit/core';
@Injectable()
export class SeatsService {
  private readonly logger = new Logger(SeatsService.name);
  constructor(private readonly prisma: PrismaService) {}
  async configureVehicleSeats(vehicleId: string, config: SeatConfig, tenantId: string, userId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId, deletedAt: null }, include: { seats: true } });
    if (!vehicle) throw AppError.notFound('VEH_001');
    const activeBookings = await this.prisma.booking.count({ where: { trip: { vehicleId, deletedAt: null }, status: { notIn: ['CANCELLED', 'COMPLETED'] } } });
    if (activeBookings > 0) throw AppError.badRequest('TRP_508', 'Cannot reconfigure seats with active bookings');
    const futureTrips = await this.prisma.trip.count({ where: { vehicleId, deletedAt: null, date: { gt: new Date() }, status: { notIn: ['CANCELLED', 'COMPLETED'] } } });
    if (futureTrips > 0) throw AppError.badRequest('TRP_508', 'Cannot reconfigure seats with future scheduled trips');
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
    return { success: true, totalSeats: seatData.length, configuration: config };
  }
  // getAdjacentSeatNumbers, getSeatMap, etc.
}