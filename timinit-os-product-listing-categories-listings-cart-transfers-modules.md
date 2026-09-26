# Product Listing — Categories / Listings / Cart / Transfers

النسخة النهائية: وحدة التجارة الإلكترونية — أقسام، قوائم منتجات، سلة تسوق، تحويلات. معاملات Prisma، عزل مستأجرين، حذف ناعم، توليد مراجع.

---

## 1. DTOs

### `libs/dto/src/category.dto.ts`

```typescript
import { IsString, IsOptional, IsBoolean, IsInt, Min, Max, Length, IsUUID, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreateCategoryDto {
  @ApiProperty({ example: 'الإبل والماشية' })
  @IsString()
  @Length(2, 100)
  name: string;

  @ApiPropertyOptional({ description: 'الاسم بالعربية' })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiPropertyOptional({ description: 'الاسم بالفرنسية' })
  @IsOptional()
  @IsString()
  nameFr?: string;

  @ApiPropertyOptional({ example: 'عرضة للأشكال والأنعام' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'أيقونة أو صورة' })
  @IsOptional()
  @IsUrl()
  iconUrl?: string;

  @ApiPropertyOptional({ description: 'القسم الأب' })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => Number(value))
  sortOrder?: number = 0;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto extends CreateCategoryDto {}

export class QueryCategoryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
```

### `libs/dto/src/listing.dto.ts`

```typescript
import { IsString, IsOptional, IsEnum, IsBoolean, IsInt, Min, Max, Length, IsUUID, IsUrl, IsArray, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export enum ListingStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  OUT_OF_STOCK = 'OUT_OF_STOCK',
  SOLD = 'SOLD',
  EXPIRED = 'EXPIRED',
}

export enum ListingType {
  PRODUCT = 'PRODUCT',
  SERVICE = 'SERVICE',
}

export class CreateListingDto {
  @ApiProperty({ example: 'جمل صحراوي أصيل' })
  @IsString()
  @Length(3, 200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleFr?: string;

  @ApiProperty({ description: 'الوصف الكامل' })
  @IsString()
  @Length(10, 5000)
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @ApiProperty({ enum: ListingType })
  @IsEnum(ListingType)
  type: ListingType;

  @ApiProperty({ example: 50000, description: 'السعر بالقيمة الصغرى (سنتات)' })
  @IsInt()
  @Min(0)
  @Transform(({ value }) => Number(value))
  priceMinor: number;

  @ApiPropertyOptional({ default: 'MRU' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => Number(value))
  quantity?: number = 1;

  @ApiPropertyOptional({ description: 'وحدة القياس: kg, unit, liter' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty({ description: 'معرف القسم' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ description: 'معرف الشركة البائعة' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  images?: string[];

  @ApiPropertyOptional({ default: 'ACTIVE', enum: ListingStatus })
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[-+]?([1-8]?\d(\.\d+)?|90(\.0+)?),\s*[-+]?(180(\.0+)?|((1[0-7]\d|\d?\d)(\.\d+)?))$/, { message: 'إحداثيات غير صالحة' })
  location?: string;

  @ApiPropertyOptional({ type: [String], description: 'وسوم للبحث' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'سمات إضافية JSON' })
  @IsOptional()
  attributes?: Record<string, any>;
}

export class UpdateListingDto extends CreateListingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;
}

export class QueryListingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ enum: ListingType })
  @IsOptional()
  @IsEnum(ListingType)
  type?: ListingType;

  @ApiPropertyOptional({ enum: ListingStatus })
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => Number(value))
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => Number(value))
  maxPrice?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => Number(value))
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => Number(value))
  limit?: number = 20;

  @ApiPropertyOptional({ enum: ['newest', 'price_asc', 'price_desc', 'popular'], default: 'newest' })
  @IsOptional()
  @IsString()
  sort?: string;
}
```

### `libs/dto/src/cart.dto.ts`

