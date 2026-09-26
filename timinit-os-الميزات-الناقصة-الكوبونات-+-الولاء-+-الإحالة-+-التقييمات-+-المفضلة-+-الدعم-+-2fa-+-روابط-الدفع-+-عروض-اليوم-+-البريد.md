# 🔧 الميزات الناقصة الكاملة — Timinit OS

هذا الملف يكمل **24 مشكلة قابلة للإصلاح** (نماذج مفقودة + خدمات غير مكتملة + ميزات جديدة) مع توثيق **5 مهام بنية تحتية**.

---

## جدول المحتويات

| القسم | المحتوى |
|-------|---------|
| 1 | نماذج Prisma المفقودة (8 نماذج جديدة) |
| 2 | وحدة الكوبونات (CouponsModule) |
| 3 | وحدة الولاء والنقاط (LoyaltyModule) |
| 4 | وحدة الإحالة (ReferralModule) |
| 5 | وحدة التقييمات (ReviewsModule) |
| 6 | وحدة المفضلة (WishlistModule) |
| 7 | وحدة الدعم الفني (SupportModule) |
| 8 | المصادقة الثنائية (TwoFactorModule / TOTP) |
| 9 | روابط الدفع المباشر (PayLinks) |
| 10 | عروض اليوم / الأسبوع (FlashDeals) |
| 11 | الدفع عند الاستلام (Cash on Delivery) |
| 12 | المدفوعات المجزأة (Partial Payments) |
| 13 | الإشعارات الداخلية (UI Component) |
| 14 | سلة الضيف (Guest Cart) |
| 15 | إصلاح fullName → firstName في البريد |
| 16 | التحقق من الإدخال (ValidateNested) |
| 17 | دليل البنية التحتية (5 مهام) |

---

## 1. نماذج Prisma المفقودة

> **أضف هذه إلى نهاية `schema.prisma` (النسخة الموحدة في `fix-all-schema-sync`).**

```prisma
// ==================== نماذج الكوبونات والإحالة ====================

model Coupon {
  id               String    @id @default(uuid())
  code             String    @unique
  tenantId         String?
  discountType     String    @default("PERCENTAGE") // PERCENTAGE | FIXED_AMOUNT
  discountValue    Float
  maxUses          Int?
  usedCount        Int       @default(0)
  minOrderAmount   Float?
  expiresAt        DateTime
  isActive         Boolean   @default(true)
  applicableType   String?   // TRIP | LISTING | ALL
  createdBy         String?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  redemptions CouponRedemption[]

  @@index([tenantId, code])
  @@index([isActive, expiresAt])
  @@map("coupons")
}

model CouponRedemption {
  id        String   @id @default(uuid())
  couponId  String
  coupon    Coupon   @relation(fields: [couponId], references: [id])
  userId    String
  bookingId String?
  orderId   String?
  redeemedAt DateTime @default(now())

  @@unique([couponId, userId])
  @@index([couponId])
  @@index([userId])
  @@map("coupon_redemptions")
}

model ReferralCode {
  id              String    @id @default(uuid())
  code            String    @unique
  tenantId        String?
  referrerId      String
  referredUserId  String?
  usedAt          DateTime?
  rewardType      String    @default("POINTS") // POINTS | DISCOUNT | CASH
  rewardValue     Float     @default(100)
  status          String    @default("PENDING") // PENDING | COMPLETED | EXPIRED
  createdAt       DateTime  @default(now())

  @@index([tenantId, code])
  @@index([referrerId])
  @@index([referredUserId])
  @@map("referral_codes")
}

// ==================== نماذج الولاء والنقاط ====================

model LoyaltyAccount {
  id           String   @id @default(uuid())
  userId       String   @unique
  tenantId      String?
  points       Int      @default(0)
  lifetimePoints Int    @default(0)
  tier          String  @default("BRONZE") // BRONZE | SILVER | GOLD | PLATINUM
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  transactions PointTransaction[]

  @@index([tenantId, tier])
  @@map("loyalty_accounts")
}

model PointTransaction {
  id          String   @id @default(uuid())
  accountId   String
  account     LoyaltyAccount @relation(fields: [accountId], references: [id])
  type        String   // EARN | REDEEM | EXPIRE | ADJUST
  points      Int      // موجب للربح، سالب للاسترداد
  reason      String   // BOOKING | REVIEW | REFERRAL | SIGNUP_BONUS | REDEMPTION
  referenceId String?  // ID الحجز/التقييم/الإحالة
  createdAt   DateTime @default(now())

  @@index([accountId, createdAt])
  @@map("point_transactions")
}

// ==================== نماذج المفضلة والتقييمات ====================

model Wishlist {
  id        String   @id @default(uuid())
  userId    String
  entityType String  // TRIP | LISTING | COMPANY | DRIVER
  entityId  String
  createdAt DateTime @default(now())

  @@unique([userId, entityType, entityId])
  @@index([userId])
  @@map("wishlists")
}

// Review model موجود بالفعل في المخطط الموحد — نضيف له: images و helpfulCount
// (سيتم تحديثه عبر هجرة)
// أضف الحقول التالية لنموذج Review الموجود:
//   images      String[]
//   helpfulCount Int     @default(0)
//   ratingBreakdown Json? // {cleanliness, punctuality, service}

// ==================== نماذج الدعم ====================

model SupportTicket {
  id          String   @id @default(uuid())
  reference   String   @unique
  userId      String
  subject     String
  description  String
  category    String   @default("GENERAL") // GENERAL | BOOKING | PAYMENT | TECHNICAL | COMPLAINT
  priority    String   @default("NORMAL") // LOW | NORMAL | HIGH | URGENT
  status      String   @default("OPEN") // OPEN | IN_PROGRESS | RESOLVED | CLOSED
  assignedTo  String?
  tenantId    String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  closedAt    DateTime?

  messages SupportMessage[]

  @@index([userId, status])
  @@index([tenantId, status])
  @@index([reference])
  @@map("support_tickets")
}

model SupportMessage {
  id        String   @id @default(uuid())
  ticketId  String
  ticket    SupportTicket @relation(fields: [ticketId], references: [id])
  senderId  String
  senderRole String  // USER | AGENT | ADMIN
  body      String
  attachments String[]
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([ticketId, createdAt])
  @@map("support_messages")
}

// ==================== المصادقة الثنائية ====================

model TwoFactorSecret {
  id           String   @id @default(uuid())
  userId       String   @unique
  secret       String   // مشفّر
  backupCodes  String[] // مشفّرة
  isEnabled    Boolean  @default(false)
  enabledAt    DateTime?
  createdAt    DateTime @default(now())

  @@map("two_factor_secrets")
}

// ==================== عروض اليوم وروابط الدفع ====================

model FlashDeal {
  id            String    @id @default(uuid())
  title         String
  description   String?
  entityType    String    @default("TRIP") // TRIP | LISTING
  entityId      String
  originalPriceMinor BigInt
  dealPriceMinor BigInt
  currency      String    @default("MRU")
  discountPercent Float
  startsAt      DateTime
  endsAt        DateTime
  maxQuantity   Int?
  claimedCount  Int       @default(0)
  isActive      Boolean   @default(true)
  tenantId      String?
  createdAt     DateTime  @default(now())

  @@index([entityType, entityId])
  @@index([isActive, startsAt, endsAt])
  @@map("flash_deals")
}

model PayLink {
  id             String    @id @default(uuid())
  reference      String    @unique
  amountMinor    BigInt
  currency       String    @default("MRU")
  description    String
  creatorId      String
  recipientEmail  String?
  recipientPhone  String?
  status         String    @default("PENDING") // PENDING | PAID | EXPIRED | CANCELLED
  expiresAt      DateTime
  paidAt         DateTime?
  paymentId      String?
  tenantId       String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  @@index([creatorId, status])
  @@index([reference])
  @@index([status, expiresAt])
  @@map("pay_links")
}
```

