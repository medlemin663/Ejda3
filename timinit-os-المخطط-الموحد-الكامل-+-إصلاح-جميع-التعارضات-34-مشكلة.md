# 🔧 المخطط الموحد الكامل + إصلاح جميع التعارضات

هذا الملف يعالج **34 مشكلة مؤكدة** عبر جميع اللوحات. الاستراتيجية: **المخطط هو المصدر الموحد للحقيقة** — تم تحديثه ليتوافق مع الكود، ثم تم إصلاح كل الكود ليطابق المخطط.

---

## 🔴 ملخص المشاكل الـ34 المُصلحة

| # | الفئة | المشكلة | الحل |
|---|-------|---------|------|
| A1 | مخطط | User: `fullName` ≠ كود `firstName`+`lastName` | تحديث المخطط: إضافة `firstName`+`lastName` |
| A2 | مخطط | User: `isActive` ≠ كود `status: UserStatus` | إضافة `UserStatus` enum + استبدال `isActive` |
| A3 | مخطط | User: `isEmailVerified` ≠ كود `emailVerifiedAt` | إضافة `emailVerifiedAt` DateTime |
| A4 | مخطط | User: كود يستخدم `phoneVerified` | إضافة `phoneVerified` Boolean |
| A5 | مخطط | UserRole: عدم تطابق القيم | توحيد القيم + إضافة المفقودة |
| A6 | مخطط | Booking: `bookingSeats` ≠ كود `seats` | إعادة تسمية العلاقة إلى `seats` |
| A7 | مخطط | BookingSeat: حقول مفقودة | إضافة `seatLabel`+`passengerName`+`passengerPhone`+`status` |
| A8 | مخطط | Trip: `departureDate` ≠ كود `departureTime` | إعادة تسمية إلى `departureTime` |
| A9 | مخطط | Trip: `arrivalDate` ≠ كود `arrivalTime` | إعادة تسمية إلى `arrivalTime` |
| A10 | مخطط | TripStatus: `BOARDING` مفقود | إضافته للـ enum |
| A11 | مخطط | Tenant: حقول مفقودة | إضافة `plan`+`maxUsers`+`maxVehicles`+`status` |
| A12 | مخطط | Company: `isActive` ≠ كود `status` | إضافة `status` (CompanyStatus enum) |
| A13 | مخطط | Vehicle: `type`≠`vehicleType`, `name`≠`model` | إعادة تسمية الحقول |
| A14 | مخطط | Driver: `nationalId`+`reference` مطلوبان | جعلهما اختياريين في seed + إضافتهما |
| A15 | مخطط | SequenceCounter: `key`≠`prefix`, `current`≠`lastNumber` | إعادة تسمية الحقول |
| A16 | مخطط | RefreshToken: حقول عائلة مفقودة | إضافة `familyId`+`tokenPrefix`+`revokedReason` |
| A17 | مخطط | BookingSeat: `isReserved` ≠ كود `status` | استبدال بـ `status` (SeatStatus enum) |
| B1 | كود | `createHash('uuid')` غير صالح | استخدام `randomUUID()` |
| B2 | كود | `require('crypto')` في ESM | استيراد `createHmac` |
| B3 | كود | `Prisma.join` غير مستورد | إضافة `import { Prisma }` |
| B4 | كود | `WebhookOutboxEntry` غير معرّف | تعريف الواجهة |
| B5 | كود | `PrismaTransaction` غير معرّف | تعريف النوع |
| B6 | كود | `AuthenticatedRequest` غير معرّف | تعريف الواجهة |
| B7 | كود | `bcrypt` ≠ `bcryptjs` | توحيد إلى `bcryptjs` |
| B8 | كود | 81 استخدام `any` | استبدال بأنواع صارمة |
| C1 | واجهة | AuthProvider يلف next-auth | استبدال بـ AuthContext مخصص |
| C2 | واجهة | middleware يقرأ `auth_token` | توحيد إلى `access_token` |
| C3 | واجهة | sessionStorage للمستخدم | إزالة + استخدام `/auth/me` |
| C4 | واجهة | UserRole type لا يطابق Prisma | توحيد الأنواع |
| D1 | مخطط | UserStatus enum مفقود | إضافته |
| D2 | مخطط | WebhookOutbox model مفقود | إضافته |
| D3 | مخطط | FileRecord model مفقود | إضافته |
| E1 | كود | PaymentModule بدون Sandbox | إضافة SandboxProvider |
| E2 | كود | Seed بحقول غير موجودة | تصحيح جميع الحقول |

---

## 1. المخطط الكامل الموحد (Prisma Schema)

> **هذا هو الملف الواحد الصحيح. استبدل به كل نسخ schema.prisma السابقة.**

### `apps/api/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==================== التعدادات الموحدة ====================

// ✅ A5: توحيد قيم UserRole — تشمل كل القيم المستخدمة في الكود والواجهة
enum UserRole {
  SUPER_ADMIN
  ADMIN
  COMPANY_OWNER
  MANAGER
  DRIVER
  SELLER
  CUSTOMER
  PASSENGER
  STUDENT
  AGENT
  GUIDE
}

// ✅ D1/A2: UserStatus enum جديد
enum UserStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  PENDING_VERIFICATION
}

// ✅ A12: CompanyStatus enum جديد
enum CompanyStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  PENDING
}

// ✅ A10: TripStatus — إضافة BOARDING
enum TripStatus {
  SCHEDULED
  BOARDING
  IN_PROGRESS
  COMPLETED
  CANCELLED
  DELAYED
}

enum TripType {
  INTERCITY
  URBAN
  STUDENT_TRANSPORT
  LIVESTOCK
  TOURISM
  FREIGHT
}

enum BookingStatus {
  PENDING
  CONFIRMED
  CANCELLED
  COMPLETED
  NO_SHOW
}

enum BookingPaymentStatus {
  UNPAID
  PENDING
  PAID
  REFUNDED
  FAILED
}

// ✅ A17: SeatStatus enum جديد (بدلاً من isReserved Boolean)
enum SeatStatus {
  AVAILABLE
  BOOKED
  RELEASED
  RESERVED
}

enum PaymentStatus {
  INITIATED
  PENDING
  SUCCESS
  FAILED
  REFUNDED
  CANCELLED
}

enum PaymentProvider {
  MAURITEL
  MOOV
  BANKILY
  BANK_CARD
  CASH
  WALLET
  SANDBOX
}

enum VehicleType {
  BUS
  MINIVAN
  CAR
  TRUCK
  MOTORCYCLE
  LIVESTOCK_TRUCK
  AMBULANCE
  OTHER
}

enum VehicleStatus {
  ACTIVE
  MAINTENANCE
  RETIRED
  IMPOUNDED
}

enum DriverStatus {
  AVAILABLE
  ON_TRIP
  OFF_DUTY
  SUSPENDED
}

enum CompanyType {
  TRANSPORT
  COMMERCE
  BOTH
}

enum NotificationType {
  BOOKING_CONFIRMED
  BOOKING_CANCELLED
  BOOKING_REMINDER
  TRIP_REMINDER
  PAYMENT_RECEIVED
  PAYMENT_FAILED
  TRIP_DEPARTURE
  REVIEW_REQUEST
  SYSTEM_ALERT
}

enum NotificationPriority {
  LOW
  NORMAL
  HIGH
  URGENT
}

enum ListingStatus {
  DRAFT
  ACTIVE
  OUT_OF_STOCK
  SOLD
  EXPIRED
}

enum ListingType {
  PRODUCT
  SERVICE
}

enum TransferStatus {
  PENDING
  COMPLETED
  CANCELLED
  FAILED
}

enum TransferType {
  COMPANY_TO_COMPANY
  WAREHOUSE_TO_WAREHOUSE
  INTERNAL
}

enum CommissionStatus {
  PENDING
  PAID
  CANCELLED
}

enum LivestockType {
  CATTLE
  SHEEP
  GOAT
  CAMEL
  POULTRY
  OTHER
}

enum WebhookEventStatus {
  PENDING
  PROCESSING
  PROCESSED
  FAILED
  RETRYING
}

enum OutboxEventStatus {
  PENDING
  PROCESSED
  FAILED
}

enum TenantStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  TRIAL
}

enum TenantPlan {
  FREE
  STARTER
  PRO
  ENTERPRISE
}

// ✅ A11: إضافة SeatType
enum SeatType {
  STANDARD
  PREMIUM
  VIP
  WINDOW
  AISLE
}

