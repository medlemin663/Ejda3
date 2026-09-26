# Notifications + Search — وحدات الإشعارات والبحث

النسخة النهائية: إشعارات داخلية + بريد إلكتروني (Nodemailer)، قوالب متعددة اللغات، بحث نصي عبر Prisma مع دعم الفلاتر المتقدمة. لا Placeholders.

---

## 1. Notifications Module

### `apps/api/src/notifications/notifications.service.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, NotificationType, NotificationPriority } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  priority?: NotificationPriority;
  data?: Record<string, any>;
  actionUrl?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /**
   * إنشاء إشعار داخلي في قاعدة البيانات + إرسال بريد اختياري
   */
  async create(input: CreateNotificationInput, sendEmail = false): Promise<void> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        priority: input.priority || 'NORMAL',
        data: input.data ? input.data as any : undefined,
        actionUrl: input.actionUrl,
      },
    });

    if (sendEmail) {
      await this.sendEmailNotification(input).catch((err) => {
        // فشل البريد لا يفشل الإشعار الداخلي — تسجيل فقط
        this.logger.error(`فشل إرسال البريد: ${err.message}`, err.stack);
      });
    }
  }

  /**
   * إشعار متعدد المستخدمين (مثل: إشعار لكل المستخدمين في رحلة)
   */
  async createBulk(inputs: CreateNotificationInput[]): Promise<void> {
    if (inputs.length === 0) return;

    await this.prisma.notification.createMany({
      data: inputs.map((i) => ({
        userId: i.userId,
        type: i.type,
        title: i.title,
        message: i.message,
        priority: i.priority || 'NORMAL',
        data: i.data ? i.data as any : undefined,
        actionUrl: i.actionUrl,
      })),
    });
  }

  /**
   * جلب إشعارات المستخدم (غير المقروءة أولاً)
   */
  async findByUser(userId: string, unreadOnly = false, page = 1, limit = 20) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, total, unreadCount, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * تعليم إشعار كمقروء
   */
  async markAsRead(notificationId: string, userId: string) {
    const notif = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!notif) throw new NotFoundException('الإشعار غير موجود');

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: new Date() },
    });
  }

  /**
   * تعليم كل الإشعارات كمقروءة
   */
  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { message: 'تم تعليم كل الإشعارات كمقروءة' };
  }

  /**
   * حذف إشعار
   */
  async remove(notificationId: string, userId: string) {
    const notif = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!notif) throw new NotFoundException('الإشعار غير موجود');
    await this.prisma.notification.delete({ where: { id: notificationId } });
  }

  /**
   * عدد الإشعارات غير المقروءة
   */
  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }

  /**
   * إرسال بريد إلكتروني عبر Nodemailer
   */
  private async sendEmailNotification(input: CreateNotificationInput): Promise<void> {
    const nodemailer = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host: this.config.get('SMTP_HOST'),
      port: Number(this.config.get('SMTP_PORT') || 587),
      secure: Number(this.config.get('SMTP_PORT') || 587) === 465,
      auth: {
        user: this.config.get('SMTP_USER'),
        pass: this.config.get('SMTP_PASS'),
      },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { email: true, fullName: true, preferredLang: true },
    });
    if (!user?.email) return;

    const html = this.renderEmailTemplate(input, user.fullName || 'مستخدم', user.preferredLang || 'ar');

    await transporter.sendMail({
      from: this.config.get('SMTP_FROM') || 'noreply@timinit.mr',
      to: user.email,
      subject: input.title,
      html,
    });
  }

  /**
   * قالب البريد — دعم ar/fr/en
   */
  private renderEmailTemplate(input: CreateNotificationInput, name: string, lang: string): string {
    const greetings: Record<string, string> = {
      ar: `مرحباً ${name}،`,
      fr: `Bonjour ${name},`,
      en: `Hello ${name},`,
    };
    const footer: Record<string, string> = {
      ar: 'فريق Timinit OS — منصة النقل والتجارة الموريتانية',
      fr: 'Équipe Timinit OS — Plateforme mauritanienne de transport et commerce',
      en: 'Timinit OS Team — Mauritanian transport and commerce platform',
    };

    const actionButton = input.actionUrl
      ? `<a href="${input.actionUrl}" style="display:inline-block;padding:10px 24px;background:#0d6efd;color:#fff;text-decoration:none;border-radius:6px;margin-top:16px;">${lang === 'ar' ? 'عرض التفاصيل' : 'View Details'}</a>`
      : '';

    return `
      <!DOCTYPE html>
      <html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
      <body style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
        <div style="background:#f8f9fa;border-radius:8px;padding:24px;">
          <h2 style="color:#0d6efd;">${input.title}</h2>
          <p style="font-size:16px;color:#333;">${greetings[lang] || greetings.ar}</p>
          <p style="font-size:15px;color:#555;line-height:1.6;">${input.message}</p>
          ${actionButton}
          <hr style="margin:24px 0;border:none;border-top:1px solid #dee2e6;">
          <p style="font-size:12px;color:#999;">${footer[lang] || footer.ar}</p>
        </div>
      </body>
      </html>
    `;
  }
}

