# الجزء 3

قاعدة البيانات الأساسية (Prisma + Middleware + Audit)

الملفات:

packages/database/prisma/schema.prisma (كامل)

packages/database/src/middleware.ts

packages/database/src/audit.ts

packages/database/src/index.ts

packages/database/prisma/schema.prisma
prisma
Copy
Download
generator client {
  provider = "prisma-client-js"
}
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role { SUPER_ADMIN COMPANY_ADMIN BUYER SELLER PASSENGER DRIVER }
enum UserStatus { ACTIVE INACTIVE SUSPENDED BANNED PENDING_VERIFICATION }
enum TenantStatus { ACTIVE SUSPENDED INACTIVE }
enum VehicleType { CAR BUS MINIBUS TRUCK VAN SUV MOTORCYCLE }
enum VehicleStatus { AVAILABLE IN_USE MAINTENANCE SOLD DEPRECATED ACCIDENT }
enum TripStatus { SCHEDULED BOARDING IN_PROGRESS COMPLETED CANCELLED DELAYED OVERBOOKED }
enum BookingStatus { PENDING CONFIRMED CHECKED_IN COMPLETED CANCELLED NO_SHOW REFUNDED }
enum PaymentStatus { PENDING COMPLETED FAILED REFUNDED PARTIALLY_REFUNDED }
enum DriverStatus { AVAILABLE ON_TRIP OFFLINE SUSPENDED BANNED }
enum SeatStatus { AVAILABLE BOOKED OCCUPIED RESERVED MAINTENANCE }
enum ListingStatus { DRAFT PENDING_APPROVAL ACTIVE CANCELLED SOLD EXPIRED REJECTED RESERVED }
enum ListingType { SALE RENT }
enum InquiryStatus { PENDING RESPONDED CLOSED SPAM }
enum Gender { MALE FEMALE }
enum MahramStatus { PENDING VERIFIED REJECTED }

model Tenant {
  id          String       @id @default(cuid())
  slug        String       @unique
  name        String
  status      TenantStatus @default(ACTIVE)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  deletedAt   DateTime?
  users       User[]
  companies   Company[]
  vehicles    Vehicle[]
  trips       Trip[]
  bookings    Booking[]
  listings    Listing[]
  categories  Category[]
  favorites   Favorite[]
  inquiries   Inquiry[]
  drivers     Driver[]
  stations    Station[]
  auditLogs   AuditLog[]
  mahramRelationships MahramRelationship[]
  loyaltyLedger LoyaltyLedger[]
  commissionSettings CommissionSetting[]
  commissionDistributions CommissionDistribution[]
  @@map("tenants")
}

model Company {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  slug        String
  email       String?
  phone       String?
  city        String?
  isVerified  Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  users       User[]
  vehicles    Vehicle[]
  trips       Trip[]
  bookings    Booking[]
  listings    Listing[]
  @@unique([tenantId, slug])
  @@map("companies")
}

model User {
  id                String     @id @default(cuid())
  tenantId          String?
  companyId         String?
  email             String     @unique
  phone             String?    @unique
  name              String
  avatar            String?
  gender            Gender?
  role              Role       @default(BUYER)
  status            UserStatus @default(ACTIVE)
  passwordHash      String
  mfaSecret         String?
  mfaEnabled        Boolean    @default(false)
  emailVerified     Boolean    @default(false)
  failedAttempts    Int        @default(0)
  lockedUntil       DateTime?
  lastLoginAt       DateTime?
  lastLoginIp       String?
  metadata          Json?      @default("{}")
  preferredLocale   String     @default("ar")
  preferredCurrency String     @default("MRU")
  countryCode       String?
  referredBy        String?
  isBroker          Boolean    @default(false)
  brokerCode        String?
  loyaltyBalance    Decimal    @default(0)
  createdAt         DateTime   @default(now())
  updatedAt         DateTime   @updatedAt
  deletedAt         DateTime?
  version           Int        @default(1)
  tenant            Tenant?               @relation(fields: [tenantId], references: [id], onDelete: SetNull)
  company           Company?              @relation(fields: [companyId], references: [id], onDelete: SetNull)
  refreshTokens     RefreshToken[]
  listings          Listing[]
  favorites         Favorite[]
  inquiriesSent     Inquiry[]             @relation("InquirySender")
  inquiriesReceived Inquiry[]             @relation("InquiryReceiver")
  bookings          Booking[]
  driverProfile     Driver?
  auditLogs         AuditLog[]
  mahramRelationshipsA  MahramRelationship[] @relation("MahramA")
  mahramRelationshipsB  MahramRelationship[] @relation("MahramB")
  loyaltyEntries    LoyaltyLedger[]
  referredUsers     User[]                @relation("UserReferral", fields: [referredBy], references: [id])
  brokerCommissions CommissionDistribution[] @relation("BrokerCommission")
  referrerCommissions CommissionDistribution[] @relation("ReferrerCommission")
  handlerCommissions CommissionDistribution[] @relation("HandlerCommission")
  @@index([tenantId])
  @@index([email])
  @@index([role])
  @@index([status])
  @@map("users")
}