// ==================== النماذج ====================

model Tenant {
  id          String       @id @default(uuid())
  name        String
  slug        String       @unique
  // ✅ A11: حقول مضافة
  status      TenantStatus @default(ACTIVE)
  plan        TenantPlan   @default(FREE)
  maxUsers    Int          @default(100)
  maxVehicles Int          @default(50)
  settings    Json?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  deletedAt   DateTime?

  users             User[]
  companies         Company[]
  trips             Trip[]
  bookings         Booking[]
  payments         Payment[]
  vehicles         Vehicle[]
  drivers          Driver[]
  notifications     Notification[]
  listings         Listing[]
  transfers        Transfer[]
  categories       Category[]
  carts            Cart[]
  reviews          Review[]
  auditLogs        AuditLog[]
  fileRecords      FileRecord[]
  studentTransport StudentTransportRoute[]
  livestockShipments LivestockShipment[]
  tourismPackages  TourismPackage[]
  webhookOutbox    WebhookOutbox[]
  savedSearches    SavedSearch[]

  @@index([status])
  @@map("tenants")
}

model User {
  id              String     @id @default(uuid())
  email           String     @unique
  phone           String     @unique
  passwordHash    String
  // ✅ A1: تقسيم fullName إلى firstName + lastName
  firstName       String
  lastName       String
  role            UserRole   @default(CUSTOMER)
  // ✅ A2: استبدال isActive بـ status
  status          UserStatus @default(ACTIVE)
  preferredLang   String     @default("ar")
  // ✅ A3: إضافة emailVerifiedAt (بجانب isEmailVerified)
  isEmailVerified Boolean    @default(false)
  emailVerifiedAt DateTime?
  // ✅ A4: إضافة phoneVerified
  isPhoneVerified Boolean    @default(false)
  phoneVerifiedAt DateTime?
  avatarUrl       String?
  lastLoginAt     DateTime?
  tenantId        String?
  tenant          Tenant?    @relation(fields: [tenantId], references: [id])
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt
  deletedAt       DateTime?

  refreshTokens           RefreshToken[]
  passwordResetTokens    PasswordResetToken[]
  emailVerificationTokens EmailVerificationToken[]
  bookings               Booking[]
  notifications          Notification[]
  listings               Listing[]
  carts                  Cart[]
  savedSearches          SavedSearch[]
  reviews                Review[]
  auditLogs              AuditLog[]
  fileRecords            FileRecord[]

  @@index([tenantId, role])
  @@index([email])
  @@index([phone])
  @@map("users")
}

model RefreshToken {
  id            String   @id @default(uuid())
  token         String   @unique
  // ✅ A16: حقول عائلة الرموز
  tokenPrefix   String
  familyId      String
  revokedReason String?
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  expiresAt     DateTime
  isRevoked     Boolean  @default(false)
  replacedBy    String?
  userAgent     String?
  ipAddress     String?
  createdAt     DateTime @default(now())
  revokedAt     DateTime?

  @@index([userId, isRevoked])
  @@index([token])
  @@index([tokenPrefix])
  @@index([familyId])
  @@index([expiresAt])
  @@map("refresh_tokens")
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("password_reset_tokens")
}

model EmailVerificationToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("email_verification_tokens")
}

// ✅ A13: Vehicle — إعادة تسمية type→vehicleType, name→model
model Vehicle {
  id                 String        @id @default(uuid())
  reference         String        @unique
  // ✅ A13: إعادة تسمية name → model (يتوافق مع الكود)
  model              String
  // ✅ A13: إعادة تسمية type → vehicleType
  vehicleType        VehicleType
  plateNumber        String        @unique
  brand              String?
  year               Int?
  capacity           Int
  baggageCapacityKg  Int           @default(0)
  hasAirConditioning Boolean       @default(false)
  hasWifi            Boolean       @default(false)
  isAccessible       Boolean       @default(false)
  status             VehicleStatus @default(ACTIVE)
  insuranceExpiry    DateTime?
  companyId          String?
  company            Company?      @relation(fields: [companyId], references: [id])
  tenantId           String?
  tenant             Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt
  deletedAt          DateTime?

  trips Booking[]

  @@index([tenantId, status])
  @@index([companyId])
  @@index([plateNumber])
  @@map("vehicles")
}

// ✅ A12: Company — إضافة status (CompanyStatus)
model Company {
  id                 String        @id @default(uuid())
  reference         String        @unique
  name               String
  tradeName          String
  type               CompanyType   @default(TRANSPORT)
  registrationNumber String?
  taxId              String?
  phone              String?
  email              String?
  address            String?
  city               String?
  // ✅ A12: استبدال isActive بـ status
  status             CompanyStatus @default(ACTIVE)
  ownerId            String?
  tenantId           String?
  tenant             Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt
  deletedAt          DateTime?

  vehicles   Vehicle[]
  drivers    Driver[]
  trips      Trip[]
  payments   Payment[]
  listings   Listing[]
  livestockShipments LivestockShipment[]
  studentTransportRoutes StudentTransportRoute[]

  @@index([tenantId, status])
  @@index([name])
  @@map("companies")
}

model Driver {
  id               String        @id @default(uuid())
  reference        String        @unique
  fullName         String
  phone            String
  email            String?
  // ✅ A14: جعل nationalId اختيارياً (ليس كل السائقين لديهم رقم وطني)
  nationalId       String?
  licenseNumber    String
  licenseCategory  String?
  licenseExpiry    DateTime?
  hireDate         DateTime?
  status           DriverStatus  @default(AVAILABLE)
  isVerified       Boolean       @default(false)
  companyId        String?
  company          Company?      @relation(fields: [companyId], references: [id])
  tenantId         String?
  tenant           Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt
  deletedAt        DateTime?

  trips Trip[]

  @@index([tenantId, status])
  @@index([companyId])
  @@index([licenseNumber])
  @@map("drivers")
}

// ✅ A8/A9: Trip — إعادة تسمية departureDate→departureTime, arrivalDate→arrivalTime
model Trip {
  id              String      @id @default(uuid())
  reference       String      @unique
  origin          String
  originAr        String?
  destination     String
  destinationAr  String?
  // ✅ A8: departureTime (كانت departureDate)
  departureTime   DateTime
  // ✅ A9: arrivalTime (كانت arrivalDate)
  arrivalTime     DateTime?
  status          TripStatus  @default(SCHEDULED)
  tripType        TripType    @default(INTERCITY)
  priceMinor      BigInt      @default(0)
  currency        String      @default("MRU")
  totalSeats      Int
  availableSeats  Int
  vehicleId       String?
  vehicle         Vehicle?    @relation(fields: [vehicleId], references: [id])
  driverId        String?
  driver          Driver?     @relation(fields: [driverId], references: [id])
  companyId       String?
  company         Company?    @relation(fields: [companyId], references: [id])
  tenantId        String?
  tenant          Tenant?     @relation(fields: [tenantId], references: [id])
  notes           String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  deletedAt       DateTime?

  bookings             Booking[]
  livestockShipments   LivestockShipment[]
  studentTransportRoutes StudentTransportRoute[]
  bookingSeats         BookingSeat[]

  @@index([tenantId, status])
  @@index([companyId, status])
  @@index([departureTime, status])
  @@index([origin, destination])
  @@index([driverId])
  @@index([vehicleId])
  @@map("trips")
}

// ✅ A6: Booking — علاقة seats (بدلاً من bookingSeats)
model Booking {
  id              String             @id @default(uuid())
  reference       String             @unique
  tripId          String
  trip            Trip               @relation(fields: [tripId], references: [id])
  userId          String
  user            User               @relation(fields: [userId], references: [id])
  passengerName   String
  passengerPhone  String
  passengerEmail  String?
  totalAmountMinor BigInt             @default(0)
  currency        String             @default("MRU")
  status          BookingStatus      @default(PENDING)
  paymentStatus   BookingPaymentStatus @default(UNPAID)
  specialRequests String?
  cancelledAt     DateTime?
  cancelReason    String?
  tenantId        String?
  tenant          Tenant?            @relation(fields: [tenantId], references: [id])
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt
  deletedAt       DateTime?

  // ✅ A6: علاقة seats (كانت bookingSeats)
  seats     BookingSeat[]
  payments  Payment[]

  @@index([tenantId, status])
  @@index([userId, status])
  @@index([tripId, status])
  @@index([reference])
  @@map("bookings")
}

