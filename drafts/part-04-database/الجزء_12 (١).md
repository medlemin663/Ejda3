# الجزء 12

الدفع والإشعارات (Payments + Notifications)

الملفات:

apps/api/src/modules/payments/dto/index.ts

apps/api/src/modules/payments/payments.service.ts

apps/api/src/modules/payments/payments.controller.ts

apps/api/src/modules/notifications/dto/index.ts

apps/api/src/modules/notifications/notifications.service.ts

apps/api/src/modules/notifications/notifications.controller.ts

apps/api/src/modules/payments/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';
import { PaymentStatus } from '@prisma/client';

export const createPaymentSchema = z.object({
  bookingId: z.string().cuid(),
  providerRef: z.string().optional(),
  providerData: z.record(z.any()).optional(),
});

export const updatePaymentSchema = z.object({
  status: z.nativeEnum(PaymentStatus),
  providerRef: z.string().optional(),
  providerData: z.record(z.any()).optional(),
});

export const refundSchema = z.object({
  amount: z.coerce.number().positive().optional(),
  reason: z.string().max(500).optional(),
});

export const paymentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(PaymentStatus).optional(),
  bookingId: z.string().cuid().optional(),
});

export type CreatePaymentDto = z.infer<typeof createPaymentSchema>;
export type UpdatePaymentDto = z.infer<typeof updatePaymentSchema>;
export type RefundDto = z.infer<typeof refundSchema>;
export type PaymentQueryDto = z.infer<typeof paymentQuerySchema>;
apps/api/src/modules/payments/payments.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import { CreatePaymentDto, UpdatePaymentDto, RefundDto, PaymentQueryDto } from './dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  constructor(private readonly prisma: PrismaService) {}

  async createIntent(dto: CreatePaymentDto, userId: string, tenantId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: dto.bookingId, tenantId, passengerId: userId, deletedAt: null },
      include: { trip: true },
    });
    if (!booking) throw AppError.notFound('BKG_601');
    if (booking.payment) throw AppError.conflict('PAY_701', 'Payment already exists');
    const payment = await this.prisma.payment.create({
      data: {
        bookingId: booking.id,
        amount: booking.price,
        currency: booking.currency,
        method: 'CARD',
        provider: 'stripe',
        status: 'PENDING',
        providerRef: dto.providerRef,
        metadata: dto.providerData || {},
      },
    });
    return payment;
  }

  async confirm(id: string, userId: string, tenantId: string) {
    const payment = await this.prisma.payment.findFirst({ where: { id, tenantId }, include: { booking: true } });
    if (!payment) throw AppError.notFound('PAY_701');
    if (payment.status !== 'PENDING') throw AppError.badRequest('PAY_702', 'Payment not pending');
    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({ where: { id }, data: { status: 'COMPLETED', paidAt: new Date() } });
      await tx.booking.update({ where: { id: payment.bookingId }, data: { paymentStatus: 'COMPLETED', status: 'CONFIRMED' } });
      return p;
    });
    return updated;
  }

  async refund(id: string, dto: RefundDto, userId: string, tenantId: string) {
    const payment = await this.prisma.payment.findFirst({ where: { id, tenantId } });
    if (!payment) throw AppError.notFound('PAY_701');
    if (payment.status !== 'COMPLETED') throw AppError.badRequest('PAY_702', 'Cannot refund non-completed payment');
    const refundAmount = dto.amount ? new Decimal(dto.amount) : payment.amount;
    if (refundAmount.gt(payment.amount)) throw AppError.badRequest('PAY_702', 'Refund exceeds amount');
    const newStatus = refundAmount.lt(payment.amount) ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({ where: { id }, data: { status: newStatus, refundedAt: new Date() } });
      if (newStatus === 'REFUNDED') await tx.booking.update({ where: { id: payment.bookingId }, data: { paymentStatus: 'REFUNDED', status: 'CANCELLED' } });
      return p;
    });
    return updated;
  }

  async findAll(tenantId: string, query: PaymentQueryDto) {
    const { page, limit, status, bookingId } = query;
    const where: any = { tenantId };
    if (status) where.status = status;
    if (bookingId) where.bookingId = bookingId;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { booking: { select: { id: true, reference: true } } } }),
      this.prisma.payment.count({ where }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string, tenantId: string) {
    const payment = await this.prisma.payment.findFirst({ where: { id, tenantId }, include: { booking: { include: { trip: { select: { reference: true } } } } } });
    if (!payment) throw AppError.notFound('PAY_701');
    return payment;
  }
}
apps/api/src/modules/payments/payments.controller.ts
typescript
Copy
Download
import { Controller, Post, Get, Patch, Body, Param, Query, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '@timinit/core/decorators';
import { createPaymentSchema, updatePaymentSchema, refundSchema, paymentQuerySchema } from './dto';

@ApiTags('payments')
@Controller('payments')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('create-intent')
  @HttpCode(HttpStatus.CREATED)
  createIntent(@Body(new ZodValidationPipe(createPaymentSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.paymentsService.createIntent(dto, userId, tenantId || 'default');
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.paymentsService.confirm(id, userId, tenantId || 'default');
  }

  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  refund(@Param('id') id: string, @Body(new ZodValidationPipe(refundSchema)) dto: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.paymentsService.refund(id, dto, userId, tenantId || 'default');
  }

  @Get()
  findAll(@Query(new ZodValidationPipe(paymentQuerySchema)) query: any, @Headers('x-tenant-id') tenantId: string) {
    return this.paymentsService.findAll(tenantId || 'default', query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string) {
    return this.paymentsService.findOne(id, tenantId || 'default');
  }
}
apps/api/src/modules/notifications/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';
import { NotificationType } from '@prisma/client';

export const createNotificationSchema = z.object({
  userId: z.string().cuid(),
  type: z.nativeEnum(NotificationType),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(1000),
  data: z.record(z.any()).optional(),
});

export const notificationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  isRead: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  type: z.nativeEnum(NotificationType).optional(),
});

export type CreateNotificationDto = z.infer<typeof createNotificationSchema>;
export type NotificationQueryDto = z.infer<typeof notificationQuerySchema>;
apps/api/src/modules/notifications/notifications.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { CreateNotificationDto, NotificationQueryDto } from './dto';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async createInApp(dto: CreateNotificationDto, tenantId: string) {
    const user = await this.prisma.user.findFirst({ where: { id: dto.userId, tenantId, deletedAt: null }, select: { id: true } });
    if (!user) throw AppError.notFound('USER_301');
    const notification = await this.prisma.notification.create({
      data: { tenantId, userId: dto.userId, type: dto.type, title: dto.title, body: dto.body, data: dto.data || {} },
    });
    await this.redis.publish(`user:${dto.userId}:notifications`, JSON.stringify(notification));
    return notification;
  }

  async findMyNotifications(userId: string, tenantId: string, query: NotificationQueryDto) {
    const { page, limit, isRead, type } = query;
    const where: any = { tenantId, userId };
    if (isRead !== undefined) where.isRead = isRead;
    if (type) where.type = type;
    const skip = (page - 1) * limit;
    const [data, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { tenantId, userId, isRead: false } }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit), unreadCount } };
  }

  async markAsRead(id: string, userId: string, tenantId: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, tenantId, userId } });
    if (!notification) throw AppError.notFound('GEN_905');
    const updated = await this.prisma.notification.update({ where: { id }, data: { isRead: true, readAt: new Date() } });
    return updated;
  }

  async markAllAsRead(userId: string, tenantId: string) {
    const { count } = await this.prisma.notification.updateMany({ where: { tenantId, userId, isRead: false }, data: { isRead: true, readAt: new Date() } });
    return { count };
  }
}
apps/api/src/modules/notifications/notifications.controller.ts
typescript
Copy
Download
import { Controller, Get, Patch, Body, Param, Query, Headers, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { ZodValidationPipe } from '@timinit/core/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '@timinit/core/decorators';
import { notificationQuerySchema } from './dto';

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findMyNotifications(@Query(new ZodValidationPipe(notificationQuerySchema)) query: any, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.notificationsService.findMyNotifications(userId, tenantId || 'default', query);
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  markAsRead(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.notificationsService.markAsRead(id, userId, tenantId || 'default');
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  markAllAsRead(@Headers('x-tenant-id') tenantId: string, @CurrentUser('sub') userId: string) {
    return this.notificationsService.markAllAsRead(userId, tenantId || 'default');
  }
}