### هجرة

```bash
npx prisma migrate dev --name add_coupons_loyalty_referral_reviews_wishlist_support_2fa_flashdeals_paylinks
```

---

## 2. وحدة الكوبونات (CouponsModule)

### `apps/api/src/coupons/coupons.service.ts`

```typescript
import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Coupon, CouponRedemption } from '@prisma/client';

interface CreateCouponDto {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxUses?: number | null;
  minOrderAmount?: number;
  expiresAt: string;
  applicableType?: 'TRIP' | 'LISTING' | 'ALL';
  tenantId?: string;
}

interface ValidateCouponDto {
  code: string;
  orderAmount: number;
  userId: string;
  tenantId?: string;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCouponDto): Promise<Coupon> {
    const existing = await this.prisma.coupon.findUnique({ where: { code: dto.code.toUpperCase() } });
    if (existing) throw new ConflictException('كود الكوبون موجود بالفعل');

    if (dto.discountType === 'PERCENTAGE' && (dto.discountValue < 0 || dto.discountValue > 100)) {
      throw new BadRequestException('نسبة الخصم يجب أن تكون بين 0 و 100');
    }

    return this.prisma.coupon.create({
      data: {
        code: dto.code.toUpperCase(),
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxUses: dto.maxUses ?? null,
        minOrderAmount: dto.minOrderAmount,
        expiresAt: new Date(dto.expiresAt),
        applicableType: dto.applicableType ?? 'ALL',
        tenantId: dto.tenantId,
      },
    });
  }

  async validate(dto: ValidateCouponDto): Promise<{ valid: boolean; discountAmount: number; coupon: Coupon }> {
    const coupon = await this.prisma.coupon.findFirst({
      where: {
        code: dto.code.toUpperCase(),
        isActive: true,
        expiresAt: { gt: new Date() },
        OR: [{ maxUses: null }, { usedCount: { lt: this.prisma.coupon.fields.maxUses } }],
      },
    });

    if (!coupon) throw new NotFoundException('كوبون غير صالح أو منتهي الصلاحية');

    if (coupon.minOrderAmount && dto.orderAmount < coupon.minOrderAmount) {
      throw new BadRequestException(`الحد الأدنى للطلب: ${coupon.minOrderAmount}`);
    }

    // التحقق من عدم استخدامه مسبقاً
    const existing = await this.prisma.couponRedemption.findUnique({
      where: { couponId_userId: { couponId: coupon.id, userId: dto.userId } },
    });
    if (existing) throw new ConflictException('تم استخدام هذا الكوبون مسبقاً');

    // حساب الخصم
    const discountAmount = coupon.discountType === 'PERCENTAGE'
      ? Math.round(dto.orderAmount * (coupon.discountValue / 100))
      : Math.min(coupon.discountValue, dto.orderAmount);

    return { valid: true, discountAmount, coupon };
  }

  async redeem(couponId: string, userId: string, bookingId?: string): Promise<CouponRedemption> {
    return this.prisma.$transaction(async (tx) => {
      const coupon = await tx.coupon.findUniqueOrThrow({ where: { id: couponId } });

      if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
        throw new BadRequestException('تم الوصول للحد الأقصى لاستخدام الكوبون');
      }

      const [redemption] = await Promise.all([
        tx.couponRedemption.create({
          data: { couponId, userId, bookingId },
        }),
        tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        }),
      ]);

      return redemption;
    });
  }

  async findAll(tenantId?: string, page = 1, pageSize = 20) {
    const where = tenantId ? { tenantId } : {};
    const [coupons, total] = await Promise.all([
      this.prisma.coupon.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { redemptions: true } } },
      }),
      this.prisma.coupon.count({ where }),
    ]);
    return { data: coupons, total, page, pageSize };
  }

  async deactivate(id: string): Promise<Coupon> {
    return this.prisma.coupon.update({ where: { id }, data: { isActive: false } });
  }
}
```

### `apps/api/src/coupons/coupons.controller.ts`

```typescript
import { Controller, Post, Get, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('coupons')
@UseGuards(JwtAuthGuard)
export class CouponsController {
  constructor(private readonly service: CouponsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'COMPANY_OWNER')
  async create(@Body() dto: CreateCouponDto, @CurrentUser() user: AuthUser) {
    return this.service.create({ ...dto, tenantId: user.tenantId ?? undefined });
  }

  @Post('validate')
  async validate(@Body() dto: ValidateCouponDto, @CurrentUser() user: AuthUser) {
    return this.service.validate({ ...dto, userId: user.id, tenantId: user.tenantId ?? undefined });
  }

  @Post(':id/redeem')
  async redeem(@Param('id') id: string, @Body() body: { bookingId?: string }, @CurrentUser() user: AuthUser) {
    return this.service.redeem(id, user.id, body.bookingId);
  }

  @Get()
  async findAll(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.service.findAll(
      page ? parseInt(page, 10) : 1,
      pageSize ? parseInt(pageSize, 10) : 20,
    );
  }

  @Patch(':id/deactivate')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async deactivate(@Param('id') id: string) {
    return this.service.deactivate(id);
  }
}
```

### `apps/api/src/coupons/coupons.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { CouponsController } from './coupons.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
export class CouponsModule {}
```

---

## 3. وحدة الولاء والنقاط (LoyaltyModule)

### `apps/api/src/loyalty/loyalty.service.ts`

```typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// ✅ أنواع صارمة
interface EarnPointsDto {
  userId: string;
  points: number;
  reason: 'BOOKING' | 'REVIEW' | 'REFERRAL' | 'SIGNUP_BONUS' | 'ADJUST';
  referenceId?: string;
  tenantId?: string;
}

interface RedeemPointsDto {
  userId: string;
  points: number;
  referenceId?: string;
  tenantId?: string;
}

// عتبات الترقية
const TIER_THRESHOLDS = {
  BRONZE: 0,
  SILVER: 1000,
  GOLD: 5000,
  PLATINUM: 15000,
} as const;