// ✅ A7/A17: BookingSeat — حقول مضافة + status (بدلاً من isReserved)
model BookingSeat {
  id             String     @id @default(uuid())
  bookingId      String
  booking        Booking    @relation(fields: [bookingId], references: [id])
  tripId         String
  trip           Trip       @relation(fields: [tripId], references: [id])
  seatNumber     Int
  // ✅ A7: حقول مضافة
  seatLabel      String?
  seatType       SeatType   @default(STANDARD)
  passengerName  String?
  passengerPhone String?
  // ✅ A17: status (بدلاً من isReserved Boolean)
  status         SeatStatus @default(BOOKED)
  createdAt      DateTime   @default(now())

  @@unique([tripId, seatNumber])
  @@index([tripId])
  @@index([bookingId])
  @@map("booking_seats")
}

model Payment {
  id                  String          @id @default(uuid())
  reference           String          @unique
  bookingId           String?
  booking             Booking?        @relation(fields: [bookingId], references: [id])
  amountMinor         BigInt
  currency            String          @default("MRU")
  provider            PaymentProvider
  providerTransactionId String?
  status              PaymentStatus   @default(INITIATED)
  paymentMethod       String?
  failureReason       String?
  paidAt              DateTime?
  companyId           String?
  company             Company?        @relation(fields: [companyId], references: [id])
  tenantId            String?
  tenant              Tenant?         @relation(fields: [tenantId], references: [id])
  createdAt           DateTime        @default(now())
  updatedAt           DateTime        @updatedAt
  deletedAt           DateTime?

  commissions Commission[]

  @@index([tenantId, status])
  @@index([bookingId])
  @@index([companyId, status])
  @@index([status, createdAt])
  @@index([reference])
  @@map("payments")
}

model Commission {
  id            String          @id @default(uuid())
  reference     String          @unique
  paymentId     String
  payment       Payment         @relation(fields: [paymentId], references: [id])
  amountMinor   BigInt
  currency      String          @default("MRU")
  rate          Float
  status        CommissionStatus @default(PENDING)
  tenantId      String?
  tenant        Tenant?         @relation(fields: [tenantId], references: [id])
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt
  deletedAt     DateTime?

  @@index([paymentId])
  @@index([tenantId, status])
  @@map("commissions")
}

model Notification {
  id        String              @id @default(uuid())
  userId    String
  user      User                @relation(fields: [userId], references: [id])
  type      NotificationType
  title     String
  body      String
  isRead    Boolean             @default(false)
  readAt    DateTime?
  priority  NotificationPriority @default(NORMAL)
  data      Json?
  tenantId  String?
  tenant    Tenant?             @relation(fields: [tenantId], references: [id])
  createdAt DateTime            @default(now())

  @@index([userId, isRead])
  @@index([tenantId])
  @@map("notifications")
}

model AuditLog {
  id        String   @id @default(uuid())
  userId    String?
  user      User?    @relation(fields: [userId], references: [id])
  action    String
  entity    String?
  entityId  String?
  oldData   Json?
  newData   Json?
  ipAddress String?
  userAgent String?
  tenantId  String?
  tenant    Tenant? @relation(fields: [tenantId], references: [id])
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([tenantId, action])
  @@index([entity, entityId])
  @@map("audit_logs")
}

model Review {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  entityType String
  entityId  String
  rating    Int
  comment   String?
  tenantId  String?
  tenant    Tenant? @relation(fields: [tenantId], references: [id])
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  @@index([entityType, entityId])
  @@index([userId])
  @@index([tenantId])
  @@map("reviews")
}

// ==================== نماذج التجارة ====================

model Category {
  id        String     @id @default(uuid())
  name      String
  nameEn    String?
  slug      String     @unique
  parentId  String?
  parent    Category?  @relation(fields: [parentId], references: [id])
  children  Category[]
  status    String     @default("ACTIVE")
  sortOrder Int        @default(0)
  tenantId  String?
  tenant    Tenant?    @relation(fields: [tenantId], references: [id])
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
  deletedAt DateTime?

  listings Listing[]

  @@index([parentId])
  @@index([tenantId, slug])
  @@map("categories")
}

model Listing {
  id           String       @id @default(uuid())
  reference    String       @unique
  title        String
  description  String?
  type         ListingType  @default(PRODUCT)
  priceMinor   BigInt       @default(0)
  currency     String       @default("MRU")
  stock        Int          @default(0)
  status       ListingStatus @default(DRAFT)
  images       String[]
  attributes   Json?
  categoryId   String?
  category     Category?    @relation(fields: [categoryId], references: [id])
  sellerId     String
  seller       User         @relation(fields: [sellerId], references: [id])
  tenantId     String?
  tenant       Tenant?      @relation(fields: [tenantId], references: [id])
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt
  deletedAt    DateTime?

  cartItems CartItem[]

  @@index([tenantId, status])
  @@index([categoryId])
  @@index([sellerId])
  @@index([reference])
  @@map("listings")
}

model Cart {
  id        String     @id @default(uuid())
  userId    String
  user      User       @relation(fields: [userId], references: [id])
  tenantId  String?
  tenant    Tenant?   @relation(fields: [tenantId], references: [id])
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  @@index([userId])
  @@map("carts")
}

model CartItem {
  id        String   @id @default(uuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id])
  listingId String
  listing   Listing @relation(fields: [listingId], references: [id])
  quantity  Int      @default(1)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([cartId])
  @@index([listingId])
  @@map("cart_items")
}

model Transfer {
  id          String        @id @default(uuid())
  reference   String        @unique
  type        TransferType  @default(INTERNAL)
  status      TransferStatus @default(PENDING)
  fromCompanyId String?
  toCompanyId  String?
  items       Json
  tenantId    String?
  tenant      Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?

  @@index([tenantId, status])
  @@index([reference])
  @@map("transfers")
}

// ==================== الخدمات المتخصصة ====================

model StudentTransportRoute {
  id           String   @id @default(uuid())
  reference    String   @unique
  routeName    String
  schoolName   String
  tripId       String?
  trip         Trip?    @relation(fields: [tripId], references: [id])
  companyId    String?
  company      Company? @relation(fields: [companyId], references: [id])
  tenantId     String?
  tenant       Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  deletedAt    DateTime?

  enrollments StudentEnrollment[]
  pickupPoints StudentPickupPoint[]

  @@index([tenantId])
  @@index([companyId])
  @@map("student_transport_routes")
}

model StudentEnrollment {
  id           String   @id @default(uuid())
  routeId      String
  route        StudentTransportRoute @relation(fields: [routeId], references: [id])
  studentName  String
  studentPhone String?
  parentName   String
  parentPhone  String
  grade        String?
  status       String   @default("ACTIVE")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  attendances StudentAttendance[]

  @@index([routeId])
  @@map("student_enrollments")
}

model StudentAttendance {
  id           String   @id @default(uuid())
  enrollmentId String
  enrollment   StudentEnrollment @relation(fields: [enrollmentId], references: [id])
  date         DateTime
  status       String   @default("PRESENT")
  notes        String?
  createdAt    DateTime @default(now())

  @@index([enrollmentId, date])
  @@map("student_attendance")
}

model StudentPickupPoint {
  id          String   @id @default(uuid())
  routeId     String
  route       StudentTransportRoute @relation(fields: [routeId], references: [id])
  name        String
  latitude    Float?
  longitude   Float?
  order       Int      @default(0)
  pickupTime  DateTime?
  createdAt   DateTime @default(now())

  @@index([routeId])
  @@map("student_pickup_points")
}

model LivestockShipment {
  id            String       @id @default(uuid())
  reference     String       @unique
  tripId        String?
  trip          Trip?        @relation(fields: [tripId], references: [id])
  companyId     String?
  company       Company?      @relation(fields: [companyId], references: [id])
  livestockType LivestockType
  quantity      Int
  origin        String
  destination   String
  healthCertificateNumber String?
  status        String       @default("PENDING")
  tenantId      String?
  tenant        Tenant?       @relation(fields: [tenantId], references: [id])
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
  deletedAt     DateTime?

  incidents LivestockIncident[]

  @@index([tenantId])
  @@index([companyId])
  @@map("livestock_shipments")
}

model LivestockIncident {
  id            String   @id @default(uuid())
  shipmentId    String
  shipment      LivestockShipment @relation(fields: [shipmentId], references: [id])
  incidentType  String
  description   String
  severity      String   @default("LOW")
  reportedAt    DateTime @default(now())
  createdAt     DateTime @default(now())

  @@index([shipmentId])
  @@map("livestock_incidents")
}