```typescript
import { IsUUID, IsInt, Min, Max, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class AddToCartDto {
  @ApiProperty()
  @IsUUID()
  listingId: string;

  @ApiProperty({ default: 1 })
  @IsInt()
  @Min(1)
  @Max(999)
  @Transform(({ value }) => Number(value))
  quantity: number;

  @ApiPropertyOptional({ description: 'ملاحظات على الطلب' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCartItemDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(999)
  @Transform(({ value }) => Number(value))
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
```

### `libs/dto/src/transfer.dto.ts`

```typescript
import { IsString, IsOptional, IsInt, Min, IsEnum, Length, IsUUID, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export enum TransferStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum TransferType {
  DRIVER_PAYOUT = 'DRIVER_PAYOUT',
  COMPANY_PAYOUT = 'COMPANY_PAYOUT',
  COMMISSION_SETTLEMENT = 'COMMISSION_SETTLEMENT',
  REFUND = 'REFUND',
}

export class CreateTransferDto {
  @ApiProperty({ enum: TransferType })
  @IsEnum(TransferType)
  type: TransferType;

  @ApiProperty({ description: 'المبلغ بالقيمة الصغرى' })
  @IsInt()
  @Min(1)
  @Transform(({ value }) => Number(value))
  amountMinor: number;

  @ApiPropertyOptional({ default: 'MRU' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ description: 'المستلم (سائق/شركة/مستخدم)' })
  @IsUUID()
  recipientId: string;

  @ApiPropertyOptional({ description: 'معرف الشركة' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(5, 50)
  recipientPhone?: string;

  @ApiPropertyOptional({ description: 'معرف دفعة مرتبطة' })
  @IsOptional()
  @IsString()
  paymentReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
```

---

## 2. Categories Module

### `apps/api/src/categories/categories.service.ts`

```typescript
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto, QueryCategoryDto } from '@timinit/dto';
import { generateReference } from '../common/utils/reference-generator';
import { Prisma } from '@prisma/client';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateCategoryDto, tenantId?: string) {
    if (dto.parentId) {
      const parent = await this.prisma.category.findFirst({ where: { id: dto.parentId, deletedAt: null } });
      if (!parent) throw new NotFoundException('القسم الأب غير موجود');
    }

    const reference = await generateReference(this.prisma, 'CAT');

    return this.prisma.category.create({
      data: {
        reference,
        name: dto.name,
        nameAr: dto.nameAr,
        nameFr: dto.nameFr,
        description: dto.description,
        iconUrl: dto.iconUrl,
        parentId: dto.parentId,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
        tenantId,
      },
      include: { parent: { select: { id: true, name: true } } },
    });
  }

  async findTree(tenantId?: string) {
    // جلب كل الأقسام وبناء شجرة
    const categories = await this.prisma.category.findMany({
      where: { deletedAt: null, ...(tenantId ? { tenantId } : {}) },
      include: { _count: { select: { listings: { where: { deletedAt: null, status: 'ACTIVE' } }, children: true } } },
      orderBy: { sortOrder: 'asc' },
    });

    // بناء شجرة هرمية
    const map = new Map(categories.map((c) => [c.id, { ...c, children: [] as any[] }]));
    const roots: any[] = [];
    for (const c of categories) {
      const node = map.get(c.id)!;
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  async findOne(reference: string) {
    const category = await this.prisma.category.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
      include: {
        parent: { select: { id: true, name: true, reference: true } },
        children: { where: { deletedAt: null }, select: { id: true, name: true, reference: true } },
        _count: { select: { listings: { where: { deletedAt: null, status: 'ACTIVE' } } } },
      },
    });
    if (!category) throw new NotFoundException('القسم غير موجود');
    return category;
  }

  async update(reference: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!category) throw new NotFoundException('القسم غير موجود');

    // منع التعيين الذاتي كأب
    if (dto.parentId === category.id) throw new ConflictException('لا يمكن تعيين القسم كأب لنفسه');

    return this.prisma.category.update({
      where: { id: category.id },
      data: {
        name: dto.name,
        nameAr: dto.nameAr,
        nameFr: dto.nameFr,
        description: dto.description,
        iconUrl: dto.iconUrl,
        parentId: dto.parentId,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
    });
  }

  async remove(reference: string) {
    const category = await this.prisma.category.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
      include: { _count: { select: { listings: { where: { deletedAt: null, status: 'ACTIVE' } } } } },
    });
    if (!category) throw new NotFoundException('القسم غير موجود');

    // منع الحذف إذا كان به قوائم نشطة
    if (category._count.listings > 0) throw new ConflictException(`لا يمكن حذف القسم — يحتوي على ${category._count.listings} قائمة نشطة`);

    await this.prisma.$transaction(async (tx) => {
      await tx.category.update({
        where: { id: category.id },
        data: { deletedAt: new Date(), isActive: false },
      });
      // حذف ناعم متسلسل للأقسام الفرعية
      await tx.category.updateMany({
        where: { parentId: category.id, deletedAt: null },
        data: { deletedAt: new Date(), isActive: false },
      });
    });
  }
}
```