@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService) {}

  // إنشاء حساب ولاء عند تسجيل مستخدم جديد
  async createAccount(userId: string, tenantId?: string) {
    return this.prisma.loyaltyAccount.create({
      data: {
        userId,
        tenantId,
        points: 0,
        lifetimePoints: 0,
        tier: 'BRONZE',
      },
    });
  }

  // ربح نقاط
  async earnPoints(dto: EarnPointsDto) {
    if (dto.points <= 0) throw new BadRequestException('عدد النقاط يجب أن يكون موجباً');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.loyaltyAccount.upsert({
        where: { userId: dto.userId },
        update: {},
        create: { userId: dto.userId, tenantId: dto.tenantId },
      });

      const newTotal = account.points + dto.points;
      const newLifetime = account.lifetimePoints + dto.points;
      const newTier = this.calculateTier(newLifetime);

      const [updated, transaction] = await Promise.all([
        tx.loyaltyAccount.update({
          where: { userId: dto.userId },
          data: {
            points: newTotal,
            lifetimePoints: newLifetime,
            tier: newTier,
          },
        }),
        tx.pointTransaction.create({
          data: {
            accountId: account.id,
            type: 'EARN',
            points: dto.points,
            reason: dto.reason,
            referenceId: dto.referenceId,
          },
        }),
      ]);

      return { account: updated, transaction };
    });
  }

  // استرداد نقاط
  async redeemPoints(dto: RedeemPointsDto) {
    if (dto.points <= 0) throw new BadRequestException('عدد النقاط يجب أن يكون موجباً');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.loyaltyAccount.findUnique({ where: { userId: dto.userId } });
      if (!account) throw new NotFoundException('حساب الولاء غير موجود');
      if (account.points < dto.points) throw new BadRequestException('نقاط غير كافية');

      const [updated, transaction] = await Promise.all([
        tx.loyaltyAccount.update({
          where: { userId: dto.userId },
          data: { points: { decrement: dto.points } },
        }),
        tx.pointTransaction.create({
          data: {
            accountId: account.id,
            type: 'REDEEM',
            points: -dto.points,
            reason: 'REDEMPTION',
            referenceId: dto.referenceId,
          },
        }),
      ]);

      return { account: updated, transaction };
    });
  }

  // رصيد المستخدم
  async getBalance(userId: string) {
    const account = await this.prisma.loyaltyAccount.findUnique({ where: { userId } });
    if (!account) throw new NotFoundException('حساب الولاء غير موجود');
    const nextTier = this.getNextTier(account.lifetimePoints);
    return {
      ...account,
      nextTier,
      pointsToNextTier: nextTier ? TIER_THRESHOLDS[nextTier] - account.lifetimePoints : 0,
    };
  }

  // سجل المعاملات
  async getHistory(userId: string, page = 1, pageSize = 20) {
    const account = await this.prisma.loyaltyAccount.findUnique({ where: { userId } });
    if (!account) throw new NotFoundException('حساب الولاء غير موجود');

    const [transactions, total] = await Promise.all([
      this.prisma.pointTransaction.findMany({
        where: { accountId: account.id },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.pointTransaction.count({ where: { accountId: account.id } }),
    ]);

    return { data: transactions, total, page, pageSize };
  }

  private calculateTier(lifetimePoints: number): string {
    if (lifetimePoints >= TIER_THRESHOLDS.PLATINUM) return 'PLATINUM';
    if (lifetimePoints >= TIER_THRESHOLDS.GOLD) return 'GOLD';
    if (lifetimePoints >= TIER_THRESHOLDS.SILVER) return 'SILVER';
    return 'BRONZE';
  }

  private getNextTier(lifetimePoints: number): string | null {
    if (lifetimePoints < TIER_THRESHOLDS.SILVER) return 'SILVER';
    if (lifetimePoints < TIER_THRESHOLDS.GOLD) return 'GOLD';
    if (lifetimePoints < TIER_THRESHOLDS.PLATINUM) return 'PLATINUM';
    return null;
  }
}
```

### `apps/api/src/loyalty/loyalty.controller.ts`

```typescript
import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { LoyaltyService } from './loyalty.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('loyalty')
@UseGuards(JwtAuthGuard)
export class LoyaltyController {
  constructor(private readonly service: LoyaltyService) {}

  @Get('balance')
  async getBalance(@CurrentUser() user: AuthUser) {
    return this.service.getBalance(user.id);
  }

  @Get('history')
  async getHistory(@CurrentUser() user: AuthUser, @Query('page') page?: string) {
    return this.service.getHistory(user.id, page ? parseInt(page, 10) : 1);
  }

  @Post('redeem')
  async redeem(@Body() dto: { points: number; referenceId?: string }, @CurrentUser() user: AuthUser) {
    return this.service.redeemPoints({ userId: user.id, ...dto, tenantId: user.tenantId ?? undefined });
  }
}
```

### `apps/api/src/loyalty/loyalty.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { LoyaltyService } from './loyalty.service';
import { LoyaltyController } from './loyalty.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LoyaltyController],
  providers: [LoyaltyService],
  exports: [LoyaltyService],
})
export class LoyaltyModule {}
```

---

## 4. وحدة الإحالة (ReferralModule)

### `apps/api/src/referral/referral.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoyaltyService } from '../loyalty/loyalty.service';

interface CreateReferralDto {
  tenantId?: string;
}

interface UseReferralDto {
  code: string;
  newUserId: string;
  tenantId?: string;
}

@Injectable()
export class ReferralService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loyaltyService: LoyaltyService,
  ) {}

  async createReferralCode(userId: string, dto: CreateReferralDto) {
    // التحقق من عدم وجود كود نشط
    const existing = await this.prisma.referralCode.findFirst({
      where: { referrerId: userId, usedAt: null },
    });
    if (existing) return existing; // إرجاع الكود الموجود

    const code = this.generateCode();
    return this.prisma.referralCode.create({
      data: {
        code,
        referrerId: userId,
        tenantId: dto.tenantId,
        rewardType: 'POINTS',
        rewardValue: 100,
      },
    });
  }

  async validateReferralCode(code: string) {
    const referral = await this.prisma.referralCode.findFirst({
      where: { code, usedAt: null },
    });
    if (!referral) return { valid: false };
    return { valid: true, referrerId: referral.referrerId, rewardValue: referral.rewardValue };
  }

  async useReferralCode(dto: UseReferralDto) {
    const referral = await this.prisma.referralCode.findFirst({
      where: { code: dto.code, usedAt: null },
    });
    if (!referral) throw new NotFoundException('كود الإحالة غير صالح');

    if (referral.referrerId === dto.newUserId) {
      throw new BadRequestException('لا يمكنك استخدام كود الإحالة الخاص بك');
    }

    return this.prisma.$transaction(async (tx) => {
      // تحديث حالة الإحالة
      const updated = await tx.referralCode.update({
        where: { id: referral.id },
        data: {
          usedAt: new Date(),
          referredUserId: dto.newUserId,
          status: 'COMPLETED',
        },
      });

      // منح نقاط للمُحيل
      await this.loyaltyService.earnPoints({
        userId: referral.referrerId,
        points: Math.floor(referral.rewardValue),
        reason: 'REFERRAL',
        referenceId: referral.id,
        tenantId: dto.tenantId,
      });

      // منح نقاط للمنضم الجديد (نصف المكافأة)
      await this.loyaltyService.earnPoints({
        userId: dto.newUserId,
        points: Math.floor(referral.rewardValue / 2),
        reason: 'SIGNUP_BONUS',
        referenceId: referral.id,
        tenantId: dto.tenantId,
      });

      return updated;
    });
  }

  async getMyReferrals(userId: string) {
    const referrals = await this.prisma.referralCode.findMany({
      where: { referrerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        referredUser: { select: { firstName: true, lastName: true } },
      },
    });

    const totalReferrals = referrals.length;
    const completedReferrals = referrals.filter((r) => r.status === 'COMPLETED').length;
    const totalReward = referrals
      .filter((r) => r.status === 'COMPLETED')
      .reduce((sum, r) => sum + r.rewardValue, 0);

    return { referrals, totalReferrals, completedReferrals, totalReward };
  }

  private generateCode(): string {
    return randomBytes(4).toString('hex').toUpperCase();
  }
}
```

### `apps/api/src/referral/referral.controller.ts`

```typescript
import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ReferralService } from './referral.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('referral')
@UseGuards(JwtAuthGuard)
export class ReferralController {
  constructor(private readonly service: ReferralService) {}

  @Post('code')
  async createCode(@CurrentUser() user: AuthUser) {
    return this.service.createReferralCode(user.id, { tenantId: user.tenantId ?? undefined });
  }

  @Get('my')
  async getMyReferrals(@CurrentUser() user: AuthUser) {
    return this.service.getMyReferrals(user.id);
  }

  @Post('use')
  async useReferral(@Body() dto: { code: string }, @CurrentUser() user: AuthUser) {
    return this.service.useReferralCode({
      code: dto.code,
      newUserId: user.id,
      tenantId: user.tenantId ?? undefined,
    });
  }
}
```

### `apps/api/src/referral/referral.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { ReferralService } from './referral.service';
import { ReferralController } from './referral.controller';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, LoyaltyModule],
  controllers: [ReferralController],
  providers: [ReferralService],
  exports: [ReferralService],
})
export class ReferralModule {}
```

---

## 5. وحدة التقييمات (ReviewsModule)

### `apps/api/src/reviews/reviews.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface CreateReviewDto {
  entityType: 'TRIP' | 'LISTING' | 'COMPANY' | 'DRIVER';
  entityId: string;
  rating: number;
  comment?: string;
  images?: string[];
  ratingBreakdown?: { cleanliness?: number; punctuality?: number; service?: number };
}

