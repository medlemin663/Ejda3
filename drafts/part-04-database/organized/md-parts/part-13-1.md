# الجزء 13

التوصيل و QR Code (Delivery + QR)

الملفات:

apps/api/src/modules/delivery/dto/index.ts

apps/api/src/modules/delivery/delivery.service.ts

apps/api/src/modules/delivery/delivery.controller.ts

apps/api/src/modules/delivery/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';

export const createDeliverySchema = z.object({
  bookingId: z.string().cuid(),
  deliveryAddress: z.string().min(5).max(500),
  deliveryNotes: z.string().max(1000).optional(),
  expectedDeliveryTime: z.coerce.date().optional(),
});

export const updateDeliverySchema = z.object({
  status: z.enum(['PENDING', 'IN_TRANSIT', 'DELIVERED', 'FAILED']).optional(),
  deliveryNotes: z.string().max(1000).optional(),
  signature: z.string().optional(), // base64 image or string
});

export const verifySignatureSchema = z.object({
  deliveryId: z.string().cuid(),
  signature: z.string().min(1),
});

export type CreateDeliveryDto = z.infer<typeof createDeliverySchema>;
export type UpdateDeliveryDto = z.infer<typeof updateDeliverySchema>;
export type VerifySignatureDto = z.infer<typeof verifySignatureSchema>;
apps/api/src/modules/delivery/delivery.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AppError } from '@timinit/core';
import * as QRCode from 'qrcode';
import { randomBytes } from 'crypto';
import { CreateDeliveryDto, UpdateDeliveryDto, VerifySignatureDto } from './dto';

@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDeliveryDto, userId: string, tenantId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: dto.bookingId, tenantId, passengerId: userId, deletedAt: null, status: 'CONFIRMED' },
    });
    if (!booking) throw AppError.notFound('BKG_601');
    const existing = await this.prisma.delivery.findFirst({ where: { bookingId: dto.bookingId } });
    if (existing) throw AppError.conflict('GEN_901', 'Delivery already exists');
    const delivery = await this.prisma.delivery.create({
      data: {
        tenantId,
        bookingId: dto.bookingId,
        deliveryAddress: dto.deliveryAddress,
        deliveryNotes: dto.deliveryNotes,
        expectedDeliveryTime: dto.expectedDeliveryTime,
        status: 'PENDING',
        version: 1,
      },
    });
    // Generate QR code with delivery id + timestamp + random secret
    const secret = randomBytes(16).toString('hex');
    const qrData = JSON.stringify({ deliveryId: delivery.id, secret, timestamp: Date.now() });
    const qrImage = await QRCode.toDataURL(qrData);
    await this.prisma.delivery.update({ where: { id: delivery.id }, data: { qrSecret: secret, qrCode: qrImage } });
    return { delivery, qrCode: qrImage };
  }

  async verifySignature(dto: VerifySignatureDto, userId: string, tenantId: string) {
    const delivery = await this.prisma.delivery.findFirst({
      where: { id: dto.deliveryId, tenantId },
      include: { booking: { select: { passengerId: true } } },
    });
    if (!delivery) throw AppError.notFound('GEN_905');
    if (delivery.status === 'DELIVERED') throw AppError.badRequest('GEN_901', 'Already delivered');
    // In real scenario, validate signature cryptographically
    // For now, accept any non-empty signature
    if (!dto.signature) throw AppError.badRequest('GEN_901', 'Signature required');
    const updated = await this.prisma.delivery.update({
      where: { id: dto.deliveryId },
      data: { status: 'DELIVERED', signature: dto.signature, deliveredAt: new Date() },
    });
    return updated;
  }

  async findMyDeliveries(userId: string, tenantId: string) {
    return this.prisma.delivery.findMany({
      where: { tenantId, booking: { passengerId: userId } },
      include: { booking: { select: { id: true, reference: true, trip: { select: { fromStation: true, toStation: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
apps/api/src/modules/delivery/delivery.controller.ts
typescript
Copy
Download
import { Controller, Post, Get, Patch, Body, Param, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DeliveryService } from './delivery.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '@timinit/core/decorators';
import { createDeliverySchema, updateDeliverySchema, verifySignatureSchema } from './dto';

@ApiTags('delivery')
@Controller('delivery')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(createDeliverySchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.deliveryService.create(dto, userId, tenantId || 'default');
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  verify(@Body(new ZodValidationPipe(verifySignatureSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.deliveryService.verifySignature(dto, userId, tenantId || 'default');
  }

  @Get()
  findMyDeliveries(@Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.deliveryService.findMyDeliveries(userId, tenantId || 'default');
  }
}