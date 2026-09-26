# 🏗️ مخطط طبقة خدمات المنصة — Timinit OS

هذا الملف يُحوّل Timinit من «مجموعة موديولات منفصلة» إلى **نظام تشغيل منظّم بنطاقات**. يجلس فوق لوحات الإصلاح الثلاث السابقة:

- `fix-all-schema-sync` — المخطط الموحد (المصدر الوحد للحقيقة)
- `fix-critical-gaps` — الإصلاحات الحرجة الـ22
- `fix-remaining-features` — الميزات الناقصة الـ14

> **الفلسفة الأساسية:** النطاقات الكبرى (Domain) تحتوي خدمات صغيرة (Services) داخلها — وليس 100 مايكروسيرفس منفصل. الخدمات المشتركة الخفيفة تُبنى مرة واحدة في `Shared/Core` ثم يُعاد استخدامها من كل قطاع (نقل، سوق، خدمات، زراعة، شحن).

---

## 📑 جدول المحتويات

| القسم | المحتوى |
|-------|---------|
| 1 | معمارية النطاقات الـ14 (Domain Architecture) |
| 2 | الخدمات المشتركة الأساسية (Shared/Core — 20 خدمة عالية القيمة) |
| 3 | محرك العمليات الموحد (Unified Operation Engine) |
| 4 | نطاق الهوية والأمان (Identity & Security) |
| 5 | نطاق المستخدمين والشركات (Users & Tenants) |
| 6 | نطاق البيانات الأساسية (Core Data Services) |
| 7 | النطاق المالي (Finance — بالأعداد الصحيحة amountMinor) |
| 8 | نطاق الإشعارات (Communication) |
| 9 | نطاق الملفات والمستندات (Files & Documents) |
| 10 | نطاق السجلات والتدقيق (Audit & Activity) |
| 11 | نطاق التشغيل الداخلي (Operations & Platform Health) |
| 12 | نطاق التكامل (Integration — Webhooks/Event Bus/Outbox) |
| 13 | نطاق البحث (Search & Discovery) |
| 14 | نطاق اللغة والتوطين (i18n — عربي/فرنسي/إنجليزي/حسانية) |
| 15 | نطاق الوقت والجدولة (Scheduling) |
| 16 | نطاق التحليلات (Analytics & Reports) |
| 17 | نطاق مكافحة سوء الاستخدام (Abuse Prevention) |
| 18 | نطاق الدعم (Support) |
| 19 | نطاق المزامنة وOffline (Flutter Sync) |
| 20 | نطاق الأجهزة (Device Management) |
| 21 | نطاق الروابط والمشاركة (Links & QR) |
| 22 | نطاق المستندات التشغيلية (PDF/Print/Receipts) |
| 23 | نطاق المحتوى (Categories/Tags/Attributes) |
| 24 | نطاق الثقة (Trust & Reputation) |
| 25 | نطاق الإدارة المركزية (Admin) |
| 26 | السوق (Marketplace) — ميزات ومراحل |
| 27 | سوق الخدمات (Service Marketplace) |
| 28 | تشغيل النقل (Transport Operations) — ميزات ومراحل |
| 29 | اعتبارات موريتانيا المحلية |
| 30 | خارطة الطريق المرحلية (MVP → Phase 2 → Phase 3) |
| 31 | التغطية: ماذا تغطيه اللوحات السابقة vs الجديد هنا |

---

## 1. 🏗️ معمارية النطاقات الـ14

```mermaid
flowchart TD
  GW["API Gateway / Request ID / Rate Limit"]:::gateway

  subgraph CORE["طبقة الخدمات المشتركة Shared/Core"]
    IDN["Identity & Security"]
    TEN["Tenant & Organization"]
    CDT["Core Data Services"]
    OPS["Operations & Health"]
    FIN["Finance"]
    COM["Communication"]
    SRC["Search"]
    ANL["Analytics"]
    FIL["Files & Documents"]
    AUD["Audit & Activity"]
    INT["Integration"]
    SYC["Sync & Offline"]
    ADM["Administration"]
    I18["i18n & Localization"]
  end

  subgraph DOMAINS["طبقة قطاعات الأعمال"]
    MKT["Marketplace"]
    SVC["Service Marketplace"]
    TRP["Transport Operations"]
    AGR["Agriculture"]
    FRT["Freight & Logistics"]
  end

  GW --> CORE
  CORE --> DOMAINS
  IDN --> MKT & SVC & TRP & AGR & FRT
  FIN --> MKT & SVC & TRP
  COM --> MKT & SVC & TRP
  AUD --> MKT & SVC & TRP
  SRC --> MKT & SVC & TRP

  classDef gateway fill:#1e3a5f,color:#fff,stroke:#3b82f6
```

### المبدأ التنظيمي

```mermaid
flowchart LR
  subgraph WRONG["❌ خطأ: 100 مايكروسيرفس منفصل"]
    N1["notification-microservice"]
    N2["template-microservice"]
    N3["preference-microservice"]
    N4["delivery-microservice"]
    N5["retry-microservice"]
  end
  subgraph RIGHT["✅ صواب: نطاق واحد بخدمات داخلية"]
    NDM["Notifications Domain"]
    NDM --> NS["NotificationService"]
    NDM --> TS["TemplateService"]
    NDM --> PS["PreferenceService"]
    NDM --> DS["DeliveryService"]
    NDM --> RS["RetryService"]
  end
```

كل نطاق = وحدة NestJS واحدة (`*.module.ts`) تُسجّل في `AppModule`، تحوي عدة `*.service.ts` داخلية. التواصل بين النطاقات عبر **Event Bus محلي** (أو Outbox للديليفري المؤكد)، وليس HTTP داخلي.

---

## 2. ⭐ الخدمات المشتركة الأساسية (Shared/Core — 20 خدمة)

هذه الخدمات ليست «المنتج» — بل البنية التي تجعل كل قطاع أسرع، أكثر أمانًا، وأسهل في التطوير. تُبنى مرة واحدة في `apps/api/src/shared/` ويُحقَن إليها كل قطاع.

| # | الخدمة | المسار | القيمة | لماذا تُبنى مرة واحدة |
|---|--------|--------|--------|----------------------|
| 1 | GlobalSearch | `shared/search` | ⭐⭐⭐⭐⭐ | كل قطاع يحتاج بحثًا موحدًا عبر المستخدم/الحجز/الرحلة/الإعلان |
| 2 | NotificationService | `shared/notifications` | ⭐⭐⭐⭐⭐ | قناة واحدة للإشعارات داخل التطبيق/إيميل/SMS/Push |
| 3 | AuditLog | `shared/audit` | ⭐⭐⭐⭐⭐ | من أنشأ/عدّل/حذف؟ متى؟ ماذا تغير؟ — مطلوب في كل النطاقات |
| 4 | ActivityTimeline | `shared/audit/timeline` | ⭐⭐⭐⭐⭐ | عرض مفهوم للحدث بدل سجل تقني فقط (حل النزاعات) |
| 5 | FileAttachment | `shared/files` | ⭐⭐⭐⭐ | رفع/تنزيل/حذف + فحص الانتهاء — مستخدم في كل نطاق |
| 6 | DocumentExpiry | `shared/files/expiry` | ⭐⭐⭐⭐ | تنبيه قبل انتهاء أي وثيقة (تأمين/فحص/رخصة) |
| 7 | FeatureFlags | `shared/operations/flags` | ⭐⭐⭐⭐ | تمكين/تعطيل الميزات تدريجيًا (booking/qr/offline/marketplace) |
| 8 | Idempotency | `shared/operations/idempotency` | ⭐⭐⭐⭐ | منع المعاملات المكررة (دفع/حجز) عند إعادة المحاولة |
| 9 | RateLimiting | `shared/operations/rate-limit` | ⭐⭐⭐⭐ | حماية نقاط المصادقة + نقاط الكتابة |
| 10 | RequestId / CorrelationId | `shared/operations/request-id` | ⭐⭐⭐⭐ | تتبع الطلبات عبر النطاقات + عرضه للمستخدم عند الخطأ |
| 11 | Validation | `shared/data/validation` | ⭐⭐⭐ | DTOs + ValidateNested موحد |
| 12 | Pagination | `shared/data/pagination` | ⭐⭐⭐ | شكل موحد (cursor/offset) لكل قائمة |
| 13 | Filtering / Sorting | `shared/data/filter` | ⭐⭐⭐ | قواعد فلترة/ترتيب قابلة لإعادة الاستخدام |
| 14 | Export / Import | `shared/data/export` | ⭐⭐⭐⭐ | CSV/PDF للعملاء/الرحلات/الإيرادات |
| 15 | QRService | `shared/links/qr` | ⭐⭐⭐⭐⭐ | QR للحجز/التذكرة/الإعلان + التحقق السريع |
| 16 | ShareLink | `shared/links/share` | ⭐⭐⭐⭐ | روابط عامة/آمنة/منتهية الصلاحية + Deep Links |
| 17 | SavedSearch | `shared/search/saved` | ⭐⭐⭐ | تنبيه عند ظهور نتيجة مطابقة |
| 18 | Favorites | `shared/favorites` | ⭐⭐⭐⭐ | مفضلة موحدة (إعلان/خدمة/مقدم خدمة) |
| 19 | Health / Readiness | `shared/operations/health` | ⭐⭐⭐⭐ | فحص DB/Redis/Outbox/Storage |
| 20 | Monitoring | `shared/operations/metrics` | ⭐⭐⭐ | latency/last error/uptime لكل نطاق |

> ملاحظة: بعض هذه الخدمات موجودة بالفعل في اللوحات السابقة (انظر القسم 31). ما هو جديد هنا هو **تنظيمها كطبقة مشتركة مركزية** بدل إعادة كتابتها في كل موديول.

---

## 3. 🔄 محرك العمليات الموحد (Unified Operation Engine)