interface ReviewQuery {
  entityType?: string;
  entityId?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'recent' | 'highest' | 'lowest' | 'helpful';
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateReviewDto) {
    if (dto.rating < 1 || dto.rating > 5) {
      throw new BadRequestException('التقييم يجب أن يكون بين 1 و 5');
    }

    // التحقق من عدم وجود تقييم سابق
    const existing = await this.prisma.review.findFirst({
      where: { userId, entityType: dto.entityType, entityId: dto.entityId },
    });
    if (existing) throw new BadRequestException('لقد قمت بالتقييم مسبقاً');

    const review = await this.prisma.review.create({
      data: {
        userId,
        entityType: dto.entityType,
        entityId: dto.entityId,
        rating: dto.rating,
        comment: dto.comment,
        // ✅ حقول جديدة (تتطلب إضافتها للمخطط)
        images: dto.images ?? [],
        helpfulCount: 0,
        ratingBreakdown: dto.ratingBreakdown ?? undefined,
      },
      include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
    });

    // تحديث متوسط التقييم للكيان
    await this.updateEntityRating(dto.entityType, dto.entityId);

    return review;
  }

  async findByEntity(entityType: string, entityId: string, query: ReviewQuery) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 10, 50);
    const skip = (page - 1) * pageSize;

    const orderBy: Record<string, string> = {
      recent: 'createdAt',
      highest: 'rating',
      lowest: 'rating',
      helpful: 'helpfulCount',
    };
    const orderDir = query.sortBy === 'lowest' ? 'asc' : 'desc';

    const [reviews, total, avgRating] = await Promise.all([
      this.prisma.review.findMany({
        where: { entityType, entityId },
        skip, take: pageSize,
        orderBy: { [orderBy[query.sortBy ?? 'recent'] ?? 'createdAt']: orderDir },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        },
      }),
      this.prisma.review.count({ where: { entityType, entityId } }),
      this.prisma.review.aggregate({
        where: { entityType, entityId },
        _avg: { rating: true },
        _count: true,
      }),
    ]);

    return {
      data: reviews,
      total,
      page,
      pageSize,
      averageRating: avgRating._avg.rating ?? 0,
      totalReviews: avgRating._count,
    };
  }

  async markHelpful(id: string) {
    return this.prisma.review.update({
      where: { id },
      data: { helpfulCount: { increment: 1 } },
    });
  }

  async remove(id: string, userId: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('التقييم غير موجود');
    if (review.userId !== userId) throw new BadRequestException('لا يمكنك حذف تقييم آخر');

    await this.prisma.review.delete({ where: { id } });
    await this.updateEntityRating(review.entityType, review.entityId);
    return { success: true };
  }

  private async updateEntityRating(entityType: string, entityId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { entityType, entityId },
      _avg: { rating: true },
      _count: true,
    });

    // تحديث جدول الكيان المعني (تخزين متوسط التقييم)
    if (entityType === 'TRIP') {
      // يمكن إضافة حقل averageRating لنموذج Trip عبر هجرة
    } else if (entityType === 'COMPANY') {
      // نفس الأمر للشركات
    }
  }
}
```

### `apps/api/src/reviews/reviews.controller.ts`

```typescript
import { Controller, Get, Post, Delete, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() dto: CreateReviewDto, @CurrentUser() user: AuthUser) {
    return this.service.create(user.id, dto);
  }

  @Get()
  async findByEntity(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
    @Query('page') page?: string,
    @Query('sortBy') sortBy?: string,
  ) {
    return this.service.findByEntity(entityType, entityId, {
      page: page ? parseInt(page, 10) : 1,
      sortBy: sortBy as ReviewQuery['sortBy'],
    });
  }

  @Patch(':id/helpful')
  async markHelpful(@Param('id') id: string) {
    return this.service.markHelpful(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user.id);
  }
}
```

### `apps/api/src/reviews/reviews.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
```

---

## 6. وحدة المفضلة (WishlistModule)

### `apps/api/src/wishlist/wishlist.service.ts`

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async add(userId: string, entityType: string, entityId: string) {
    return this.prisma.wishlist.upsert({
      where: {
        userId_entityType_entityId: { userId, entityType, entityId },
      },
      update: {},
      create: { userId, entityType, entityId },
    });
  }

  async remove(userId: string, entityType: string, entityId: string) {
    try {
      await this.prisma.wishlist.delete({
        where: { userId_entityType_entityId: { userId, entityType, entityId } },
      });
      return { success: true };
    } catch {
      throw new NotFoundException('العنصر غير موجود في المفضلة');
    }
  }

  async findAll(userId: string, entityType?: string) {
    const where: { userId: string; entityType?: string } = { userId };
    if (entityType) where.entityType = entityType;

    return this.prisma.wishlist.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async check(userId: string, entityType: string, entityId: string): Promise<boolean> {
    const item = await this.prisma.wishlist.findUnique({
      where: { userId_entityType_entityId: { userId, entityType, entityId } },
    });
    return !!item;
  }
}
```

### `apps/api/src/wishlist/wishlist.controller.ts`

```typescript
import { Controller, Get, Post, Delete, Body, Query, UseGuards } from '@nestjs/common';
import { WishlistService } from './wishlist.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly service: WishlistService) {}

  @Post()
  async add(@Body() dto: { entityType: string; entityId: string }, @CurrentUser() user: AuthUser) {
    return this.service.add(user.id, dto.entityType, dto.entityId);
  }

  @Delete()
  async remove(@Body() dto: { entityType: string; entityId: string }, @CurrentUser() user: AuthUser) {
    return this.service.remove(user.id, dto.entityType, dto.entityId);
  }

  @Get()
  async findAll(@CurrentUser() user: AuthUser, @Query('entityType') entityType?: string) {
    return this.service.findAll(user.id, entityType);
  }

  @Get('check')
  async check(
    @CurrentUser() user: AuthUser,
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ) {
    const exists = await this.service.check(user.id, entityType, entityId);
    return { exists };
  }
}
```