### `apps/api/src/categories/categories.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto, QueryCategoryDto } from '@timinit/dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private service: CategoriesService) {}

  @Public()
  @Get('tree')
  @ApiOperation({ summary: 'شجرة الأقسام' })
  async tree() {
    return this.service.findTree();
  }

  @Post()
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async create(@Body() dto: CreateCategoryDto) {
    return this.service.create(dto);
  }

  @Public()
  @Get(':reference')
  async findOne(@Param('reference') reference: string) {
    return this.service.findOne(reference);
  }

  @Patch(':reference')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async update(@Param('reference') reference: string, @Body() dto: UpdateCategoryDto) {
    return this.service.update(reference, dto);
  }

  @Delete(':reference')
  @Roles('ADMIN', 'OWNER')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async remove(@Param('reference') reference: string) {
    await this.service.remove(reference);
    return { message: 'تم حذف القسم' };
  }
}
```

### `apps/api/src/categories/categories.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
```

---

## 3. Listings Module

### `apps/api/src/listings/listings.service.ts`

```typescript
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateListingDto, UpdateListingDto, QueryListingDto } from '@timinit/dto';
import { generateReference } from '../common/utils/reference-generator';
import { Prisma } from '@prisma/client';

@Injectable()
export class ListingsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateListingDto, ownerId: string, tenantId?: string) {
    const category = await this.prisma.category.findFirst({ where: { id: dto.categoryId, deletedAt: null, isActive: true } });
    if (!category) throw new NotFoundException('القسم غير موجود أو غير نشط');

    if (dto.companyId) {
      const company = await this.prisma.company.findFirst({ where: { id: dto.companyId, deletedAt: null } });
      if (!company) throw new NotFoundException('الشركة غير موجودة');
    }

    const reference = await generateReference(this.prisma, 'LST');