أقوى فكرة استراتيجية في الرؤية: بدل بناء نظام منفصل لكل قطاع، نبني **حلقة عمليات واحدة** تُعاد استخدامها.

```mermaid
journey
  title حلقة العملية الموحدة — Timinit OS
  section الطلب
    طلب/بحث: 5: العميل
    عرض/اقتراح: 4: مقدم الخدمة
    قبول/اختيار: 5: العميل
  section التنفيذ
    تنفيذ/حجز: 5: مقدم الخدمة
    إثبات/تذكرة: 4: النظام
  section الإغلاق
    دفع: 5: العميل
    تقييم: 4: العميل
    تقرير: 4: النظام
```

### القطاعات التي تعيد استخدام الحلقة

| القطاع | الطلب | العرض | التنفيذ | الإثبات | الدفع | التقييم |
|--------|-------|-------|---------|---------|--------|---------|
| النقل | طلب رحلة | عرض رحلة | حجز مقعد | تذكرة + QR | دفع | تقييم |
| الخدمات | طلب خدمة | عرض سعر | تنفيذ الخدمة | إيصال | دفع | تقييم |
| السوق | طلب منتج | عرض | تسليم | إثبات التسليم | دفع | تقييم |
| B2B/RFQ | طلب توريد | عروض متعددة | قبول عرض | وثيقة | دفع | تقييم |

### نموذج Prisma المركزي للحلقة

```prisma
// عملية موحدة تربط كل القطاعات
model Operation {
  id            String         @id @default(uuid())
  tenantId      String
  type          OperationType  // LISTING, BOOKING, SERVICE_REQUEST, RFQ, ORDER
  refCode       String         // TM-10452 — فريد لكل tenant
  status        OperationStatus
  customerId    String
  providerId    String?
  listingId     String?
  amountMinor   BigInt         // بالأعداد الصحيحة دائمًا
  currency      String         @default("MRU")
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
  events        OperationEvent[]

  @@unique([tenantId, refCode])
  @@index([tenantId, status, type])
}

model OperationEvent {
  id          String         @id @default(uuid())
  operationId String
  stage       OperationStage   // REQUEST, OFFER, ACCEPT, EXECUTE, PROOF, PAY, REVIEW, REPORT
  actorId     String
  payload     Json
  createdAt   DateTime        @default(now())
  operation   Operation       @relation(fields: [operationId], references: [id])
}

enum OperationType { LISTING BOOKING SERVICE_REQUEST RFQ ORDER }
enum OperationStatus { DRAFT PENDING OFFERED ACCEPTED EXECUTING COMPLETED CANCELLED REFUNDED }
enum OperationStage { REQUEST OFFER ACCEPT EXECUTE PROOF PAY REVIEW REPORT }
```

> الفائدة: التقارير والـAudit والـTimeline تعمل عبر كل القطاعات بنفس المنطق لأنها كلها `OperationEvent`.

---

## 4. 🔐 نطاق الهوية والأمان (Identity & Security)

```mermaid
flowchart TD
  AUTH["Identity Domain"]
  AUTH --> A1["AuthenticationService"]
  AUTH --> A2["SessionService"]
  AUTH --> A3["RefreshTokenService"]
  AUTH --> A4["PasswordService (bcryptjs)"]
  AUTH --> A5["OtpService"]
  AUTH --> A6["EmailVerificationService"]
  AUTH --> A7["PhoneVerificationService"]
  AUTH --> A8["MfaService / TOTP (موجود في fix-remaining)"]
  AUTH --> A9["AuthorizationService"]
  AUTH --> A10["RoleService"]
  AUTH --> A11["PermissionService"]
  AUTH --> A12["TenantIsolationService"]
  AUTH --> A13["SecurityEventService"]
  AUTH --> A14["LoginAttemptService"]
  AUTH --> A15["DeviceSessionService"]
```

### نماذج Prisma المطلوبة (مكملة للمخطط الموحد)

```prisma
model LoginAttempt {
  id          String   @id @default(uuid())
  tenantId    String?
  email       String
  ip          String
  userAgent   String?
  success     Boolean
  failureReason String?
  createdAt   DateTime @default(now())
  @@index([email, createdAt])
  @@index([ip, createdAt])
}

model DeviceSession {
  id          String   @id @default(uuid())
  userId      String
  deviceFingerprint String
  platform    String   // web, flutter, android, ios
  pushToken   String?
  lastActiveAt DateTime
  revokedAt   DateTime?
  createdAt   DateTime @default(now())
  @@index([userId, revokedAt])
}

model SecurityEvent {
  id          String   @id @default(uuid())
  userId      String?
  tenantId    String?
  type        String   // LOGIN_NEW_DEVICE, PASSWORD_CHANGED, MFA_ENABLED, SUSPICIOUS
  ip          String?
  metadata    Json?
  createdAt   DateTime @default(now())
  @@index([userId, createdAt])
}
```

### التغطية من اللوحات السابقة
- AuthService مُصحح في `fix-all-schema-sync` (قسم 3)
- RefreshToken مع familyId/tokenPrefix في `fix-critical-gaps` (قسم 4) + المخطط الموحد
- MFA/TwoFactor TOTP مُنفذ بالكامل في `fix-remaining-features` (قسم 8)
- TenantIsolation (tenantId إجباري) في `fix-critical-gaps` (قسم 7)

### الجديد هنا
- `LoginAttemptService` + `DeviceSessionService` + `SecurityEventService` (النماذج أعلاه)
- `PermissionService` مع `PermissionPresets` (Owner/Manager/Dispatcher/Cashier/Driver/Accountant/Support)
- `TemporaryAccess` (صلاحية محدودة المدة — تنتهي تلقائيًا)

---

## 5. 👤 نطاق المستخدمين والشركات (Users & Tenants)

```mermaid
flowchart LR
  UDM["Users Domain"] --> UP["UserProfileService"]
  UDM --> PREF["PreferencesService (lang/currency/tz)"]
  UDM --> ACT["UserActivityService"]
  UDM --> BLK["UserBlockingService"]
  UDM --> DEA["DeactivationService (حذف + تصدير البيانات)"]
  CDM["Company Domain"] --> CP["CompanyProfileService"]
  CDM --> BR["BranchesService"]
  CDM --> DEPT["DepartmentsService"]
  CDM --> STF["StaffManagementService"]
  CDM --> INV["StaffInvitationsService"]
  CDM --> VER["CompanyVerificationService"]
  CDM --> DOC["CompanyDocumentsService (ربط بـFileAttachment + Expiry)"]
  CDM --> HR["WorkingHoursService"]
```

### نماذج مكملة

```prisma
model UserPreferences {
  id           String  @id @default(uuid())
  userId       String @unique
  language     String  @default("ar")
  currency     String  @default("MRU")
  timezone     String  @default("Africa/Nouakchott")
  darkMode     Boolean @default(false)
  fontSize     String  @default("medium") // small, medium, large
  updatedAt    DateTime @updatedAt
}

model StaffInvitation {
  id          String   @id @default(uuid())
  companyId   String
  email       String
  rolePreset  String   // Owner, Manager, Dispatcher...
  token       String   @unique
  expiresAt   DateTime
  acceptedAt  DateTime?
  createdAt   DateTime @default(now())
}

model Branch {
  id        String  @id @default(uuid())
  companyId String
  name      String
  address   String?
  wilaya    String?
  phone     String?
  isActive  Boolean @default(true)
}

model WorkingHours {
  id        String  @id @default(uuid())
  companyId String
  branchId  String?
  dayOfWeek Int     // 0-6
  openTime  String? // "08:00"
  closeTime String? // "18:00"
  isClosed  Boolean @default(false)
  @@unique([companyId, branchId, dayOfWeek])
}
```

---

## 6. 🧾 نطاق البيانات الأساسية (Core Data Services)

```mermaid
flowchart TD
  CDS["Core Data"]
  CDS --> V["ValidationService"]
  CDS --> N["NormalizationService"]
  CDS --> S["SerializationService"]
  CDS --> P["PaginationService"]
  CDS --> F["FilteringService"]
  CDS --> SO["SortingService"]
  CDS --> UID["UniqueIdService (refCode: TM-10452)"]
  CDS --> SL["SlugService"]
  CDS --> DI["DataIntegrityService"]
```

### UniqueIdService — مرجع رقمي لكل عملية

```typescript
// shared/data/unique-id.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UniqueIdService {
  constructor(private readonly prisma: PrismaService) {}

  /** يولّد refCode فريد لكل tenant: TM-10452 */
  async nextCode(tenantId: string, prefix: string): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const counter = await tx.sequenceCounter.upsert({
        where: { tenantId_prefix: { tenantId, prefix } },
        update: { lastNumber: { increment: 1 } },
        create: { tenantId, prefix, lastNumber: 1 },
      });
      return `${prefix}-${counter.lastNumber.toString().padStart(5, '0')}`;
    });
  }
}
```

> `SequenceCounter` موجود بالفعل في المخطط الموحد (fix-all-schema-sync) مع `prefix` + `lastNumber`.

---

## 7. 💰 النطاق المالي (Finance — بالأعداد الصحيحة)

```mermaid
flowchart TD
  FIN["Finance Domain"]
  FIN --> M["MoneyService (amountMinor/BigInt)"]
  FIN --> C["CurrencyService (MRU أساسي)"]
  FIN --> P["PriceService"]
  FIN --> INV["InvoiceService"]
  FIN --> RCP["ReceiptService"]
  FIN --> TXN["TransactionService (Ledger)"]
  FIN --> LDG["LedgerService (قيد مزدوج بسيط)"]
  FIN --> BAL["BalanceService"]
  FIN --> REF["RefundService"]
  FIN --> COM["CommissionService"]
  FIN --> EXP["ExpenseService (وقود/رسوم/صيانة)"]
  FIN --> CASH["CashRegisterService"]
  FIN --> RECON["ReconciliationService"]
```