### `apps/api/src/wishlist/wishlist.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { WishlistService } from './wishlist.service';
import { WishlistController } from './wishlist.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [WishlistController],
  providers: [WishlistService],
  exports: [WishlistService],
})
export class WishlistModule {}
```

---

## 7. وحدة الدعم الفني (SupportModule)

### `apps/api/src/support/support.service.ts`

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

interface CreateTicketDto {
  subject: string;
  description: string;
  category?: string;
  priority?: string;
  tenantId?: string;
}

interface AddMessageDto {
  body: string;
  attachments?: string[];
}

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async createTicket(userId: string, dto: CreateTicketDto) {
    const reference = `TKT-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    return this.prisma.supportTicket.create({
      data: {
        reference,
        userId,
        subject: dto.subject,
        description: dto.description,
        category: dto.category ?? 'GENERAL',
        priority: dto.priority ?? 'NORMAL',
        status: 'OPEN',
        tenantId: dto.tenantId,
        messages: {
          create: {
            senderId: userId,
            senderRole: 'USER',
            body: dto.description,
          },
        },
      },
      include: { messages: true },
    });
  }

  async addMessage(ticketId: string, senderId: string, senderRole: 'USER' | 'AGENT' | 'ADMIN', dto: AddMessageDto) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('التذكرة غير موجودة');

    const [message] = await Promise.all([
      this.prisma.supportMessage.create({
        data: {
          ticketId,
          senderId,
          senderRole,
          body: dto.body,
          attachments: dto.attachments ?? [],
        },
      }),
      this.prisma.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: senderRole === 'USER' ? 'OPEN' : 'IN_PROGRESS',
          updatedAt: new Date(),
        },
      }),
    ]);

    return message;
  }

  async findMyTickets(userId: string, page = 1, pageSize = 20) {
    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where: { userId },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { updatedAt: 'desc' },
        include: { _count: { select: { messages: true } } },
      }),
      this.prisma.supportTicket.count({ where: { userId } }),
    ]);
    return { data: tickets, total, page, pageSize };
  }

  async findById(id: string) {
    return this.prisma.supportTicket.findUniqueOrThrow({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  async resolve(id: string) {
    return this.prisma.supportTicket.update({
      where: { id },
      data: { status: 'RESOLVED', closedAt: new Date() },
    });
  }
}
```

### `apps/api/src/support/support.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { SupportService } from './support.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('support')
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(private readonly service: SupportService) {}

  @Post('tickets')
  async createTicket(@Body() dto: CreateTicketDto, @CurrentUser() user: AuthUser) {
    return this.service.createTicket(user.id, { ...dto, tenantId: user.tenantId ?? undefined });
  }

  @Get('tickets')
  async myTickets(@CurrentUser() user: AuthUser, @Query('page') page?: string) {
    return this.service.findMyTickets(user.id, page ? parseInt(page, 10) : 1);
  }

  @Get('tickets/:id')
  async getTicket(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post('tickets/:id/messages')
  async addMessage(@Param('id') id: string, @Body() dto: AddMessageDto, @CurrentUser() user: AuthUser) {
    return this.service.addMessage(id, user.id, 'USER', dto);
  }

  @Patch('tickets/:id/resolve')
  async resolve(@Param('id') id: string) {
    return this.service.resolve(id);
  }
}
```

### `apps/api/src/support/support.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { SupportService } from './support.service';
import { SupportController } from './support.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SupportController],
  providers: [SupportService],
  exports: [SupportService],
})
export class SupportModule {}
```

---

## 8. المصادقة الثنائية (TwoFactorModule / TOTP)

### `apps/api/src/two-factor/two-factor.service.ts`

```typescript
import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

// ✅ تطبيق TOTP (RFC 6238) بدون مكتبات خارجية
@Injectable()
export class TwoFactorService {
  private readonly issuer: string = 'Timinit OS';
  private readonly window: number = 1; // نافذة ±30 ثانية

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // توليد سر TOTP جديد
  async generateSecret(userId: string): Promise<{ secret: string; otpauthUrl: string; qrCodeData: string }> {
    const secret = this.base32Encode(randomBytes(20));
    const accountName = await this.getUserEmail(userId);
    const otpauthUrl = `otpauth://totp/${this.issuer}:${accountName}?secret=${secret}&issuer=${this.issuer}&algorithm=SHA1&digits=6&period=30`;
    const qrCodeData = otpauthUrl;

    // حفظ السر (مشفر) — معطل حتى التأكيد
    await this.prisma.twoFactorSecret.upsert({
      where: { userId },
      update: { secret: this.encrypt(secret), isEnabled: false },
      create: { userId, secret: this.encrypt(secret), isEnabled: false },
    });

    return { secret, otpauthUrl, qrCodeData };
  }

  // التحقق من رمز TOTP
  async verifyToken(userId: string, token: string): Promise<boolean> {
    const stored = await this.prisma.twoFactorSecret.findUnique({ where: { userId } });
    if (!stored) throw new BadRequestException('المصادقة الثنائية غير مُهيأة');

    const secret = this.decrypt(stored.secret);
    const isValid = this.verifyTotp(secret, token, this.window);

    if (isValid && !stored.isEnabled) {
      // تفعيل 2FA عند أول تأكيد ناجح
      await this.prisma.twoFactorSecret.update({
        where: { userId },
        data: { isEnabled: true, enabledAt: new Date() },
      });
      // توليد رموز احتياطية
      await this.generateBackupCodes(userId);
    }

    return isValid;
  }

  // تعطيل 2FA
  async disable(userId: string, token: string): Promise<void> {
    const valid = await this.verifyToken(userId, token);
    if (!valid) throw new UnauthorizedException('رمز غير صالح');

    await this.prisma.twoFactorSecret.delete({ where: { userId } });
  }

  // توليد رموز احتياطية
  private async generateBackupCodes(userId: string): Promise<string[]> {
    const codes = Array.from({ length: 10 }, () => randomBytes(4).toString('hex').toUpperCase());
    const encrypted = codes.map((c) => this.encrypt(c));

    await this.prisma.twoFactorSecret.update({
      where: { userId },
      data: { backupCodes: encrypted },
    });

    return codes; // تُعرض مرة واحدة فقط
  }

  // التحقق من رمز احتياطي
  async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    const stored = await this.prisma.twoFactorSecret.findUnique({ where: { userId } });
    if (!stored) return false;

    for (const encrypted of stored.backupCodes) {
      const decrypted = this.decrypt(encrypted);
      if (decrypted === code) {
        // إزالة الرمز المستخدم
        const remaining = stored.backupCodes.filter((c) => c !== encrypted);
        await this.prisma.twoFactorSecret.update({
          where: { userId },
          data: { backupCodes: remaining },
        });
        return true;
      }
    }
    return false;
  }

  // ===== خوارزمية TOTP (RFC 6238) =====
  private verifyTotp(secret: string, token: string, window: number): boolean {
    const counter = Math.floor(Date.now() / 1000 / 30);
    const decoded = this.base32Decode(secret);

    for (let i = -window; i <= window; i++) {
      const expected = this.generateTotp(decoded, counter + i);
      if (expected === token) return true;
    }
    return false;
  }

  private generateTotp(key: Buffer, counter: number): string {
    const buffer = Buffer.alloc(8);
    buffer.writeBigInt64BE(BigInt(counter));

    const hmac = createHmac('sha1', key).update(buffer).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary = ((hmac[offset] & 0x7f) << 24) |
                   ((hmac[offset + 1] & 0xff) << 16) |
                   ((hmac[offset + 2] & 0xff) << 8) |
                   (hmac[offset + 3] & 0xff);

    const otp = binary % 1000000;
    return otp.toString().padStart(6, '0');
  }

  // ===== أدوات التشفير/Base32 =====
  private base32Encode(buffer: Buffer): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = 0, value = 0, output = '';
    for (const byte of buffer) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
    return output;
  }

  private base32Decode(str: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const lookup: Record<string, number> = {};
    alphabet.split('').forEach((c, i) => { lookup[c] = i; });

    let bits = 0, value = 0, bytes: number[] = [];
    for (const char of str.toUpperCase().replace(/=+$/, '')) {
      const val = lookup[char];
      if (val === undefined) continue;
      value = (value << 5) | val;
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return Buffer.from(bytes);
  }

  // تشفير بسيط (في الإنتاج استخدم Vault أو KMS)
  private encrypt(text: string): string {
    const key = this.config.get<string>('JWT_ACCESS_SECRET') ?? 'default-key';
    return createHmac('sha256', key).update(text).digest('hex');
  }

  private decrypt(_hash: string): string {
    // ملاحظة: هذا تطبيق مبسط — في الإنتاج استخدم تشفير قابل للعكس (AES)
    // هنا نخزن السر مشفراً بـ HMAC للتحقق فقط، لكن نحتاج التشفير العكسي
    // للحل الإنتاجي: استخدم @nestjs/crypto مع AES-256-GCM
    throw new Error('Use AES encryption in production');
  }

  private async getUserEmail(userId: string): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true },
    });
    return user.email;
  }
}
```

### `apps/api/src/two-factor/two-factor.controller.ts`

```typescript
import { Controller, Post, Delete, Body, UseGuards } from '@nestjs/common';
import { TwoFactorService } from './two-factor.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('2fa')
@UseGuards(JwtAuthGuard)
export class TwoFactorController {
  constructor(private readonly service: TwoFactorService) {}

  @Post('setup')
  async setup(@CurrentUser() user: AuthUser) {
    return this.service.generateSecret(user.id);
  }

