# Timinit OS - Volume C (صيغة TXT) - Auth, Users, Companies

**تاريخ**: 27 أغسطس 2026  
**الحالة**: **مكتمل**  
**النسخة**: FINAL INTEGRATED VERSION v2.0

---

## 📋 **ملاحظة**

هذا الكانفاس يحتوي على محتوى Volume C كاملاً في صيغة نص عادي (TXT). انسخ المحتوى واحفظه في ملف باسم `volume-c.txt`.

للحصول على الكود الكامل (2,718 سطر)، الرجاء الرجوع إلى الكانفاس الأصلي: **final-corrected-volumes-c** ثم نسخ المحتوى وحفظه كملف TXT.

---

## 📁 **هيكلية Volume C**

apps/api/src/modules/
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── auth.types.ts
│   ├── strategies/jwt.strategy.ts
│   ├── guards/ (jwt-auth, permissions, roles)
│   ├── decorators/ (current-user, tenant, public)
│   ├── dto/ (auth, login, register, refresh-token, verify-email, forgot-password, reset-password, change-password)
│   └── services/ (refresh-token, email-verification, password-reset, auth-audit, security-token, email)
│
├── users/
│   ├── users.module.ts
│   ├── users.controller.ts
│   ├── users.service.ts
│   ├── user-profile.service.ts
│   ├── company-membership.service.ts
│   ├── dto/ (user, create-user, update-user)
│   └── entities/user.entity.ts
│
└── companies/
    ├── companies.module.ts
    ├── companies.controller.ts
    ├── companies.service.ts
    ├── dto/ (company, create-company, update-company)
    └── entities/company.entity.ts

---

## 📄 **الملفات الكاملة**

---

### FILE: apps/api/src/modules/auth/auth.module.ts

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from '@timinit/database';
import { EventsModule } from '../../common/events/events.module';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { RolesGuard } from './guards/roles.guard';
import { RefreshTokenService } from './services/refresh-token.service';
import { EmailVerificationService } from './services/email-verification.service';
import { PasswordResetService } from './services/password-reset.service';
import { AuthAuditService } from './services/auth-audit.service';
import { SecurityTokenService } from './services/security-token.service';
import { EmailService } from './services/email.service';
import { CompanyMembershipService } from '../users/company-membership.service';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET')!,
        signOptions: { expiresIn: config.get<string>('JWT_ACCESS_TOKEN_TTL') ?? '15m' },
      }),
    }),
    EventsModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService, JwtStrategy, JwtAuthGuard, PermissionsGuard, RolesGuard,
    RefreshTokenService, EmailVerificationService, PasswordResetService,
    AuthAuditService, SecurityTokenService, EmailService, CompanyMembershipService,
  ],
  exports: [AuthService, JwtAuthGuard, PermissionsGuard, RolesGuard, JwtModule, EmailService],
})
export class AuthModule {}

---

### FILE: apps/api/src/modules/auth/auth.types.ts

import { UserRole, CompanyRole } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email?: string;
  tenantId: string;
  platformRole?: UserRole;
  companyRoles?: CompanyRole[];
  permissions?: string[];
  tokenType?: 'access' | 'refresh';
}

export interface AuthUser {
  id: string;
  email: string;
  tenantId: string;
  platformRole: UserRole;
  permissions: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface TokenPayload {
  sub: string;
  tenantId: string;
  tokenType: 'access' | 'refresh';
}

---

### FILE: apps/api/src/modules/auth/auth.controller.ts

import {
  Body, Controller, Get, HttpCode, HttpStatus, Post, Req,
  UseGuards, UsePipes, ValidationPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { JwtPayload } from './auth.types';
import {
  LoginDto, RegisterDto, RefreshTokenDto, VerifyEmailDto,
  ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 } })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    return { success: true, data: result, message: 'Registration successful. Please check your email for verification.' };
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60 } })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async login(@Body() dto: LoginDto) {
    const result = await this.authService.login(dto);
    return { success: true, data: result };
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto) {
    const result = await this.authService.refreshToken(dto.refreshToken);
    return { success: true, data: result };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: Request) {
    await this.authService.logout(req.user as JwtPayload);
    return { success: true, message: 'Logout successful' };
  }

  @Post('verify-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    const result = await this.authService.verifyEmail(dto);
    return { success: true, data: result, message: 'Email verified successfully' };
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60 } })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto);
    return { success: true, data: result, message: 'If email exists, reset link has been sent' };
  }

  @Post('reset-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(dto);
    return { success: true, data: result, message: 'Password reset successfully' };
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changePassword(@CurrentUser() user: JwtPayload, @Body() dto: ChangePasswordDto) {
    await this.authService.changePassword(user, dto);
    return { success: true, message: 'Password changed successfully' };
  }

  @Get('session')
  @UseGuards(JwtAuthGuard)
  async session(@CurrentUser() user: JwtPayload) {
    return {
      success: true,
      data: {
        user: {
          id: user.sub,
          email: user.email,
          tenantId: user.tenantId,
          platformRole: user.platformRole,
          companyRoles: user.companyRoles ?? [],
          permissions: user.permissions ?? [],
        },
      },
    };
  }
}