### القاعدة الذهبية: لا floating point

```typescript
// shared/finance/money.ts
export class Money {
  private constructor(
    readonly amountMinor: bigint,
    readonly currency: string,
  ) {}

  static fromMajor(major: number, currency = 'MRU'): Money {
    const minor = BigInt(Math.round(major * 100));
    return new Money(minor, currency);
  }

  static fromMinor(minor: bigint, currency = 'MRU'): Money {
    return new Money(minor, currency);
  }

  toMajor(): number {
    return Number(this.amountMinor) / 100;
  }

  format(locale = 'ar-MR'): string {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: this.currency,
      maximumFractionDigits: 0,
    }).format(this.toMajor());
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error('Currency mismatch');
    return new Money(this.amountMinor + other.amountMinor, this.currency);
  }

  subtract(other: Money): Money {
    if (other.currency !== this.currency) throw new Error('Currency mismatch');
    return new Money(this.amountMinor - other.amountMinor, this.currency);
  }

  multiply(factor: number): Money {
    return new Money(BigInt(Math.round(Number(this.amountMinor) * factor)), this.currency);
  }

  /** نسبة عمولة — بدون فقدان دقة */
  percent(pct: number): Money {
    return new Money(
      (this.amountMinor * BigInt(Math.round(pct * 100))) / 10000n,
      this.currency,
    );
  }
}
```

### نماذج المحاسبة البسيطة

```prisma
model LedgerEntry {
  id          String   @id @default(uuid())
  tenantId    String
  account     String   // revenue, expense, commission, refund, cash, bank
  operationId String?
  debitMinor  BigInt   @default(0)
  creditMinor BigInt   @default(0)
  currency    String   @default("MRU")
  description String?
  createdAt   DateTime @default(now())
  @@index([tenantId, account, createdAt])
}

model Expense {
  id          String   @id @default(uuid())
  tenantId    String
  tripId      String?
  category    String   // fuel, toll, maintenance, salary, other
  amountMinor BigInt
  currency    String   @default("MRU")
  note        String?
  createdAt   DateTime @default(now())
}

model CashRegister {
  id            String   @id @default(uuid())
  tenantId      String
  branchId      String?
  openingMinor  BigInt
  closingMinor  BigInt?
  expectedMinor BigInt?
  differenceMinor BigInt?
  status        String   @default("OPEN") // OPEN, CLOSED
  openedAt      DateTime @default(now())
  closedAt      DateTime?
}
```

### التغطية من اللوحات السابقة
- CommissionService — موجود جزئيًا في المخطط الموحد (`Commission` model)
- PayLinks / FlashDeals / COD / Partial Payments — في `fix-remaining-features`

### الجديد هنا
- `LedgerService` (قيد مزدوج بسيط)، `CashRegisterService`، `ExpenseService`، `ReconciliationService`، فئة `Money` الصارمة

---

## 8. 🔔 نطاق الإشعارات (Communication)

```mermaid
flowchart TD
  NOT["Notifications Domain"]
  NOT --> N1["NotificationService (جدول مركزي)"]
  NOT --> N2["TemplateService (قوالب i18n)"]
  NOT --> N3["PreferenceService (قنوات لكل مستخدم)"]
  NOT --> N4["DeliveryService (in-app/email/sms/push)"]
  NOT --> N5["RetryService (مع Outbox — موجود)"]
  NOT --> N6["NotificationHistory"]
  NOT --> N7["ReadUnreadState"]
```

### نموذج مركزي للإشعارات

```prisma
model Notification {
  id          String   @id @default(uuid())
  tenantId    String
  userId      String
  category    String   // booking, trip, payment, vehicle, system, security
  titleKey    String   // مفتاح i18n وليس نص ثابت
  bodyKey     String
  params      Json     // متغيرات القالب
  channel     String   // in_app, email, sms, push
  isRead      Boolean  @default(false)
  readAt      DateTime?
  createdAt   DateTime @default(now())
  @@index([userId, isRead, createdAt])
  @@index([tenantId, category, createdAt])
}

model NotificationPreference {
  id           String  @id @default(uuid())
  userId       String  @unique
  inAppEnabled Boolean @default(true)
  emailEnabled Boolean @default(true)
  smsEnabled   Boolean @default(true)
  pushEnabled  Boolean @default(true)
  // تصنيفات قابلة للكتم
  mutedCategories String[] // ["marketing"]
}
```

### قوالب i18n — ليست نصوصًا ثابتة

```typescript
// i18n/notifications/ar.ts
export const ar = {
  'booking.created': { title: 'حجز جديد', body: 'تم إنشاء حجز {refCode} للرحلة {route}' },
  'booking.cancelled': { title: 'إلغاء حجز', body: 'تم إلغاء الحجز {refCode}' },
  'payment.recorded': { title: 'دفع مسجل', body: 'تم تسجيل دفع {amount} للحجز {refCode}' },
  'trip.departing': { title: 'رحلة قريبة', body: 'رحلة {route} تنطلق بعد {minutes} دقيقة' },
  'maintenance.due': { title: 'صيانة مستحقة', body: 'المركبة {plate} تحتاج صيانة' },
  'document.expiring': { title: 'وثيقة تنتهي', body: 'وثيقة {docType} للمركبة {plate} تنتهي خلال {days} يومًا' },
  'review.new': { title: 'تقييم جديد', body: 'تم تقييمك بنجوم {stars}' },
};
```

> WebhookOutbox + Retry موجود في `fix-critical-gaps` (قسم 11). مكون جرس الإشعارات (UI) موجود في `fix-remaining-features` (قسم 13).

---

## 9. 📎 نطاق الملفات والمستندات (Files & Documents)

```mermaid
flowchart TD
  FIL["Files Domain"]
  FIL --> F1["FileUploadService (Multer) — موجود"]
  FIL --> F2["FileMetadataService"]
  FIL --> F3["ImageProcessingService (ضغط تلقائي)"]
  FIL --> F4["DocumentVersioningService"]
  FIL --> F5["AttachmentService (ربط بأي كيان)"]
  FIL --> F6["DocumentExpiryService (تنبيه الانتهاء)"]
  FIL --> F7["SecureDownloadService (روابط منتهية الصلاحية)"]
  FIL --> F8["FileAccessControlService (tenant-scoped)"]
```

### نماذج الانتهاء والإصدار

```prisma
model Attachment {
  id           String    @id @default(uuid())
  tenantId     String
  entityType   String    // vehicle, driver, company, booking, expense
  entityId     String
  fileKey      String    // مفتاح التخزين (S3/local)
  docType      String?   // license, insurance, inspection, receipt, other
  issuedAt     DateTime?
  expiresAt    DateTime?  // ← DocumentExpiry يراقب هذا الحقل
  createdAt    DateTime   @default(now())
  @@index([tenantId, entityType, entityId])
  @@index([expiresAt])
}

model DocumentVersion {
  id        String   @id @default(uuid())
  attachmentId String
  version   Int
  fileKey   String
  uploadedById String
  createdAt DateTime @default(now())
  @@unique([attachmentId, version])
}
```

> FilesModule (Multer) موجود في `fix-critical-gaps` (قسم 15). الجديد: `DocumentExpiryService` + `SecureDownload` + `AttachmentService` القابل للربط بأي كيان.

---

## 10. 📝 نطاق السجلات والتدقيق (Audit & Activity)

```mermaid
flowchart TD
  AUD["Audit Domain"]
  AUD --> A1["AuditLog (تقني: من/متى/IP/RequestID)"]
  AUD --> A2["ActivityLog (مفهوم: 'تم إنشاء الحجز')"]
  AUD --> A3["ChangeHistory (قبل/بعد لكل تعديل)"]
  AUD --> A4["EntityTimeline (تسلسل أحداث كيان)"]
  AUD --> A5["SecurityLog"]
  AUD --> A6["AdminActionLog"]
```

### نماذج السجلات

```prisma
model AuditLog {
  id          String   @id @default(uuid())
  tenantId    String?
  userId      String?
  action      String   // CREATE, UPDATE, DELETE, LOGIN, EXPORT
  entityType  String
  entityId    String?
  beforeData  Json?    // الحالة قبل التعديل
  afterData   Json?    // الحالة بعد التعديل
  ip          String?
  requestId   String?  // CorrelationID
  createdAt   DateTime @default(now())
  @@index([tenantId, entityType, entityId, createdAt])
  @@index([userId, createdAt])
}

model EntityTimeline {
  id          String   @id @default(uuid())
  tenantId    String
  entityType  String
  entityId    String
  eventLabel  String   // "تم إنشاء الحجز" — مفتاح i18n
  eventParams Json
  actorId     String?
  createdAt   DateTime @default(now())
  @@index([tenantId, entityType, entityId, createdAt])
}
```

### متى يُسجَّل؟ — خطاف مركزي

```typescript
// shared/audit/audit.interceptor.ts
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = req.method;
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) return next.handle();

    return next.handle().pipe(
      tap(async (result) => {
        if (req.user) {
          await this.auditService.record({
            tenantId: req.user.tenantId,
            userId: req.user.id,
            action: this.methodToAction(method),
            entityType: ctx.getClass().name.replace('Controller', ''),
            entityId: result?.id,
            afterData: result,
            ip: req.ip,
            requestId: req.headers['x-request-id'] as string,
          });
        }
      }),
    );
  }

  private methodToAction(m: string): string {
    return { POST: 'CREATE', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' }[m] ?? m;
  }
}
```

> التسجيل تلقائي عبر Interceptor مسجل عالميًا في `main.ts` — لا حاجة لإضافته يدويًا في كل controller.

---

## 11. ⚙️ نطاق التشغيل الداخلي (Operations & Platform Health)