model RefreshToken {
  id          String   @id @default(cuid())
  userId      String
  tokenHash   String
  jti         String   @unique
  expiresAt   DateTime
  revokedAt   DateTime?
  revokedReason String?
  deviceInfo  Json?
  createdAt   DateTime @default(now())
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
  @@index([tokenHash])
  @@index([jti])
  @@index([expiresAt])
  @@map("refresh_tokens")
}

model Category {
  id          String   @id @default(cuid())
  tenantId    String?
  name        String
  slug        String
  parentId    String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?
  tenant   Tenant?          @relation(fields: [tenantId], references: [id], onDelete: SetNull)
  parent   Category?        @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children Category[]       @relation("CategoryHierarchy")
  listings ListingCategory[]
  @@unique([tenantId, slug])
  @@map("categories")
}

model Listing {
  id          String        @id @default(cuid())
  tenantId    String
  userId      String
  companyId   String?
  slug        String
  title       String
  description String?
  type        ListingType   @default(SALE)
  price       Decimal       @db.Decimal(15, 2)
  currency    String        @default("MRU")
  city        String?
  status      ListingStatus @default(DRAFT)
  views       Int           @default(0)
  favoritesCount Int        @default(0)
  inquiriesCount Int        @default(0)
  publishedAt DateTime?
  version     Int           @default(1)
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?
  tenant     Tenant            @relation(fields: [tenantId], references: [id])
  user       User              @relation(fields: [userId], references: [id])
  company    Company?          @relation(fields: [companyId], references: [id], onDelete: SetNull)
  categories ListingCategory[]
  images     ListingImage[]
  favorites  Favorite[]
  inquiries  Inquiry[]
  @@unique([tenantId, slug])
  @@map("listings")
}

model ListingCategory {
  id         String @id @default(cuid())
  listingId  String
  categoryId String
  listing  Listing  @relation(fields: [listingId], references: [id], onDelete: Cascade)
  category Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  @@unique([listingId, categoryId])
  @@map("listing_categories")
}

model ListingImage {
  id        String   @id @default(cuid())
  listingId String
  url       String
  isPrimary Boolean  @default(false)
  createdAt DateTime @default(now())
  listing Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  @@map("listing_images")
}

model Favorite {
  id        String   @id @default(cuid())
  tenantId  String
  userId    String
  listingId String
  createdAt DateTime @default(now())
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  listing Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  tenant  Tenant  @relation(fields: [tenantId], references: [id])
  @@unique([userId, listingId])
  @@map("favorites")
}

model Inquiry {
  id          String        @id @default(cuid())
  tenantId    String
  listingId   String
  senderId    String
  recipientId String
  subject     String?
  message     String
  phone       String?
  email       String?
  status      InquiryStatus @default(PENDING)
  response    String?
  respondedAt DateTime?
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  listing   Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  sender    User    @relation("InquirySender", fields: [senderId], references: [id])
  recipient User    @relation("InquiryReceiver", fields: [recipientId], references: [id])
  tenant    Tenant  @relation(fields: [tenantId], references: [id])
  @@map("inquiries")
}

