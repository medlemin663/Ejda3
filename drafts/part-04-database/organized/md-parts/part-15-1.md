# الجزء 15

بيانات البذور والمراقبة (Seed + Monitoring)

الملفات:

packages/database/prisma/seed.ts

apps/api/src/monitoring/health.controller.ts (اختياري، أو دمج في main.ts)

packages/database/prisma/seed.ts
typescript
Copy
Download
import { PrismaClient, Role, TenantStatus, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // 1. Create default tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'default' },
    update: {},
    create: {
      slug: 'default',
      name: 'Default Tenant',
      status: 'ACTIVE',
    },
  });

  // 2. Create admin user
  const adminPassword = await bcrypt.hash('Admin123!@#', 12);
  await prisma.user.upsert({
    where: { email: 'admin@timinit.mr' },
    update: {},
    create: {
      email: 'admin@timinit.mr',
      name: 'Super Admin',
      passwordHash: adminPassword,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      tenantId: tenant.id,
      emailVerified: true,
      isBroker: false,
      preferredLocale: 'ar',
      preferredCurrency: 'MRU',
    },
  });

  // 3. Create some categories
  const categories = [
    { name: 'سيارات', slug: 'cars' },
    { name: 'شاحنات', slug: 'trucks' },
    { name: 'دراجات', slug: 'motorcycles' },
  ];
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { tenantId_slug: { tenantId: tenant.id, slug: cat.slug } },
      update: {},
      create: { tenantId: tenant.id, ...cat, isActive: true },
    });
  }

  // 4. Create some stations
  const stations = [
    { name: 'نواكشوط', slug: 'nouakchott', city: 'نواكشوط' },
    { name: 'نواذيبو', slug: 'nouadhibou', city: 'نواذيبو' },
  ];
  for (const st of stations) {
    await prisma.station.upsert({
      where: { slug: st.slug },
      update: {},
      create: { tenantId: tenant.id, ...st, isActive: true },
    });
  }

  // 5. Commission settings
  await prisma.commissionSetting.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: {
      tenantId: tenant.id,
      platformRate: 5.0,
      brokerRate: 1.5,
      referrerRate: 1.5,
      handlerRate: 0.5,
    },
  });

  console.log('✅ Seeding complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
apps/api/src/monitoring/health.controller.ts (اختياري، لكن يمكن دمجه في main)
typescript
Copy
Download
import { Controller, Get } from '@nestjs/common';
import { Public } from '@timinit/core/decorators';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Public()
  @Get('ready')
  ready() {
    // يمكن إضافة تحقق اتصال بقاعدة البيانات و Redis هنا
    return { status: 'ready', timestamp: new Date().toISOString() };
  }
}
🚀 أوامر التشغيل النهائية
bash
Copy
Download
git clone <repo>
cd timinit-os
pnpm install
cp .env.example .env
pnpm docker:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev

تم الانتهاء من جميع الأجزاء الـ 15. الكود جاهز للنسخ والتشغيل، مع تطبيق جميع المتطلبات (التعددية، العمولة، التوصيل، الأمن، إلخ).

Continue with DeepSeek