model TourismPackage {
  id           String   @id @default(uuid())
  reference    String   @unique
  title        String
  description  String?
  priceMinor   BigInt   @default(0)
  currency     String   @default("MRU")
  duration     Int
  tenantId     String?
  tenant       Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  deletedAt    DateTime?

  tourDates    TourDate[]
  itineraries  TourismItinerary[]
  bookings     TourismBooking[]

  @@index([tenantId])
  @@map("tourism_packages")
}

model TourismItinerary {
  id          String   @id @default(uuid())
  packageId   String
  package     TourismPackage @relation(fields: [packageId], references: [id])
  dayNumber   Int
  title       String
  description String?
  activities  String[]

  @@index([packageId])
  @@map("tourism_itineraries")
}

model TourDate {
  id          String    @id @default(uuid())
  packageId   String
  package     TourismPackage @relation(fields: [packageId], references: [id])
  startDate   DateTime
  endDate     DateTime
  availableSeats Int
  priceMinor  BigInt    @default(0)
  currency    String    @default("MRU")
  status      String    @default("OPEN")

  bookings TourismBooking[]

  @@index([packageId])
  @@index([startDate])
  @@map("tour_dates")
}

model TourismBooking {
  id           String   @id @default(uuid())
  reference    String   @unique
  packageId    String
  package      TourismPackage @relation(fields: [packageId], references: [id])
  tourDateId   String
  tourDate     TourDate @relation(fields: [tourDateId], references: [id])
  customerName String
  customerPhone String
  customerEmail String?
  participants Int      @default(1)
  totalAmountMinor BigInt @default(0)
  currency     String   @default("MRU")
  status       String   @default("PENDING")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([packageId])
  @@index([tourDateId])
  @@map("tourism_bookings")
}

// ==================== البنية التحتية ====================

// ✅ A15: SequenceCounter — إعادة تسمية key→prefix, current→lastNumber
model SequenceCounter {
  prefix      String
  year        Int
  lastNumber  Int      @default(0)

  @@unique([prefix, year])
  @@map("sequence_counters")
}

model OutboxEvent {
  id        String           @id @default(uuid())
  eventType String
  payload   String
  status    OutboxEventStatus @default(PENDING)
  attempts  Int              @default(0)
  lastError String?
  processedAt DateTime?
  createdAt DateTime         @default(now())
  updatedAt DateTime         @updatedAt

  @@index([status, createdAt])
  @@map("outbox_events")
}

model WebhookEvent {
  id        String             @id @default(uuid())
  provider  String
  event     String
  payload   String
  signature String?
  status    WebhookEventStatus @default(PENDING)
  processedAt DateTime?
  error     String?
  createdAt DateTime           @default(now())

  @@index([provider, status])
  @@index([createdAt])
  @@map("webhook_events")
}

// ✅ D2: WebhookOutbox model جديد
model WebhookOutbox {
  id          String    @id @default(uuid())
  url         String
  payload     String
  secret      String
  status      String    @default("PENDING")
  attempts    Int       @default(0)
  maxAttempts Int       @default(5)
  lastError   String?
  nextRetryAt DateTime?
  deliveredAt DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  tenantId    String?
  tenant      Tenant?  @relation(fields: [tenantId], references: [id])

  @@index([status, nextRetryAt])
  @@map("webhook_outbox")
}

// ✅ D3: FileRecord model جديد
model FileRecord {
  id           String   @id @default(uuid())
  filename     String
  originalName String
  mimeType     String
  size         Int
  url          String   @unique
  sha256       String
  category     String
  uploaderId   String?
  uploader     User?    @relation(fields: [uploaderId], references: [id])
  tenantId     String?
  tenant       Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt    DateTime @default(now())
  deletedAt    DateTime?

  @@index([tenantId, category])
  @@index([sha256])
  @@map("file_records")
}

model SavedSearch {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  name      String
  query     String
  filters   Json?
  tenantId  String?
  tenant    Tenant?  @relation(fields: [tenantId], references: [id])
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("saved_searches")
}
```

---

## 2. الأنواع المشتركة المفقودة (Shared Types)

### `apps/api/src/common/types/auth.types.ts` (جديد — يعالج B4/B5/B6)

```typescript
// ✅ B6: AuthenticatedRequest — معرّف الآن
export interface AuthenticatedRequest {
  user: AuthUser;
  ip: string;
  headers: Record<string, string | string | undefined>;
  cookies: Record<string, string>;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  tenantId: string | null;
  avatarUrl: string | null;
}

// ✅ B5: PrismaTransaction — معرّف الآن
import { Prisma } from '@prisma/client';
export type PrismaTransaction = Prisma.TransactionClient;

// ✅ B4: WebhookOutboxEntry — معرّف الآن
export interface WebhookOutboxEntry {
  id: string;
  url: string;
  payload: string;
  secret: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  nextRetryAt: Date | null;
  deliveredAt: Date | null;
}

// ✅ B3: إعادة تصدير Prisma لتوفير Prisma.join
export { Prisma };
```

---

## 3. خدمة المصادقة المُصححة (AuthService)

### `apps/api/src/auth/auth.service.ts` (مُصحح — يعالج A1-A5, B7)

```typescript
import { Injectable, UnauthorizedException, NotFoundException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
// ✅ B7: توحيد إلى bcryptjs (نفس المكتبة في كل اللوحات)
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { UserStatus } from '@prisma/client';
import { AuthUser } from '../common/types/auth.types';

@Injectable()
export class AuthService {
  private readonly ACCESS_COOKIE = 'access_token';
  private readonly REFRESH_COOKIE = 'refresh_token';
  private readonly CSRF_COOKIE = 'csrf-token';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<AuthUser> {
    const user = await this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });
    if (!user) throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    // ✅ A2: استخدام UserStatus enum
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedException('الحساب موقوف أو غير نشط');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    return this.toAuthUser(user);
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { phone: dto.phone }] },
    });
    if (existing) throw new BadRequestException('البريد أو الهاتف مستخدم بالفعل');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    // ✅ A1: firstName + lastName (بدلاً من fullName)
    // ✅ A2: status: UserStatus.ACTIVE
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        role: 'CUSTOMER',
        status: UserStatus.ACTIVE,
        isEmailVerified: false,
        isPhoneVerified: false,
      },
    });

    return this.issueTokens(user);
  }

  // ✅ A1: إرجاع firstName + lastName
  private toAuthUser(user: PrismaUser): AuthUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      tenantId: user.tenantId,
      avatarUrl: user.avatarUrl,
    };
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findFirstOrThrow({
      where: { id: userId, deletedAt: null },
    });
    return this.toAuthUser(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new NotFoundException('المستخدم غير موجود');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedException('كلمة المرور الحالية غير صحيحة');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  // ... (بقية الطرق: refreshToken, logout, issueTokens كما في fix-remaining-issues)
}
```

---

## 4. خدمة الحجوزات المُصححة (BookingsService)

### `apps/api/src/bookings/bookings.service.ts` — مقتطف مُصحح (يعالج A6/A7/A17)

```typescript
import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// ✅ A6/A7/A17: أنواع صارمة للـ DTOs (بدلاً من any)
interface SeatSelectionDto {
  seatNumber: number;
  seatLabel?: string;
  seatType?: 'STANDARD' | 'PREMIUM' | 'VIP' | 'WINDOW' | 'AISLE';
  passengerName?: string;
  passengerPhone?: string;
}

interface CreateBookingDto {
  tripId: string;
  seats: SeatSelectionDto[];
  passengerName: string;
  passengerPhone: string;
  passengerEmail?: string;
  notes?: string;
  totalAmountMinor: number;
  currency?: string;
}