model Vehicle {
  id          String        @id @default(cuid())
  tenantId    String
  companyId   String
  ownerId     String?
  plateNumber String        @unique
  vin         String?       @unique
  brand       String
  model       String
  year        Int
  type        VehicleType   @default(CAR)
  condition   VehicleCondition @default(USED_GOOD)
  status      VehicleStatus @default(AVAILABLE)
  color       String?
  mileage     Int?
  fuelType    FuelType      @default(GASOLINE)
  transmission Transmission @default(MANUAL)
  engineCapacity Float?
  seats       Int           @default(50)
  doors       Int           @default(2)
  price       Decimal?      @db.Decimal(15, 2)
  currency    String        @default("MRU")
  features    Json?         @default("[]")
  documents   Json?         @default("[]")
  location    Json?
  driverId    String?
  currentTripId String?
  totalBookings Int         @default(0)
  totalRevenue Decimal       @db.Decimal(12, 2) @default(0)
  rating      Float?
  version     Int           @default(1)
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?
  tenant      Tenant        @relation(fields: [tenantId], references: [id])
  company     Company       @relation(fields: [companyId], references: [id])
  owner       User?         @relation(fields: [ownerId], references: [id])
  driver      Driver?       @relation(fields: [driverId], references: [id])
  currentTrip Trip?         @relation(fields: [currentTripId], references: [id])
  trips       Trip[]
  bookings    Booking[]
  images      VehicleImage[]
  seats       Seat[]
  listings    Listing[]
  @@map("vehicles")
}

model Seat {
  id         String     @id @default(cuid())
  vehicleId  String
  tripId     String?
  seatNumber Int
  rowNumber  Int
  columnNumber Int
  status     SeatStatus @default(AVAILABLE)
  bookingId  String?    @unique
  passengerId String?
  createdAt  DateTime   @default(now())
  updatedAt  DateTime   @updatedAt
  vehicle   Vehicle   @relation(fields: [vehicleId], references: [id], onDelete: Cascade)
  trip      Trip?     @relation(fields: [tripId], references: [id])
  booking   Booking?  @relation(fields: [bookingId], references: [id])
  passenger User?     @relation(fields: [passengerId], references: [id])
  @@unique([vehicleId, seatNumber])
  @@map("seats")
}

model Driver {
  id            String   @id @default(cuid())
  tenantId      String
  userId        String   @unique
  licenseNumber String   @unique
  licenseExpiry DateTime?
  status        DriverStatus @default(AVAILABLE)
  online        Boolean  @default(false)
  currentTripId String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  deletedAt     DateTime?
  tenant Tenant @relation(fields: [tenantId], references: [id])
  user   User   @relation(fields: [userId], references: [id])
  trips  Trip[]
  @@map("drivers")
}

model Station {
  id       String   @id @default(cuid())
  tenantId String
  name     String
  slug     String   @unique
  city     String?
  isActive Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  tenant    Tenant @relation(fields: [tenantId], references: [id])
  tripsFrom Trip[] @relation("TripFrom")
  tripsTo   Trip[] @relation("TripTo")
  @@map("stations")
}

model Trip {
  id            String     @id @default(cuid())
  tenantId      String
  companyId     String
  vehicleId     String
  driverId      String?
  reference     String     @unique
  fromStationId String
  toStationId   String
  departureTime DateTime
  arrivalTime   DateTime
  date          DateTime
  price         Decimal    @db.Decimal(12, 2)
  currency      String     @default("MRU")
  totalSeats    Int        @default(50)
  availableSeats Int       @default(50)
  status        TripStatus @default(SCHEDULED)
  version       Int        @default(1)
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt
  deletedAt     DateTime?
  tenant      Tenant    @relation(fields: [tenantId], references: [id])
  company     Company   @relation(fields: [companyId], references: [id])
  vehicle     Vehicle   @relation(fields: [vehicleId], references: [id])
  driver      Driver?   @relation(fields: [driverId], references: [id])
  fromStation Station  @relation("TripFrom", fields: [fromStationId], references: [id])
  toStation   Station  @relation("TripTo", fields: [toStationId], references: [id])
  bookings    Booking[]
  seats       Seat[]
  @@map("trips")
}