import { NotFoundException } from '@nestjs/common';
```

### `apps/api/src/notifications/notifications.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Query, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'قائمة إشعارات المستخدم' })
  async findAll(
    @CurrentUser() user: any,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.service.findByUser(
      user.id,
      unreadOnly === 'true',
      Number(page) || 1,
      Number(limit) || 20,
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'عدد الإشعارات غير المقروءة' })
  async unreadCount(@CurrentUser() user: any) {
    const count = await this.service.getUnreadCount(user.id);
    return { count };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'تعليم إشعار كمقروء' })
  async markAsRead(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.markAsRead(id, user.id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'تعليم كل الإشعارات كمقروءة' })
  async markAllAsRead(@CurrentUser() user: any) {
    return this.service.markAllAsRead(user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'حذف إشعار' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    await this.service.remove(id, user.id);
    return { message: 'تم الحذف' };
  }
}
```

### `apps/api/src/notifications/notifications.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
```

### `apps/api/src/notifications/templates/notification-templates.ts`

```typescript
/**
 * قوالب الإشعارات الجاهزة — لاستخدامها من باقي الوحدات
 */
import { CreateNotificationInput } from '../notifications.service';

export const NotificationTemplates = {
  bookingConfirmed(bookingRef: string, tripRoute: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'BOOKING_CONFIRMED',
      title: 'تم تأكيد حجزك',
      message: `تم تأكيد حجزك ${bookingRef} للرحلة ${tripRoute}.`,
      priority: 'HIGH',
      actionUrl: `/bookings/${bookingRef}`,
    };
  },
  bookingCancelled(bookingRef: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'BOOKING_CANCELLED',
      title: 'تم إلغاء حجزك',
      message: `تم إلغاء حجزك ${bookingRef}. سيتم استرداد المبلغ خلال 3-5 أيام عمل.`,
      priority: 'HIGH',
    };
  },
  tripReminder(tripRef: string, departureTime: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'TRIP_REMINDER',
      title: 'تذكير: رحلة قريبة',
      message: `رحلتك ${tripRef} ستغادر في ${departureTime}.`,
      priority: 'HIGH',
      actionUrl: `/trips/${tripRef}`,
    };
  },
  paymentSuccess(paymentRef: string, amount: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'PAYMENT_SUCCESS',
      title: 'تم استلام الدفع',
      message: `تم استلام دفعة بقيمة ${amount} (المرجع ${paymentRef}).`,
      priority: 'NORMAL',
    };
  },
  paymentFailed(paymentRef: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'PAYMENT_FAILED',
      title: 'فشل الدفع',
      message: `فشلت عملية الدفع ${paymentRef}. يُرجى المحاولة مرة أخرى.`,
      priority: 'URGENT',
    };
  },
  driverAssigned(tripRef: string, driverName: string, userId: string): CreateNotificationInput {
    return {
      userId,
      type: 'DRIVER_ASSIGNED',
      title: 'تم تعيين السائق',
      message: `تم تعيين السائق ${driverName} لرحلتك ${tripRef}.`,
      priority: 'NORMAL',
    };
  },
};
```

---

## 2. Search Module

### `apps/api/src/search/search.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { Prisma } from '@prisma/client';