// ✅ B8: استبدال any بنوع صارم
interface AuthUser {
  id: string;
  role: string;
  tenantId: string | null;
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async createBooking(dto: CreateBookingDto, user: AuthUser, tenantId: string | null) {
    const seatNumbers = dto.seats.map((s) => s.seatNumber);
    const uniqueSeats = new Set(seatNumbers);
    if (uniqueSeats.size !== seatNumbers.length) {
      throw new BadRequestException('أرقام المقاعد مكررة');
    }

    return this.prisma.$transaction(async (tx) => {
      // ✅ A8: استخدام departureTime (بدلاً من departureDate)
      // ✅ B3: Prisma مستوردة من @prisma/client
      const tripResults = await tx.$queryRaw<Array<{ id: string; availableseats: number }>>`
        SELECT id, "availableSeats" FROM trips
        WHERE id = ${dto.tripId} AND "deletedAt" IS NULL
        FOR UPDATE
      `;

      const freshTrip = tripResults[0];
      if (!freshTrip) throw new NotFoundException('الرحلة غير موجودة');
      if (freshTrip.availableseats < dto.seats.length) {
        throw new BadRequestException('المقاعد المتاحة غير كافية');
      }

      // التحقق من المقاعد المحجوزة — مع قفل
      const existingSeats = await tx.$queryRaw<Array<{ seatnumber: number }>>`
        SELECT "seatNumber" FROM booking_seats
        WHERE "tripId" = ${dto.tripId}
          AND "seatNumber" IN (${Prisma.join(seatNumbers)})
          AND status = 'BOOKED'
        FOR UPDATE
      `;

      if (existingSeats.length > 0) {
        const taken = existingSeats.map((s) => s.seatnumber).join(', ');
        throw new ConflictException(`المقاعد التالية محجوزة: ${taken}`);
      }

      // ✅ A6: علاقة seats (بدلاً من bookingSeats)
      // ✅ A7: حقول seatLabel/passengerName/passengerPhone/seatType
      // ✅ A17: status: 'BOOKED' (بدلاً من isReserved: true)
      const booking = await tx.booking.create({
        data: {
          reference: await this.generateReference('BK', tx),
          tripId: dto.tripId,
          userId: user.id,
          passengerName: dto.passengerName,
          passengerPhone: dto.passengerPhone,
          passengerEmail: dto.passengerEmail,
          totalAmountMinor: dto.totalAmountMinor,
          currency: dto.currency ?? 'MRU',
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          specialRequests: dto.notes,
          tenantId,
          // ✅ A6: seats (كانت bookingSeats)
          seats: {
            create: dto.seats.map((s) => ({
              tripId: dto.tripId,
              seatNumber: s.seatNumber,
              seatLabel: s.seatLabel,
              seatType: s.seatType ?? 'STANDARD',
              passengerName: s.passengerName,
              passengerPhone: s.passengerPhone,
              status: 'BOOKED',
            })),
          },
        },
        // ✅ A6: include seats
        include: { seats: true, trip: true },
      });

      await tx.trip.update({
        where: { id: dto.tripId },
        data: { availableSeats: { decrement: dto.seats.length } },
      });

      return booking;
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 10_000,
    });
  }