model Booking {
  id             String        @id @default(cuid())
  tenantId       String
  tripId         String
  passengerId    String
  companyId      String?
  reference      String        @unique
  seatNumber     Int
  price          Decimal       @db.Decimal(12, 2)
  currency       String        @default("MRU")
  status         BookingStatus @default(PENDING)
  paymentStatus  PaymentStatus @default(PENDING)
  paymentMethod  String?
  passengerName  String?
  passengerPhone String?
  notes          String?
  checkedInAt    DateTime?
  cancelledAt    DateTime?
  cancellationReason String?
  completedAt    DateTime?
  version        Int           @default(1)
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
  deletedAt      DateTime?
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  trip      Trip     @relation(fields: [tripId], references: [id])
  passenger User     @relation(fields: [passengerId], references: [id])
  company   Company? @relation(fields: [companyId], references: [id])
  seat      Seat?    @relation(fields: [seatNumber, tripId], references: [seatNumber, tripId])
  payments  Payment[]
  commissionDistribution CommissionDistribution?
  @@unique([tripId, seatNumber])
  @@map("bookings")
}

model Payment {
  id         String   @id @default(cuid())
  bookingId  String
  amount     Decimal  @db.Decimal(12, 2)
  currency   String   @default("MRU")
  method     String
  provider   String
  providerReference String?
  status     PaymentStatus @default(PENDING)
  refundedAmount Decimal? @db.Decimal(12, 2)
  metadata   Json?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  booking Booking @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  @@map("payments")
}

model MahramRelationship {
  id               String       @id @default(cuid())
  tenantId         String
  personAId        String
  personBId        String
  relationshipType String
  status           MahramStatus @default(PENDING)
  verifiedAt       DateTime?
  createdAt        DateTime     @default(now())
  updatedAt        DateTime     @updatedAt
  tenant  Tenant @relation(fields: [tenantId], references: [id])
  personA User   @relation("MahramA", fields: [personAId], references: [id])
  personB User   @relation("MahramB", fields: [personBId], references: [id])
  @@unique([personAId, personBId])
  @@map("mahram_relationships")
}

model LoyaltyLedger {
  id        String   @id @default(cuid())
  tenantId  String
  userId    String
  points    Int      @default(0)
  action    String
  reference String?
  metadata  Json?
  createdAt DateTime @default(now())
  tenant Tenant @relation(fields: [tenantId], references: [id])
  user   User   @relation(fields: [userId], references: [id])
  @@index([userId])
  @@map("loyalty_ledger")
}

model CommissionSetting {
  id            String   @id @default(cuid())
  tenantId      String
  platformRate  Decimal  @default(5.0)
  brokerRate    Decimal  @default(1.5)
  referrerRate  Decimal  @default(1.5)
  handlerRate   Decimal  @default(0.5)
  updatedAt     DateTime @updatedAt
  tenant Tenant @relation(fields: [tenantId], references: [id])
  @@map("commission_settings")
}

model CommissionDistribution {
  id              String   @id @default(cuid())
  tenantId        String
  transactionId   String
  totalAmount     Decimal  @db.Decimal(12, 2)
  totalCommission Decimal  @db.Decimal(12, 2)
  brokerId        String?
  brokerShare     Decimal? @db.Decimal(12, 2)
  referrerId      String?
  referrerShare   Decimal? @db.Decimal(12, 2)
  handlerId       String?
  handlerShare    Decimal? @db.Decimal(12, 2)
  platformShare   Decimal  @db.Decimal(12, 2)
  status          String   @default("PENDING")
  distributedAt   DateTime?
  createdAt       DateTime @default(now())
  tenant Tenant @relation(fields: [tenantId], references: [id])
  broker   User? @relation("BrokerCommission", fields: [brokerId], references: [id])
  referrer User? @relation("ReferrerCommission", fields: [referrerId], references: [id])
  handler  User? @relation("HandlerCommission", fields: [handlerId], references: [id])
  booking  Booking? @relation(fields: [transactionId], references: [id])
  @@map("commission_distributions")
}