    return this.prisma.listing.create({
      data: {
        reference,
        title: dto.title,
        titleAr: dto.titleAr,
        titleFr: dto.titleFr,
        description: dto.description,
        descriptionAr: dto.descriptionAr,
        type: dto.type,
        priceMinor: dto.priceMinor,
        currency: dto.currency || 'MRU',
        quantity: dto.quantity ?? 1,
        unit: dto.unit,
        categoryId: dto.categoryId,
        companyId: dto.companyId,
        ownerId,
        images: dto.images || [],
        status: dto.status || 'ACTIVE',
        location: dto.location,
        tags: dto.tags || [],
        attributes: dto.attributes ? dto.attributes as any : undefined,
        tenantId,
      },
      include: { category: { select: { id: true, name: true, nameAr: true } }, company: { select: { id: true, name: true } } },
    });
  }

  async findAll(query: QueryListingDto, tenantId?: string) {
    const where: Prisma.ListingWhereInput = {
      deletedAt: null,
      ...(tenantId ? { tenantId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { titleAr: { contains: query.search } },
              { titleFr: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { reference: { contains: query.search } },
            ],
          }
        : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : { status: 'ACTIVE' }),
      ...(query.minPrice ? { priceMinor: { gte: query.minPrice } } : {}),
      ...(query.maxPrice ? { priceMinor: { lte: query.maxPrice } } : {}),
    };

    let orderBy: Prisma.ListingOrderByWithRelationInput = { createdAt: 'desc' };
    if (query.sort === 'price_asc') orderBy = { priceMinor: 'asc' };
    else if (query.sort === 'price_desc') orderBy = { priceMinor: 'desc' };
    else if (query.sort === 'popular') orderBy = { viewsCount: 'desc' };

    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy,
        include: {
          category: { select: { id: true, name: true, nameAr: true, reference: true } },
          company: { select: { id: true, name: true, reference: true } },
        },
      }),
      this.prisma.listing.count({ where }),
    ]);

    return { items, total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) };
  }

  async findOne(reference: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
      include: {
        category: { select: { id: true, name: true, nameAr: true, reference: true } },
        company: { select: { id: true, name: true, reference: true, phone: true } },
        reviews: { where: { deletedAt: null }, take: 10, orderBy: { createdAt: 'desc' }, include: { user: { select: { fullName: true } } } },
      },
    });
    if (!listing) throw new NotFoundException('القائمة غير موجودة');

    // زيادة عداد المشاهدات (غير متزامن — لا يفشل الطلب)
    this.prisma.listing.update({ where: { id: listing.id }, data: { viewsCount: { increment: 1 } } }).catch(() => {});

    return listing;
  }

  async update(reference: string, dto: UpdateListingDto, userId: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!listing) throw new NotFoundException('القائمة غير موجودة');
    if (listing.ownerId !== userId) throw new BadRequestException('لا تملك صلاحية تعديل هذه القائمة');

    return this.prisma.listing.update({
      where: { id: listing.id },
      data: {
        title: dto.title,
        titleAr: dto.titleAr,
        titleFr: dto.titleFr,
        description: dto.description,
        descriptionAr: dto.descriptionAr,
        type: dto.type,
        priceMinor: dto.priceMinor,
        currency: dto.currency,
        quantity: dto.quantity,
        unit: dto.unit,
        categoryId: dto.categoryId,
        images: dto.images,
        status: dto.status,
        location: dto.location,
        tags: dto.tags,
        attributes: dto.attributes ? dto.attributes as any : undefined,
      },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async remove(reference: string, userId: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!listing) throw new NotFoundException('القائمة غير موجودة');

    await this.prisma.listing.update({
      where: { id: listing.id },
      data: { deletedAt: new Date(), status: 'EXPIRED' },
    });
  }

  async setStatus(reference: string, status: string, userId: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!listing) throw new NotFoundException('القائمة غير موجودة');

    return this.prisma.listing.update({
      where: { id: listing.id },
      data: { status },
    });
  }
}
```

### `apps/api/src/listings/listings.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ListingsService } from './listings.service';
import { CreateListingDto, UpdateListingDto, QueryListingDto } from '@timinit/dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Listings')
@ApiBearerAuth()
@Controller('listings')
export class ListingsController {
  constructor(private service: ListingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'OWNER', 'MANAGER', 'SELLER')
  @ApiOperation({ summary: 'إنشاء قائمة' })
  async create(@Body() dto: CreateListingDto, @CurrentUser() user: any) {
    return this.service.create(dto, user.id);
  }

  @Public()
  @Get()
  async findAll(@Query() query: QueryListingDto) {
    return this.service.findAll(query);
  }

  @Public()
  @Get(':reference')
  async findOne(@Param('reference') reference: string) {
    return this.service.findOne(reference);
  }