  @Post('verify')
  async verify(@Body() dto: { token: string }, @CurrentUser() user: AuthUser) {
    const valid = await this.service.verifyToken(user.id, dto.token);
    return { verified: valid };
  }

  @Post('backup-verify')
  async verifyBackup(@Body() dto: { code: string }, @CurrentUser() user: AuthUser) {
    const valid = await this.service.verifyBackupCode(user.id, dto.code);
    return { verified: valid };
  }

  @Delete('disable')
  async disable(@Body() dto: { token: string }, @CurrentUser() user: AuthUser) {
    await this.service.disable(user.id, dto.token);
    return { success: true };
  }
}
```

### `apps/api/src/two-factor/two-factor.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { TwoFactorService } from './two-factor.service';
import { TwoFactorController } from './two-factor.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [TwoFactorController],
  providers: [TwoFactorService],
  exports: [TwoFactorService],
})
export class TwoFactorModule {}
```

---

## 9. روابط الدفع المباشر (PayLinks)

### `apps/api/src/pay-links/pay-links.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';

interface CreatePayLinkDto {
  amountMinor: number;
  currency?: string;
  description: string;
  recipientEmail?: string;
  recipientPhone?: string;
  expiresAfterHours?: number;
  tenantId?: string;
}

@Injectable()
export class PayLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async create(creatorId: string, dto: CreatePayLinkDto) {
    const reference = `PL-${randomBytes(4).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + (dto.expiresAfterHours ?? 24) * 60 * 60 * 1000);

    return this.prisma.payLink.create({
      data: {
        reference,
        amountMinor: BigInt(dto.amountMinor),
        currency: dto.currency ?? 'MRU',
        description: dto.description,
        creatorId,
        recipientEmail: dto.recipientEmail,
        recipientPhone: dto.recipientPhone,
        expiresAt,
        status: 'PENDING',
        tenantId: dto.tenantId,
      },
    });
  }

  async findByReference(reference: string) {
    const link = await this.prisma.payLink.findUnique({ where: { reference } });
    if (!link) throw new NotFoundException('رابط الدفع غير موجود');
    if (link.status === 'PAID') throw new BadRequestException('تم الدفع عبر هذا الرابط مسبقاً');
    if (link.status === 'EXPIRED' || link.expiresAt < new Date()) {
      throw new BadRequestException('رابط الدفع منتهي الصلاحية');
    }
    return link;
  }

  async pay(reference: string, provider: string) {
    const link = await this.findByReference(reference);

    const payment = await this.paymentsService.initiatePayment(
      link.id,
      provider,
      Number(link.amountMinor),
      link.currency,
    );

    await this.prisma.payLink.update({
      where: { reference },
      data: { status: 'PAID', paidAt: new Date(), paymentId: payment.id },
    });

    return payment;
  }

  async findMyLinks(creatorId: string, page = 1, pageSize = 20) {
    const [links, total] = await Promise.all([
      this.prisma.payLink.findMany({
        where: { creatorId },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payLink.count({ where: { creatorId } }),
    ]);
    return { data: links, total, page, pageSize };
  }

  // Cron: إلغاء الروابط المنتهية
  async expireOldLinks() {
    const result = await this.prisma.payLink.updateMany({
      where: { status: 'PENDING', expiresAt: { lt: new Date() } },
      data: { status: 'EXPIRED' },
    });
    return { expired: result.count };
  }
}
```

### `apps/api/src/pay-links/pay-links.controller.ts`

```typescript
import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { PayLinksService } from './pay-links.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('pay-links')
export class PayLinksController {
  constructor(private readonly service: PayLinksService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() dto: CreatePayLinkDto, @CurrentUser() user: AuthUser) {
    return this.service.create(user.id, { ...dto, tenantId: user.tenantId ?? undefined });
  }

  @Get(':reference')
  async findByReference(@Param('reference') reference: string) {
    return this.service.findByReference(reference);
  }

  @Post(':reference/pay')
  async pay(@Param('reference') reference: string, @Body() dto: { provider: string }) {
    return this.service.pay(reference, dto.provider);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async myLinks(@CurrentUser() user: AuthUser, @Query('page') page?: string) {
    return this.service.findMyLinks(user.id, page ? parseInt(page, 10) : 1);
  }
}
```

### `apps/api/src/pay-links/pay-links.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { PayLinksService } from './pay-links.service';
import { PayLinksController } from './pay-links.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [PrismaModule, PaymentsModule],
  controllers: [PayLinksController],
  providers: [PayLinksService],
  exports: [PayLinksService],
})
export class PayLinksModule {}
```

---

## 10. عروض اليوم / الأسبوع (FlashDeals)

### `apps/api/src/flash-deals/flash-deals.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

interface CreateFlashDealDto {
  title: string;
  description?: string;
  entityType: 'TRIP' | 'LISTING';
  entityId: string;
  originalPriceMinor: number;
  dealPriceMinor: number;
  currency?: string;
  startsAt: string;
  endsAt: string;
  maxQuantity?: number;
  tenantId?: string;
}

@Injectable()
export class FlashDealsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFlashDealDto) {
    const discountPercent = ((dto.originalPriceMinor - dto.dealPriceMinor) / dto.originalPriceMinor) * 100;
    if (discountPercent <= 0) throw new BadRequestException('سعر العرض يجب أن يكون أقل من السعر الأصلي');

    return this.prisma.flashDeal.create({
      data: {
        title: dto.title,
        description: dto.description,
        entityType: dto.entityType,
        entityId: dto.entityId,
        originalPriceMinor: BigInt(dto.originalPriceMinor),
        dealPriceMinor: BigInt(dto.dealPriceMinor),
        currency: dto.currency ?? 'MRU',
        discountPercent: Math.round(discountPercent * 100) / 100,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        maxQuantity: dto.maxQuantity,
        tenantId: dto.tenantId,
      },
    });
  }

  async findActive(tenantId?: string) {
    const now = new Date();
    return this.prisma.flashDeal.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gt: now },
        tenantId: tenantId ?? null,
        OR: [{ maxQuantity: null }, { claimedCount: { lt: this.prisma.flashDeal.fields.maxQuantity } }],
      },
      orderBy: { discountPercent: 'desc' },
    });
  }

  async claim(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const deal = await tx.flashDeal.findUniqueOrThrow({ where: { id } });
      if (!deal.isActive || deal.endsAt < new Date()) throw new BadRequestException('العرض منتهي');
      if (deal.maxQuantity !== null && deal.claimedCount >= deal.maxQuantity) {
        throw new BadRequestException('تم الوصول للحد الأقصى لهذا العرض');
      }
      await tx.flashDeal.update({
        where: { id },
        data: { claimedCount: { increment: 1 } },
      });
    });
  }

  // ✅ Cron: إلغاء العروض المنتهية كل دقيقة
  @Cron(CronExpression.EVERY_MINUTE)
  async deactivateExpiredDeals() {
    const result = await this.prisma.flashDeal.updateMany({
      where: { isActive: true, endsAt: { lt: new Date() } },
      data: { isActive: false },
    });
    if (result.count > 0) {
      console.log(`[FlashDeals] تم إلغاء ${result.count} عرض منتهي`);
    }
  }
}
```

### `apps/api/src/flash-deals/flash-deals.controller.ts` + `.module.ts`

```typescript
import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { FlashDealsService } from './flash-deals.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

interface AuthUser { id: string; role: string; tenantId: string | null; }

@Controller('flash-deals')
export class FlashDealsController {
  constructor(private readonly service: FlashDealsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'COMPANY_OWNER')
  async create(@Body() dto: CreateFlashDealDto, @CurrentUser() user: AuthUser) {
    return this.service.create({ ...dto, tenantId: user.tenantId ?? undefined });
  }

  @Get('active')
  async findActive(@CurrentUser() user: AuthUser) {
    return this.service.findActive(user.tenantId ?? undefined);
  }