```mermaid
flowchart TD
  OPS["Operations Domain"]
  OPS --> O1["ConfigurationService (DB-backed settings)"]
  OPS --> O2["EnvironmentService"]
  OPS --> O3["FeatureFlagsService"]
  OPS --> O4["HealthCheck (DB+Redis+Outbox+Storage) — موجود"]
  OPS --> O5["ReadinessCheck / LivenessCheck"]
  OPS --> O6["MaintenanceModeService"]
  OPS --> O7["JobSchedulerService (@nestjs/schedule)"]
  OPS --> O8["RetryService"]
  OPS --> O9["IdempotencyService"]
  OPS --> O10["LockService (Redis distributed lock)"]
```

### نماذج

```prisma
model FeatureFlag {
  id        String   @id @default(uuid())
  key       String   @unique // booking, qr_ticket, offline_sync, marketplace...
  enabled   Boolean  @default(false)
  scope     String   @default("global") // global, tenant
  tenantId  String?
  config    Json?
}

model IdempotencyRecord {
  id           String   @id @default(uuid())
  key          String   @unique // idempotency-key header
  tenantId     String?
  requestBodyHash String
  responseStatus Int
  responseBody Json?
  createdAt    DateTime @default(now())
  expiresAt    DateTime
}

model MaintenanceMode {
  id        String   @id @default(uuid())
  isActive  Boolean  @default(false)
  message   String?
  startedAt DateTime?
  endedAt   DateTime?
}
```

> Health check المتقدم موجود في `fix-critical-gaps` (قسم 16). الجديد: `FeatureFlags` + `Idempotency` + `MaintenanceMode` + `LockService`.

---

## 12. 📡 نطاق التكامل (Integration)

```mermaid
flowchart TD
  INT["Integration Domain"]
  INT --> I1["WebhookService + Outbox — موجود"]
  INT --> I2["EventBus (محلي بين النطاقات)"]
  INT --> I3["OutboxService — موجود"]
  INT --> I4["EventDispatcherService"]
  INT --> I5["IntegrationAdapterService"]
  INT --> I6["ExternalApiClientService"]
  INT --> I7["ApiKeyService"]
  INT --> I8["RateLimitService — موجود جزئيًا"]
```

### EventBus بسيط داخل العملية (بدل NATS في البداية)

```typescript
// shared/integration/event-bus.ts
import { Injectable } from '@nestjs/common';

export interface DomainEvent {
  type: string;
  tenantId: string;
  payload: Record<string, unknown>;
}

type Handler = (event: DomainEvent) => Promise<void>;

@Injectable()
export class EventBus {
  private handlers = new Map<string, Handler[]>();

  on(eventType: string, handler: Handler) {
    const list = this.handlers.get(eventType) ?? [];
    list.push(handler);
    this.handlers.set(eventType, list);
  }

  async publish(event: DomainEvent): Promise<void> {
    const handlers = this.handlers.get(event.type) ?? [];
    await Promise.allSettled(handlers.map((h) => h(event)));
  }
}
```

> للديليفري المؤكد عبر الأنظمة: `WebhookOutbox` (موجود في fix-critical-gaps قسم 11). للتواصل الداخلي بين النطاقات في نفس العملية: `EventBus` أعلاه. لاحقًا يمكن ترقيته إلى NATS بدون تغيير الواجهة.

---

## 13. 🧠 نطاق البحث (Search & Discovery)

```mermaid
flowchart TD
  SRC["Search Domain"]
  SRC --> S1["GlobalSearch (عبر كل الكيانات)"]
  SRC --> S2["EntitySearch (لكل نوع)"]
  SRC --> S3["SavedSearch + Alerts"]
  SRC --> S4["SearchHistory"]
  SRC --> S5["SuggestionsService"]
  SRC --> S6["RecentItemsService"]
  SRC --> S7["FavoritesService (موحد)"]
  SRC --> S8["RecommendationsService (قواعد بسيطة لا AI)"]
  SRC --> S9["RelatedItemsService"]
```

### GlobalSearch — بحث واحد عبر كل شيء

```typescript
// shared/search/global-search.service.ts
@Injectable()
export class GlobalSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(tenantId: string, query: string, limit = 20) {
    const q = query.trim();
    // رقم هاتف؟ رقم حجز؟ لوحة مركبة؟ اسم؟
    const isPhone = /^\d{8}$/.test(q);
    const isRefCode = /^TM-\d+$/i.test(q);

    const [users, bookings, trips, vehicles, listings] = await Promise.allSettled([
      !isRefCode ? this.prisma.user.findMany({
        where: { tenantId, OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { phone: isPhone ? q : undefined }] },
        take: limit,
      }) : Promise.resolve([]),
      this.prisma.booking.findMany({
        where: { tenantId, OR: [{ refCode: isRefCode ? q : undefined }, { passengerName: { contains: q } }] },
        take: limit,
      }),
      this.prisma.trip.findMany({
        where: { tenantId, route: { contains: q } },
        take: limit,
      }),
      this.prisma.vehicle.findMany({
        where: { tenantId, plateNumber: { contains: q } },
        take: limit,
      }),
      this.prisma.listing.findMany({
        where: { tenantId, title: { contains: q } },
        take: limit,
      }),
    ]);

    return { users: result(users), bookings: result(bookings), trips: result(trips), vehicles: result(vehicles), listings: result(listings) };
  }
}

function result<T>(p: PromiseSettledResult<T[]>): T[] {
  return p.status === 'fulfilled' ? p.value : [];
}
```

### SavedSearch + Alerts

```prisma
model SavedSearch {
  id         String   @id @default(uuid())
  tenantId   String
  userId     String
  queryText  String?
  filters    Json     // { category, maxPrice, wilaya, condition }
  notifyOnNew Boolean @default(true)
  lastNotifiedAt DateTime?
  createdAt  DateTime @default(now())
  @@index([userId, createdAt])
}
```

> SearchService موجود في المخطط الموحد (قسم 11) مع إزالة `any` وفرض tenantId. الجديد: `GlobalSearch` موحد + `SavedSearch` + `RecentItems` + `Favorites` موحدة.

---

## 14. 🌍 نطاق اللغة والتوطين (i18n)

مهم جدًا لـ Timinit بسبب دعم: **العربية (أساسي) + الفرنسية + الإنجليزية + الحسانية + السوننكية + البولارية + الولوف**.

```mermaid
flowchart TD
  I18["i18n Domain"]
  I18 --> L1["I18nService (تحميل الترجمات)"]
  I18 --> L2["TranslationService (DB overrides)"]
  I18 --> L3["LocaleService"]
  I18 --> L4["RtlLtrService (اتجاه)"]
  I18 --> L5["NumberFormattingService"]
  I18 --> L6["DateFormattingService"]
  I18 --> L7["CurrencyFormattingService (MRU)"]
  I18 --> L8["RegionalSettingsService"]
```

### ملفات i18n موجودة في `fix-critical-gaps` (قسم 19) للغات المحلية. الجديد هنا:

- خدمة تنسيق العملة: MRU كأساسي، أيقون Pulaar/Soninké اختيارية
- خدمة اتجاه RTL/LTR ديناميكي حسب لغة المستخدم

```typescript
// shared/i18n/currency-format.service.ts
@Injectable()
export class CurrencyFormatService {
  format(amountMinor: bigint, currency = 'MRU', locale = 'ar-MR'): string {
    const major = Number(amountMinor) / 100;
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(major);
  }
}
```

---

## 15. 📅 نطاق الوقت والجدولة (Scheduling)

```mermaid
flowchart TD
  SCH["Scheduling Domain"]
  SCH --> T1["DateTimeService (UTC ↔ Africa/Nouakchott)"]
  SCH --> T2["TimezoneService"]
  SCH --> T3["CalendarService"]
  SCH --> T4["SchedulingService (Cron jobs)"]
  SCH --> T5["RecurringScheduleService (رحلات متكررة)"]
  SCH --> T6["ReminderService"]
  SCH --> T7["DeadlineService"]
  SCH --> T8["ExpiryService (وثائق/إعلانات/كوبونات)"]
```

### RecurringSchedule — توليد الرحلات المتكررة

```typescript
// scheduling/recurring.service.ts
@Injectable()
export class RecurringScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async generateFromTemplate(templateId: string, fromDate: Date, toDate: Date) {
    const template = await this.prisma.tripTemplate.findUniqueOrThrow({ where: { id: templateId } });
    const days = this.enumerateDays(fromDate, toDate, template.weekdays); // [1..5] = Mon-Fri
    return this.prisma.$transaction(
      days.map((date) =>
        this.prisma.trip.create({
          data: {
            tenantId: template.tenantId,
            route: template.route,
            departureTime: this.atDate(date, template.departureTime),
            arrivalTime: this.atDate(date, template.arrivalTime),
            vehicleId: template.defaultVehicleId,
            status: 'SCHEDULED',
            basePriceMinor: template.basePriceMinor,
          },
        }),
      ),
    );
  }

  private enumerateDays(from: Date, to: Date, weekdays: number[]): Date[] {
    const out: Date[] = [];
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      if (weekdays.includes(d.getDay())) out.push(new Date(d));
    }
    return out;
  }

  private atDate(date: Date, time: string): Date {
    const [h, m] = time.split(':').map(Number);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m);
  }
}
```

---

## 16. 📊 نطاق التحليلات (Analytics & Reports)

```mermaid
flowchart TD
  ANL["Analytics Domain"]
  ANL --> AN1["EventTrackingService"]
  ANL --> AN2["MetricsService (counters)"]
  ANL --> AN3["KpiService"]
  ANL --> AN4["AggregationService"]
  ANL --> AN5["DashboardDataService"]
  ANL --> AN6["ReportService"]
  ANL --> AN7["ExportService (CSV/PDF)"]
```

### لوحة الشركة — أهم 8 مؤشرات (بدل لوحة ضخمة)