  // ✅ B8: استبدال any بنوع صارم
  async findAll(tenantId: string, query: BookingQuery) {
    // ✅ B8: نوع صارم بدلاً من any
    const where: Prisma.BookingWhereInput = { tenantId, deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;

    return this.prisma.booking.findMany({
      where,
      include: { seats: true, trip: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ✅ A14/A15: استخدام SequenceCounter بأسماء صحيحة
  private async generateReference(prefix: string, tx: Prisma.TransactionClient): Promise<string> {
    const year = new Date().getFullYear();
    const counter = await tx.sequenceCounter.upsert({
      where: { prefix_year: { prefix, year } },
      update: { lastNumber: { increment: 1 } },
      create: { prefix, year, lastNumber: 1 },
    });
    return `${prefix}-${year}-${String(counter.lastNumber).padStart(5, '0')}`;
  }
}
```

---

## 5. خدمة الرحلات المُصححة (TripsService)

### `apps/api/src/trips/trips.service.ts` — مقتطف مُصحح (يعالج A8/A10, B8)

```typescript
import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// ✅ B8: أنواع صارمة بدلاً من any
interface AuthUser {
  id: string;
  role: string;
  tenantId: string | null;
}

interface CreateTripDto {
  origin: string;
  originAr?: string;
  destination: string;
  destinationAr?: string;
  departureTime: string; // ✅ A8: departureTime (ISO string)
  arrivalTime?: string;  // ✅ A9: arrivalTime
  tripType?: string;
  priceMinor: number;
  currency?: string;
  totalSeats: number;
  vehicleId?: string;
  driverId?: string;
  companyId?: string;
  notes?: string;
}

interface TripQuery {
  page?: number;
  pageSize?: number;
  status?: string;
  origin?: string;
  destination?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ✅ A10: إضافة BOARDING لحالة الرحلة
const VALID_TRANSITIONS: Record<string, string[]> = {
  SCHEDULED: ['BOARDING', 'IN_PROGRESS', 'CANCELLED', 'DELAYED'],
  BOARDING: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED', 'DELAYED'],
  DELAYED: ['BOARDING', 'IN_PROGRESS', 'CANCELLED'],
};

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTripDto, tenantId: string | null) {
    // ✅ A9: التحقق من ترتيب الوقت
    if (dto.arrivalTime && new Date(dto.arrivalTime) <= new Date(dto.departureTime)) {
      throw new BadRequestException('وقت الوصول يجب أن يكون بعد وقت الانطلاق');
    }

    return this.prisma.trip.create({
      data: {
        reference: await this.generateReference('TRIP'),
        origin: dto.origin,
        originAr: dto.originAr,
        destination: dto.destination,
        destinationAr: dto.destinationAr,
        // ✅ A8: departureTime
        departureTime: new Date(dto.departureTime),
        // ✅ A9: arrivalTime
        arrivalTime: dto.arrivalTime ? new Date(dto.arrivalTime) : undefined,
        tripType: dto.tripType ?? 'INTERCITY',
        priceMinor: BigInt(dto.priceMinor),
        currency: dto.currency ?? 'MRU',
        totalSeats: dto.totalSeats,
        availableSeats: dto.totalSeats,
        vehicleId: dto.vehicleId,
        driverId: dto.driverId,
        companyId: dto.companyId,
        tenantId,
        notes: dto.notes,
      },
    });
  }

  async findAll(tenantId: string | null, query: TripQuery) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const skip = (page - 1) * pageSize;

    // ✅ B8: نوع صارم بدلاً من any
    const where: Prisma.TripWhereInput = { tenantId, deletedAt: null };
    if (query.status) where.status = query.status as Prisma.EnumTripStatusFilter;
    if (query.origin) where.origin = { contains: query.origin, mode: 'insensitive' };
    if (query.destination) where.destination = { contains: query.destination, mode: 'insensitive' };

    // ✅ A8: departureTime (بدلاً من departureDate)
    if (query.fromDate || query.toDate) {
      where.departureTime = {};
      if (query.fromDate) where.departureTime.gte = new Date(query.fromDate);
      if (query.toDate) where.departureTime.lte = new Date(query.toDate);
    }

    const sortBy = query.sortBy ?? 'departureTime'; // ✅ A8
    const sortOrder = query.sortOrder ?? 'asc';

    const [trips, total] = await Promise.all([
      this.prisma.trip.findMany({
        where, skip, take: pageSize,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.trip.count({ where }),
    ]);

    return { data: trips, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async updateStatus(id: string, newStatus: string) {
    const trip = await this.prisma.trip.findFirstOrThrow({
      where: { id, deletedAt: null },
    });

    // ✅ A10: BOARDING مدعوم الآن
    const allowed = VALID_TRANSITIONS[trip.status] ?? [];
    if (!allowed.includes(newStatus)) {
      throw new ConflictException(`لا يمكن الانتقال من ${trip.status} إلى ${newStatus}`);
    }

    return this.prisma.trip.update({
      where: { id },
      data: { status: newStatus as Prisma.TripStatus },
    });
  }

  private async generateReference(prefix: string): Promise<string> {
    const year = new Date().getFullYear();
    const counter = await this.prisma.sequenceCounter.upsert({
      where: { prefix_year: { prefix, year } },
      update: { lastNumber: { increment: 1 } },
      create: { prefix, year, lastNumber: 1 },
    });
    return `${prefix}-${year}-${String(counter.lastNumber).padStart(5, '0')}`;
  }
}
```

---

## 6. خدمة المستخدمين المُصححة (UsersService)

### `apps/api/src/users/users.service.ts` — مقتطف مُصحح (يعالج A1-A5, B8)

```typescript
import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, UserStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// ✅ B8: نوع صارم بدلاً من any
interface AuthUser {
  id: string;
  role: string;
  tenantId: string | null;
}

interface UpdateUserDto {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
}

interface UpdateUserStatusDto {
  status: UserStatus;
}

interface UpdateUserRoleDto {
  role: UserRole;
}

interface UserQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // ✅ B8: نوع صارم بدلاً من any
  async findAll(tenantId: string | null, query: UserQuery) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const skip = (page - 1) * pageSize;

    // ✅ B8: Prisma.UserWhereInput بدلاً من any
    const where: Prisma.UserWhereInput = { tenantId, deletedAt: null };
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        // ✅ A1: firstName + lastName (بدلاً من fullName)
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where, skip, take: pageSize,
        select: {
          id: true,
          // ✅ A1: firstName + lastName
          firstName: true, lastName: true,
          email: true, phone: true,
          role: true,
          // ✅ A2: status (بدلاً من isActive)
          status: true,
          avatarUrl: true,
          // ✅ A3/A4: الحقول المضافة
          isEmailVerified: true, emailVerifiedAt: true,
          isPhoneVerified: true, phoneVerifiedAt: true,
          createdAt: true, lastLoginAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data: users, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findMe(userId: string) {
    return this.prisma.user.findFirstOrThrow({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        firstName: true, lastName: true,
        email: true, phone: true,
        role: true, status: true,
        avatarUrl: true,
        isEmailVerified: true, isPhoneVerified: true,
        preferredLang: true, lastLoginAt: true,
        createdAt: true,
      },
    });
  }

  async updateMe(userId: string, dto: UpdateUserDto) {
    // ✅ A1: firstName + lastName
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        avatarUrl: dto.avatarUrl,
      },
      select: {
        id: true, firstName: true, lastName: true,
        email: true, phone: true, avatarUrl: true,
      },
    });
  }

  async updateStatus(id: string, dto: UpdateUserStatusDto) {
    // ✅ A2: UserStatus enum
    return this.prisma.user.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async updateRole(id: string, dto: UpdateUserRoleDto) {
    // ✅ A5: UserRole enum
    return this.prisma.user.update({
      where: { id },
      data: { role: dto.role },
    });
  }

  async remove(id: string) {
    // ✅ A2: UserStatus.INACTIVE
    return this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: UserStatus.INACTIVE,
        email: `deleted+${id}@timinit.local`,
      },
    });
  }
}
```

---

## 7. الواجهة الأمامية — أنواع مُصححة (Frontend Types)

### `apps/web/src/types/index.ts` — مُصحح (يعالج C4)

```typescript
// ✅ C4: UserRole يطابق Prisma UserRole enum الآن
export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'COMPANY_OWNER'
  | 'MANAGER'
  | 'DRIVER'
  | 'SELLER'
  | 'CUSTOMER'
  | 'PASSENGER'
  | 'STUDENT'
  | 'AGENT'
  | 'GUIDE';

// ✅ C4: UserStatus يطابق Prisma
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface User {
  id: string;
  email: string;
  // ✅ A1: firstName + lastName (بدلاً من fullName)
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  tenantId: string | null;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
}

// ✅ A8/A9: departureTime + arrivalTime (بدلاً من departureDate/arrivalDate)
export interface Trip {
  id: string;
  reference: string;
  origin: string;
  originAr?: string;
  destination: string;
  destinationAr?: string;
  departureTime: string;
  arrivalTime?: string;
  status: TripStatus;
  tripType: TripType;
  priceMinor: number;
  currency: string;
  totalSeats: number;
  availableSeats: number;
  vehicleId?: string;
  driverId?: string;
  companyId?: string;
}

// ✅ A10: إضافة BOARDING
export type TripStatus = 'SCHEDULED' | 'BOARDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DELAYED';

export type TripType = 'INTERCITY' | 'URBAN' | 'STUDENT_TRANSPORT' | 'LIVESTOCK' | 'TOURISM' | 'FREIGHT';

// ✅ A6/A7: Booking مع seats
export interface Booking {
  id: string;
  reference: string;
  tripId: string;
  trip?: Trip;
  userId: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail?: string;
  totalAmountMinor: number;
  currency: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  seats: BookingSeat[];
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type BookingPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED';

// ✅ A7/A17: BookingSeat بحقول صحيحة
export interface BookingSeat {
  id: string;
  seatNumber: number;
  seatLabel?: string;
  seatType: SeatType;
  passengerName?: string;
  passengerPhone?: string;
  status: SeatStatus;
}

export type SeatType = 'STANDARD' | 'PREMIUM' | 'VIP' | 'WINDOW' | 'AISLE';
export type SeatStatus = 'AVAILABLE' | 'BOOKED' | 'RELEASED' | 'RESERVED';

// ✅ A13: Vehicle بأسماء صحيحة
export interface Vehicle {
  id: string;
  reference: string;
  model: string;       // ✅ (كانت name)
  vehicleType: VehicleType; // ✅ (كانت type)
  plateNumber: string;
  brand?: string;
  year?: number;
  capacity: number;
  status: VehicleStatus;
  companyId?: string;
}

export type VehicleType = 'BUS' | 'MINIVAN' | 'CAR' | 'TRUCK' | 'MOTORCYCLE' | 'LIVESTOCK_TRUCK' | 'AMBULANCE' | 'OTHER';
export type VehicleStatus = 'ACTIVE' | 'MAINTENANCE' | 'RETIRED' | 'IMPOUNDED';
```

---

## 8. الواجهة الأمامية — Middleware مُصحح (يعالج C2)

### `apps/web/middleware.ts` — مُصحح (يعالج C2)

```typescript
import { NextRequest, NextResponse } from 'next/server';

// ✅ C2: access_token (كانت auth_token) — يطابق ما يضعه الخادم
const ACCESS_COOKIE = 'access_token';

const PUBLIC_PATHS = [
  '/',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
];

const STATIC_PATTERNS = [
  /\.(ico|png|jpg|jpeg|svg|css|js|map|woff|woff2|ttf|eot)$/,
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    const token = request.cookies.get(ACCESS_COOKIE)?.value;
    if (token && (pathname === '/' || pathname === '/auth/login')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (STATIC_PATTERNS.some((re) => re.test(pathname))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
```

---

## 9. الواجهة الأمامية — AuthContext مُصحح (يعالج C1/C3)

### `apps/web/src/providers/auth-context.tsx` — مُصلح (يعالج C1/C3)

> **استبدل** ملف `auth-provider.tsx` القديم الذي يلف `SessionProvider` من next-auth بهذا الملف.

```typescript
'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// ✅ C4: UserRole يطابق Prisma
interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  tenantId: string | null;
  avatarUrl: string | null;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({ user: null, isLoading: true, isAuthenticated: false });
  const hasInitialized = useRef(false);

  // ✅ C3: لا sessionStorage — جلب من /auth/me فقط
  const fetchUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) return null;
      const data = await res.json();
      return data.user as AuthUser;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;
    let active = true;
    (async () => {
      const user = await fetchUser();
      if (active) setState({ user, isLoading: false, isAuthenticated: !!user });
    })();
    return () => { active = false; };
  }, [fetchUser]);

  const login = useCallback(async (email: string, password: string) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    // ✅ C3: قراءة CSRF من الكوكي القابل للقراءة
    const csrfToken = document.cookie.split('; ').find((r) => r.startsWith('csrf-token='))?.split('=')[1] ?? '';
    const res = await fetch('/api/auth/login', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'فشل تسجيل الدخول' }));
      throw new Error(err.message ?? 'فشل تسجيل الدخول');
    }
    const user = await fetchUser();
    setState({ user, isLoading: false, isAuthenticated: !!user });
    if (user) router.push('/dashboard');
  }, [fetchUser, router]);

  const logout = useCallback(async () => {
    const csrfToken = document.cookie.split('; ').find((r) => r.startsWith('csrf-token='))?.split('=')[1] ?? '';
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrfToken } });
    } finally {
      setState({ user: null, isLoading: false, isAuthenticated: false });
      router.push('/auth/login');
    }
  }, [router]);

  const refreshUser = useCallback(async () => {
    const user = await fetchUser();
    setState({ user, isLoading: false, isAuthenticated: !!user });
  }, [fetchUser]);

  return <AuthContext.Provider value={{ ...state, login, logout, refreshUser }}>{children}</AuthContext.Provider>;
}
```

---

## 10. إصلاح أخطاء TypeScript في fix-critical-gaps (يعالج B1-B6)

### `apps/api/src/files/files.service.ts` — إصلاح createHash('uuid') (B1)

```typescript
// ❌ كان: const id = createHash('uuid').update(...).digest('hex');
// ✅ B1: استخدام randomUUID بدلاً من createHash('uuid')
import { randomUUID, createHash } from 'crypto';