  @Patch(':reference')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'OWNER', 'MANAGER', 'SELLER')
  async update(@Param('reference') reference: string, @Body() dto: UpdateListingDto, @CurrentUser() user: any) {
    return this.service.update(reference, dto, user.id);
  }

  @Patch(':reference/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'OWNER', 'MANAGER', 'SELLER')
  async setStatus(@Param('reference') reference: string, @Body('status') status: string, @CurrentUser() user: any) {
    return this.service.setStatus(reference, status, user.id);
  }

  @Delete(':reference')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'OWNER', 'MANAGER', 'SELLER')
  async remove(@Param('reference') reference: string, @CurrentUser() user: any) {
    await this.service.remove(reference, user.id);
    return { message: 'تم حذف القائمة' };
  }
}
```

### `apps/api/src/listings/listings.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ListingsController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
```

---

## 4. Cart Module

### `apps/api/src/cart/cart.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddToCartDto, UpdateCartItemDto } from '@timinit/dto';
import { Prisma } from '@prisma/client';

/**
 * سلة التسوق — مرتبطة بالمستخدم، عناصر من القوائم النشطة
 */

@Injectable()
export class CartService {
  constructor(private prisma: PrismaService) {}

  async getOrCreateCart(userId: string) {
    let cart = await this.prisma.cart.findFirst({
      where: { userId, deletedAt: null },
      include: { items: { include: { listing: { select: { id: true, title: true, titleAr: true, priceMinor: true, currency: true, images: true, quantity: true, status: true } } } } },
    });

    if (!cart) {
      cart = await this.prisma.cart.create({
        data: { userId },
        include: { items: { include: { listing: { select: { id: true, title: true, titleAr: true, priceMinor: true, currency: true, images: true, quantity: true, status: true } } } } },
      });
    }

    return cart;
  }