```typescript
// analytics/company-dashboard.service.ts
@Injectable()
export class CompanyDashboardService {
  async getDailySummary(tenantId: string, date: Date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(date); end.setHours(23, 59, 59, 999);

    const [trips, passengers, revenue, occupancy, vehicles, drivers, pending, alerts] = await Promise.all([
      this.prisma.trip.count({ where: { tenantId, departureTime: { gte: start, lte: end } } }),
      this.prisma.booking.count({ where: { tenantId, status: 'CONFIRMED', createdAt: { gte: start, lte: end } } }),
      this.prisma.payment.aggregate({ where: { tenantId, status: 'COMPLETED', createdAt: { gte: start, lte: end } }, _sum: { amountMinor: true } }),
      this.computeOccupancy(tenantId, start, end),
      this.prisma.vehicle.count({ where: { tenantId, status: 'AVAILABLE' } }),
      this.prisma.driver.count({ where: { tenantId, status: 'AVAILABLE' } }),
      this.prisma.booking.count({ where: { tenantId, status: 'PENDING' } }),
      this.countAlerts(tenantId), // صيانة/وثائق منتهية/رحلات بلا سائق
    ]);

    return { trips, passengers, revenue: revenue._sum.amountMinor ?? 0n, occupancy, vehicles, drivers, pending, alerts };
  }
}
```

---

## 17. 🛡️ نطاق مكافحة سوء الاستخدام (Abuse Prevention)

```mermaid
flowchart TD
  ABU["Abuse Prevention"]
  ABU --> AB1["RateLimitingService — موجود"]
  ABU --> AB2["AbuseDetectionService (قواعد)"]
  ABU --> AB3["SpamProtectionService"]
  ABU --> AB4["DuplicateDetectionService (إعلانات)"]
  ABU --> AB5["SuspiciousActivityService"]
  ABU --> AB6["ReportFlagService"]
  ABU --> AB7["BlocklistService"]
  ABU --> AB8["AllowlistService"]
```

### DuplicateDetection — بدون AI

```typescript
// abuse/duplicate-detection.service.ts
@Injectable()
export class DuplicateDetectionService {
  async detectDuplicates(tenantId: string, newListing: { title: string; sellerId: string; phone?: string }) {
    const candidates = await this.prisma.listing.findMany({
      where: {
        tenantId,
        sellerId: newListing.sellerId,
        title: { contains: newListing.title.slice(0, 20) }, // أول 20 حرفًا
      },
      take: 10,
    });
    // نفس البائع + نفس بداية العنوان + نفس الهاتف → مشكوك فيه
    return candidates.filter((c) => c.phone === newListing.phone && this.similarity(c.title, newListing.title) > 0.8);
  }

  private similarity(a: string, b: string): number {
    // Jaccard على الكلمات — خفيف جدًا
    const sa = new Set(a.toLowerCase().split(/\s+/));
    const sb = new Set(b.toLowerCase().split(/\s+/));
    const inter = [...sa].filter((w) => sb.has(w)).length;
    return inter / new Set([...sa, ...sb]).size;
  }
}
```

---

## 18. 🆘 نطاق الدعم (Support)

> SupportModule (Ticket + Message) موجود بالكامل في `fix-remaining-features` (قسم 7).

الجديد هنا: `FaqService` + `SystemAnnouncementsService` + `InternalNotesService` (ملاحظات على أي كيان).

```prisma
model InternalNote {
  id          String   @id @default(uuid())
  tenantId    String
  entityType  String   // booking, vehicle, driver, customer, trip
  entityId    String
  authorId    String
  content     String
  createdAt   DateTime @default(now())
  @@index([tenantId, entityType, entityId, createdAt])
}

model SystemAnnouncement {
  id        String   @id @default(uuid())
  title     String
  body      String
  audience  String   @default("all") // all, tenants, drivers, admins
  activeFrom DateTime?
  activeTo  DateTime?
  createdAt DateTime @default(now())
}
```

---

## 19. 🔄 نطاق المزامنة وOffline (Flutter Sync)

مهم جدًا لبيئة الاتصال غير المستقر في موريتانيا.

```mermaid
stateDiagram-v2
  [*] --> Online
  Online --> Offline: انقطاع
  Offline --> Syncing: عودة الاتصال
  Syncing --> Online: نجاح
  Syncing --> ConflictDetected: تعارض
  ConflictDetected --> Online: حل بالخادم المرجعي
  Offline --> Offline: إجراءات محلية مسجلة
```

```prisma
model SyncQueue {
  id           String   @id @default(uuid())
  deviceId     String
  tenantId     String
  entityType   String   // booking, boarding, expense
  entityId     String
  action       String   // create, update, delete
  payload      Json
  status       String   @default("PENDING") // PENDING, SYNCING, COMPLETED, FAILED, CONFLICT
  attempts     Int      @default(0)
  lastError    String?
  createdAt    DateTime @default(now())
  syncedAt     DateTime?
  @@index([deviceId, status])
}

model SyncConflict {
  id           String   @id @default(uuid())
  syncQueueId  String
  serverState  Json
  clientState  Json
  resolution   String?  // SERVER_WINS, CLIENT_WINS, MERGED
  resolvedAt   DateTime?
  createdAt    DateTime @default(now())
}
```

### قاعدة حل التعارض: الخادم مرجعي + حدث تعارض مسجَّل

```typescript
// sync/conflict-resolver.service.ts
@Injectable()
export class ConflictResolverService {
  async resolve(conflictId: string, resolution: 'SERVER_WINS' | 'CLIENT_WINS' | 'MERGED') {
    const conflict = await this.prisma.syncConflict.findUniqueOrThrow({ where: { id: conflictId } });
    const finalState = resolution === 'SERVER_WINS' ? conflict.serverState
      : resolution === 'CLIENT_WINS' ? conflict.clientState
      : await this.merge(conflict.serverState, conflict.clientState);

    await this.prisma.$transaction([
      this.prisma.syncConflict.update({ where: { id: conflictId }, data: { resolution, resolvedAt: new Date() } }),
      this.applyFinalState(conflict, finalState),
      this.auditService.recordConflictResolution(conflict, finalState),
    ]);
  }
}
```

---

## 20. 📱 نطاق الأجهزة (Device Management)

```prisma
model Device {
  id           String   @id @default(uuid())
  userId       String
  fingerprint  String   @unique
  platform     String   // web, flutter, android, ios
  model        String?
  osVersion    String?
  pushToken    String?
  status       String   @default("ACTIVE") // ACTIVE, REVOKED
  lastActiveAt DateTime @default(now())
  createdAt    DateTime @default(now())
}
```

> `DeviceSession` (قسم 4) للأمان. `Device` هنا للـ push + التتبع. يمكن دمجهما لاحقًا.

---

## 21. 🔗 نطاق الروابط والمشاركة (Links & QR)

```typescript
// shared/links/qr.service.ts
import * as crypto from 'crypto';

@Injectable()
export class QrService {
  /** يولّد رمز QR آمن: payload موقّع لمنع التزوير */
  generateBookingQr(bookingId: string, tenantSecret: string): string {
    const payload = JSON.stringify({ bid: bookingId, ts: Date.now(), nonce: crypto.randomUUID() });
    const sig = crypto.createHmac('sha256', tenantSecret).update(payload).digest('hex').slice(0, 16);
    return Buffer.from(`${payload}.${sig}`).toString('base64url');
  }

  verifyBookingQr(token: string, tenantSecret: string): { bid: string } | null {
    try {
      const decoded = Buffer.from(token, 'base64url').toString();
      const [payload, sig] = decoded.split('.');
      const expected = crypto.createHmac('sha256', tenantSecret).update(payload).digest('hex').slice(0, 16);
      if (sig !== expected) return null;
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
}
```

### روابط منتهية الصلاحية

```prisma
model ShareLink {
  id         String    @id @default(uuid())
  tenantId   String
  entityType String    // listing, trip, booking, receipt
  entityId   String
  slug       String    @unique
  expiresAt  DateTime?
  maxViews   Int?
  viewCount  Int       @default(0)
  createdAt  DateTime  @default(now())
}
```

---

## 22. 📄 نطاق المستندات التشغيلية (PDF/Print)

```mermaid
flowchart TD
  DOC["Documents Domain"]
  DOC --> D1["PdfGenerationService (pdfkit + خط Amiri)"]
  DOC --> D2["PrintService"]
  DOC --> D3["ReceiptGenerationService"]
  DOC --> D4["TicketGenerationService (تذكرة + QR)"]
  DOC --> D5["ManifestGenerationService (قائمة الركاب)"]
  DOC --> D6["ReportGenerationService"]
  DOC --> D7["CsvExportService"]
  DOC --> D8["CsvImportService"]
```

> خط Amiri العربي + Dockerfile موجود في `fix-critical-gaps` (قسم 9 + 22). الجديد: `ManifestGeneration` + `CsvImport` + `PrintService`.

### نص WhatsApp-Friendly (بدل بناء محادثة)

```typescript
// documents/share-text.service.ts
@Injectable()
export class ShareTextService {
  buildTicketText(booking: { refCode: string; route: string; date: string; time: string; passenger: string; seat: string }): string {
    return [
      'TIMINIT',
      `رحلة: ${booking.route}`,
      `التاريخ: ${booking.date}`,
      `الوقت: ${booking.time}`,
      `الراكب: ${booking.passenger}`,
      `المقعد: ${booking.seat}`,
      `رقم الحجز: ${booking.refCode}`,
    ].join('\n');
  }
}
```

---

## 23. 🏷️ نطاق المحتوى (Categories/Tags/Attributes)

```mermaid
flowchart TD
  CON["Content Domain"]
  CON --> C1["CategoryService (رئيسية/فرعية)"]
  CON --> C2["TagService"]
  CON --> C3["AttributeService (حقول لكل فئة)"]
  CON --> C4["CustomFieldsService"]
  CON --> C5["MetadataService"]
  CON --> C6["ContentModerationService"]
  CON --> C7["PublishingStatusService (draft/published/archived)"]
```

