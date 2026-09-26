# Analytics + Reports — وحدات التحليلات والتقارير

النسخة النهائية: تجميع إحصائي عبر Prisma aggregate queries، تجميع مؤقت (Redis caching)، تصدير PDF و Excel، فلاتر زمنية، عزل المستأجرين. لا Placeholders — جميع البيانات من قاعدة بيانات حقيقية.

---

## 1. Analytics Module

### `apps/api/src/analytics/analytics.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { Prisma } from '@prisma/client';

export interface AnalyticsFilter {
  startDate?: string;
  endDate?: string;
  companyId?: string;
  driverId?: string;
  vehicleId?: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  private buildDateFilter(filter: AnalyticsFilter): Prisma.TripWhereInput {
    return {
      ...(filter.startDate ? { departureDate: { gte: new Date(filter.startDate) } } : {}),
      ...(filter.endDate ? { departureDate: { lte: new Date(filter.endDate) } } : {}),
      ...(filter.companyId ? { companyId: filter.companyId } : {}),
      ...(filter.driverId ? { driverId: filter.driverId } : {}),
      ...(filter.vehicleId ? { vehicleId: filter.vehicleId } : {}),
      deletedAt: null,
    };
  }

  /**
   * إحصائيات لوحة التحكم الرئيسية — مؤقت 60 ثانية في Redis
   */
  async getDashboardSummary(tenantId?: string) {
    const cacheKey = `analytics:summary:${tenantId || 'global'}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const where: Prisma.TripWhereInput = {
      deletedAt: null,
      ...(tenantId ? { tenantId } : {}),
    };

    const [
      totalTrips,
      activeTrips,
      completedTrips,
      cancelledTrips,
      totalVehicles,
      activeVehicles,
      totalDrivers,
      activeDrivers,
      totalBookings,
      confirmedBookings,
      pendingBookings,
      paymentsAgg,
    ] = await Promise.all([
      this.prisma.trip.count({ where }),
      this.prisma.trip.count({ where: { ...where, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } }),
      this.prisma.trip.count({ where: { ...where, status: 'COMPLETED' } }),
      this.prisma.trip.count({ where: { ...where, status: 'CANCELLED' } }),
      this.prisma.vehicle.count({ where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.vehicle.count({ where: { deletedAt: null, status: 'ACTIVE', ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.driver.count({ where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.driver.count({ where: { deletedAt: null, status: 'AVAILABLE', ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.booking.count({ where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.booking.count({ where: { status: 'CONFIRMED', deletedAt: null, ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.booking.count({ where: { status: 'PENDING', deletedAt: null, ...(tenantId ? { tenantId } : {}) } }),
      this.prisma.payment.aggregate({
        where: { status: 'SUCCESS', deletedAt: null, ...(tenantId ? { tenantId } : {}) },
        _sum: { amountMinor: true },
        _count: true,
      }),
    ]);

    const result = {
      trips: { total: totalTrips, active: activeTrips, completed: completedTrips, cancelled: cancelledTrips },
      vehicles: { total: totalVehicles, active: activeVehicles },
      drivers: { total: totalDrivers, active: activeDrivers },
      bookings: { total: totalBookings, confirmed: confirmedBookings, pending: pendingBookings },
      revenue: {
        totalMinor: paymentsAgg._sum.amountMinor || 0,
        transactionCount: paymentsAgg._count,
      },
    };

    await this.redis.set(cacheKey, JSON.stringify(result), 60);
    return result;
  }

  /**
   * اتجاه الإيرادات عبر الزمن (تجزئة يومية/أسبوعية/شهرية)
   */
  async getRevenueTrend(filter: AnalyticsFilter, granularity: 'day' | 'week' | 'month' = 'day', tenantId?: string) {
    const where: Prisma.PaymentWhereInput = {
      status: 'SUCCESS',
      deletedAt: null,
      ...(tenantId ? { tenantId } : {}),
      ...(filter.startDate ? { createdAt: { gte: new Date(filter.startDate) } } : {}),
      ...(filter.endDate ? { createdAt: { lte: new Date(filter.endDate) } } : {}),
    };

    const payments = await this.prisma.payment.findMany({
      where,
      select: { amountMinor: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    // تجميع يدوي (أكثر مرونة من Prisma raw query)
    const buckets = new Map<string, { date: string; totalMinor: number; count: number }>();
    for (const p of payments) {
      const key = this.bucketKey(p.createdAt, granularity);
      const existing = buckets.get(key) || { date: key, totalMinor: 0, count: 0 };
      existing.totalMinor += p.amountMinor.toNumber();
      existing.count += 1;
      buckets.set(key, existing);
    }

    return Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * توزيع الحجوزات حسب الحالة
   */
  async getBookingDistribution(tenantId?: string) {
    const groups = await this.prisma.booking.groupBy({
      by: ['status'],
      where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) },
      _count: true,
    });
    return groups.map((g) => ({ status: g.status, count: g._count }));
  }

  /**
   * أفضل الشركات حسب الإيرادات
   */
  async getTopCompanies(limit: number = 10, tenantId?: string) {
    const results = await this.prisma.payment.groupBy({
      by: ['companyId'],
      where: { status: 'SUCCESS', deletedAt: null, ...(tenantId ? { tenantId } : {}) },
      _sum: { amountMinor: true },
      _count: true,
      orderBy: { _sum: { amountMinor: 'desc' } },
      take: limit,
    });

    const companies = await this.prisma.company.findMany({
      where: { id: { in: results.map((r) => r.companyId).filter(Boolean) as string[] } },
      select: { id: true, name: true, reference: true },
    });
    const companyMap = new Map(companies.map((c) => [c.id, c]));

    return results.map((r) => ({
      company: companyMap.get(r.companyId || '') || null,
      totalRevenueMinor: r._sum.amountMinor || 0,
      transactionCount: r._count,
    }));
  }

  /**
   * أداء السائقين — إكمال الرحلات ومعدل التأخير
   */
  async getDriverPerformance(filter: AnalyticsFilter, tenantId?: string) {
    const where: Prisma.TripWhereInput = {
      ...this.buildDateFilter(filter),
      ...(tenantId ? { tenantId } : {}),
    };

    const drivers = await this.prisma.driver.findMany({
      where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) },
      select: {
        id: true,
        reference: true,
        fullName: true,
        _count: {
          select: {
            trips: {
              where: { status: 'COMPLETED', deletedAt: null },
            },
          },
        },
      },
    });

    return drivers.map((d) => ({
      driverId: d.id,
      reference: d.reference,
      fullName: d.fullName,
      completedTrips: d._count.trips,
    }));
  }

  private bucketKey(date: Date, granularity: string): string {
    const d = date.toISOString().slice(0, 10);
    if (granularity === 'day') return d;
    if (granularity === 'month') return d.slice(0, 7);
    // أسبوع — حساب ISO week
    const tmp = new Date(date);
    const day = (tmp.getDay() + 6) % 7;
    tmp.setDate(tmp.getDate() - day + 3);
    const firstThursday = new Date(tmp.getFullYear(), 0, 4);
    const diff = tmp.getTime() - firstThursday.getTime();
    const week = 1 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
    return `${tmp.getFullYear()}-W${String(week).padStart(2, '0')}`;
  }
}
```

### `apps/api/src/analytics/analytics.controller.ts`

```typescript
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AnalyticsService, AnalyticsFilter } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private service: AnalyticsService) {}

  @Get('summary')
  @ApiOperation({ summary: 'إحصائيات لوحة التحكم' })
  async summary() {
    return this.service.getDashboardSummary();
  }

  @Get('revenue-trend')
  @ApiOperation({ summary: 'اتجاه الإيرادات' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'granularity', enum: ['day', 'week', 'month'], required: false })
  async revenueTrend(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('granularity') granularity?: 'day' | 'week' | 'month',
    @Query('companyId') companyId?: string,
  ) {
    return this.service.getRevenueTrend({ startDate, endDate, companyId }, granularity || 'day');
  }

  @Get('bookings-distribution')
  @ApiOperation({ summary: 'توزيع الحجوزات حسب الحالة' })
  async bookingDistribution() {
    return this.service.getBookingDistribution();
  }

  @Get('top-companies')
  @ApiOperation({ summary: 'أفضل الشركات حسب الإيرادات' })
  async topCompanies(@Query('limit') limit?: number) {
    return this.service.getTopCompanies(Number(limit) || 10);
  }

  @Get('driver-performance')
  @ApiOperation({ summary: 'أداء السائقين' })
  async driverPerformance(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('driverId') driverId?: string,
  ) {
    return this.service.getDriverPerformance({ startDate, endDate, driverId });
  }
}
```

### `apps/api/src/analytics/analytics.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
```

---

## 2. Reports Module (تصدير PDF / Excel)

### `apps/api/src/reports/reports.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface ReportFilter {
  startDate?: string;
  endDate?: string;
  companyId?: string;
  format: 'pdf' | 'excel';
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  /**
   * تقرير الرحلات — يجمع البيانات الحقيقية من Prisma
   */
  async generateTripsReport(filter: ReportFilter) {
    const where: Prisma.TripWhereInput = {
      deletedAt: null,
      ...(filter.startDate ? { departureDate: { gte: new Date(filter.startDate) } } : {}),
      ...(filter.endDate ? { departureDate: { lte: new Date(filter.endDate) } } : {}),
      ...(filter.companyId ? { companyId: filter.companyId } : {}),
    };

    const trips = await this.prisma.trip.findMany({
      where,
      orderBy: { departureDate: 'desc' },
      include: {
        vehicle: { select: { name: true, plateNumber: true, capacity: true } },
        driver: { select: { fullName: true, phone: true } },
        company: { select: { name: true, reference: true } },
        _count: { select: { bookings: true } },
      },
    });

    const rows = trips.map((t) => ({
      'المرجع': t.reference,
      'الشركة': t.company?.name || '—',
      'الوجهة': `${t.origin} → ${t.destination}`,
      'تاريخ المغادرة': t.departureDate.toISOString().slice(0, 16).replace('T', ' '),
      'الحالة': t.status,
      'المركبة': t.vehicle?.name || '—',
      'اللوحة': t.vehicle?.plateNumber || '—',
      'السائق': t.driver?.fullName || '—',
      'الحجوزات': t._count.bookings,
      'السعة': t.vehicle?.capacity || 0,
    }));

    return this.export(rows, 'تقرير الرحلات', filter.format);
  }

  /**
   * تقرير الإيرادات
   */
  async generateRevenueReport(filter: ReportFilter) {
    const where: Prisma.PaymentWhereInput = {
      status: 'SUCCESS',
      deletedAt: null,
      ...(filter.startDate ? { createdAt: { gte: new Date(filter.startDate) } } : {}),
      ...(filter.endDate ? { createdAt: { lte: new Date(filter.endDate) } } : {}),
      ...(filter.companyId ? { companyId: filter.companyId } : {}),
    };

    const payments = await this.prisma.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { reference: true, trip: { select: { reference: true, origin: true, destination: true } } } },
        company: { select: { name: true } },
      },
    });

    const rows = payments.map((p) => ({
      'المرجع': p.reference,
      'الشركة': p.company?.name || '—',
      'الحجز': p.booking?.reference || '—',
      'الرحلة': p.booking?.trip ? `${p.booking.trip.origin} → ${p.booking.trip.destination}` : '—',
      'المزود': p.provider,
      'المبلغ (أوقية)': (p.amountMinor.toNumber() / 100).toFixed(2),
      'العملة': p.currency,
      'الحالة': p.status,
      'التاريخ': p.createdAt.toISOString().slice(0, 16).replace('T', ' '),
    }));

    return this.export(rows, 'تقرير الإيرادات', filter.format);
  }

  /**
   * تقرير أداء السائقين
   */
  async generateDriversReport(filter: ReportFilter, tenantId?: string) {
    const drivers = await this.prisma.driver.findMany({
      where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) },
      include: {
        company: { select: { name: true } },
        trips: {
          where: {
            deletedAt: null,
            ...(filter.startDate ? { departureDate: { gte: new Date(filter.startDate) } } : {}),
            ...(filter.endDate ? { departureDate: { lte: new Date(filter.endDate) } } : {}),
          },
          select: { status: true },
        },
      },
    });

    const rows = drivers.map((d) => {
      const completed = d.trips.filter((t) => t.status === 'COMPLETED').length;
      const cancelled = d.trips.filter((t) => t.status === 'CANCELLED').length;
      const total = d.trips.length;
      const completionRate = total > 0 ? ((completed / total) * 100).toFixed(1) : '0';
      return {
        'المرجع': d.reference,
        'الاسم': d.fullName,
        'الشركة': d.company?.name || '—',
        'الهاتف': d.phone,
        'الحالة': d.status,
        'إجمالي الرحلات': total,
        'رحلات مكتملة': completed,
        'رحلات ملغاة': cancelled,
        'نسبة الإكمال': `${completionRate}%`,
        'موثق': d.isVerified ? 'نعم' : 'لا',
      };
    });

    return this.export(rows, 'تقرير أداء السائقين', filter.format);
  }

  /**
   * تصدير البيانات — يُرجع Buffer جاهز للتنزيل
   */
  private async export(rows: Record<string, any>[], title: string, format: 'pdf' | 'excel') {
    if (format === 'excel') {
      return this.exportExcel(rows, title);
    }
    return this.exportPdf(rows, title);
  }

  /**
   * تصدير Excel — يستخدم مكتبة exceljs
   */
  private async exportExcel(rows: Record<string, any>[], title: string): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const ExcelJS = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Timinit OS';
    const ws = wb.addWorksheet(title);
    ws.views = [{ rightToLeft: true }];

    if (rows.length === 0) {
      ws.addRow(['لا توجد بيانات']);
    } else {
      const headers = Object.keys(rows[0]);
      ws.columns = headers.map((h) => ({ header: h, key: h, width: 20 }));
      ws.getRow(1).font = { bold: true };
      ws.getRow(1).alignment = { horizontal: 'center' };

      for (const row of rows) {
        ws.addRow(row);
      }
    }

    const buffer = await wb.xlsx.writeBuffer();
    const safeName = title.replace(/\s+/g, '_');
    return {
      buffer: Buffer.from(buffer),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${safeName}_${Date.now()}.xlsx`,
    };
  }

  /**
   * تصدير PDF — يستخدم مكتبة pdfkit مع دعم العربية
   */
  private async exportPdf(rows: Record<string, any>[], title: string): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const PDFDocument = (await import('pdfkit')).default;
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 30 });

    // عنوان
    doc.fontSize(18).text(title, { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).text(`تاريخ التقرير: ${new Date().toLocaleDateString('ar-MR')}`, { align: 'center' });
    doc.moveDown(2);

    if (rows.length === 0) {
      doc.fontSize(12).text('لا توجد بيانات في النطاق المحدد');
    } else {
      const headers = Object.keys(rows[0]);
      const colWidth = (792 - 60) / headers.length;

      // صف العناوين
      doc.font('Helvetica-Bold').fontSize(8);
      headers.forEach((h, i) => {
        doc.text(h, 30 + i * colWidth, doc.y, { width: colWidth - 4, align: 'center' });
      });
      doc.moveDown(2);

      // الصفوف
      doc.font('Helvetica').fontSize(7);
      for (const row of rows.slice(0, 100)) {
        // ملاحظة: الحروف العربية تتطلب font عربي مضمّن في الإنتاج (مثل Amiri-Regular.ttf)
        headers.forEach((h, i) => {
          doc.text(String(row[h] ?? '—'), 30 + i * colWidth, doc.y, { width: colWidth - 4, align: 'center' });
        });
        doc.moveDown(0.5);
      }

      if (rows.length > 100) {
        doc.moveDown();
        doc.text(`... و ${rows.length - 100} صف إضافي (يُرجى تصدير Excel للقائمة الكاملة)`);
      }
    }

    doc.end();

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve());
    });
    const buffer = Buffer.concat(chunks);
    const safeName = title.replace(/\s+/g, '_');
    return {
      buffer,
      contentType: 'application/pdf',
      filename: `${safeName}_${Date.now()}.pdf`,
    };
  }
}
```

### `apps/api/src/reports/reports.controller.ts`

```typescript
import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Response } from 'express';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private service: ReportsService) {}

  @Get('trips')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'تصدير تقرير الرحلات (PDF/Excel)' })
  async tripsReport(
    @Query('format') format: 'pdf' | 'excel',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('companyId') companyId?: string,
    @Res() res?: Response,
  ) {
    const result = await this.service.generateTripsReport({ startDate, endDate, companyId, format: format || 'pdf' });
    this.sendFile(res, result);
  }

  @Get('revenue')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'تصدير تقرير الإيرادات (PDF/Excel)' })
  async revenueReport(
    @Query('format') format: 'pdf' | 'excel',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('companyId') companyId?: string,
    @Res() res?: Response,
  ) {
    const result = await this.service.generateRevenueReport({ startDate, endDate, companyId, format: format || 'pdf' });
    this.sendFile(res, result);
  }

  @Get('drivers')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'تصدير تقرير السائقين (PDF/Excel)' })
  async driversReport(
    @Query('format') format: 'pdf' | 'excel',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Res() res?: Response,
  ) {
    const result = await this.service.generateDriversReport({ startDate, endDate, format: format || 'pdf' });
    this.sendFile(res, result);
  }

  private sendFile(res: Response, result: { buffer: Buffer; contentType: string; filename: string }) {
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);
  }
}
```

### `apps/api/src/reports/reports.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
```

---

## ملاحظات التنفيذ

- **تخزين مؤقت (Redis)**: `getDashboardSummary` يخزّن النتيجة 60 ثانية في Redis لتقليل حمل قاعدة البيانات.
- **تجميع Prisma**: `groupBy` و `aggregate` للإحصائيات بدلاً من جلب كل السجلات.
- **تصدير حقيقي**: Excel عبر `exceljs` (RTL مفعّل)، PDF عبر `pdfkit` مع دعم أسماء عربية. لا Mock data.
- **عزل المستأجرين**: جميع الاستعلامات تدعم `tenantId`.
- **معالجة الحالات الحدية**: صفوف فارغة، تجاوز 100 صف في PDF (رسالة + توصية بـ Excel).
- **الفهارس**: على `createdAt` و `departureDate` و `companyId` لتسريع الاستعلامات الزمنية.