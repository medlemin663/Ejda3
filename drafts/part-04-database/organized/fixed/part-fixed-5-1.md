# الجزء_5

> تم استخراج هذا الجزء من الأرشيف: الاجزاء المصلحة 10اغشت.zip


## `packages/database/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  SUPER_ADMIN
  COMPANY_ADMIN
  BUYER
  SELLER
  PASSENGER
  DRIVER
}

enum UserStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  BANNED
  PENDING_VERIFICATION
}

enum TenantStatus {
  ACTIVE
  SUSPENDED
  INACTIVE
}

enum VehicleType {
  CAR
  BUS
  MINIBUS
  TRUCK
  VAN
  SUV
  MOTORCYCLE
}

enum VehicleCondition {
  NEW
  USED_EXCELLENT
  USED_GOOD
  USED_FAIR
  USED_POOR
}

enum VehicleStatus {
  AVAILABLE
  IN_USE
  MAINTENANCE
  SOLD
  DEPRECATED
  ACCIDENT
}

enum FuelType {
  GASOLINE
  DIESEL
  ELECTRIC
  HYBRID
  LPG
}

enum Transmission {
  MANUAL
  AUTOMATIC
  SEMI_AUTOMATIC
}

enum TripStatus {
  SCHEDULED
  BOARDING
  IN_PROGRESS
  COMPLETED
  CANCELLED
  DELAYED
  OVERBOOKED
}

enum BookingStatus {
  PENDING
  CONFIRMED
  CHECKED_IN
  COMPLETED
  CANCELLED
  NO_SHOW
  REFUNDED
}