### Category Templates — حقول مختلفة لكل فئة

```prisma
model Category {
  id        String   @id @default(uuid())
  tenantId  String?
  parentId  String?
  name      String
  slug      String
  icon      String?
  sortOrder Int      @default(0)
  attributes Json?    // [{ key: "brand", label: "الماركة", type: "string", required: true }]
  parent    Category? @relation("CategoryTree", fields: [parentId], references: [id])
  children  Category[] @relation("CategoryTree")
  @@unique([tenantId, slug])
}
```

> مثال: فئة «سيارات» لها حقول {ماركة، موديل، سنة، وقود، ناقل حركة}. فئة «هواتف» لها {ماركة، موديل، تخزين، RAM}. فئة «مواشي» لها {نوع، عمر، جنس، عدد}.

---

## 24. ⭐ نطاق الثقة (Trust & Reputation)

```mermaid
flowchart TD
  TRU["Trust Domain"]
  TRU --> T1["RatingService — موجود في fix-remaining"]
  TRU --> T2["ReviewService — موجود"]
  TRU --> T3["VerificationBadgeService"]
  TRU --> T4["ReputationMetricsService"]
  TRU --> T5["ResponseRateService"]
  TRU --> T6["CompletionRateService"]
  TRU --> T7["ReliabilityIndicatorsService"]
```

> ReviewsModule موجود في `fix-remaining-features` (قسم 5). الجديد: `VerificationBadge` + `ResponseRate` + `CompletionRate`.

### مؤشرات ثقة منفصلة (بدل رقم غامض)

```typescript
// عرض للمشتري:
// ✅ هاتف موثق   ✅ هوية موثقة   منذ 2026   27 تقييمًا   معدل رد 94%
```

```prisma
model SellerMetrics {
  id            String  @id @default(uuid())
  userId        String @unique
  phoneVerified Boolean @default(false)
  identityVerified Boolean @default(false)
  joinedAt      DateTime
  reviewCount   Int     @default(0)
  avgRating     Float   @default(0)
  responseRate  Float   @default(0)    // نسبة الردود على الاستفسارات
  avgResponseMinutes Int @default(0)
  completionRate Float  @default(0)    // نسبة العمليات المكتملة
  updatedAt     DateTime @updatedAt
}
```

---

## 25. 🔧 نطاق الإدارة المركزية (Admin)

```mermaid
flowchart TD
  ADM["Admin Domain"]
  ADM --> AD1["AdminDashboardService"]
  ADM --> AD2["UserManagementService"]
  ADM --> AD3["TenantManagementService"]
  ADM --> AD4["SystemConfigurationService"]
  ADM --> AD5["ModerationService"]
  ADM --> AD6["AuditViewerService"]
  ADM --> AD7["FeatureManagementService"]
  ADM --> AD8["ServiceMonitoringService"]
  ADM --> AD9["DataExportService"]
  ADM --> AD10["SystemAnnouncementsService"]
```

### AuditViewer — من غيّر ماذا؟

```typescript
// admin/audit-viewer.service.ts
@Injectable()
export class AuditViewerService {
  async query(filters: {
    tenantId?: string;
    userId?: string;
    action?: string;
    entityType?: string;
    entityId?: string;
    from?: Date;
    to?: Date;
  }) {
    return this.prisma.auditLog.findMany({
      where: {
        tenantId: filters.tenantId,
        userId: filters.userId,
        action: filters.action,
        entityType: filters.entityType,
        entityId: filters.entityId,
        createdAt: { gte: filters.from, lte: filters.to },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
```

---

## 26. 🛒 السوق (Marketplace) — ميزات ومراحل

### المرحلة الأولى (MVP السوق)

```mermaid
flowchart LR
  A["بحث"] --> B["إعلان سريع"] --> C["اتصال بالبائع"]
  C --> D["استفسار"] --> E["مشاركة"] --> F["ثقة"]
```

| # | الميزة | القيمة | التعقيد |
|---|--------|--------|---------|
| 1 | Categories (رئيسية/فرعية) | ⭐⭐⭐⭐⭐ | خفيف |
| 2 | Listings (إنشاء سريع: صور+اسم+سعر+موقع+وصف) | ⭐⭐⭐⭐⭐ | خفيف |
| 3 | رفع عدة صور + ضغط تلقائي | ⭐⭐⭐⭐ | خفيف |
| 4 | Search + Filters (سعر/موقع/حالة) | ⭐⭐⭐⭐⭐ | خفيف |
| 5 | Favorites (مفضلة) | ⭐⭐⭐⭐⭐ | خفيف |
| 6 | Seller Profile (صفحة بائع) | ⭐⭐⭐⭐ | خفيف |
| 7 | Phone Verification (شارة) | ⭐⭐⭐⭐⭐ | متوسط |
| 8 | Inquiry (استفسار) | ⭐⭐⭐⭐⭐ | خفيف |
| 9 | Call Seller (فتح الهاتف) | ⭐⭐⭐⭐⭐ | خفيف |
| 10 | Share Listing (رابط + QR) | ⭐⭐⭐⭐⭐ | خفيف |
| 11 | Report Listing (إبلاغ) | ⭐⭐⭐⭐⭐ | خفيف |
| 12 | Listing Status (متوفر/محجوز/تم البيع) | ⭐⭐⭐⭐ | خفيف |
| 13 | Views Counter | ⭐⭐⭐⭐ | خفيف |
| 14 | Recently Viewed | ⭐⭐⭐ | خفيف |
| 15 | Similar Listings | ⭐⭐⭐⭐ | خفيف |
| 16 | Recently Added (الأحدث) | ⭐⭐⭐⭐ | خفيف |
| 17 | Seller Rating | ⭐⭐⭐⭐⭐ | خفيف |
| 18 | Admin Moderation | ⭐⭐⭐⭐⭐ | متوسط |

### المرحلة الثانية

| الميزة | القيمة |
|--------|--------|
| Saved Search + Alerts | ⭐⭐⭐⭐ |
| Price Alerts (تنبيه انخفاض السعر) | ⭐⭐⭐⭐ |
| Price Offers (عرض سعر/عرض مضاد) | ⭐⭐⭐⭐ |
| Mark as Reserved | ⭐⭐⭐⭐ |
| Seller Analytics (مشاهدات/مفضلة/استفسارات) | ⭐⭐⭐⭐ |
| Featured Listings (إعلانات مميزة — مصدر دخل) | ⭐⭐⭐⭐ |
| Boost لمدة محددة | ⭐⭐⭐ |
| Price History | ⭐⭐⭐ |
| Quick Replies (ردود جاهزة للبائع) | ⭐⭐⭐ |
| Expiry / Renewal (تجديد الإعلان) | ⭐⭐⭐⭐ |
| Draft Listings (حفظ كمسودة) | ⭐⭐⭐ |
| Duplicate Trip / Renewal | ⭐⭐⭐ |

### المرحلة الثالثة

| الميزة | القيمة |
|--------|--------|
| RFQ (أطلب منتجًا — B2B) | ⭐⭐⭐⭐ |
| Quotes (عروض من موردين) | ⭐⭐⭐⭐ |
| B2B Requests | ⭐⭐⭐ |
| Service Marketplace (سوق خدمات) | ⭐⭐⭐⭐⭐ |
| Order Intent | ⭐⭐⭐ |
| Seller Verification متقدم (KYC) | ⭐⭐⭐ |
| Escrow / Payments | لاحقًا فقط |

### نماذج Prisma للسوق

```prisma
model Listing {
  id            String         @id @default(uuid())
  tenantId      String
  sellerId      String
  categoryId    String
  title         String
  description   String?
  priceMinor    BigInt         // بالأعداد الصحيحة
  currency      String         @default("MRU")
  isNegotiable  Boolean        @default(false)
  condition     String?        // new, used, refurbished, needs_repair
  wilaya        String?
  city          String?
  status        ListingStatus  @default("ACTIVE")
  viewCount     Int            @default(0)
  saveCount     Int            @default(0)
  featuredUntil DateTime?
  publishedAt   DateTime?
  expiresAt     DateTime?
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
  images        ListingImage[]
  attributes    ListingAttribute[]
  inquiries     Inquiry[]
  @@index([tenantId, categoryId, status, publishedAt])
  @@index([tenantId, status, priceMinor])
}

model ListingImage {
  id         String  @id @default(uuid())
  listingId  String
  fileKey    String
  isPrimary  Boolean @default(false)
  sortOrder  Int     @default(0)
  listing    Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
}

model ListingAttribute {
  id         String  @id @default(uuid())
  listingId  String
  key        String  // brand, model, year, fuel...
  value      String
  listing    Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  @@unique([listingId, key])
}

model Inquiry {
  id          String   @id @default(uuid())
  tenantId    String
  listingId   String
  buyerId     String
  message     String
  status      String   @default("OPEN") // OPEN, ANSWERED, CONVERTED, CLOSED
  createdAt   DateTime @default(now())
  listing     Listing  @relation(fields: [listingId], references: [id])
}

enum ListingStatus { DRAFT ACTIVE RESERVED SOLD EXPIRED ARCHIVED }
```

---

## 27. 🛠️ سوق الخدمات (Service Marketplace)

القاعدة: **Listing = شيء للبيع، Service = شيء يُنفَّذ، Request = شيء يبحث عنه العميل.**

```mermaid
flowchart LR
  REQ["طلب خدمة"] --> PROV["مقدمو الخدمة"]
  PROV --> OFF["عروض"]
  OFF --> SEL["اختيار مقدم"]
  SEL --> EXE["تنفيذ"]
  EXE --> REV["تقييم"]
```

### 25 خدمة للإطلاق الأول