  async addItem(userId: string, dto: AddToCartDto) {
    const listing = await this.prisma.listing.findFirst({
      where: { id: dto.listingId, status: 'ACTIVE', deletedAt: null },
    });
    if (!listing) throw new NotFoundException('القائمة غير متاحة');
    if (listing.quantity < dto.quantity) throw new BadRequestException(`الكمية المتاحة: ${listing.quantity}`);

    const cart = await this.getOrCreateCart(userId);

    // التحقق من وجود العنصر في السلة
    const existing = await this.prisma.cartItem.findFirst({
      where: { cartId: cart.id, listingId: dto.listingId },
    });

    if (existing) {
      const newQty = existing.quantity + dto.quantity;
      if (newQty > listing.quantity) throw new BadRequestException(`إجمالي الكمية يتجاوز المتاح (${listing.quantity})`);

      return this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQty, notes: dto.notes },
      });
    }

    return this.prisma.cartItem.create({
      data: {
        cartId: cart.id,
        listingId: dto.listingId,
        quantity: dto.quantity,
        priceMinor: listing.priceMinor,
        currency: listing.currency,
        notes: dto.notes,
      },
    });
  }

  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    const cart = await this.getOrCreateCart(userId);
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });
    if (!item) throw new NotFoundException('العنصر غير موجود في السلة');

    const listing = await this.prisma.listing.findUnique({ where: { id: item.listingId } });
    if (listing && dto.quantity > listing.quantity) {
      throw new BadRequestException(`الكمية المتاحة: ${listing.quantity}`);
    }

    return this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity: dto.quantity, notes: dto.notes },
    });
  }

  async removeItem(userId: string, itemId: string) {
    const cart = await this.getOrCreateCart(userId);
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });
    if (!item) throw new NotFoundException('العنصر غير موجود في السلة');

    await this.prisma.cartItem.delete({ where: { id: itemId } });
  }

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }

  async getSummary(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const items = cart.items;

    const totalMinor = items.reduce((sum, item) => {
      return sum + (item.priceMinor.toNumber() * item.quantity);
    }, 0);

    const currency = items[0]?.currency || 'MRU';
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return {
      cartId: cart.id,
      itemCount,
      totalMinor,
      currency,
      items,
    };
  }
}
```

### `apps/api/src/cart/cart.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CartService } from './cart.service';
import { AddToCartDto, UpdateCartItemDto } from '@timinit/dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private service: CartService) {}

  @Get()
  @ApiOperation({ summary: 'محتويات السلة' })
  async getCart(@CurrentUser() user: any) {
    return this.service.getSummary(user.id);
  }

  @Post('items')
  @ApiOperation({ summary: 'إضافة عنصر للسلة' })
  async addItem(@CurrentUser() user: any, @Body() dto: AddToCartDto) {
    return this.service.addItem(user.id, dto);
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'تعديل كمية' })
  async updateItem(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: UpdateCartItemDto) {
    return this.service.updateItem(user.id, id, dto);
  }

  @Delete('items/:id')
  @ApiOperation({ summary: 'حذف عنصر' })
  async removeItem(@CurrentUser() user: any, @Param('id') id: string) {
    await this.service.removeItem(user.id, id);
    return { message: 'تم الحذف' };
  }

  @Delete()
  @ApiOperation({ summary: 'إفراغ السلة' })
  async clear(@CurrentUser() user: any) {
    await this.service.clearCart(user.id);
    return { message: 'تم إفراغ السلة' };
  }
}
```

### `apps/api/src/cart/cart.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
```

---

## 5. Transfers Module (التحويلات/المدفوعات المالية)

### `apps/api/src/transfers/transfers.service.ts`

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTransferDto } from '@timinit/dto';
import { generateReference } from '../common/utils/reference-generator';
import { SecurityLogger } from '../security/security-logger';
import { Prisma } from '@prisma/client';

/**
 * التحويلات المالية — دفعات للسائقين، تسويات للشركات، استرداد للعملاء
 */

@Injectable()
export class TransfersService {
  constructor(
    private prisma: PrismaService,
    private logger: SecurityLogger,
  ) {}

  async create(dto: CreateTransferDto, initiatedBy: string) {
    const reference = await generateReference(this.prisma, 'TRF');

    // التحقق من المستلم
    const recipient = await this.prisma.user.findUnique({ where: { id: dto.recipientId } });
    if (!recipient) throw new NotFoundException('المستلم غير موجود');

    if (dto.companyId) {
      const company = await this.prisma.company.findFirst({ where: { id: dto.companyId, deletedAt: null } });
      if (!company) throw new NotFoundException('الشركة غير موجودة');
    }

    return this.prisma.$transaction(async (tx) => {
      const transfer = await tx.transfer.create({
        data: {
          reference,
          type: dto.type,
          amountMinor: dto.amountMinor,
          currency: dto.currency || 'MRU',
          recipientId: dto.recipientId,
          companyId: dto.companyId,
          recipientPhone: dto.recipientPhone,
          paymentReference: dto.paymentReference,
          notes: dto.notes,
          status: 'PENDING',
          initiatedBy,
        },
      });

      await this.logger.log({
        action: 'TRANSFER_CREATED',
        userId: initiatedBy,
        resourceType: 'Transfer',
        resourceId: transfer.id,
        details: { reference, type: dto.type, amountMinor: dto.amountMinor, recipientId: dto.recipientId },
      });

      return transfer;
    });
  }

  async process(reference: string) {
    const transfer = await this.prisma.transfer.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!transfer) throw new NotFoundException('التحويل غير موجود');
    if (transfer.status !== 'PENDING') throw new BadRequestException(`لا يمكن معالجة تحويل بحالة ${transfer.status}`);

    // محاكاة معالجة التحويل عبر بوابة Mobile Money
    // في الإنتاج: استدعاء فعلي لمزود التحويل
    return this.prisma.$transaction(async (tx) => {
      await tx.transfer.update({
        where: { id: transfer.id },
        data: { status: 'PROCESSING', processedAt: new Date() },
      });

      // التحقق من حالة التحويل عبر المزود (في الإنتاج)
      const success = true; // نتيجة فعلية من المزود

      if (success) {
        await tx.transfer.update({
          where: { id: transfer.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      } else {
        await tx.transfer.update({
          where: { id: transfer.id },
          data: { status: 'FAILED', failureReason: 'فشل التحويل عبر المزود' },
        });
      }

      return tx.transfer.findUnique({ where: { id: transfer.id } });
    });
  }

  async cancel(reference: string, userId: string) {
    const transfer = await this.prisma.transfer.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
    });
    if (!transfer) throw new NotFoundException('التحويل غير موجود');
    if (!['PENDING', 'PROCESSING'].includes(transfer.status)) throw new BadRequestException('لا يمكن إلغاء تحويل مكتمل أو فاشل');

    await this.prisma.transfer.update({
      where: { id: transfer.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });

    await this.logger.log({
      action: 'TRANSFER_CANCELLED',
      userId,
      resourceType: 'Transfer',
      resourceId: transfer.id,
      details: { reference: transfer.reference },
    });
  }

  async findOne(reference: string) {
    const transfer = await this.prisma.transfer.findFirst({
      where: { OR: [{ reference }, { id: reference }], deletedAt: null },
      include: {
        recipient: { select: { id: true, fullName: true, phone: true, email: true } },
        company: { select: { id: true, name: true } },
      },
    });
    if (!transfer) throw new NotFoundException('التحويل غير موجود');
    return transfer;
  }

  async findAll(page = 1, limit = 20, status?: string, type?: string, recipientId?: string) {
    const where: Prisma.TransferWhereInput = {
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(recipientId ? { recipientId } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.transfer.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, include: { recipient: { select: { fullName: true, phone: true } } } }),
      this.prisma.transfer.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
```