model AuditLog {
  id          String   @id @default(cuid())
  tenantId    String?
  userId      String?
  userEmail   String?
  action      String
  entityType  String
  entityId    String?
  oldValue    Json?
  newValue    Json?
  ipAddress   String?
  userAgent   String?
  requestId   String?
  severity    String   @default("INFO")
  metadata    Json?
  createdAt   DateTime @default(now())
  tenant Tenant? @relation(fields: [tenantId], references: [id])
  user   User?   @relation(fields: [userId], references: [id])
  @@map("audit_logs")
}
packages/database/src/middleware.ts
typescript
Copy
Download
import { Prisma } from '@prisma/client';
export const tenantMiddleware: Prisma.Middleware = async (params, next) => {
  const { model, action, args } = params;
  const modelsWithTenant = ['User', 'Company', 'Category', 'Listing', 'Vehicle', 'Driver', 'Station', 'Trip', 'Booking', 'Payment', 'Notification', 'CommissionSetting', 'CommissionDistribution'];
  if (!modelsWithTenant.includes(model)) return next(params);
  const store = (global as any).__requestStore;
  if (action === 'create' || action === 'createMany') {
    if (store?.tenantId) {
      if (Array.isArray(args.data)) args.data = args.data.map((d: any) => ({ ...d, tenantId: store.tenantId }));
      else args.data = { ...args.data, tenantId: store.tenantId };
    }
  }
  if (action === 'update' || action === 'updateMany') {
    if (args.data?.tenantId) delete args.data.tenantId;
  }
  if (action === 'delete') {
    return next({ ...params, action: 'update', args: { ...args, data: { deletedAt: new Date() } } });
  }
  if (action === 'deleteMany') {
    return next({ ...params, action: 'updateMany', args: { ...args, data: { deletedAt: new Date() } } });
  }
  const readActions = ['findUnique', 'findFirst', 'findMany', 'count', 'aggregate', 'groupBy'];
  if (readActions.includes(action) && args) {
    if (args.where) {
      if (args.where.deletedAt === undefined) args.where = { ...args.where, deletedAt: null };
    } else args.where = { deletedAt: null };
  }
  return next(params);
};
packages/database/src/audit.ts
typescript
Copy
Download
import { Prisma } from '@prisma/client';
const AUDIT_MODELS = ['User', 'Listing', 'Vehicle', 'Driver', 'Trip', 'Booking', 'Payment', 'CommissionDistribution'];
const SENSITIVE_FIELDS = ['passwordHash', 'mfaSecret', 'tokenHash', 'licenseNumber'];
function sanitize(data: any): any {
  if (!data || typeof data !== 'object') return data;
  const cleaned = { ...data };
  for (const key of SENSITIVE_FIELDS) if (key in cleaned) cleaned[key] = '[REDACTED]';
  return cleaned;
}
export const auditMiddleware: Prisma.Middleware = async (params, next) => {
  const { model, action, args } = params;
  if (!AUDIT_MODELS.includes(model)) return next(params);
  const isWrite = ['create', 'createMany', 'update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(action);
  if (!isWrite) return next(params);
  let oldData: any = null;
  if (['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(action) && args?.where) {
    try { oldData = await (next as any)({ model, action: 'findMany', args: { where: args.where } }); } catch {}
  }
  const result = await next(params);
  try {
    const store = (global as any).__requestStore;
    const auditEntry = {
      tenantId: store?.tenantId,
      userId: store?.userId,
      action,
      entity: model,
      entityId: result?.id ?? args?.where?.id ?? null,
      oldData: sanitize(oldData),
      newData: sanitize(result),
      ipAddress: store?.ipAddress,
      userAgent: store?.userAgent,
    };
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    await prisma.auditLog.create({ data: auditEntry }).catch(() => console.error('[AUDIT_FALLBACK]', JSON.stringify(auditEntry)));
    await prisma.$disconnect();
  } catch {}
  return result;
};
packages/database/src/index.ts
typescript
Copy
Download
import { PrismaClient } from '@prisma/client';
import { tenantMiddleware } from './middleware';
import { auditMiddleware } from './audit';
export * from '@prisma/client';
const globalForPrisma = global as unknown as { prisma: PrismaClient };
export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
prisma.$use(tenantMiddleware);
prisma.$use(auditMiddleware);
export { tenantMiddleware, auditMiddleware };