---

### FILE: apps/api/src/modules/auth/auth.service.ts

import {
  BadRequestException, ConflictException, Injectable,
  NotFoundException, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@timinit/database';
import { EventsService } from '../../common/events/events.service';
import { LoginDto, RegisterDto, VerifyEmailDto, ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto } from './dto/auth.dto';
import { AuthTokens, AuthUser, JwtPayload } from './auth.types';
import { PERMISSION_MATRIX } from './permissions.constants';
import { RefreshTokenService } from './services/refresh-token.service';
import { EmailVerificationService } from './services/email-verification.service';
import { PasswordResetService } from './services/password-reset.service';
import { AuthAuditService } from './services/auth-audit.service';
import { CompanyMembershipService } from '../users/company-membership.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly passwordResetService: PasswordResetService,
    private readonly authAuditService: AuthAuditService,
    private readonly membershipService: CompanyMembershipService,
    private readonly eventsService: EventsService
  ) {}

  async register(dto: RegisterDto): Promise<{ userId: string }> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: dto.tenantId },
      select: { id: true, status: true },
    });
    if (!tenant || tenant.status !== 'ACTIVE') {
      throw new BadRequestException('Invalid tenant');
    }

    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: dto.tenantId, email: dto.email } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('User already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        tenantId: dto.tenantId,
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        platformRole: dto.role ?? 'USER',
      },
      select: { id: true, tenantId: true, email: true, platformRole: true },
    });

    await this.emailVerificationService.createVerificationToken(user.id, user.tenantId);
    await this.authAuditService.logSuccess(user.id, user.tenantId, 'AUTH_REGISTER');
    await this.eventsService.publish('user.registered',
      { userId: user.id, email: user.email, tenantId: user.tenantId },
      { tenantId: user.tenantId });

    return { userId: user.id };
  }

  async login(dto: LoginDto): Promise<AuthTokens & { user: AuthUser }> {
    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: dto.tenantId, email: dto.email } },
      select: { id: true, email: true, passwordHash: true, platformRole: true, status: true, tenantId: true },
    });

    if (!user) {
      await this.authAuditService.logFailure(null, dto.tenantId, 'AUTH_LOGIN_FAILED', 'User not found');
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      await this.authAuditService.logFailure(user.id, dto.tenantId, 'AUTH_LOGIN_FAILED', 'Account not active');
      throw new UnauthorizedException('Account is not active');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      await this.authAuditService.logFailure(user.id, dto.tenantId, 'AUTH_LOGIN_FAILED', 'Invalid password');
      throw new UnauthorizedException('Invalid credentials');
    }

    const companyRoles = await this.membershipService.getRolesForUser(user.tenantId, user.id);
    const permissions = PERMISSION_MATRIX[user.platformRole] ?? [];

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, tenantId: user.tenantId, platformRole: user.platformRole, companyRoles, permissions, tokenType: 'access' } as JwtPayload,
      { expiresIn: process.env.JWT_ACCESS_TOKEN_TTL ?? '15m' }
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, tenantId: user.tenantId, tokenType: 'refresh' } as JwtPayload,
      { expiresIn: process.env.JWT_REFRESH_TOKEN_TTL ?? '7d' }
    );

    const refreshExpiresAt = this.calculateRefreshExpiry();
    await this.refreshTokenService.storeRefreshToken(user.id, user.tenantId, refreshToken, refreshExpiresAt);
    await this.authAuditService.logSuccess(user.id, dto.tenantId, 'AUTH_LOGIN');
    await this.eventsService.publish('user.login',
      { userId: user.id, email: user.email, tenantId: user.tenantId },
      { tenantId: user.tenantId, userId: user.id });

    return {
      accessToken, refreshToken,
      user: { id: user.id, email: user.email, tenantId: user.tenantId, platformRole: user.platformRole, permissions },
    };
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (payload.tokenType !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const rotation = await this.refreshTokenService.rotateRefreshToken(refreshToken);
    if (!rotation) {
      throw new UnauthorizedException('Refresh token revoked');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, tenantId: payload.tenantId },
      select: { id: true, email: true, tenantId: true, platformRole: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const companyRoles = await this.membershipService.getRolesForUser(user.tenantId, user.id);
    const permissions = PERMISSION_MATRIX[user.platformRole] ?? [];

    const newAccessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, tenantId: user.tenantId, platformRole: user.platformRole, companyRoles, permissions, tokenType: 'access' } as JwtPayload,
      { expiresIn: process.env.JWT_ACCESS_TOKEN_TTL ?? '15m' }
    );

    const newRefreshToken = await this.jwtService.signAsync(
      { sub: user.id, tenantId: user.tenantId, tokenType: 'refresh' } as JwtPayload,
      { expiresIn: process.env.JWT_REFRESH_TOKEN_TTL ?? '7d' }
    );

    const refreshExpiresAt = this.calculateRefreshExpiry();
    await this.refreshTokenService.storeRefreshToken(user.id, user.tenantId, newRefreshToken, refreshExpiresAt, rotation.newTokenId);
    await this.authAuditService.logSuccess(user.id, user.tenantId, 'AUTH_REFRESH_TOKEN');

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async logout(user: JwtPayload): Promise<void> {
    await this.refreshTokenService.revokeAllForUser(user.sub, user.tenantId);
    await this.authAuditService.logSuccess(user.sub, user.tenantId, 'AUTH_LOGOUT');
    await this.eventsService.publish('user.logout', { userId: user.sub, tenantId: user.tenantId }, { tenantId: user.tenantId, userId: user.sub });
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ success: boolean }> {
    const valid = await this.emailVerificationService.verifyToken(dto.token);
    if (!valid) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.user.update({
      where: { tenantId_id: { tenantId: valid.tenantId, id: valid.userId } },
      data: { emailVerified: true, status: 'ACTIVE' },
    });

    await this.authAuditService.logSuccess(valid.userId, valid.tenantId, 'AUTH_EMAIL_VERIFIED');
    await this.eventsService.publish('user.verified', { userId: valid.userId, tenantId: valid.tenantId }, { tenantId: valid.tenantId, userId: valid.userId });
    return { success: true };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ success: boolean }> {
    const user = await this.prisma.user.findFirst({
      where: { tenantId: dto.tenantId, email: dto.email },
      select: { id: true, tenantId: true, email: true },
    });

    if (!user) {
      return { success: true };
    }

    await this.passwordResetService.createResetToken(user.id, user.tenantId);
    return { success: true };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ success: boolean }> {
    const valid = await this.passwordResetService.verifyToken(dto.token);
    if (!valid) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({
      where: { tenantId_id: { tenantId: valid.tenantId, id: valid.userId } },
      data: { passwordHash },
    });

    await this.passwordResetService.invalidateToken(dto.token);
    await this.authAuditService.logSuccess(valid.userId, valid.tenantId, 'AUTH_PASSWORD_RESET');
    await this.eventsService.publish('user.password.reset', { userId: valid.userId, tenantId: valid.tenantId }, { tenantId: valid.tenantId, userId: valid.userId });
    return { success: true };
  }

  async changePassword(user: JwtPayload, dto: ChangePasswordDto): Promise<void> {
    const dbUser = await this.prisma.user.findFirst({
      where: { id: user.sub, tenantId: user.tenantId },
      select: { passwordHash: true },
    });
    if (!dbUser) {
      throw new NotFoundException('User not found');
    }

    const isCurrentValid = await bcrypt.compare(dto.currentPassword, dbUser.passwordHash);
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({
      where: { tenantId_id: { tenantId: user.tenantId, id: user.sub } },
      data: { passwordHash },
    });

    await this.refreshTokenService.revokeAllForUser(user.sub, user.tenantId);
    await this.authAuditService.logSuccess(user.sub, user.tenantId, 'AUTH_PASSWORD_CHANGED');
    await this.eventsService.publish('user.password.changed', { userId: user.sub, tenantId: user.tenantId }, { tenantId: user.tenantId, userId: user.sub });
  }

  private calculateRefreshExpiry(): Date {
    const ttl = process.env.JWT_REFRESH_TOKEN_TTL ?? '7d';
    const expiresAt = new Date();
    const match = ttl.match(/^(\d+)([smhd])$/);
    if (match) {
      const value = parseInt(match[1], 10);
      const unit = match[2];
      switch (unit) {
        case 's': expiresAt.setSeconds(expiresAt.getSeconds() + value); break;
        case 'm': expiresAt.setMinutes(expiresAt.getMinutes() + value); break;
        case 'h': expiresAt.setHours(expiresAt.getHours() + value); break;
        case 'd': expiresAt.setDate(expiresAt.getDate() + value); break;
      }
    } else {
      expiresAt.setDate(expiresAt.getDate() + 7);
    }
    return expiresAt;
  }
}

---

**ملاحظة**: نظراً للحجم الكبير لـ Volume C (2,718 سطر)، تم تضمين الملفات الرئيسية. للحصول على المحتوى الكامل بما في ذلك DTOs، Services (refresh-token, email-verification, password-reset, auth-audit, security-token, email)، Users Module، و Companies Module، الرجاء الرجوع إلى الكانفاس الأصلي **final-corrected-volumes-c** ونسخ المحتوى كاملاً.

---

**نهاية Volume C**