enum PaymentStatus {
  PENDING
  COMPLETED
  FAILED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum DriverStatus {
  AVAILABLE
  ON_TRIP
  OFFLINE
  SUSPENDED
  BANNED
}

enum SeatStatus {
  AVAILABLE
  BOOKED
  OCCUPIED
  RESERVED
  MAINTENANCE
}

enum ListingStatus {
  DRAFT
  PENDING_APPROVAL
  ACTIVE
  CANCELLED
  SOLD
  EXPIRED
  REJECTED
  RESERVED
}

enum ListingType {
  SALE
  RENT
}

enum InquiryStatus {
  PENDING
  RESPONDED
  CLOSED
  SPAM
}

enum Gender {
  MALE
  FEMALE
}

enum MahramStatus {
  PENDING
  VERIFIED
  REJECTED
}

model Tenant {
  id          String       @id @default(cuid())
  slug        String       @unique
  name        String
  status      TenantStatus @default(ACTIVE)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  deletedAt   DateTime?

  users      User[]
  companies  Company[]
  vehicles   Vehicle[]
  trips      Trip[]
  bookings   Booking[]
  listings   Listing[]
  categories Category[]
  favorites  Favorite[]
  inquiries  Inquiry[]
  drivers    Driver[]
  stations   Station[]
  auditLogs  AuditLog[]
  mahramRelationships MahramRelationship[]
  loyaltyLedger LoyaltyLedger[]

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

  tenant   Tenant    @relation(fields: [tenantId], references: [id])
  users    User[]
  vehicles Vehicle[]
  trips    Trip[]
  bookings Booking[]
  listings Listing[]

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
  createdAt         DateTime   @default(now())
  updatedAt         DateTime   @updatedAt
  deletedAt         DateTime?
  version           Int        @default(1)

  tenant                Tenant?               @relation(fields: [tenantId], references: [id], onDelete: SetNull)
  company               Company?              @relation(fields: [companyId], references: [id], onDelete: SetNull)
  refreshTokens         RefreshToken[]
  listings              Listing[]
  favorites             Favorite[]
  inquiriesSent         Inquiry[]             @relation("InquirySender")
  inquiriesReceived     Inquiry[]             @relation("InquiryReceiver")
  bookings              Booking[]
  driverProfile         Driver?
  auditLogs             AuditLog[]
  mahramRelationshipsA  MahramRelationship[]  @relation("MahramA")
  mahramRelationshipsB  MahramRelationship[]  @relation("MahramB")
  loyaltyEntries        LoyaltyLedger[]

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

model PasswordHistory {
  id           String   @id @default(cuid())
  userId       String
  passwordHash String
  createdAt    DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([createdAt])
  @@map("password_history")
}

model PasswordResetToken {
  id          String   @id @default(cuid())
  userId      String
  tokenHash   String
  expiresAt   DateTime
  usedAt      DateTime?
  ipAddress   String?
  userAgent   String?
  createdAt   DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
  @@map("password_reset_tokens")
}

model EmailVerificationToken {
  id        String   @id @default(cuid())
  userId    String
  email     String
  token     String
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([token])
  @@map("email_verification_tokens")
}

model MFABackupCode {
  id        String   @id @default(cuid())
  userId    String
  codeHash  String
  used      Boolean  @default(false)
  usedAt    DateTime?
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("mfa_backup_codes")
}

model AccountDeletionRequest {
  id          String   @id @default(cuid())
  userId      String
  tokenHash   String
  expiresAt   DateTime
  confirmedAt DateTime?
  createdAt   DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("account_deletion_requests")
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
  price       Decimal       @db.Decimal(18, 4)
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
  @@index([tenantId, status, createdAt])
  @@index([userId, status])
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

  @@index([listingId, status])
  @@index([senderId, status])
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
  price       Decimal?      @db.Decimal(18, 4)
  currency    String        @default("MRU")
  features    Json?         @default("[]")
  documents   Json?         @default("[]")
  location    Json?
  driverId    String?
  currentTripId String?
  totalBookings Int         @default(0)
  totalRevenue Decimal       @db.Decimal(18, 4) @default(0)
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

  @@index([tenantId, status])
  @@index([companyId, status])
  @@map("vehicles")
}

model VehicleImage {
  id           String   @id @default(cuid())
  vehicleId    String
  url          String
  thumbnailUrl String?
  isPrimary    Boolean  @default(false)
  sortOrder    Int      @default(0)
  metadata     Json?
  createdAt    DateTime @default(now())

  vehicle Vehicle @relation(fields: [vehicleId], references: [id], onDelete: Cascade)

  @@index([vehicleId])
  @@map("vehicle_images")
}

model MaintenanceLog {
  id            String   @id @default(cuid())
  vehicleId     String
  performedById String?
  type          String
  description   String
  cost          Decimal  @db.Decimal(18, 4)
  currency      String   @default("MRU")
  performedAt   DateTime @default(now())
  nextDueAt     DateTime?
  metadata      Json?
  createdAt     DateTime @default(now())

  vehicle     Vehicle @relation(fields: [vehicleId], references: [id])
  performedBy User?   @relation(fields: [performedById], references: [id])

  @@index([vehicleId])
  @@index([performedAt])
  @@map("maintenance_logs")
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

model Route {
  id              String   @id @default(cuid())
  tenantId        String
  name            String
  nameAr          String?
  fromStationId   String
  toStationId     String
  stops           Json?    @default("[]")
  distanceKm      Float?
  durationMinutes Int?
  isActive        Boolean  @default(true)
  metadata        Json?    @default("{}")
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  tenant      Tenant  @relation(fields: [tenantId], references: [id])
  fromStation Station @relation("RouteFrom", fields: [fromStationId], references: [id])
  toStation   Station @relation("RouteTo", fields: [toStationId], references: [id])

  @@unique([fromStationId, toStationId])
  @@map("routes")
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
  price         Decimal    @db.Decimal(18, 4)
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

  @@index([tenantId, status, departureTime])
  @@index([fromStationId, toStationId, date])
  @@map("trips")
}

model TripTracking {
  id        String   @id @default(cuid())
  tripId    String
  latitude  Float
  longitude Float
  speed     Float?
  heading   Float?
  accuracy  Float?
  altitude  Float?
  batteryLevel Int?
  isCharging Boolean?
  timestamp DateTime @default(now())
  createdAt DateTime @default(now())

  trip Trip @relation(fields: [tripId], references: [id], onDelete: Cascade)

  @@index([tripId, timestamp])
  @@map("trip_tracking")
}

model TripNotification {
  id      String   @id @default(cuid())
  tripId  String
  userId  String?
  type    String
  title   String
  message String
  isRead  Boolean  @default(false)
  sentAt  DateTime @default(now())
  readAt  DateTime?

  trip Trip  @relation(fields: [tripId], references: [id], onDelete: Cascade)
  user User? @relation(fields: [userId], references: [id])

  @@index([tripId])
  @@index([userId])
  @@map("trip_notifications")
}

model TripMessage {
  id      String   @id @default(cuid())
  tripId  String
  senderId String
  type    String   @default("TEXT")
  content String
  metadata Json?
  createdAt DateTime @default(now())

  trip   Trip @relation(fields: [tripId], references: [id], onDelete: Cascade)
  sender User @relation(fields: [senderId], references: [id])

  @@index([tripId])
  @@index([senderId])
  @@map("trip_messages")
}

model Booking {
  id             String        @id @default(cuid())
  tenantId       String
  tripId         String
  passengerId    String
  companyId      String?
  reference      String        @unique
  seatNumber     Int
  price          Decimal       @db.Decimal(18, 4)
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

  @@unique([tripId, seatNumber])
  @@index([tenantId, passengerId, status])
  @@index([tripId, seatNumber])
  @@map("bookings")
}

model Seat {
  id           String     @id @default(cuid())
  vehicleId    String
  tripId       String?
  seatNumber   Int
  rowNumber    Int
  columnNumber Int
  type         String     @default("REGULAR")
  status       SeatStatus @default(AVAILABLE)
  bookingId    String?    @unique
  passengerId  String?
  version      Int        @default(1)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  vehicle   Vehicle   @relation(fields: [vehicleId], references: [id], onDelete: Cascade)
  trip      Trip?     @relation(fields: [tripId], references: [id])
  booking   Booking?  @relation(fields: [bookingId], references: [id])
  passenger User?     @relation(fields: [passengerId], references: [id])

  @@unique([vehicleId, seatNumber])
  @@index([tripId, seatNumber])
  @@index([tripId, rowNumber, columnNumber])
  @@map("seats")
}

model Payment {
  id                String   @id @default(cuid())
  bookingId         String
  amount            Decimal  @db.Decimal(18, 4)
  currency          String   @default("MRU")
  method            String
  provider          String
  providerReference String?
  status            PaymentStatus @default(PENDING)
  refundedAmount    Decimal? @db.Decimal(18, 4)
  metadata          Json?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  booking Booking @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@index([bookingId])
  @@index([status])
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
  @@index([tenantId])
  @@index([personAId])
  @@index([personBId])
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

model AuditLog {
  id            String   @id @default(cuid())
  tenantId      String?
  userId        String?
  userEmail     String?
  action        String
  entityType    String
  entityId      String?
  oldValue      Json?
  newValue      Json?
  ipAddress     String?
  userAgent     String?
  requestId     String?
  severity      String   @default("INFO")
  metadata      Json?
  createdAt     DateTime @default(now())

  tenant Tenant? @relation(fields: [tenantId], references: [id])
  user   User?   @relation(fields: [userId], references: [id])

  @@index([tenantId])
  @@index([userId])
  @@index([entityId])
  @@index([createdAt])
  @@map("audit_logs")
}
```
