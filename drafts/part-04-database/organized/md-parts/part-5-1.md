# الجزء 5

السوق (Listings, Categories, Favorites, Inquiries)

(نظراً لطول الكود، سيتم تقديم الملفات الأساسية فقط مع الإشارة إلى أن الباقي مشابه لهذه النماذج)

apps/api/src/modules/listings/listings.service.ts (مختصر)
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AppError } from '@timinit/core';
import { Decimal } from '@prisma/client/runtime/library';
import { CreateListingDto, UpdateListingDto, UpdateListingStatusDto, AttachImagesDto, PublicListingsQueryDto } from './dto';
@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);
  private readonly MAX_LISTINGS_PER_USER = 50;
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}
  async create(dto: CreateListingDto, userId: string, tenantId: string) {
    const activeCount = await this.prisma.listing.count({ where: { userId, tenantId, deletedAt: null, status: { notIn: ['CANCELLED', 'SOLD', 'EXPIRED'] } } });
    if (activeCount >= this.MAX_LISTINGS_PER_USER) throw AppError.badRequest('MKT_405', `Maximum ${this.MAX_LISTINGS_PER_USER} active listings allowed`);
    const slug = await this.generateUniqueSlug(this.slugify(dto.title), tenantId);
    const listing = await this.prisma.listing.create({
      data: { tenantId, userId, companyId: dto.companyId, slug, title: dto.title, description: dto.description, type: dto.type, price: new Decimal(dto.price), currency: dto.currency, city: dto.city, status: 'DRAFT', version: 1 },
    });
    if (dto.categoryIds?.length) {
      await this.validateCategories(dto.categoryIds, tenantId);
      await this.prisma.listingCategory.createMany({ data: dto.categoryIds.map((cid) => ({ listingId: listing.id, categoryId: cid })) });
    }
    return this.findOne(listing.id, userId, tenantId);
  }
  async findPublic(query: PublicListingsQueryDto, tenantId: string) {
    const cacheKey = `listings:public:${tenantId}:${JSON.stringify(query)}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
    const { page, limit, search, type, minPrice, maxPrice, city, categoryId, sortBy, sortOrder } = query;
    const where = this.buildWhere({ search, type, minPrice, maxPrice, city, categoryId, status: 'ACTIVE' }, tenantId);
    const [data, total] = await Promise.all([
      this.prisma.listing.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { [sortBy]: sortOrder }, include: { images: { where: { isPrimary: true }, take: 1 }, user: { select: { id: true, name: true, avatar: true } }, vehicle: { select: { id: true, brand: true, model: true, year: true } }, categories: { include: { category: { select: { id: true, name: true, slug: true } } } }, _count: { select: { favorites: true } } } }),
      this.prisma.listing.count({ where }),
    ]);
    const result = { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    await this.redis.set(cacheKey, JSON.stringify(result), 300);
    return result;
  }
  async incrementViews(id: string, userId: string) {
    const key = `listing:views:${id}:${userId}`;
    const viewed = await this.redis.get(key);
    if (!viewed) {
      await this.prisma.$transaction(async (tx) => { await tx.listing.update({ where: { id }, data: { views: { increment: 1 } } }); });
      await this.redis.set(key, '1', 3600);
    }
  }
  private async invalidateCache(tenantId: string, listingId: string) {
    await this.redis.del(`listing:public:${tenantId}:${listingId}`);
    const stream = this.redis.getClient().scanStream({ match: `listings:public:${tenantId}:*`, count: 100 });
    for await (const keys of stream) { if (keys.length) await this.redis.getClient().del(...keys); }
  }
  // ... باقي التوابع مشابهة (findAll, findOne, update, remove, attachImages, buildWhere, validateCategories, slugify, generateUniqueSlug)
}

ملاحظة: باقي وحدات السوق (Categories، Favorites، Inquiries) تتبع نفس النمط مع استخدام PrismaService و RedisService و AppError.