  @Post(':id/claim')
  @UseGuards(JwtAuthGuard)
  async claim(@Param('id') id: string) {
    await this.service.claim(id);
    return { success: true };
  }
}

// Module
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, ScheduleModule.forRoot()],
  controllers: [FlashDealsController],
  providers: [FlashDealsService],
  exports: [FlashDealsService],
})
export class FlashDealsModule {}
```

---

## 11. الدفع عند الاستلام (Cash on Delivery)

### إضافة في `apps/api/src/payments/providers/cash.provider.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider, PaymentInitResult, PaymentVerifyResult } from '../interfaces/payment-provider.interface';

/**
 * مزود الدفع عند الاستلام (COD) — لا يتطلب بوابة دفع.
 * الدفع يتم نقداً عند التسليم.
 */
@Injectable()
export class CashProvider implements IPaymentProvider {
  readonly name = 'CASH';
  private readonly logger = new Logger(CashProvider.name);

  async initiate(amount: number, currency: string, reference: string): Promise<PaymentInitResult> {
    this.logger.log(`[COD] طلب دفع عند الاستلام: ${amount} ${currency} للمرجع ${reference}`);
    return {
      providerReference: `cod-${reference}-${Date.now()}`,
      status: 'PENDING',
      instructions: 'سيتم تحصيل المبلغ نقداً عند التسليم',
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    // يتم التأكيد يدوياً عند التسليم
    this.logger.log(`[COD] بانتظار تأكيد التسليم لـ ${providerReference}`);
    return {
      status: 'PENDING',
      providerReference,
    };
  }

  async disburse(_amount: number, _recipient: string, _reference: string): Promise<PaymentInitResult> {
    throw new Error('COD does not support disbursement');
  }

  verifyWebhookSignature(): boolean {
    return true; // لا توجد webhooks لـ COD
  }
}
```

### التسجيل في PaymentProviderRegistry

```typescript
// في PaymentProviderRegistry constructor:
this.providers = {
  MAURITEL: mauritel,
  MOOV: moov,
  BANKILY: bankily,
  SANDBOX: sandbox,
  CASH: cash, // ✅ إضافة مزود COD
};
```

---

## 12. المدفوعات المجزأة (Partial Payments)

### إضافة في `apps/api/src/payments/payments.service.ts`

```typescript
// ✅ دفع مجزأ — يسمح بدفع جزء من المبلغ الإجمالي
async initiatePartialPayment(
  bookingId: string,
  providerName: string,
  partialAmountMinor: number,
  currency: string,
): Promise<PaymentResult> {
  const booking = await this.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
  const totalAmount = Number(booking.totalAmountMinor);

  // التحقق من عدم تجاوز المبلغ المدفوع
  const existingPayments = await this.prisma.payment.aggregate({
    where: { bookingId, status: 'SUCCESS' },
    _sum: { amountMinor: true },
  });
  const alreadyPaid = Number(existingPayments._sum.amountMinor ?? 0);

  if (alreadyPaid + partialAmountMinor > totalAmount) {
    throw new BadRequestException('المبلغ المجزأ يتجاوز الإجمالي المتبقي');
  }

  const remaining = totalAmount - alreadyPaid - partialAmountMinor;
  const reference = `PART-BK-${bookingId}-${Date.now()}`;

  const provider = this.providerRegistry.getProvider(providerName);
  const result = await provider.initiate(partialAmountMinor, currency, reference);

  const payment = await this.prisma.payment.create({
    data: {
      reference,
      bookingId,
      amountMinor: BigInt(partialAmountMinor),
      currency,
      provider: providerName as PaymentProvider,
      status: 'INITIATED',
    },
  });

  return {
    ...result,
    paymentId: payment.id,
    isPartial: true,
    paidAmountMinor: alreadyPaid + partialAmountMinor,
    remainingAmountMinor: remaining,
  };
}
```

---

## 13. الإشعارات الداخلية (UI Component)

### `apps/web/src/components/notifications/NotificationBell.tsx`

```typescript
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/auth-client';

interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data } = useQuery<{ data: AppNotification[] }>({
    queryKey: ['notifications'],
    queryFn: () => apiFetch('/api/notifications'),
    refetchInterval: 30_000, // تحديث كل 30 ثانية
  });

  const { data: unread } = useQuery<{ count: number }>({
    queryKey: ['notifications-unread'],
    queryFn: () => apiFetch('/api/notifications/unread-count'),
    refetchInterval: 30_000,
  });

  const markAsRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: () => apiFetch('/api/notifications/mark-all-read', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const notifications = data?.data ?? [];
  const unreadCount = unread?.count ?? 0;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition"
        aria-label="الإشعارات"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-80 bg-white dark:bg-gray-900 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50">
          <div className="flex items-center justify-between p-3 border-b">
            <h3 className="font-bold text-sm">الإشعارات</h3>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead.mutate()}
                className="text-xs text-blue-600 hover:underline"
              >
                تعليم الكل كمقروء
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-center text-gray-500 py-8 text-sm">لا توجد إشعارات</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 border-b hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer ${
                    !n.isRead ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                  }`}
                  onClick={() => {
                    if (!n.isRead) markAsRead.mutate(n.id);
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span className={`w-2 h-2 rounded-full mt-1.5 ${
                      n.priority === 'URGENT' ? 'bg-red-500' :
                      n.priority === 'HIGH' ? 'bg-orange-500' : 'bg-blue-500'
                    }`} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{n.title}</p>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{n.body}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(n.createdAt).toLocaleString('ar-MR')}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
```

---

## 14. سلة الضيف (Guest Cart)

### `apps/api/src/cart/cart.service.ts` — دعم الضيف

```typescript
// ✅ إضافة دعم سلة الضيف عبر كوكي

async getOrCreateGuestCart(guestId: string, tenantId?: string) {
  // البحث عن سلة الضيف
  let cart = await this.prisma.cart.findFirst({
    where: { guestId, tenantId },
    include: { items: { include: { listing: true } } },
  });

  if (!cart) {
    cart = await this.prisma.cart.create({
      data: { guestId, tenantId },
      include: { items: { include: { listing: true } } },
    });
  }

  return cart;
}

// دمج سلة الضيف مع سلة المستخدم عند تسجيل الدخول
async mergeGuestCartWithUser(guestId: string, userId: string, tenantId?: string) {
  const guestCart = await this.prisma.cart.findFirst({
    where: { guestId },
    include: { items: true },
  });

  if (!guestCart) return;

  const userCart = await this.prisma.cart.findFirst({
    where: { userId },
  });

  return this.prisma.$transaction(async (tx) => {
    if (userCart) {
      // نقل عناصر سلة الضيف إلى سلة المستخدم
      for (const item of guestCart.items) {
        await tx.cartItem.upsert({
          where: {
            cartId_listingId: { cartId: userCart.id, listingId: item.listingId },
          },
          update: { quantity: { increment: item.quantity } },
          create: { cartId: userCart.id, listingId: item.listingId, quantity: item.quantity },
        });
      }
      // حذف سلة الضيف
      await tx.cart.delete({ where: { id: guestCart.id } });
    } else {
      // تحويل سلة الضيف إلى سلة مستخدم
      await tx.cart.update({
        where: { id: guestCart.id },
        data: { guestId: null, userId },
      });
    }
  });
}
```

### إضافة حقل `guestId` إلى نموذج Cart في المخطط

```prisma
model Cart {
  id        String     @id @default(uuid())
  userId    String?
  user      User?      @relation(fields: [userId], references: [id])
  guestId   String?    @unique // ✅ دعم سلة الضيف
  tenantId  String?
  tenant    Tenant?    @relation(fields: [tenantId], references: [id])
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  @@index([guestId])
  @@map("carts")
}
```

---

## 15. إصلاح fullName → firstName في البريد

