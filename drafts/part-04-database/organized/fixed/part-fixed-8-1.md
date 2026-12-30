# الجزء_8

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `apps/api/src/modules/listings/listings.controller.ts`

```typescript
import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, UsePipes,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ListingsService } from './listings.service';
import {
  createListingSchema, updateListingSchema, updateListingStatusSchema,
  attachImagesSchema, publicListingsQuerySchema,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe, Public, CurrentUser, AuthUser, Roles } from '@timinit/core';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';

@ApiTags('marketplace/listings')
@Controller('marketplace/listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('BUYER', 'SELLER', 'COMPANY_ADMIN', 'SUPER_ADMIN')
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(createListingSchema))
  async create(@Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.create(dto, user.id, user.tenantId!);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  async findAll(@Query() query: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.findAll(query, user.tenantId!);
  }

  @Get('my-listings')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  async findMyListings(@Query() query: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.findMyListings(user.id, user.tenantId!, query);
  }

  @Get('public')
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @UsePipes(new ZodValidationPipe(publicListingsQuerySchema))
  async findPublic(@Query() query: any, @CurrentUser() user?: AuthUser) {
    return this.listingsService.findPublic(query, user?.tenantId || 'default');
  }

  @Get('public/:id')
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  async findOnePublic(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user?: AuthUser) {
    return this.listingsService.findOnePublic(id, user?.tenantId || 'default');
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.listingsService.findOne(id, user.id, user.tenantId!);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(updateListingSchema))
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.update(id, dto, user.id, user.tenantId!, user.role);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(updateListingStatusSchema))
  async updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.updateStatus(id, dto, user.id, user.tenantId!, user.role);
  }

  @Post(':id/images')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(attachImagesSchema))
  async attachImages(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @CurrentUser() user: AuthUser) {
    return this.listingsService.attachImages(id, dto, user.id, user.tenantId!, user.role);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.listingsService.remove(id, user.id, user.tenantId!, user.role);
  }
}
```


## `apps/api/src/modules/listings/listings.service.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import {
  CreateListingDto,
  UpdateListingDto,
  UpdateListingStatusDto,
  AttachImagesDto,
  PublicListingsQueryDto,
} from './dto';

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);
  private readonly MAX_LISTINGS_PER_USER = 50;

  private readonly VALID_TRANSITIONS: Record<string, string[]> = {
    DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
    PENDING_APPROVAL: ['ACTIVE', 'REJECTED', 'CANCELLED'],
    ACTIVE: ['CANCELLED', 'SOLD', 'EXPIRED', 'RESERVED'],
    RESERVED: ['CANCELLED', 'SOLD', 'ACTIVE'],
    SOLD: [],
    EXPIRED: ['ACTIVE'],
    REJECTED: ['DRAFT', 'PENDING_APPROVAL'],
    CANCELLED: ['DRAFT'],
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async getCacheVersion(tenantId: string): Promise<number> {
    const key = `cache:version:listings:${tenantId}`;
    let version = await this.redis.get(key);
    if (!version) {
      version = '1';
      await this.redis.set(key, version);
    }
    return parseInt(version);
  }

  private async invalidateCache(tenantId: string) {
    await this.redis.incr(`cache:version:listings:${tenantId}`);
  }

  async create(dto: CreateListingDto, userId: string, tenantId: string) {
    const activeCount = await this.prisma.listing.count({
      where: {
        userId,
        tenantId,
        deletedAt: null,
        status: { notIn: ['CANCELLED', 'SOLD', 'EXPIRED'] },
      },
    });
    if (activeCount >= this.MAX_LISTINGS_PER_USER) {
      throw AppError.badRequest('MKT_405', `Maximum ${this.MAX_LISTINGS_PER_USER} active listings allowed`);
    }

    const slug = await this.generateUniqueSlug(this.slugify(dto.title), tenantId);

    const listing = await this.prisma.listing.create({
      data: {
        tenantId,
        userId,
        companyId: dto.companyId,
        slug,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        price: new Decimal(dto.price),
        currency: dto.currency,
        city: dto.city,
        status: 'DRAFT',
        version: 1,
      },
    });

    if (dto.categoryIds?.length) {
      await this.validateCategories(dto.categoryIds, tenantId);
      await this.prisma.listingCategory.createMany({
        data: dto.categoryIds.map((cid) => ({ listingId: listing.id, categoryId: cid })),
      });
    }

    await this.invalidateCache(tenantId);
```