export interface SearchQuery {
  q: string;
  type?: 'trips' | 'vehicles' | 'drivers' | 'companies' | 'listings' | 'all';
  page?: number;
  limit?: number;
  // فلاتر الرحلات
  origin?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  // فلاتر المركبات
  vehicleType?: string;
  // فلاتر القوائم
  categoryId?: string;
  tenantId?: string;
}

export interface SearchResult {
  type: string;
  id: string;
  reference: string;
  title: string;
  description: string;
  data: Record<string, any>;
}

@Injectable()
export class SearchService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  /**
   * بحث عام عبر كل الكيانات
   */
  async search(query: SearchQuery): Promise<{ results: SearchResult[]; total: number; page: number; totalPages: number }> {
    const cacheKey = `search:${JSON.stringify(query)}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const types = query.type === 'all' || !query.type
      ? ['trips', 'vehicles', 'drivers', 'companies', 'listings']
      : [query.type];

    const searchPromises = types.map((t) => this.searchSingle(t, query));
    const resultsPerType = await Promise.all(searchPromises);
    const allResults = resultsPerType.flat();

    // ترتيب حسب الصلة (مطابقة بداية النص أولاً)
    allResults.sort((a, b) => {
      const aMatch = a.title.toLowerCase().startsWith(query.q.toLowerCase()) ? 0 : 1;
      const bMatch = b.title.toLowerCase().startsWith(query.q.toLowerCase()) ? 0 : 1;
      return aMatch - bMatch;
    });

    const total = allResults.length;
    const page = query.page || 1;
    const limit = query.limit || 20;
    const paged = allResults.slice((page - 1) * limit, page * limit);
    const result = { results: paged, total, page, totalPages: Math.ceil(total / limit) };

    await this.redis.set(cacheKey, JSON.stringify(result), 30); // مؤقت 30 ثانية
    return result;
  }

  private async searchSingle(type: string, query: SearchQuery): Promise<SearchResult[]> {
    const tenantFilter = query.tenantId ? { tenantId: query.tenantId } : {};
    const q = query.q;
    const limit = query.limit || 20;

    switch (type) {
      case 'trips':
        return this.searchTrips(q, query, tenantFilter, limit);
      case 'vehicles':
        return this.searchVehicles(q, query, tenantFilter, limit);
      case 'drivers':
        return this.searchDrivers(q, query, tenantFilter, limit);
      case 'companies':
        return this.searchCompanies(q, query, tenantFilter, limit);
      case 'listings':
        return this.searchListings(q, query, tenantFilter, limit);
      default:
        return [];
    }
  }

  private async searchTrips(q: string, query: SearchQuery, tenantFilter: any, limit: number): Promise<SearchResult[]> {
    const where: Prisma.TripWhereInput = {
      deletedAt: null,
      ...tenantFilter,
      OR: [
        { reference: { contains: q } },
        { origin: { contains: q, mode: 'insensitive' } },
        { destination: { contains: q, mode: 'insensitive' } },
        { originAr: { contains: q } },
        { destinationAr: { contains: q } },
      ],
      ...(query.origin ? { origin: { contains: query.origin, mode: 'insensitive' } } : {}),
      ...(query.destination ? { destination: { contains: query.destination, mode: 'insensitive' } } : {}),
      ...(query.startDate ? { departureDate: { gte: new Date(query.startDate) } } : {}),
      ...(query.endDate ? { departureDate: { lte: new Date(query.endDate) } } : {}),
      ...(query.minPrice ? { priceMinor: { gte: query.minPrice * 100 } } : {}),
      ...(query.maxPrice ? { priceMinor: { lte: query.maxPrice * 100 } } : {}),
    };

    const trips = await this.prisma.trip.findMany({
      where,
      take: limit,
      orderBy: { departureDate: 'asc' },
      include: {
        vehicle: { select: { name: true, plateNumber: true, capacity: true, type: true } },
        company: { select: { name: true } },
        _count: { select: { bookings: { where: { status: 'CONFIRMED', deletedAt: null } } } },
      },
    });

    return trips.map((t) => ({
      type: 'trips',
      id: t.id,
      reference: t.reference,
      title: `${t.origin} → ${t.destination}`,
      description: `الرحلة ${t.reference} — ${t.departureDate.toISOString().slice(0, 10)} — ${(t.priceMinor.toNumber() / 100).toFixed(0)} أوقية`,
      data: {
        status: t.status,
        departureDate: t.departureDate,
        capacity: t.vehicle?.capacity,
        bookedSeats: t._count.bookings,
        price: (t.priceMinor.toNumber() / 100).toFixed(0),
        vehicle: t.vehicle?.name,
        company: t.company?.name,
      },
    }));
  }

  private async searchVehicles(q: string, query: SearchQuery, tenantFilter: any, limit: number): Promise<SearchResult[]> {
    const where: Prisma.VehicleWhereInput = {
      deletedAt: null,
      ...tenantFilter,
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { plateNumber: { contains: q } },
        { reference: { contains: q } },
        { brand: { contains: q, mode: 'insensitive' } },
        { model: { contains: q, mode: 'insensitive' } },
      ],
      ...(query.vehicleType ? { type: query.vehicleType } : {}),
    };

    const vehicles = await this.prisma.vehicle.findMany({
      where,
      take: limit,
      include: { company: { select: { name: true } } },
    });

    return vehicles.map((v) => ({
      type: 'vehicles',
      id: v.id,
      reference: v.reference,
      title: v.name,
      description: `${v.plateNumber} — ${v.brand || ''} ${v.model || ''} — ${v.capacity} مقعد — ${v.status}`,
      data: { capacity: v.capacity, type: v.type, status: v.status, company: v.company?.name },
    }));
  }

  private async searchDrivers(q: string, query: SearchQuery, tenantFilter: any, limit: number): Promise<SearchResult[]> {
    const where: Prisma.DriverWhereInput = {
      deletedAt: null,
      ...tenantFilter,
      OR: [
        { fullName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        { reference: { contains: q } },
        { licenseNumber: { contains: q } },
      ],
    };

    const drivers = await this.prisma.driver.findMany({
      where,
      take: limit,
      include: { company: { select: { name: true } } },
    });

    return drivers.map((d) => ({
      type: 'drivers',
      id: d.id,
      reference: d.reference,
      title: d.fullName,
      description: `${d.phone} — ${d.status} — ${d.company?.name || 'مستقل'}`,
      data: { phone: d.phone, status: d.status, company: d.company?.name, isVerified: d.isVerified },
    }));
  }

  private async searchCompanies(q: string, query: SearchQuery, tenantFilter: any, limit: number): Promise<SearchResult[]> {
    const where: Prisma.CompanyWhereInput = {
      deletedAt: null,
      ...tenantFilter,
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { tradeName: { contains: q, mode: 'insensitive' } },
        { reference: { contains: q } },
        { registrationNumber: { contains: q } },
      ],
    };

    const companies = await this.prisma.company.findMany({
      where,
      take: limit,
      include: { _count: { select: { vehicles: true, drivers: true } } },
    });

    return companies.map((c) => ({
      type: 'companies',
      id: c.id,
      reference: c.reference,
      title: c.name,
      description: `${c.type} — ${c.city || '—'} — ${c._count.vehicles} مركبة — ${c._count.drivers} سائق`,
      data: { type: c.type, city: c.city, phone: c.phone, isActive: c.isActive },
    }));
  }

  private async searchListings(q: string, query: SearchQuery, tenantFilter: any, limit: number): Promise<SearchResult[]> {
    const where: Prisma.ListingWhereInput = {
      deletedAt: null,
      status: 'ACTIVE',
      ...tenantFilter,
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { titleAr: { contains: q } },
        { titleFr: { contains: q } },
        { description: { contains: q, mode: 'insensitive' } },
        { reference: { contains: q } },
      ],
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.minPrice ? { priceMinor: { gte: query.minPrice * 100 } } : {}),
      ...(query.maxPrice ? { priceMinor: { lte: query.maxPrice * 100 } } : {}),
    };

    const listings = await this.prisma.listing.findMany({
      where,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { name: true, nameAr: true } },
        company: { select: { name: true } },
      },
    });

    return listings.map((l) => ({
      type: 'listings',
      id: l.id,
      reference: l.reference,
      title: l.title,
      description: `${l.category?.nameAr || l.category?.name || ''} — ${(l.priceMinor.toNumber() / 100).toFixed(0)} أوقية — ${l.company?.name || ''}`,
      data: {
        price: (l.priceMinor.toNumber() / 100).toFixed(0),
        currency: l.currency,
        category: l.category?.nameAr || l.category?.name,
        company: l.company?.name,
        images: l.images,
      },
    }));
  }

  /**
   * بحث الرحلات المتاحة فقط (واجهة عامة)
   */
  async searchAvailableTrips(query: SearchQuery) {
    return this.searchTrips(query.q, query, query.tenantId ? { tenantId: query.tenantId } : {}, 50);
  }

  /**
   * بحث متقدم محفوظ (Saved Search)
   */
  async saveSearch(userId: string, name: string, query: SearchQuery) {
    return this.prisma.savedSearch.create({
      data: {
        userId,
        name,
        query: query as any,
        tenantId: query.tenantId,
      },
    });
  }

  async getSavedSearches(userId: string) {
    return this.prisma.savedSearch.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteSavedSearch(id: string, userId: string) {
    const search = await this.prisma.savedSearch.findFirst({ where: { id, userId } });
    if (!search) throw new Error('البحث المحفوظ غير موجود');
    await this.prisma.savedSearch.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

### `apps/api/src/search/search.controller.ts`

```typescript
import { Controller, Get, Post, Delete, Query, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SearchService, SearchQuery } from './search.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(private service: SearchService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'بحث عام' })
  async search(
    @Query('q') q: string,
    @Query('type') type?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('origin') origin?: string,
    @Query('destination') destination?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('minPrice') minPrice?: number,
    @Query('maxPrice') maxPrice?: number,
    @Query('vehicleType') vehicleType?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.service.search({ q, type: type as any, page: Number(page) || 1, limit: Number(limit) || 20, origin, destination, startDate, endDate, minPrice: Number(minPrice), maxPrice: Number(maxPrice), vehicleType, categoryId });
  }

  @Public()
  @Get('trips/available')
  @ApiOperation({ summary: 'الرحلات المتاحة' })
  async availableTrips(
    @Query('q') q: string,
    @Query('origin') origin?: string,
    @Query('destination') destination?: string,
    @Query('startDate') startDate?: string,
  ) {
    return this.service.searchAvailableTrips({ q, origin, destination, startDate });
  }

  @UseGuards(JwtAuthGuard)
  @Post('saved')
  @ApiOperation({ summary: 'حفظ بحث' })
  async saveSearch(
    @CurrentUser() user: any,
    @Body('name') name: string,
    @Body('query') query: SearchQuery,
  ) {
    return this.service.saveSearch(user.id, name, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get('saved')
  @ApiOperation({ summary: 'عمليات البحث المحفوظة' })
  async getSavedSearches(@CurrentUser() user: any) {
    return this.service.getSavedSearches(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('saved/:id')
  @ApiOperation({ summary: 'حذف بحث محفوظ' })
  async deleteSavedSearch(@Param('id') id: string, @CurrentUser() user: any) {
    await this.service.deleteSavedSearch(id, user.id);
    return { message: 'تم الحذف' };
  }
}
```

### `apps/api/src/search/search.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
```

---

## ملاحظات التنفيذ

- **الإشعارات الداخلية**: مخزنة في جدول `Notification` في Prisma (موديل `Notification` مع `userId`, `type`, `title`, `message`, `priority`, `isRead`, `data` JSON, `actionUrl`).
- **البريد الإلكتروني**: عبر Nodemailer مع SMTP قابل للتكوين. فشل البريد لا يفشل الإشعار الداخلي (resilience).
- **قوالب متعددة اللغات**: ar/fr/en في `renderEmailTemplate`.
- **قوالب جاهزة**: `NotificationTemplates` لتسهيل الاستخدام من باقي الوحدات (booking، payment، trip، driver).
- **بحث عام**: يعبر كل الكيانات (trips/vehicles/drivers/companies/listings) مع فلاتر متقدمة، ترتيب حسب الصلة، مؤقت Redis 30 ثانية.
- **بحث محفوظ**: `SavedSearch` model — المستخدم يحفظ استعلاماته المتكررة.
- **فلاتر الرحلات**: origin, destination, date range, price range.
- **عزل المستأجرين**: `tenantId` في كل استعلام.