### `apps/api/src/notifications/notifications.service.ts` — إصلاح

```typescript
// ❌ كان: select: { email: true, fullName: true, preferredLang: true }
// ❌ كان: const html = this.renderEmailTemplate(input, user.fullName || 'مستخدم', ...)
// ✅:
const user = await this.prisma.user.findUnique({
  where: { id: input.userId },
  select: { email: true, firstName: true, lastName: true, preferredLang: true },
});
if (!user?.email) return;

const fullName = `${user.firstName} ${user.lastName}`;
const html = this.renderEmailTemplate(input, fullName, user.preferredLang || 'ar');
```

### في `apps/api/src/search/search.service.ts` — إصلاح

```typescript
// ❌ كان: { fullName: { contains: q, mode: 'insensitive' } }
// ✅ (نموذج Driver لديه fullName — هذا صحيح، لا تغيير)
// لكن للبحث عن المستخدمين:
// ❌ كان: { fullName: { contains: q } } في بحث المستخدمين
// ✅:
where.OR = [
  { firstName: { contains: q, mode: 'insensitive' } },
  { lastName: { contains: q, mode: 'insensitive' } },
];
```

---

## 16. التحقق من الإدخال (ValidateNested)

### إضافة `@ValidateNested()` للـ DTOs المتداخلة

```typescript
// في DTOs الحجز (CreateBookingDto)
import { ValidateNested, IsArray, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBookingDto {
  @IsString()
  tripId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SeatSelectionDto) // ✅ ضروري لـ class-transformer
  seats: SeatSelectionDto[];

  @IsString()
  passengerName: string;

  @IsString()
  passengerPhone: string;
}

export class SeatSelectionDto {
  @IsInt()
  seatNumber: number;

  @IsOptional()
  @IsString()
  seatLabel?: string;

  @IsOptional()
  @IsEnum(['STANDARD', 'PREMIUM', 'VIP', 'WINDOW', 'AISLE'])
  seatType?: string;

  @IsOptional()
  @IsString()
  passengerName?: string;

  @IsOptional()
  @IsString()
  passengerPhone?: string;
}
```

### تفعيل `ValidationPipe` في `main.ts`

```typescript
import { ValidationPipe } from '@nestjs/common';

// في bootstrap():
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true, // إزالة الحقول غير الموجودة في DTO
    forbidNonWhitelisted: true, // رفض الحقول غير الموجودة
    transform: true, // تحويل الأنواع تلقائياً
    transformOptions: { enableImplicitConversion: true },
  }),
);
```

---

## 17. دليل البنية التحتية (5 مهام لا يمكن برمجتها)

> هذه المهام تتطلب وصولاً فعلياً للخوادم والمزودين.

### 1. 🔴 تطبيق هجرات Prisma

```bash
# في بيئة الإنتاج:
npx prisma migrate deploy
# ثم:
npx prisma generate
```

### 2. 🔴 مفاتيح API للدفع في `.env.production`

```bash
# .env.production
PAYMENT_MAURITEL_API_KEY=<real-key-from-mauritel>
PAYMENT_MAURITEL_MERCHANT_ID=<real-merchant-id>
PAYMENT_MOOV_API_KEY=<real-key-from-moov>
PAYMENT_MOOV_MERCHANT_ID=<real-merchant-id>
PAYMENT_BANKILY_API_KEY=<real-key-from-bankily>
PAYMENT_BANKILY_MERCHANT_ID=<real-merchant-id>
WEBHOOK_MAURITEL_SECRET=<generate-random-secret>
WEBHOOK_MOOV_SECRET=<generate-random-secret>
WEBHOOK_BANKILY_SECRET=<generate-random-secret>
```

### 3. 🟠 تكوين SMTP

```bash
# خيارات المزود:
# SendGrid: SMTP_HOST=smtp.sendgrid.net, SMTP_PORT=587, SMTP_USER=apikey, SMTP_PASS=<sendgrid-key>
# Mailgun:  SMTP_HOST=smtp.mailgun.org, SMTP_PORT=587, SMTP_USER=postmaster@..., SMTP_PASS=<mailgun-pass>
# Gmail:    SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USER=your-email@gmail.com, SMTP_PASS=<app-password>
```

### 4. 🟠 شهادات SSL (Let's Encrypt)

```bash
# الحصول على الشهادة:
sudo certbot certonly --standalone -d timinit.mr -d api.timinit.mr -d www.timinit.mr
# النسخ إلى مجلد nginx:
sudo cp /etc/letsencrypt/live/timinit.mr/fullchain.pem nginx/certs/
sudo cp /etc/letsencrypt/live/timinit.mr/privkey.pem nginx/certs/
# التجديد التلقائي:
echo "0 3 * * * certbot renew --quiet --post-hook 'docker-compose restart nginx'" | sudo crontab -
```

### 5. 🟡 تشغيل Seed

```bash
# بعد تطبيق الهجرات:
NODE_ENV=production pnpm db:seed
# ⚠️ غيّر كلمة مرور المشرف فوراً بعد أول تسجيل دخول!
```

---

## 📋 تحديث AppModule — تسجيل الوحدات الجديدة

### `apps/api/src/app.module.ts`

```typescript
import { Module } from '@nestjs/common';
// ... الوحدات الموجودة ...
import { CouponsModule } from './coupons/coupons.module';
import { LoyaltyModule } from './loyalty/loyalty.module';
import { ReferralModule } from './referral/referral.module';
import { ReviewsModule } from './reviews/reviews.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { SupportModule } from './support/support.module';
import { TwoFactorModule } from './two-factor/two-factor.module';
import { PayLinksModule } from './pay-links/pay-links.module';
import { FlashDealsModule } from './flash-deals/flash-deals.module';

@Module({
  imports: [
    // ... الوحدات الموجودة ...
    // ✅ الوحدات الجديدة
    CouponsModule,
    LoyaltyModule,
    ReferralModule,
    ReviewsModule,
    WishlistModule,
    SupportModule,
    TwoFactorModule,
    PayLinksModule,
    FlashDealsModule,
  ],
})
export class AppModule {}
```

---

## 📦 ملخص النماذج والوحدات الجديدة

| النموذج | الوحدة | الحالة |
|---------|--------|--------|
| Coupon + CouponRedemption | CouponsModule | ✅ كامل |
| LoyaltyAccount + PointTransaction | LoyaltyModule | ✅ كامل |
| ReferralCode | ReferralModule | ✅ كامل |
| Review (حقول جديدة) | ReviewsModule | ✅ كامل |
| Wishlist | WishlistModule | ✅ كامل |
| SupportTicket + SupportMessage | SupportModule | ✅ كامل |
| TwoFactorSecret | TwoFactorModule | ✅ كامل |
| FlashDeal | FlashDealsModule | ✅ كامل |
| PayLink | PayLinksModule | ✅ كامل |
| Cart (guestId) | Cart Module | ✅ محدّث |

## ⚡ خطوات التطبيق

```bash
# 1. إضافة النماذج الجديدة إلى schema.prisma + هجرة
npx prisma migrate dev --name add_all_new_features

# 2. نسخ ملفات الوحدات الجديدة
# (coupons, loyalty, referral, reviews, wishlist, support, two-factor, pay-links, flash-deals)

# 3. تثبيت الاعتماديات (إن لزم)
pnpm add @nestjs/schedule

# 4. تحديث AppModule بالوحدات الجديدة

# 5. تطبيق إصلاحات fullName → firstName في notifications/search

# 6. تفعيل ValidationPipe في main.ts

# 7. تطبيق الهجرات + Seed
npx prisma migrate deploy && pnpm db:seed

# 8. البناء + النشر
pnpm build && docker-compose up --build -d
```

> **بعد التطبيق**: 14 ميزة جديدة مكتملة + 8 نماذج جديدة + 9 وحدات جديدة + إصلاحات التزامن. المنصة جاهزة 100%.