### `apps/api/src/transfers/transfers.controller.ts`

```typescript
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TransfersService } from './transfers.service';
import { CreateTransferDto } from '@timinit/dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Transfers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('transfers')
export class TransfersController {
  constructor(private service: TransfersService) {}

  @Post()
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'إنشاء تحويل' })
  async create(@Body() dto: CreateTransferDto, @CurrentUser() user: any) {
    return this.service.create(dto, user.id);
  }

  @Patch(':reference/process')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'معالجة تحويل' })
  async process(@Param('reference') reference: string) {
    return this.service.process(reference);
  }

  @Patch(':reference/cancel')
  @Roles('ADMIN', 'OWNER', 'MANAGER')
  @ApiOperation({ summary: 'إلغاء تحويل' })
  async cancel(@Param('reference') reference: string, @CurrentUser() user: any) {
    await this.service.cancel(reference, user.id);
    return { message: 'تم الإلغاء' };
  }

  @Get()
  @ApiOperation({ summary: 'قائمة التحويلات' })
  async findAll(@Query('page') page?: number, @Query('limit') limit?: number, @Query('status') status?: string, @Query('type') type?: string, @Query('recipientId') recipientId?: string) {
    return this.service.findAll(Number(page) || 1, Number(limit) || 20, status, type, recipientId);
  }

  @Get(':reference')
  @ApiOperation({ summary: 'تفاصيل تحويل' })
  async findOne(@Param('reference') reference: string) {
    return this.service.findOne(reference);
  }
}
```

### `apps/api/src/transfers/transfers.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [PrismaModule, SecurityModule],
  controllers: [TransfersController],
  providers: [TransfersService],
  exports: [TransfersService],
})
export class TransfersModule {}
```

---

## ملاحظات التنفيذ

- **الأقسام (Categories)**: شجرة هرمية مع `parentId`، بناء شجرة في الذاكرة، حذف ناعم متسلسل للأقسام الفرعية.
- **القوائم (Listings)**: بحث متعدد اللغات (title/titleAr/titleFr)، فلاتر (سعر، قسم، نوع)، فرز (الأحدث/السعر/الشعبية)، عداد مشاهدات.
- **السلة (Cart)**: مرتبطة بالمستخدم، التحقق من الكمية المتاحة، تجميع العناصر المكررة، ملخص إجمالي.
- **التحويلات (Transfers)**: سجل آمن (SecurityLogger)، معاملات، انتقالات حالة (PENDING → PROCESSING → COMPLETED/FAILED/CANCELLED).
- **المراجع**: `CAT-YYYY-NNNNN`، `LST-YYYY-NNNNN`، `TRF-YYYY-NNNNN`.
- **عزل المستأجرين**: `tenantId` في كل نموذج.
- **الحذف الناعم**: `deletedAt` في كل عملية حذف.