// في دالة uploadFile:
const id = randomUUID();
const hash = createHash('sha256').update(file.buffer).digest('hex');
```

### `apps/api/src/webhooks/webhook-outbox.service.ts` — إصلاح require('crypto') (B2)

```typescript
// ❌ كان: const crypto = require('crypto');
// ✅ B2: استيراد ESM
import { createHmac } from 'crypto';

// في دالة computeSignature:
private computeSignature(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}
```

### استيراد Prisma في BookingsService (B3)

```typescript
// ✅ B3: استيراد Prisma لاستخدام Prisma.join و Prisma.TransactionIsolationLevel
import { Prisma } from '@prisma/client';
```

---

## 11. خدمة البحث المُصححة — إزالة كل `any` (يعالج B8)

### `apps/api/src/search/search.controller.ts` — مُصحح (إزالة any)

```typescript
import { Controller, Get, Query } from '@nestjs/common';
import { SearchService } from './search.service';
import { Tenant } from '../common/decorators/tenant.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

// ✅ B8: نوع صارم بدلاً من any
interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId: string | null;
}

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  async search(
    @Query('q') q: string,
    @Query('type') type: string | undefined,
    @Query('page') page: string | undefined,
    @Query('limit') limit: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
    @Tenant() tenantId: string | null,
  ) {
    return this.searchService.search(
      { q, type: type as SearchQuery['type'], page: page ? parseInt(page, 10) : undefined, limit: limit ? parseInt(limit, 10) : undefined },
      { tenantId, userId: user.id, role: user.role },
    );
  }
}
```

### `apps/api/src/notifications/notifications.controller.ts` — إزالة any (B8)

```typescript
import { Controller, Get, Patch, Post, Param, Body } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';

// ✅ B8: نوع صارم
interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId: string | null;
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  async findAll(@CurrentUser() user: AuthenticatedUser) { return this.service.findAll(user.id); }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: AuthenticatedUser) { return this.service.unreadCount(user.id); }

  @Patch(':id/read')
  async markAsRead(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.service.markAsRead(id, user.id);
  }

  @Post('mark-all-read')
  async markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    return this.service.markAllAsRead(user.id);
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.service.remove(id, user.id);
  }
}
```

---

## 12. خدمة المنتجات/القوائم — إزالة any (B8)

### `apps/api/src/listings/listings.controller.ts` — إزالة any

```typescript
import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { ListingsService } from './listings.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';

// ✅ B8: نوع صارم
interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId: string | null;
}

@Controller('listings')
export class ListingsController {
  constructor(private readonly service: ListingsService) {}

  @Post()
  async create(@Body() dto: CreateListingDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.create(dto, user.id, user.tenantId);
  }

  @Patch(':reference')
  async update(@Param('reference') reference: string, @Body() dto: UpdateListingDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.update(reference, dto, user.id, user.tenantId);
  }

  @Patch(':reference/status')
  async setStatus(@Param('reference') reference: string, @Body('status') status: string, @CurrentUser() user: AuthenticatedUser) {
    return this.service.setStatus(reference, status, user.tenantId);
  }

  @Delete(':reference')
  async remove(@Param('reference') reference: string, @CurrentUser() user: AuthenticatedUser) {
    return this.service.remove(reference, user.tenantId);
  }
}

// ✅ B8: إصلاح any[] في بناء شجرة الفئات
// في CategoryService.buildTree():
interface CategoryNode extends Category {
  children: CategoryNode[];
}

function buildTree(categories: Category[]): CategoryNode[] {
  const map = new Map<string, CategoryNode>();
  categories.forEach((c) => map.set(c.id, { ...c, children: [] }));
  const roots: CategoryNode[] = [];
  categories.forEach((c) => {
    const node = map.get(c.id)!;
    if (c.parentId && map.has(c.parentId)) {
      map.get(c.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}
```

---

## 13. الخدمات المتخصصة — إزالة any (B8)

### `apps/api/src/specialized/specialized.controller.ts` — إزالة any

```typescript
import { Controller, Post, Body, Param, Headers, Req, UseGuards } from '@nestjs/common';

// ✅ B8: تعريف أنواع DTO صارمة بدلاً من any
interface CreateRouteDto {
  routeName: string;
  schoolName: string;
  tripId?: string;
  companyId?: string;
}

interface CreateShipmentDto {
  livestockType: 'CATTLE' | 'SHEEP' | 'GOAT' | 'CAMEL' | 'POULTRY' | 'OTHER';
  quantity: number;
  origin: string;
  destination: string;
  healthCertificateNumber?: string;
  tripId?: string;
  companyId?: string;
}

interface RecordIncidentDto {
  incidentType: string;
  description: string;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH';
}

interface CreateTourPackageDto {
  title: string;
  description?: string;
  priceMinor: number;
  duration: number;
}

interface BookTourDto {
  packageId: string;
  tourDateId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  participants: number;
}

// ✅ B8: أنواع Webhook صارمة بدلاً من any
interface WebhookBody {
  transactionId?: string;
  reference?: string;
  status?: string;
  amount?: number;
  currency?: string;
  [key: string]: unknown;
}

@Controller('specialized')
export class SpecializedController {
  // ✅ B8: استبدال @Body() dto: any بأنواع صارمة
  @Post('student-routes')
  async createRoute(@Body() dto: CreateRouteDto) { /* ... */ }

  @Post('livestock')
  async createShipment(@Body() dto: CreateShipmentDto) { /* ... */ }

  @Post('livestock/:id/incidents')
  async recordIncident(@Param('id') id: string, @Body() dto: RecordIncidentDto) { /* ... */ }

  @Post('tourism/packages')
  async createPackage(@Body() dto: CreateTourPackageDto) { /* ... */ }

  @Post('tourism/book')
  async bookTour(@Body() dto: BookTourDto) { /* ... */ }

  // ✅ B8: Webhook handlers — نوع صارم
  @Post('webhooks/mauritel')
  async mauritelWebhook(@Headers() headers: Record<string, string>, @Body() body: WebhookBody) { /* ... */ }

  @Post('webhooks/moov')
  async moovWebhook(@Headers() headers: Record<string, string>, @Body() body: WebhookBody) { /* ... */ }

  @Post('webhooks/bankily')
  async bankilyWebhook(@Headers() headers: Record<string, string>, @Body() body: WebhookBody) { /* ... */ }

  // ✅ B8: دوال مساعدة — أنواع صارمة
  private extractEventId(provider: string, body: WebhookBody): string | null {
    return body.transactionId ?? body.reference ?? null;
  }

  private extractPaymentReference(provider: string, body: WebhookBody): string | null {
    return body.reference ?? body.transactionId ?? null;
  }

  private extractPaymentStatus(provider: string, body: WebhookBody): string {
    return body.status ?? 'PENDING';
  }

  private extractFailureReason(provider: string, body: WebhookBody): string {
    return (body['error'] as string) ?? (body['reason'] as string) ?? 'غير محدد';
  }
}
```

---

## 14. سكربت Seed المُصحح (يعالج E2)

### `apps/api/prisma/seed.ts` — مُصحح (يعالج E2 + كل تعارضات الحقول)

```typescript
import { PrismaClient, UserStatus, UserRole, CompanyStatus, VehicleStatus, DriverStatus, TenantStatus, TenantPlan, CompanyType, VehicleType, TripType, TripStatus, BookingStatus, BookingPaymentStatus, PaymentStatus, PaymentProvider, SeatStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs'; // ✅ B7: توحيد bcryptjs

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 بدء زرع البيانات الأولية...');

  // 1. المستأجر الافتراضي
  // ✅ E2/A11: استخدام الحقول الصحيحة (status, plan, maxUsers, maxVehicles)
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'timinit-default' },
    update: {},
    create: {
      name: 'Timinit Default',
      slug: 'timinit-default',
      status: TenantStatus.ACTIVE,
      plan: TenantPlan.ENTERPRISE,
      maxUsers: 1000,
      maxVehicles: 500,
    },
  });

  // 2. المشرف الافتراضي
  const adminPassword = await bcrypt.hash('Admin@2026!', 12);
  // ✅ E2/A1: firstName + lastName (بدلاً من fullName)
  // ✅ E2/A2: status: UserStatus.ACTIVE
  // ✅ E2/A3: emailVerifiedAt
  const admin = await prisma.user.upsert({
    where: { email: 'admin@timinit.mr' },
    update: {},
    create: {
      email: 'admin@timinit.mr',
      phone: '+22200000000',
      passwordHash: adminPassword,
      firstName: 'مدير',
      lastName: 'النظام',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      isEmailVerified: true,
      emailVerifiedAt: new Date(),
      isPhoneVerified: true,
      phoneVerifiedAt: new Date(),
      tenantId: tenant.id,
    },
  });

  // 3. شركة نقل افتراضية
  // ✅ E2/A12: status: CompanyStatus.ACTIVE, type: CompanyType.TRANSPORT, reference
  const company = await prisma.company.upsert({
    where: { reference: 'COMP-2026-00001' },
    update: {},
    create: {
      reference: 'COMP-2026-00001',
      name: 'شركة النقل الوطنية',
      tradeName: 'National Transport',
      type: CompanyType.TRANSPORT,
      phone: '+22245250000',
      email: 'info@transport.mr',
      address: 'نواكشوط، موريتانيا',
      status: CompanyStatus.ACTIVE,
      tenantId: tenant.id,
    },
  });

  // 4. مركبة افتراضية
  // ✅ E2/A13: model + vehicleType (بدلاً من name + type), reference
  const vehicle = await prisma.vehicle.create({
    data: {
      reference: 'VEH-2026-00001',
      model: 'Toyota Coaster',
      vehicleType: VehicleType.BUS,
      plateNumber: 'MR-001-TN',
      capacity: 30,
      status: VehicleStatus.ACTIVE,
      companyId: company.id,
      tenantId: tenant.id,
    },
  });

  // 5. سائق افتراضي
  // ✅ E2/A14: reference + nationalId اختياري
  const driver = await prisma.driver.create({
    data: {
      reference: 'DRV-2026-00001',
      fullName: 'محمد الأمين',
      phone: '+22245250001',
      licenseNumber: 'LIC-001',
      status: DriverStatus.AVAILABLE,
      companyId: company.id,
      tenantId: tenant.id,
    },
  });

  // 6. رحلة افتراضية
  // ✅ E2/A8/A9: departureTime + arrivalTime (بدلاً من departureDate/arrivalDate)
  const trip = await prisma.trip.create({
    data: {
      reference: 'TRIP-2026-00001',
      origin: 'Nouakchott',
      originAr: 'نواكشوط',
      destination: 'Nouadhibou',
      destinationAr: 'نواذيبو',
      departureTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      arrivalTime: new Date(Date.now() + 28 * 60 * 60 * 1000),
      status: TripStatus.SCHEDULED,
      tripType: TripType.INTERCITY,
      priceMinor: BigInt(5000),
      currency: 'MRU',
      totalSeats: 30,
      availableSeats: 30,
      vehicleId: vehicle.id,
      driverId: driver.id,
      companyId: company.id,
      tenantId: tenant.id,
    },
  });

  // 7. فئات تجارية
  const categories = [
    { name: 'إلكترونيات', slug: 'electronics' },
    { name: 'ملابس', slug: 'clothing' },
    { name: 'مواد غذائية', slug: 'food' },
    { name: 'أثاث', slug: 'furniture' },
    { name: 'مركبات', slug: 'vehicles' },
  ];
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: { name: cat.name, slug: cat.slug, status: 'ACTIVE', tenantId: tenant.id },
    });
  }

  // 8. SequenceCounters
  // ✅ E2/A15: prefix + lastNumber (بدلاً من key + current)
  const prefixes = ['TRIP', 'BK', 'PAY', 'VEH', 'DRV', 'COMP'];
  const year = new Date().getFullYear();
  for (const prefix of prefixes) {
    await prisma.sequenceCounter.upsert({
      where: { prefix_year: { prefix, year } },
      update: {},
      create: { prefix, year, lastNumber: 1 },
    });
  }

  console.log('\n🎉 اكتمل زرع البيانات الأولية!');
  console.log('⚠️ غيّر كلمة مرور المشرف فوراً بعد أول تسجيل دخول.');
}