| القطاع | الخدمات |
|--------|---------|
| المركبات | ميكانيكي، كهربائي سيارات، إصلاح إطارات، سحب سيارات، غسيل سيارات، تغيير زيوت |
| النقل | سائق خاص، نقل بين المدن، تأجير سيارة، تأجير حافلة، نقل بضائع، نقل أثاث |
| المنزل | كهربائي، سباك، نجار، حداد، دهان، تنظيف |
| الزراعة | حفر الآبار، الطاقة الشمسية، الري بالتنقيط، صيانة المضخات، خدمات النخيل |
| الأعمال | محاسب، خدمات الشركات |

### نموذج Service Listing

```prisma
model ServiceListing {
  id            String   @id @default(uuid())
  tenantId      String
  providerId    String
  categoryId    String
  name          String
  description    String?
  priceFromMinor BigInt   // "ابتداءً من" — أعداد صحيحة
  currency      String   @default("MRU")
  wilaya        String?
  city          String?
  phone         String
  availability  String   @default("AVAILABLE") // AVAILABLE, BUSY, UNAVAILABLE
  workingHours  Json?    // { mon: {open, close}, ... }
  rating        Float    @default(0)
  reviewCount   Int      @default(0)
  status        String   @default("ACTIVE")
  createdAt     DateTime @default(now())
  @@index([tenantId, categoryId, status, wilaya])
}

model ServiceRequest {
  id           String   @id @default(uuid())
  tenantId     String
  customerId   String
  category     String
  description  String
  wilaya       String
  budgetMinor  BigInt?
  currency     String   @default("MRU")
  preferredTime String?
  status       String   @default("OPEN") // OPEN, OFFERED, ACCEPTED, COMPLETED, CLOSED
  images       String[] // مفاتيح ملفات
  createdAt    DateTime @default(now())
  offers       ServiceOffer[]
}

model ServiceOffer {
  id           String   @id @default(uuid())
  requestId    String
  providerId   String
  priceMinor   BigInt
  currency     String  @default("MRU")
  etaMinutes   Int?
  message      String?
  status       String  @default("PENDING") // PENDING, ACCEPTED, REJECTED
  createdAt    DateTime @default(now())
  request      ServiceRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)
}
```

> ملاحظة: يمكن تمثيل كل من `ServiceRequest` و`ServiceOffer` كـ `Operation` + `OperationEvent` (القسم 3) لتوحيد التقارير والـAudit. النماذج أعلاه هي التفاصيل الخاصة بالخدمات.

---

## 28. 🚌 تشغيل النقل (Transport Operations) — ميزات ومراحل

### الحلقة التشغيلية الأساسية

```mermaid
flowchart LR
  CMP["شركة"] --> TRP["رحلة"]
  TRP --> VEH["مركبة"]
  VEH --> DRV["سائق"]
  DRV --> BKG["حجز"]
  BKG --> PSG["راكب"]
  PSG --> BRD["صعود"]
  BRD --> DEP["انطلاق"]
  DEP --> ARR["وصول"]
  ARR --> REV["إيراد"]
  REV --> CLO["إغلاق يومي"]
```

### المرحلة الأولى — أعلى 20 ميزة

| # | الميزة | القيمة | التعقيد |
|---|--------|--------|---------|
| 1 | Quick Booking (اسم+هاتف+رحلة+مقعد) | ⭐⭐⭐⭐⭐ | خفيف |
| 2 | Quick Actions (لوحة إجراءات الرحلة) | ⭐⭐⭐⭐⭐ | خفيف |
| 3 | Trip Status (مجدولة/صعد الركاب/انطلقت/وصلت) | ⭐⭐⭐⭐⭐ | خفيف |
| 4 | Passenger Manifest (قائمة قابلة للطباعة) | ⭐⭐⭐⭐⭐ | خفيف |
| 5 | Boarding (تأكيد الصعود) | ⭐⭐⭐⭐⭐ | خفيف |
| 6 | QR Ticket (تذكرة + QR + تحقق) | ⭐⭐⭐⭐⭐ | خفيف |
| 7 | Global Search | ⭐⭐⭐⭐⭐ | خفيف |
| 8 | Driver Availability (متاح/مشغول/إجازة) | ⭐⭐⭐⭐⭐ | خفيف |
| 9 | Vehicle Availability (متاحة/في رحلة/صيانة) | ⭐⭐⭐⭐⭐ | خفيف |
| 10 | Document Expiry Alerts | ⭐⭐⭐⭐⭐ | خفيف |
| 11 | Maintenance Reminder | ⭐⭐⭐⭐⭐ | خفيف |
| 12 | Daily Operations Dashboard | ⭐⭐⭐⭐⭐ | خفيف |
| 13 | Daily Closing | ⭐⭐⭐⭐⭐ | خفيف |
| 14 | Cash Register | ⭐⭐⭐⭐⭐ | خفيف |
| 15 | Expense Recording (وقود/رسوم/صيانة) | ⭐⭐⭐⭐ | خفيف |
| 16 | Occupancy (نسبة الإشغال) | ⭐⭐⭐⭐ | خفيف |
| 17 | Activity Timeline | ⭐⭐⭐⭐⭐ | خفيف |
| 18 | Internal Notes | ⭐⭐⭐⭐ | خفيف |
| 19 | CSV Import/Export | ⭐⭐⭐⭐ | خفيف |
| 20 | Offline Sync Status | ⭐⭐⭐⭐⭐ | متوسط |

### نماذج تشغيل النقل (مكملة للمخطط الموحد)

```prisma
model Boarding {
  id          String   @id @default(uuid())
  bookingId   String   @unique
  boardedAt   DateTime @default(now())
  boardedById String
  status      String   @default("BOARDED") // BOARDED, NO_SHOW
}

model MaintenanceRecord {
  id           String   @id @default(uuid())
  tenantId     String
  vehicleId    String
  type         String   // scheduled, repair, inspection
  description  String
  costMinor    BigInt?
  currency     String  @default("MRU")
  odometerKm   Int?
  nextDueKm    Int?
  nextDueDate  DateTime?
  createdAt    DateTime @default(now())
  @@index([vehicleId, nextDueDate])
}

model TripTemplate {
  id              String   @id @default(uuid())
  tenantId        String
  route           String
  departureTime   String   // "08:00"
  arrivalTime     String?
  defaultVehicleId String?
  basePriceMinor  BigInt
  currency        String   @default("MRU")
  weekdays        Int[]    // [1,2,3,4,5]
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
}

model QuickAction {
  id          String   @id @default(uuid())
  tenantId    String
  tripId      String
  action      String   // start, arrive, add_passenger, remove_passenger, change_driver, change_vehicle, close_booking, print_manifest, share_manifest, log_issue
  performedById String
  metadata    Json?
  createdAt   DateTime @default(now())
  @@index([tripId, createdAt])
}
```

### Quick Actions — لوحة إجراءات الرحلة

```typescript
// transport/quick-actions.controller.ts
@Controller('trips/:id/actions')
export class QuickActionsController {
  @Post('start')
  startTrip(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.tripsService.updateStatus(id, req.user.tenantId, 'DEPARTED', req.user.id);
  }

  @Post('arrive')
  arriveTrip(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.tripsService.updateStatus(id, req.user.tenantId, 'ARRIVED', req.user.id);
  }

  @Post('boarding/:bookingId')
  boardPassenger(@Param() params: { id: string; bookingId: string }, @Req() req: AuthenticatedRequest) {
    return this.boardingService.confirm(params.bookingId, req.user.id, req.user.tenantId);
  }

  @Post('no-show/:bookingId')
  markNoShow(@Param() params: { id: string; bookingId: string }, @Req() req: AuthenticatedRequest) {
    return this.boardingService.markNoShow(params.bookingId, req.user.tenantId);
  }

  @Post('manifest/share')
  shareManifest(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shareTextService.buildManifestText(id, req.user.tenantId);
  }
}
```

### Daily Closing — إغلاق يومي

```typescript
// transport/daily-closing.service.ts
@Injectable()
export class DailyClosingService {
  async closeDay(tenantId: string, date: Date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(date); end.setHours(23, 59, 59, 999);

    const [trips, completed, cancelled, delayed, passengers, revenueAgg, expensesAgg] = await Promise.all([
      this.prisma.trip.count({ where: { tenantId, departureTime: { gte: start, lte: end } } }),
      this.prisma.trip.count({ where: { tenantId, status: 'ARRIVED', departureTime: { gte: start, lte: end } } }),
      this.prisma.trip.count({ where: { tenantId, status: 'CANCELLED', departureTime: { gte: start, lte: end } } }),
      this.prisma.trip.count({ where: { tenantId, status: 'DEPARTED', departureTime: { gte: start, lte: end } } }),
      this.prisma.booking.count({ where: { tenantId, status: 'CONFIRMED', createdAt: { gte: start, lte: end } } }),
      this.prisma.payment.aggregate({ where: { tenantId, status: 'COMPLETED', createdAt: { gte: start, lte: end } }, _sum: { amountMinor: true } }),
      this.prisma.expense.aggregate({ where: { tenantId, createdAt: { gte: start, lte: end } }, _sum: { amountMinor: true } }),
    ]);

    const revenue = revenueAgg._sum.amountMinor ?? 0n;
    const expenses = expensesAgg._sum.amountMinor ?? 0n;
    const net = revenue - expenses;

    return { trips, completed, cancelled, delayed, passengers, revenue, expenses, net };
  }
}
```

---

## 29. 🌍 اعتبارات موريتانيا المحلية

| الاعتبار | الحل |
|----------|------|
| العربية كواجهة أساسية | RTL افتراضي، خط Amiri في PDF |
| الفرنسية/الإنجليزية | ملفات i18n جاهزة (fix-critical-gaps قسم 19) |
| الحسانية/السوننكية/البولارية/الولوف | ملفات i18n للغات المحلية (fix-critical-gaps قسم 19) |
| MRU كوحدة أساسية | `Money` class + `CurrencyFormatService` (أعداد صحيحة) |
| تنسيق أرقام الهواتف المحلية | `ValidationService` مع نمط موريتانيا (8 أرقام) |
| دعم ضعف الاتصال | Offline-first في Flutter + `SyncQueue` + `ConflictResolver` |
| العمل Offline | إجراءات محلية مسجلة + مزامنة لاحقة |
| طباعة الإيصالات | `PrintService` + `PdfGeneration` + `ManifestGeneration` |
| المشاركة عبر الهاتف | `ShareTextService` (نص WhatsApp-friendly + QR) |
| Onboarding للشركة | Setup Wizard (معلومات الشركة→مركبة→سائق→خط→رحلة→حجز) |

