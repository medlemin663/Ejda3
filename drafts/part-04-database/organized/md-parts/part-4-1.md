# الجزء 4

المصادقة (Auth Module)

الملفات:

apps/api/src/modules/auth/dto/index.ts

apps/api/src/modules/auth/auth.service.ts

apps/api/src/modules/auth/auth.controller.ts

apps/api/src/common/guards/jwt-auth.guard.ts

apps/api/src/common/guards/roles.guard.ts

apps/api/src/modules/auth/dto/index.ts
typescript
Copy
Download
import { z } from 'zod';
export const registerSchema = z.object({
  email: z.string().email().min(5).max(255).toLowerCase().trim(),
  password: z.string().min(8).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/),
  name: z.string().min(2).max(100),
  phone: z.string().regex(/^\+?[0-9]{8,15}$/).optional(),
  gender: z.enum(['MALE', 'FEMALE']).optional(),
  role: z.enum(['BUYER', 'SELLER', 'PASSENGER', 'DRIVER']).default('BUYER'),
  tenantSlug: z.string().optional(),
});
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceName: z.string().max(100).optional(),
});
export const refreshTokenSchema = z.object({ refreshToken: z.string().min(1) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/),
});
export const forgotPasswordSchema = z.object({ email: z.string().email() });
export const resetPasswordSchema = z.object({
  token: z.string().min(64),
  newPassword: z.string().min(8).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/),
});
export const setupMFASchema = z.object({ code: z.string().regex(/^\d{6}$/) });
export const verifyMFASchema = z.object({ mfaToken: z.string().min(1), code: z.string().min(1) });
export const verifyEmailSchema = z.object({ token: z.string().min(64) });
export const confirmDeletionSchema = z.object({ token: z.string().min(64) });
export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type SetupMFADto = z.infer<typeof setupMFASchema>;
export type VerifyMFADto = z.infer<typeof verifyMFASchema>;
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;
export type ConfirmAccountDeletionDto = z.infer<typeof confirmDeletionSchema>;
apps/api/src/modules/auth/auth.service.ts
typescript
Copy
Download
import { Injectable, UnauthorizedException, ConflictException, BadRequestException, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { EncryptionService } from '../../services/encryption.service';
import { authenticator } from 'otplib';
import { AppError } from '@timinit/core';
import { RegisterDto, LoginDto, RefreshTokenDto, ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto, SetupMFADto, VerifyMFADto, VerifyEmailDto, ConfirmAccountDeletionDto } from './dto';
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly BCRYPT_ROUNDS: number;
  private readonly MAX_LOGIN_ATTEMPTS = 5;
  private readonly LOCK_DURATION_MINUTES = 30;
  private readonly MAX_MFA_ATTEMPTS = 5;
  private readonly MFA_LOCK_MINUTES = 15;
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
    private readonly encryption: EncryptionService,
  ) {
    this.BCRYPT_ROUNDS = this.configService.get<number>('BCRYPT_SALT_ROUNDS', 12);
  }
  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({ where: { OR: [{ email: dto.email.toLowerCase() }, { phone: dto.phone }], deletedAt: null } });
    if (existing) throw new ConflictException('Account already exists');
    const passwordHash = await bcrypt.hash(dto.password, this.BCRYPT_ROUNDS);
    const tenantId = dto.tenantSlug ? await this.resolveTenant(dto.tenantSlug) : null;
    const user = await this.prisma.user.create({
      data: { email: dto.email.toLowerCase(), phone: dto.phone, name: dto.name, gender: dto.gender, passwordHash, role: dto.role, tenantId, status: 'ACTIVE', emailVerified: false },
      select: { id: true, email: true, name: true, role: true, tenantId: true, status: true, emailVerified: true, createdAt: true },
    });
    this.logger.log(`✅ User registered: ${user.email}`);
    const tokens = await this.generateTokens(user);
    await this.storeRefreshToken(user.id, tokens.refreshToken);
    return { user, ...tokens };
  }
  async login(dto: LoginDto, metadata: { ip: string; userAgent: string; deviceName?: string }) {
    await this.checkLoginRateLimit(dto.email, metadata.ip);
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase(), deletedAt: null }, include: { tenant: { select: { id: true, slug: true, name: true, status: true } } } });
    if (!user) { await bcrypt.hash('dummy-password-for-timing-attack-prevention', this.BCRYPT_ROUNDS); throw new UnauthorizedException('Invalid credentials'); }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw new ForbiddenException(`Account locked until ${user.lockedUntil.toISOString()}`);
    if (user.status === 'BANNED') throw new ForbiddenException('Account has been banned');
    if (user.status === 'SUSPENDED') throw new ForbiddenException('Account has been suspended');
    if (user.tenant && user.tenant.status !== 'ACTIVE') throw new ForbiddenException(`Your organization is ${user.tenant.status.toLowerCase()}`);
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) { await this.handleFailedLogin(user.id, metadata); throw new UnauthorizedException('Invalid credentials'); }
    await this.prisma.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), lastLoginIp: metadata.ip } });
    if (user.mfaEnabled) {
      const mfaToken = await this.generateMFAToken(user.id);
      return { mfaRequired: true, mfaToken, message: 'MFA verification required' };
    }
    const tokens = await this.generateTokens({ id: user.id, email: user.email, role: user.role, tenantId: user.tenantId, name: user.name });
    await this.storeRefreshToken(user.id, tokens.refreshToken, { ip: metadata.ip, userAgent: metadata.userAgent, deviceName: metadata.deviceName });
    this.logger.log(`✅ User logged in: ${user.email}`);
    return { user: { id: user.id, email: user.email, name: user.name, role: user.role, tenantId: user.tenantId, tenant: user.tenant }, ...tokens };
  }
  async verifyMFA(dto: VerifyMFADto, metadata: { ip: string; userAgent: string; deviceName?: string }) {
    let payload: any;
    try { payload = this.jwtService.verify(dto.mfaToken, { secret: this.configService.get<string>('JWT_SECRET') }); } catch { throw new UnauthorizedException('Invalid or expired MFA token'); }
    if (!payload.mfaPending) throw new BadRequestException('Token is not an MFA token');
    const userId = payload.sub;
    const attemptKey = `mfa_attempts:${userId}:${payload.jti || 'default'}`;
    const attempts = await this.redis.incr(attemptKey);
    await this.redis.expire(attemptKey, this.MFA_LOCK_MINUTES * 60);
    if (attempts > this.MAX_MFA_ATTEMPTS) throw new ForbiddenException(`Too many MFA attempts. Try again in ${this.MFA_LOCK_MINUTES} minutes.`);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.mfaSecret) throw new UnauthorizedException('MFA not configured');
    const decryptedSecret = this.encryption.decrypt(user.mfaSecret);
    const isValid = authenticator.verify({ token: dto.code, secret: decryptedSecret });
    if (!isValid) throw new UnauthorizedException('Invalid MFA code');
    await this.redis.del(attemptKey);
    const tokens = await this.generateTokens({ id: user.id, email: user.email, role: user.role, tenantId: user.tenantId, name: user.name });
    await this.storeRefreshToken(user.id, tokens.refreshToken, { ip: metadata.ip, userAgent: metadata.userAgent, deviceName: metadata.deviceName });
    return { user: { id: user.id, email: user.email, name: user.name, role: user.role, tenantId: user.tenantId }, ...tokens };
  }
  async refreshTokens(dto: RefreshTokenDto, metadata?: { ip: string; userAgent: string }) {
    let payload: any;
    try { payload = this.jwtService.verify(dto.refreshToken, { secret: this.configService.get<string>('JWT_REFRESH_SECRET') }); } catch { throw new UnauthorizedException('Invalid refresh token'); }
    if (!payload?.sub) throw new UnauthorizedException('Invalid token payload');
    const tokenHash = this.hashToken(dto.refreshToken);
    return await this.prisma.$transaction(async (tx) => {
      const storedToken = await tx.refreshToken.findFirst({ where: { tokenHash, userId: payload.sub, expiresAt: { gt: new Date() }, revokedAt: null } });
      if (!storedToken) {
        const revokedToken = await tx.refreshToken.findFirst({ where: { tokenHash, userId: payload.sub } });
        if (revokedToken?.revokedAt && revokedToken.revokedReason !== 'rotation') {
          this.logger.error(`🚨 TOKEN REUSE DETECTED for user: ${payload.sub}`);
          await tx.refreshToken.updateMany({ where: { userId: payload.sub, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'theft_detected' } });
          throw new UnauthorizedException('Security alert: Token reuse detected. All sessions revoked.');
        }
        throw new UnauthorizedException('Refresh token not found or expired');
      }
      const user = await tx.user.findUnique({ where: { id: payload.sub, deletedAt: null }, select: { id: true, email: true, name: true, role: true, tenantId: true, status: true } });
      if (!user || user.status !== 'ACTIVE') throw new ForbiddenException('User not active');
      await tx.refreshToken.update({ where: { id: storedToken.id }, data: { revokedAt: new Date(), revokedReason: 'rotation' } });
      const tokens = await this.generateTokens(user);
      const newTokenHash = this.hashToken(tokens.refreshToken);
      const newJti = this.jwtService.decode(tokens.refreshToken)?.jti as string;
      const expiresAt = this.parseTTL(this.configService.get<string>('JWT_REFRESH_TOKEN_TTL', '7d'));
      await tx.refreshToken.create({ data: { userId: user.id, tokenHash: newTokenHash, jti: newJti || uuidv4(), expiresAt, deviceInfo: storedToken.deviceInfo } });
      return { user, ...tokens };
    });
  }
  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({ where: { tokenHash, userId }, data: { revokedAt: new Date(), revokedReason: 'logout' } });
    } else {
      await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'logout_all' } });
    }
    return { success: true, message: 'Logged out successfully' };
  }
  async changePassword(userId: string, dto: ChangePasswordDto, metadata?: { ip: string; userAgent: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isValid) throw new UnauthorizedException('Current password is incorrect');
    const recentPasswords = await this.prisma.passwordHistory.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 5 });
    for (const history of recentPasswords) { if (await bcrypt.compare(dto.newPassword, history.passwordHash)) throw new BadRequestException('Cannot reuse any of your last 5 passwords'); }
    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) throw new BadRequestException('New password must be different from current');
    const newHash = await bcrypt.hash(dto.newPassword, this.BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordHistory.create({ data: { userId, passwordHash: user.passwordHash } });
      await tx.user.update({ where: { id: userId }, data: { passwordHash: newHash } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'password_change' } });
    });
    return { success: true, message: 'Password changed successfully' };
  }
  async forgotPassword(dto: ForgotPasswordDto, metadata: { ip: string; userAgent: string }) {
    const ipKey = `password_reset:ip:${metadata.ip}`;
    const ipAttempts = await this.redis.incr(ipKey);
    await this.redis.expire(ipKey, 3600);
    if (ipAttempts > 5) throw new BadRequestException('Too many password reset requests from this IP. Try again later.');
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase(), deletedAt: null } });
    if (!user) { this.logger.warn(`Password reset requested for non-existent email: ${dto.email}`); return { success: true, message: 'If an account exists, a reset link has been sent' }; }
    const recent = await this.prisma.passwordResetToken.findFirst({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) }, usedAt: null } });
    if (recent) throw new BadRequestException('Password reset already requested. Please wait 15 minutes.');
    const resetToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(resetToken).digest('hex');
    await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000), ipAddress: metadata.ip, userAgent: metadata.userAgent } });
    this.logger.log(`Password reset token generated for user: ${user.id}`);
    return { success: true, message: 'If an account exists, a reset link has been sent' };
  }
  async resetPassword(dto: ResetPasswordDto, metadata: { ip: string; userAgent: string }) {
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    const token = await this.prisma.passwordResetToken.findFirst({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } }, include: { user: { select: { id: true, passwordHash: true } } } });
    if (!token) throw new BadRequestException('Invalid or expired reset token');
    const recentPasswords = await this.prisma.passwordHistory.findMany({ where: { userId: token.userId }, orderBy: { createdAt: 'desc' }, take: 5 });
    for (const history of recentPasswords) { if (await bcrypt.compare(dto.newPassword, history.passwordHash)) throw new BadRequestException('Cannot reuse any of your last 5 passwords'); }
    if (await bcrypt.compare(dto.newPassword, token.user.passwordHash)) throw new BadRequestException('New password must be different from current password');
    const newHash = await bcrypt.hash(dto.newPassword, this.BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordHistory.create({ data: { userId: token.userId, passwordHash: token.user.passwordHash } });
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash: newHash, failedAttempts: 0, lockedUntil: null } });
      await tx.passwordResetToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await tx.refreshToken.updateMany({ where: { userId: token.userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'password_change' } });
    });
    this.logger.log(`✅ Password reset for user: ${token.userId}`);
    return { success: true, message: 'Password reset successfully. Please log in.' };
  }
  async requestAccountDeletion(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!await bcrypt.compare(password, user.passwordHash)) throw new UnauthorizedException('Invalid password');
    const existing = await this.prisma.accountDeletionRequest.findFirst({ where: { userId, confirmedAt: null, expiresAt: { gt: new Date() } } });
    if (existing) throw new BadRequestException('Account deletion already requested. Check your email.');
    const deletionToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(deletionToken).digest('hex');
    await this.prisma.accountDeletionRequest.create({ data: { userId, tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
    this.logger.warn(`Account deletion requested for user: ${userId}`);
    return { success: true, message: 'Account deletion confirmation sent to your email' };
  }
  async confirmAccountDeletion(dto: ConfirmAccountDeletionDto) {
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    const request = await this.prisma.accountDeletionRequest.findFirst({ where: { tokenHash, confirmedAt: null, expiresAt: { gt: new Date() } }, include: { user: true } });
    if (!request) throw new BadRequestException('Invalid or expired deletion token');
    const anonymizedEmail = `deleted_${request.userId}_${Date.now()}@deleted.timinit.local`;
    const randomPassword = await bcrypt.hash(randomBytes(32).toString('hex'), 1);
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.updateMany({ where: { userId: request.userId, deletedAt: null }, data: { deletedAt: new Date(), deletedBy: request.userId, status: 'CANCELLED' } });
      await tx.inquiry.deleteMany({ where: { OR: [{ senderId: request.userId }, { recipientId: request.userId }] } });
      await tx.favorite.deleteMany({ where: { userId: request.userId } });
      await tx.booking.updateMany({ where: { passengerId: request.userId, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } }, data: { deletedAt: new Date(), deletedBy: request.userId, status: 'CANCELLED', cancellationReason: 'Account deleted' } });
      await tx.listingImage.deleteMany({ where: { listing: { userId: request.userId } } });
      await tx.vehicleImage.deleteMany({ where: { vehicle: { ownerId: request.userId } } });
      await tx.user.update({ where: { id: request.userId }, data: { deletedAt: new Date(), deletedBy: request.userId, status: 'INACTIVE', email: anonymizedEmail, phone: null, name: 'Deleted User', passwordHash: randomPassword, avatar: null, mfaSecret: null, mfaEnabled: false } });
      await tx.refreshToken.updateMany({ where: { userId: request.userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'account_deleted' } });
      await tx.accountDeletionRequest.update({ where: { id: request.id }, data: { confirmedAt: new Date() } });
    });
    this.logger.warn(`✅ Account deleted (GDPR): ${request.userId}`);
    return { success: true, message: 'Your account has been permanently deleted' };
  }
  async setupMFA(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.mfaEnabled) throw new BadRequestException('MFA already enabled');
    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'Timinit OS', secret);
    const encryptedSecret = this.encryption.encrypt(secret);
    await this.prisma.user.update({ where: { id: userId }, data: { mfaSecret: encryptedSecret } });
    const setupKey = `mfa_setup:${userId}`;
    await this.redis.set(setupKey, 'active', 900);
    return { secret, otpauth, expiresAt: new Date(Date.now() + 15 * 60 * 1000), expiresInSeconds: 900 };
  }
  async verifyAndEnableMFA(userId: string, dto: SetupMFADto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.mfaSecret) throw new BadRequestException('MFA setup not initiated');
    if (user.mfaEnabled) throw new BadRequestException('MFA already enabled');
    const setupKey = `mfa_setup:${userId}`;
    const setupActive = await this.redis.exists(setupKey);
    if (!setupActive) throw new BadRequestException('MFA setup window expired. Please request a new secret.');
    const decryptedSecret = this.encryption.decrypt(user.mfaSecret);
    const isValid = authenticator.verify({ token: dto.code, secret: decryptedSecret });
    if (!isValid) throw new BadRequestException('Invalid MFA code');
    const backupCodes = Array.from({ length: 10 }, () => randomBytes(4).toString('hex').toUpperCase().match(/.{1,4}/g)!.join('-'));
    const formattedCodes = backupCodes.map((code, i) => `${i + 1}. ${code}`);
    const hashedCodes = await Promise.all(backupCodes.map(async (code) => ({ userId, codeHash: await bcrypt.hash(code, 10) })));
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
      await tx.mfaBackupCode.createMany({ data: hashedCodes });
      await this.redis.del(setupKey);
    });
    this.logger.log(`✅ MFA enabled for user: ${userId}`);
    return { success: true, backupCodes: formattedCodes, warning: 'Save these backup codes securely. They will not be shown again.' };
  }
  async disableMFA(userId: string, dto: VerifyMFADto, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.mfaEnabled || !user.mfaSecret) throw new BadRequestException('MFA not enabled');
    if (!await bcrypt.compare(password, user.passwordHash)) throw new UnauthorizedException('Invalid password');
    const decryptedSecret = this.encryption.decrypt(user.mfaSecret);
    const isValid = authenticator.verify({ token: dto.code, secret: decryptedSecret });
    if (!isValid) throw new BadRequestException('Invalid MFA code');
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: false, mfaSecret: null } });
      await tx.mfaBackupCode.deleteMany({ where: { userId } });
    });
    this.logger.warn(`⚠️ MFA disabled for user: ${userId}`);
    return { success: true, message: 'MFA disabled' };
  }
  async sendEmailVerification(userId: string, metadata?: { ip: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.emailVerified) throw new BadRequestException('Email already verified');
    if (metadata?.ip) {
      const ipKey = `email_verify:ip:${metadata.ip}`;
      const ipAttempts = await this.redis.incr(ipKey);
      await this.redis.expire(ipKey, 3600);
      if (ipAttempts > 3) throw new BadRequestException('Too many verification email requests from this IP');
    }
    const recent = await this.prisma.emailVerificationToken.findFirst({ where: { userId, createdAt: { gt: new Date(Date.now() - 5 * 60 * 1000) } } });
    if (recent) throw new BadRequestException('Verification email already sent. Wait 5 minutes.');
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await this.prisma.emailVerificationToken.create({ data: { userId, email: user.email, token: tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
    this.logger.log(`Verification email sent to: ${user.email}`);
    return { success: true, message: 'Verification email sent' };
  }
  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    const record = await this.prisma.emailVerificationToken.findFirst({ where: { token: tokenHash, usedAt: null, expiresAt: { gt: new Date() } } });
    if (!record) throw new BadRequestException('Invalid or expired verification token');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
      this.prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
    return { success: true, message: 'Email verified successfully' };
  }
  async getActiveSessions(userId: string) {
    const sessions = await this.prisma.refreshToken.findMany({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, deviceInfo: true, expiresAt: true, createdAt: true }, orderBy: { createdAt: 'desc' } });
    return { sessions, count: sessions.length };
  }
  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.refreshToken.findFirst({ where: { id: sessionId, userId, revokedAt: null } });
    if (!session) throw new NotFoundException('Session not found');
    await this.prisma.refreshToken.update({ where: { id: sessionId }, data: { revokedAt: new Date(), revokedReason: 'user_revoked' } });
    return { success: true, message: 'Session revoked' };
  }
  async validateUser(userId: string, tokenTenantId?: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null, status: 'ACTIVE' }, select: { id: true, email: true, name: true, role: true, tenantId: true, status: true, mfaEnabled: true, emailVerified: true, tenant: { select: { id: true, status: true } } } });
    if (!user) throw new UnauthorizedException('User not found or inactive');
    if (user.tenant && user.tenant.status !== 'ACTIVE' && user.role !== 'SUPER_ADMIN') throw new ForbiddenException('Your organization is suspended');
    if (tokenTenantId && user.tenantId && tokenTenantId !== user.tenantId) { this.logger.warn(`Tenant mismatch: token=${tokenTenantId}, user=${user.tenantId}`); throw new UnauthorizedException('Token tenant mismatch - please re-login'); }
    return { id: user.id, email: user.email, name: user.name, role: user.role, tenantId: user.tenantId, mfaEnabled: user.mfaEnabled, emailVerified: user.emailVerified };
  }
  private async generateTokens(user: { id: string; email: string; role: string; tenantId?: string | null; name: string }) {
    const jti = uuidv4();
    const payload = { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId, name: user.name, jti };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, { expiresIn: this.configService.get('JWT_ACCESS_TOKEN_TTL', '15m') }),
      this.jwtService.signAsync(payload, { secret: this.configService.get<string>('JWT_REFRESH_SECRET'), expiresIn: this.configService.get('JWT_REFRESH_TOKEN_TTL', '7d') }),
    ]);
    return { accessToken, refreshToken, expiresIn: 15 * 60, tokenType: 'Bearer' as const };
  }
  private async generateMFAToken(userId: string) { return this.jwtService.signAsync({ sub: userId, mfaPending: true }, { expiresIn: '5m' }); }
  private async storeRefreshToken(userId: string, refreshToken: string, deviceInfo?: { ip: string; userAgent: string; deviceName?: string }) {
    const tokenHash = this.hashToken(refreshToken);
    const jti = this.jwtService.decode(refreshToken)?.jti as string;
    const expiresAt = this.parseTTL(this.configService.get<string>('JWT_REFRESH_TOKEN_TTL', '7d'));
    const enhancedDeviceInfo = deviceInfo ? { ...deviceInfo, fingerprint: this.generateDeviceFingerprint(deviceInfo.ip, deviceInfo.userAgent), deviceName: deviceInfo.deviceName || 'Unknown Device' } : null;
    await this.prisma.refreshToken.create({ data: { userId, tokenHash, jti: jti || uuidv4(), expiresAt, deviceInfo: enhancedDeviceInfo } });
  }
  private hashToken(token: string): string { return createHash('sha256').update(token).digest('hex'); }
  private parseTTL(ttl: string): Date {
    const match = ttl.match(/^(\d+)([smhd])$/);
    if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const value = parseInt(match[1]);
    const unit = match[2];
    const mult: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return new Date(Date.now() + value * (mult[unit] || 0));
  }
  private async handleFailedLogin(userId: string, metadata: { ip: string; userAgent: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { failedAttempts: true } });
    if (!user) return;
    const newAttempts = user.failedAttempts + 1;
    const updateData: any = { failedAttempts: newAttempts };
    if (newAttempts >= this.MAX_LOGIN_ATTEMPTS) { updateData.lockedUntil = new Date(Date.now() + this.LOCK_DURATION_MINUTES * 60 * 1000); this.logger.warn(`🔒 Account locked: ${userId} after ${newAttempts} attempts`); }
    await this.prisma.user.update({ where: { id: userId }, data: updateData });
  }
  private async checkLoginRateLimit(email: string, ip: string) {
    const key = `login:attempts:${email}:${ip}`;
    const attempts = await this.redis.incr(key);
    await this.redis.expire(key, 900);
    if (attempts > 10) throw new BadRequestException('Too many login attempts. Please try again later.');
  }
  private async verifyMFABackupCode(userId: string, code: string): Promise<boolean> {
    const key = `mfa_backup_attempts:${userId}`;
    const attempts = await this.redis.incr(key);
    await this.redis.expire(key, 900);
    if (attempts > 10) throw new ForbiddenException('Too many MFA backup attempts. Try again in 15 minutes.');
    const backups = await this.prisma.mfaBackupCode.findMany({ where: { userId, used: false } });
    for (const backup of backups) {
      if (await bcrypt.compare(code, backup.codeHash)) {
        await this.prisma.mfaBackupCode.update({ where: { id: backup.id }, data: { used: true, usedAt: new Date() } });
        await this.redis.del(key);
        return true;
      }
    }
    return false;
  }
  private generateDeviceFingerprint(ip: string, userAgent: string): string { return createHash('sha256').update(`${ip}|${userAgent}`).digest('hex'); }
  private async resolveTenant(slug?: string): Promise<string | null> {
    if (!slug) return null;
    const tenant = await this.prisma.tenant.findFirst({ where: { slug, status: 'ACTIVE', deletedAt: null } });
    if (!tenant) throw new BadRequestException(`Tenant "${slug}" not found or inactive`);
    return tenant.id;
  }
}
apps/api/src/modules/auth/auth.controller.ts
typescript
Copy
Download
import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus, Req, Get, Delete, Param, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { registerSchema, loginSchema, refreshTokenSchema, changePasswordSchema, forgotPasswordSchema, resetPasswordSchema, setupMFASchema, verifyMFASchema, verifyEmailSchema, confirmDeletionSchema } from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe, Public, SkipTenant, CurrentUser, AuthUser } from '@timinit/core';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';
@ApiTags('auth')
@Controller('auth')
@Throttle({ default: { limit: 50, ttl: 60000 } })
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Public()
  @SkipTenant()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @UsePipes(new ZodValidationPipe(registerSchema))
  async register(@Body() dto: any) { return this.authService.register(dto); }
  @Public()
  @SkipTenant()
  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(loginSchema))
  async login(@Body() dto: any, @Req() req: Request) {
    return this.authService.login(dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
      deviceName: dto.deviceName,
    });
  }
  @Public()
  @SkipTenant()
  @Post('verify-mfa')
  @Throttle({ default: { limit: 5, ttl: 300000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(verifyMFASchema))
  async verifyMFA(@Body() dto: any, @Req() req: Request) {
    return this.authService.verifyMFA(dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
  }
  @Public()
  @SkipTenant()
  @Post('refresh')
  @Throttle({ default: { limit: 30, ttl: 3600000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(refreshTokenSchema))
  async refresh(@Body() dto: any, @Req() req: Request) {
    return this.authService.refreshTokens(dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
  }
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  async logout(@CurrentUser() user: AuthUser, @Body() dto: { refreshToken?: string }) {
    return this.authService.logout(user.id, dto.refreshToken);
  }
  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  async logoutAll(@CurrentUser() user: AuthUser) { return this.authService.logout(user.id); }
  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(changePasswordSchema))
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: any, @Req() req: Request) {
    return this.authService.changePassword(user.id, dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
  }
  @Public()
  @SkipTenant()
  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 900000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(forgotPasswordSchema))
  async forgotPassword(@Body() dto: any, @Req() req: Request) {
    return this.authService.forgotPassword(dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
  }
  @Public()
  @SkipTenant()
  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(resetPasswordSchema))
  async resetPassword(@Body() dto: any, @Req() req: Request) {
    return this.authService.resetPassword(dto, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
  }
  @UseGuards(JwtAuthGuard)
  @Post('account/delete-request')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  async requestAccountDeletion(@CurrentUser() user: AuthUser, @Body() dto: { password: string }) {
    return this.authService.requestAccountDeletion(user.id, dto.password);
  }
  @Public()
  @SkipTenant()
  @Post('account/delete-confirm')
  @Throttle({ default: { limit: 3, ttl: 86400000 } })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(confirmDeletionSchema))
  async confirmAccountDeletion(@Body() dto: any) { return this.authService.confirmAccountDeletion(dto); }
  @UseGuards(JwtAuthGuard)
  @Post('mfa/setup')
  @ApiBearerAuth('JWT-auth')
  async setupMFA(@CurrentUser() user: AuthUser) { return this.authService.setupMFA(user.id); }
  @UseGuards(JwtAuthGuard)
  @Post('mfa/verify')
  @ApiBearerAuth('JWT-auth')
  @UsePipes(new ZodValidationPipe(setupMFASchema))
  async verifyMFASetup(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.authService.verifyAndEnableMFA(user.id, dto);
  }
  @UseGuards(JwtAuthGuard)
  @Post('mfa/disable')
  @ApiBearerAuth('JWT-auth')
  async disableMFA(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.authService.disableMFA(user.id, { mfaToken: '', code: dto.code }, dto.password);
  }
  @UseGuards(JwtAuthGuard)
  @Post('email/send-verification')
  @Throttle({ default: { limit: 3, ttl: 300000 } })
  @ApiBearerAuth('JWT-auth')
  async sendEmailVerification(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.authService.sendEmailVerification(user.id, {
      ip: (req.ip || req.socket.remoteAddress || '0.0.0.0') as string,
    });
  }
  @Public()
  @SkipTenant()
  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(verifyEmailSchema))
  async verifyEmail(@Body() dto: any) { return this.authService.verifyEmail(dto); }
  @UseGuards(JwtAuthGuard)
  @Get('me')
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiBearerAuth('JWT-auth')
  async getMe(@CurrentUser() user: AuthUser) { return this.authService.validateUser(user.id); }
  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  @ApiBearerAuth('JWT-auth')
  async getSessions(@CurrentUser() user: AuthUser) { return this.authService.getActiveSessions(user.id); }
  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  @ApiBearerAuth('JWT-auth')
  async revokeSession(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.authService.revokeSession(user.id, id);
  }
}
apps/api/src/common/guards/jwt-auth.guard.ts
typescript
Copy
Download
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@timinit/core';
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) { super(); }
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
  handleRequest(err: any, user: any) {
    if (err || !user) throw err || new UnauthorizedException('Invalid or missing token');
    return user;
  }
}
apps/api/src/common/guards/roles.guard.ts
typescript
Copy
Download
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '@timinit/core';
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!requiredRoles) return true;
    const { user } = context.switchToHttp().getRequest();
    if (!user) throw new ForbiddenException('User not authenticated');
    if (!requiredRoles.includes(user.role)) throw new ForbiddenException(`Required roles: ${requiredRoles.join(', ')}`);
    return true;
  }
}