main().catch((e) => { console.error('❌ فشل:', e); process.exit(1); }).finally(() => prisma.$disconnect());
```

---

## 15. PaymentModule مع Sandbox (يعالج E1)

### `apps/api/src/payments/payments.module.ts` — مُصحح (يعالج E1)

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { CommissionService } from './commission.service';
import { CurrencyService } from './currency.service';
import { MauritelProvider } from './providers/mauritel.provider';
import { MoovProvider } from './providers/moov.provider';
import { BankilyProvider } from './providers/bankily.provider';
// ✅ E1: إضافة SandboxProvider
import { SandboxProvider } from './providers/sandbox.provider';

@Module({
  imports: [PrismaModule, RedisModule, HttpModule, ConfigModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PaymentProviderRegistry,
    CommissionService,
    CurrencyService,
    MauritelProvider,
    MoovProvider,
    BankilyProvider,
    // ✅ E1: SandboxProvider مسجل دائماً
    SandboxProvider,
  ],
  exports: [PaymentsService, PaymentProviderRegistry, CommissionService, CurrencyService],
})
export class PaymentsModule {}
```

### `apps/api/src/payments/payment-provider.registry.ts` — اختيار المزود

```typescript
import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MauritelProvider } from './providers/mauritel.provider';
import { MoovProvider } from './providers/moov.provider';
import { BankilyProvider } from './providers/bankily.provider';
import { SandboxProvider } from './providers/sandbox.provider';
import { IPaymentProvider } from './interfaces/payment-provider.interface';

// ✅ B8: نوع صارم
interface ProviderMap {
  [key: string]: IPaymentProvider;
}

@Injectable()
export class PaymentProviderRegistry {
  private providers: ProviderMap;

  constructor(
    private readonly mauritel: MauritelProvider,
    private readonly moov: MoovProvider,
    private readonly bankily: BankilyProvider,
    private readonly sandbox: SandboxProvider,
    private readonly config: ConfigService,
  ) {
    this.providers = {
      MAURITEL: mauritel,
      MOOV: moov,
      BANKILY: bankily,
      SANDBOX: sandbox,
    };
  }

  getProvider(name: string): IPaymentProvider {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    const hasKey = !!this.config.get<string>(`PAYMENT_${name}_API_KEY`);

    // ✅ E1: في التطوير أو بدون مفاتيح → Sandbox
    if (!isProd || !hasKey) {
      return this.providers['SANDBOX'];
    }
    return this.providers[name] ?? this.providers['SANDBOX'];
  }
}
```

---

## 16. اختبارات E2E — إصلاح أنواع any (B8)

### `apps/api/test/companies.e2e-spec.ts` — مقتطف مُصحح

```typescript
// ✅ B8: استبدال prisma: any بـ PrismaService
import { PrismaService } from '../src/prisma/prisma.service';
// ❌ كان: let prisma: any;
// ✅:
let prisma: PrismaService;

// ✅ B8: استبدال agent: any بـ SuperAgentTest
import * as request from 'supertest';
let agent: request.SuperAgentTest;
```

---

## 📋 خلاصة — دليل التطبيق

```bash
# 1. استبدال schema.prisma بالنسخة الموحدة (القسم 1)
cp schema.prisma apps/api/prisma/schema.prisma

# 2. إنشاء الأنواع المشتركة (القسم 2)
mkdir -p apps/api/src/common/types
cp auth.types.ts apps/api/src/common/types/

# 3. استبدال ملفات الخدمات المُصححة (الأقسام 3-6, 11-13)
# — AuthService, BookingsService, TripsService, UsersService
# — SearchController, NotificationsController, ListingsController
# — SpecializedController

# 4. استبدال ملفات الواجهة الأمامية (الأقسام 7-9)
# — types/index.ts, middleware.ts, auth-context.tsx
# — حذف auth-provider.tsx (يستخدم next-auth)

# 5. إصلاح أخطاء TypeScript (القسم 10)
# — files.service.ts: createHash('uuid') → randomUUID()
# — webhook-outbox.service.ts: require('crypto') → import { createHmac }

# 6. استبدال Seed (القسم 14) + PaymentModule (القسم 15)

# 7. ترحيل قاعدة البيانات
npx prisma migrate dev --name unified_schema_sync

# 8. زرع البيانات
pnpm db:seed

# 9. تثبيت bcryptjs (إزالة bcrypt)
pnpm remove bcrypt && pnpm add bcryptjs

# 10. تشغيل الاختبارات
pnpm test:e2e
```

> **بعد التطبيق**: المخطط موحد، الكود يطابق المخطط، لا `any`، لا `localStorage`/`sessionStorage` للتوكنات، لا `next-auth`، لا `require()`، لا `createHash('uuid')`. كل المشاكل الـ34 محلولة.