---

## 30. 🗺️ خارطة الطريق المرحلية

```mermaid
gantt
  title خارطة طريق Timinit OS — المراحل
  dateFormat YYYY-MM-DD
  section الأساس
  تطبيق لوحات الإصلاح الثلاث :done, base, 2026-09-01, 7d
  section MVP النقل
  Quick Booking + Trip Status + Boarding :crit, mvp_trp, 2026-09-08, 14d
  QR Ticket + Manifest + Daily Closing :after mvp_trp, 14d
  section MVP السوق
  Listings + Search + Favorites :mvp_mkt, 2026-09-08, 14d
  Inquiry + Share + Report + Seller Profile :after mvp_mkt, 14d
  section الخدمات المشتركة
  AuditLog + GlobalSearch + QR + Idempotency :crit, shared, 2026-09-15, 10d
  FeatureFlags + RequestId + Health :after shared, 7d
  section المرحلة 2
  Saved Search + Price Alerts + Cash Register :phase2, 2026-10-01, 14d
  Recurring Trips + Templates + Offline Sync :after phase2, 14d
  section المرحلة 3
  Service Marketplace + RFQ + Quotes :phase3, 2026-10-20, 21d
  Seller Verification + Analytics + Escrow(لاحقًا) :after phase3, 21d
```

### ترتيب الأولوية — أعلى قيمة بأقل تعقيد

```mermaid
quadrantChart
  title أولويات الميزات: القيمة مقابل التعقيد
  x-axis تعقيد منخفض --> تعقيد عالٍ
  y-axis قيمة منخفضة --> قيمة عالية
  quadrant-1 افعل الآن
  quadrant-2 ركّز هنا
  quadrant-3 اختياري
  quadrant-4 أجّل
  "Quick Booking": [0.15, 0.95]
  "QR Ticket": [0.2, 0.9]
  "Global Search": [0.3, 0.92]
  "Audit Log": [0.25, 0.88]
  "Manifest": [0.18, 0.85]
  "Daily Closing": [0.22, 0.83]
  "Offline Sync": [0.75, 0.9]
  "Escrow Payments": [0.9, 0.6]
  "Service Marketplace": [0.55, 0.85]
  "Saved Search": [0.35, 0.7]
  "RFQ B2B": [0.7, 0.65]
```

---

## 31. 📊 التغطية: اللوحات السابقة vs الجديد هنا

| الخدمة/الميزة | fix-critical-gaps | fix-all-schema-sync | fix-remaining-features | جديد هنا |
|---------------|:-:|:-:|:-:|:-:|
| توحيد الكوكيز access_token | ✅ ق1 | ✅ ق3 | | |
| إزالة next-auth + AuthContext | ✅ ق2 | ✅ ق9 | | |
| المخطط الموحد (34 تعارض) | | ✅ كامل | | |
| RefreshToken familyId | ✅ ق4 | ✅ | | |
| Rate Limiting | ✅ ق5 | | | ✅ موحد كـShared |
| إزالة sessionStorage | ✅ ق6 | | | |
| TenantIsolation | ✅ ق7 | ✅ ق11 | | |
| Sandbox الدفع | ✅ ق8 | ✅ ق15 | | |
| خط Amiri العربي | ✅ ق9 | | | |
| إلغاء تلقائي للحجوزات | ✅ ق10 | | | |
| WebhookOutbox + Retry | ✅ ق11 | | | ✅ EventBus مكمّل |
| Redis Caching | ✅ ق12 | | | |
| قفل المقاعد FOR UPDATE | ✅ ق13 | | | |
| التسعير الديناميكي | ✅ ق14 | | | |
| FilesModule (Multer) | ✅ ق15 | | | ✅ DocumentExpiry + Attachment |
| Health Check متقدم | ✅ ق16 | | | ✅ Readiness + Maintenance |
| Graceful Shutdown | ✅ ق17 | | | |
| .env cleanup | ✅ ق18 | | | |
| i18n لغات محلية | ✅ ق19 | | | ✅ CurrencyFormat |
| Seed script | ✅ ق20 | ✅ ق14 | | |
| E2E tests | ✅ ق21 | ✅ ق16 | | |
| Dockerfile خط عربي | ✅ ق22 | | | |
| AuthService مُصحح | | ✅ ق3 | | |
| BookingsService مُصحح | | ✅ ق4 | | |
| 81 نوع any مستبدل | | ✅ ق10-13 | | |
| Frontend types/middleware | | ✅ ق7-9 | | |
| Coupon | | | ✅ ق2 | |
| Loyalty/Points | | | ✅ ق3 | |
| Referral | | | ✅ ق4 | |
| Reviews | | | ✅ ق5 | ✅ Reputation/ResponseRate |
| Wishlist/Favorites | | | ✅ ق6 | ✅ موحد كـShared |
| Support (Ticket) | | | ✅ ق7 | ✅ InternalNotes + Announcements |
| 2FA TOTP | | | ✅ ق8 | |
| PayLinks | | | ✅ ق9 | |
| FlashDeals | | | ✅ ق10 | |
| COD | | | ✅ ق11 | |
| Partial Payments | | | ✅ ق12 | |
| Guest Cart | | | ✅ ق14 | |
| جرس الإشعارات (UI) | | | ✅ ق13 | |
| ValidateNested | | | ✅ ق16 | |
| AppModule update | | | ✅ | |
| **Operation Engine موحد** | | | | ✅ جديد |
| **AuditLog + ActivityTimeline** | | | | ✅ جديد |
| **GlobalSearch موحد** | | | | ✅ جديد |
| **QR + ShareLink** | | | | ✅ جديد |
| **Idempotency + FeatureFlags** | | | | ✅ جديد |
| **Money class (amountMinor)** | | | | ✅ جديد |
| **Ledger + CashRegister + Expense** | | | | ✅ جديد |
| **LoginAttempt + DeviceSession + SecurityEvent** | | | | ✅ جديد |
| **SyncQueue + ConflictResolver (Offline)** | | | | ✅ جديد |
| **Boarding + No-show + MaintenanceRecord + TripTemplate** | | | | ✅ جديد |
| **Daily Closing + Quick Actions** | | | | ✅ جديد |
| **Listing + ServiceListing + ServiceRequest/Offer** | | | | ✅ جديد |
| **RecurringSchedule** | | | | ✅ جديد |
| **DuplicateDetection (بدون AI)** | | | | ✅ جديد |

---

## ⚡ خطوات التطبيق (بالتسلسل)

1. **المخطط أولًا** — أضف نماذج هذا الملف إلى المخطط الموحد في `fix-all-schema-sync` (قسم 1) + نماذج `fix-remaining-features` (قسم 1)
2. **الهجرة** — `npx prisma migrate dev --name platform-services`
3. **طبقة Shared/Core** — أنشئ `apps/api/src/shared/` وفق القسم 2 (هذه الأساس الذي يعتمد عليه كل شيء)
4. **نطاق Audit** — سجّل `AuditInterceptor` عالميًا في `main.ts` (قسم 10) — لأن كل ما يليه سيُسجَّل تلقائيًا
5. **نطاق Finance** — `Money` class + `LedgerService` (قسم 7) — قبل أي ميزة مالية
6. **Operation Engine** — `Operation` + `OperationEvent` (قسم 3) — ثم صمّم كل قطاع فوقها
7. **MVP النقل** — Quick Booking → Quick Actions → Boarding → QR Ticket → Daily Closing (قسم 28)
8. **MVP السوق** — Listings → Search → Favorites → Inquiry → Share (قسم 26)
9. **الخدمات المشتركة المتبقية** — Idempotency, FeatureFlags, RequestId, GlobalSearch (قسم 2)
10. **Offline Sync** — للموبايل فقط، بعد اكتمال MVP النقل (قسم 19)
11. **المرحلة 2 + 3** — حسب خارطة الطريق (قسم 30)

> القاعدة الذهبية: **لا تبني 100 ميزة دفعة واحدة.** أكمل حلقة التشغيل الأساسية أولًا (شركة→رحلة→مركبة→سائق→حجز→راكب→صعود→انطلاق→وصول→إيراد→إغلاق يومي)، ثم أضف الميزات الصغيرة فوقها.

---

## 📋 ملخص نهائي

```mermaid
mindmap
  root((Timinit OS))
    الإصلاحات
      fix-critical-gaps
      fix-all-schema-sync
      fix-remaining-features
    الخدمات المشتركة
      AuditLog
      GlobalSearch
      QR
      Money
      Notifications
      Files
    نطاقات الأعمال
      النقل
        Quick Booking
        Boarding
        Daily Closing
      السوق
        Listings
        Inquiry
        Seller Profile
      الخدمات
        ServiceRequest
        Offers
    محرك العمليات
      Operation
      OperationEvent
    موريتانيا
      عربي أساسي
      MRU أعداد صحيحة
      Offline-first
```

**النتيجة:** Timinit يصبح **نظام تشغيل** مبني على نطاقات منظّمة + طبقة خدمات مشتركة + محرك عمليات موحد، بدل مجموعة موديولات منفصلة. كل قطاع (نقل/سوق/خدمات) يعيد استخدام نفس البنية، وكل تعديل يُسجَّل تلقائيًا، وكل مبلغ يُخزَّن بأعداد صحيحة، وكل ميزة تُفعَّل تدريجيًا عبر Feature Flags.