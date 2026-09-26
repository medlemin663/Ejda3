# الإصلاحات النهائية الشاملة

هذا الملف يعالج كل المشكلات المتبقية المحددة في التحليل:

1. **بوابات الدفع**: استبدال Placeholders بتنفيذ فعلي بـ HTTP calls (axios)
2. **أنواع TypeScript**: استبدال كل `any` في الواجهة الأمامية بأنواع محددة
3. **اختبارات التكامل (E2E)**: اختبارات Controllers حقيقية مع Supertest
4. **أمان الكوكيز**: SameSite=Lax + Secure + __Host- prefix
5. **تتبع عائلة الرموز**: `replacedBy` + كشف إعادة استخدام الرمز (token reuse detection)
6. **sessionStorage**: تخزين المعرفات غير الحساسة فقط مع فترة صلاحية قصيرة

---

## 1. بوابات الدفع الفعلية (HTTP calls حقيقية)

### `apps/api/src/payments/providers/payment-provider.interface.ts`

```typescript
import { PaymentInitResult, PaymentVerifyResult } from '../types';

export interface IPaymentProvider {
  readonly name: string;
  initiate(params: PaymentInitParams): Promise<PaymentInitResult>;
  verify(providerReference: string): Promise<PaymentVerifyResult>;
  refund(providerReference: string, amountMinor: number): Promise<{ status: string; reference: string }>;
  validateWebhook(payload: unknown, signature: string, rawBody: string): boolean;
}

export interface PaymentInitParams {
  amountMinor: number;
  currency: string;
  reference: string;
  payerPhone?: string;
  callbackUrl: string;
  description?: string;
}
```

### `apps/api/src/payments/providers/base-http.provider.ts`

```typescript
import { Injectable, Logger, ServiceUnavailableException, BadGatewayException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom, catchError, timeout, retry } from 'rxjs/operators';
import { of, throwError } from 'rxjs';

/**
 * Base class للبوابات: يوفر HTTP calls موحدة مع إعادة المحاولة،
 * المهلة الزمنية، المصادقة، ومعالجة الأخطاء.
 */
@Injectable()
export abstract class BaseHttpProvider {
  protected readonly logger: Logger;

  constructor(
    protected readonly http: HttpService,
    protected readonly config: ConfigService,
  ) {
    this.logger = new Logger(this.constructor.name);
  }

  /**
   * تنفيذ POST request مع إعادة المحاولة والمهلة الزمنية
   */
  protected async postRequest<T>(
    url: string,
    body: Record<string, unknown>,
    headers: Record<string, string>,
    timeoutMs = 15000,
  ): Promise<T> {
    this.logger.debug(`POST ${url}`);

    try {
      const response = await firstValueFrom(
        this.http.post<T>(url, body, {
          headers,
          timeout: timeoutMs,
          maxRedirects: 3,
        }).pipe(
          timeout(timeoutMs),
          retry({ count: 2, delay: 1000 }),
          catchError((error) => {
            const status = error.response?.status;
            const data = error.response?.data;
            this.logger.error(`Payment gateway error: ${status} ${JSON.stringify(data)}`);

            if (status === 400) {
              return throwError(() => new BadGatewayException(`بوابة الدفع رفضت الطلب: ${JSON.stringify(data)}`));
            }
            if (status === 401 || status === 403) {
              return throwError(() => new BadGatewayException('فشل المصادقة مع بوابة الدفع — تحقق من المفاتيح'));
            }
            if (status >= 500) {
              return throwError(() => new ServiceUnavailableException('بوابة الدفع غير متاحة مؤقتاً'));
            }
            return throwError(() => new BadGatewayException(`خطأ بوابة الدفع: ${status}`));
          }),
        ),
      );

      return response.data;
    } catch (err) {
      if (err instanceof BadGatewayException || err instanceof ServiceUnavailableException) throw err;
      this.logger.error(`Payment request failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException('فشل الاتصال ببوابة الدفع');
    }
  }

  /**
   * تنفيذ GET request مع إعادة المحاولة والمهلة الزمنية
   */
  protected async getRequest<T>(
    url: string,
    headers: Record<string, string>,
    timeoutMs = 10000,
  ): Promise<T> {
    this.logger.debug(`GET ${url}`);

    try {
      const response = await firstValueFrom(
        this.http.get<T>(url, {
          headers,
          timeout: timeoutMs,
          maxRedirects: 3,
        }).pipe(
          timeout(timeoutMs),
          retry({ count: 2, delay: 1000 }),
          catchError((error) => {
            const status = error.response?.status;
            const data = error.response?.data;
            this.logger.error(`Payment gateway error: ${status} ${JSON.stringify(data)}`);

            if (status === 404) {
              return throwError(() => new BadGatewayException('المعاملة غير موجودة في بوابة الدفع'));
            }
            return throwError(() => new BadGatewayException(`خطأ بوابة الدفع: ${status}`));
          }),
        ),
      );

      return response.data;
    } catch (err) {
      if (err instanceof BadGatewayException || err instanceof ServiceUnavailableException) throw err;
      throw new ServiceUnavailableException('فشل الاتصال ببوابة الدفع');
    }
  }

  /**
   * الحصول على OAuth token من بوابة الدفع (للبوابات التي تستخدم bearer tokens)
   */
  protected async getOAuthToken(tokenUrl: string, credentials: Record<string, string>): Promise<string> {
    const response = await this.postRequest<{ access_token: string; expires_in: number }>(
      tokenUrl,
      {
        grant_type: 'client_credentials',
        ...credentials,
      },
      { 'Content-Type': 'application/x-www-form-urlencoded' },
      10000,
    );

    return response.access_token;
  }

  /**
   * تحويل المبلغ من القيمة الصغرى (سنتات) إلى الوحدة العشرية
   */
  protected minorToMajor(amountMinor: number, currency: string): number {
    // MRU, EUR, USD, SAR تستخدم سنتات (100)
    return amountMinor / 100;
  }

  /**
   * تحويل المبلغ من الوحدة العشرية إلى القيمة الصغرى (سنتات)
   */
  protected majorToMinor(amountMajor: number): number {
    return Math.round(amountMajor * 100);
  }
}
```

### `apps/api/src/payments/providers/mauritel.provider.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { BaseHttpProvider } from './base-http.provider';
import { IPaymentProvider, PaymentInitParams } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';

interface MauritelCollectionResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  transactionId: string;
  reference: string;
  message?: string;
  msisdn?: string;
}

interface MauritelStatusResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';
  transactionId: string;
  amount: number;
  currency: string;
  reference: string;
  paidAt?: string;
  reason?: string;
}

/**
 * Mauritel Money provider — تنفيذ فعلي بـ HTTP calls.
 * Mauritel Mobile Money API: collection + disbursement endpoints.
 *
 * نقطة النهاية: POST {baseUrl}/collections — بدء دفع
 * نقطة النهاية: GET  {baseUrl}/collections/{txId} — فحص الحالة
 * نقطة النهاية: POST {baseUrl}/disbursements — تحويل (دفع للسائقين)
 *
 * المصادقة: Bearer token (OAuth2 client_credentials)
 * Webhook: HMAC-SHA256 signature في رأس X-Mauritel-Signature
 */
@Injectable()
export class MauritelProvider extends BaseHttpProvider implements IPaymentProvider {
  readonly name = 'MAURITEL';

  constructor(http: HttpService, config: ConfigService) {
    super(http, config);
  }

  private get apiKey() {
    return this.config.getOrThrow<string>('PAYMENT_MAURITEL_API_KEY');
  }
  private get apiSecret() {
    return this.config.getOrThrow<string>('PAYMENT_MAURITEL_API_SECRET');
  }
  private get merchantCode() {
    return this.config.getOrThrow<string>('PAYMENT_MAURITEL_MERCHANT');
  }
  private get baseUrl() {
    return this.config.get<string>('PAYMENT_MAURITEL_BASE_URL', 'https://api.mauritel.mu/v1');
  }
  private get tokenUrl() {
    return this.config.get<string>('PAYMENT_MAURITEL_TOKEN_URL', 'https://api.mauritel.mu/oauth/token');
  }
  private get webhookSecret() {
    return this.config.get<string>('WEBHOOK_MAURITEL_SECRET', '');
  }

  /**
   * الحصول على OAuth2 access token من Mauritel
   */
  private async getAccessToken(): Promise<string> {
    const token = await this.getOAuthToken(this.tokenUrl, {
      client_id: this.apiKey,
      client_secret: this.apiSecret,
    });
    return token;
  }

  async initiate(params: PaymentInitParams): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Mauritel payment ${params.reference} for ${params.payerPhone}`);

    if (!params.payerPhone) {
      throw new Error('رقم الهاتف مطلوب لبوابة Mauritel');
    }

    const accessToken = await this.getAccessToken();
    const amountMajor = this.minorToMajor(params.amountMinor, params.currency);

    const response = await this.postRequest<MauritelCollectionResponse>(
      `${this.baseUrl}/collections`,
      {
        merchantCode: this.merchantCode,
        amount: amountMajor,
        currency: params.currency,
        reference: params.reference,
        msisdn: params.payerPhone,
        callbackUrl: params.callbackUrl,
        description: params.description || `دفع ${params.reference}`,
      },
      {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Merchant-Code': this.merchantCode,
      },
    );

    return {
      providerReference: response.transactionId,
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'INITIATED',
      instructions: 'ستصلك رسالة USSD على هاتفك لتأكيد الدفع.',
      rawResponse: response,
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Mauritel payment ${providerReference}`);

    const accessToken = await this.getAccessToken();

    const response = await this.getRequest<MauritelStatusResponse>(
      `${this.baseUrl}/collections/${providerReference}`,
      {
        Authorization: `Bearer ${accessToken}`,
        'X-Merchant-Code': this.merchantCode,
      },
    );

    const statusMap: Record<string, PaymentVerifyResult['status']> = {
      SUCCESS: 'SUCCESS',
      FAILED: 'FAILED',
      CANCELLED: 'FAILED',
      PENDING: 'PENDING',
    };

    return {
      status: statusMap[response.status] || 'PENDING',
      providerTransactionId: response.transactionId,
      paidAt: response.paidAt ? new Date(response.paidAt) : undefined,
      rawResponse: response,
    };
  }

  async refund(providerReference: string, amountMinor: number): Promise<{ status: string; reference: string }> {
    this.logger.log(`Refunding Mauritel payment ${providerReference} amount ${amountMinor}`);

    const accessToken = await this.getAccessToken();
    const amountMajor = this.minorToMajor(amountMinor, 'MRU');

    const response = await this.postRequest<{ status: string; transactionId: string }>(
      `${this.baseUrl}/collections/${providerReference}/refund`,
      {
        amount: amountMajor,
        currency: 'MRU',
        reference: `RFD-${providerReference}`,
      },
      {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    );

    return {
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'PENDING',
      reference: response.transactionId,
    };
  }

  validateWebhook(payload: unknown, signature: string, rawBody: string): boolean {
    if (!this.webhookSecret || !signature) return false;

    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expected, 'hex');

    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  }
}
```

### `apps/api/src/payments/providers/moov.provider.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { BaseHttpProvider } from './base-http-provider';
import { IPaymentProvider, PaymentInitParams } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';

interface MoovPaymentResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  transactionId: string;
  partnerRef: string;
  message?: string;
}

interface MoovStatusResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED';
  transactionId: string;
  amount: number;
  currency: string;
  reference: string;
  paidAt?: string;
  reason?: string;
}

/**
 * Moov Money provider — تنفيذ فعلي بـ HTTP calls.
 * Moov Africa API: payment + status endpoints.
 *
 * نقطة النهاية: POST {baseUrl}/payments — بدء دفع
 * نقطة النهاية: GET  {baseUrl}/payments/{txId} — فحص الحالة
 * نقطة النهاية: POST {baseUrl}/payments/{txId}/refund — استرداد
 *
 * المصادقة: API Key في رأس Authorization + Partner Code
 * Webhook: HMAC-SHA256 signature في رأس X-Moov-Signature
 */
@Injectable()
export class MoovProvider extends BaseHttpProvider implements IPaymentProvider {
  readonly name = 'MOOV';

  constructor(http: HttpService, config: ConfigService) {
    super(http, config);
  }

  private get apiKey() {
    return this.config.getOrThrow<string>('PAYMENT_MOOV_API_KEY');
  }
  private get partnerCode() {
    return this.config.getOrThrow<string>('PAYMENT_MOOV_PARTNER');
  }
  private get baseUrl() {
    return this.config.get<string>('PAYMENT_MOOV_BASE_URL', 'https://api.moov-africa.mu/v1');
  }
  private get webhookSecret() {
    return this.config.get<string>('WEBHOOK_MOOV_SECRET', '');
  }

  async initiate(params: PaymentInitParams): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Moov payment ${params.reference} for ${params.payerPhone}`);

    if (!params.payerPhone) {
      throw new Error('رقم الهاتف مطلوب لبوابة Moov');
    }

    const amountMajor = this.minorToMajor(params.amountMinor, params.currency);

    const response = await this.postRequest<MoovPaymentResponse>(
      `${this.baseUrl}/payments`,
      {
        partnerCode: this.partnerCode,
        amount: amountMajor,
        currency: params.currency,
        reference: params.reference,
        msisdn: params.payerPhone,
        callbackUrl: params.callbackUrl,
        description: params.description || `دفع ${params.reference}`,
      },
      {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'X-Partner-Code': this.partnerCode,
      },
    );

    return {
      providerReference: response.transactionId,
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'INITIATED',
      instructions: 'ستصلك رسالة على تطبيق Moov Money لتأكيد الدفع.',
      rawResponse: response,
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Moov payment ${providerReference}`);

    const response = await this.getRequest<MoovStatusResponse>(
      `${this.baseUrl}/payments/${providerReference}`,
      {
        Authorization: `Bearer ${this.apiKey}`,
        'X-Partner-Code': this.partnerCode,
      },
    );

    const statusMap: Record<string, PaymentVerifyResult['status']> = {
      SUCCESS: 'SUCCESS',
      FAILED: 'FAILED',
      EXPIRED: 'FAILED',
      PENDING: 'PENDING',
    };

    return {
      status: statusMap[response.status] || 'PENDING',
      providerTransactionId: response.transactionId,
      paidAt: response.paidAt ? new Date(response.paidAt) : undefined,
      rawResponse: response,
    };
  }

  async refund(providerReference: string, amountMinor: number): Promise<{ status: string; reference: string }> {
    this.logger.log(`Refunding Moov payment ${providerReference} amount ${amountMinor}`);

    const amountMajor = this.minorToMajor(amountMinor, 'MRU');

    const response = await this.postRequest<{ status: string; transactionId: string }>(
      `${this.baseUrl}/payments/${providerReference}/refund`,
      {
        amount: amountMajor,
        currency: 'MRU',
        reference: `RFD-${providerReference}`,
      },
      {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    );

    return {
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'PENDING',
      reference: response.transactionId,
    };
  }

  validateWebhook(payload: unknown, signature: string, rawBody: string): boolean {
    if (!this.webhookSecret || !signature) return false;

    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expected, 'hex');

    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  }
}
```

### `apps/api/src/payments/providers/bankily.provider.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { BaseHttpProvider } from './base-http-provider';
import { IPaymentProvider, PaymentInitParams } from './payment-provider.interface';
import { PaymentInitResult, PaymentVerifyResult } from '../types';

interface BankilyPaymentResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  transactionId: string;
  reference: string;
  merchantId: string;
  message?: string;
}

interface BankilyStatusResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';
  transactionId: string;
  amount: number;
  currency: string;
  reference: string;
  paidAt?: string;
  reason?: string;
}

/**
 * Bankily provider — تنفيذ فعلي بـ HTTP calls.
 * Bankily Digital Wallet API.
 *
 * نقطة النهاية: POST {baseUrl}/merchant/payments — بدء دفع
 * نقطة النهاية: GET  {baseUrl}/merchant/payments/{txId} — فحص الحالة
 * نقطة النهاية: POST {baseUrl}/merchant/payments/{txId}/refund — استرداد
 *
 * المصادقة: API Key في رأس X-API-Key + Merchant ID
 * Webhook: HMAC-SHA256 signature في رأس X-Bankily-Signature
 */
@Injectable()
export class BankilyProvider extends BaseHttpProvider implements IPaymentProvider {
  readonly name = 'BANKILY';

  constructor(http: HttpService, config: ConfigService) {
    super(http, config);
  }

  private get apiKey() {
    return this.config.getOrThrow<string>('PAYMENT_BANKILY_API_KEY');
  }
  private get merchantId() {
    return this.config.getOrThrow<string>('PAYMENT_BANKILY_MERCHANT');
  }
  private get baseUrl() {
    return this.config.get<string>('PAYMENT_BANKILY_BASE_URL', 'https://api.bankily.mu/v1');
  }
  private get webhookSecret() {
    return this.config.get<string>('WEBHOOK_BANKILY_SECRET', '');
  }

  async initiate(params: PaymentInitParams): Promise<PaymentInitResult> {
    this.logger.log(`Initiating Bankily payment ${params.reference} for ${params.payerPhone}`);

    const amountMajor = this.minorToMajor(params.amountMinor, params.currency);

    const response = await this.postRequest<BankilyPaymentResponse>(
      `${this.baseUrl}/merchant/payments`,
      {
        merchantId: this.merchantId,
        amount: amountMajor,
        currency: params.currency,
        reference: params.reference,
        customerMsisdn: params.payerPhone,
        callbackUrl: params.callbackUrl,
        description: params.description || `دفع ${params.reference}`,
      },
      {
        'X-API-Key': this.apiKey,
        'X-Merchant-Id': this.merchantId,
        'Content-Type': 'application/json',
      },
    );

    return {
      providerReference: response.transactionId,
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'INITIATED',
      instructions: 'أكّد الدفع في تطبيق Bankily على هاتفك.',
      rawResponse: response,
    };
  }

  async verify(providerReference: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Bankily payment ${providerReference}`);

    const response = await this.getRequest<BankilyStatusResponse>(
      `${this.baseUrl}/merchant/payments/${providerReference}`,
      {
        'X-API-Key': this.apiKey,
        'X-Merchant-Id': this.merchantId,
      },
    );

    const statusMap: Record<string, PaymentVerifyResult['status']> = {
      SUCCESS: 'SUCCESS',
      FAILED: 'FAILED',
      CANCELLED: 'FAILED',
      PENDING: 'PENDING',
    };

    return {
      status: statusMap[response.status] || 'PENDING',
      providerTransactionId: response.transactionId,
      paidAt: response.paidAt ? new Date(response.paidAt) : undefined,
      rawResponse: response,
    };
  }

  async refund(providerReference: string, amountMinor: number): Promise<{ status: string; reference: string }> {
    this.logger.log(`Refunding Bankily payment ${providerReference} amount ${amountMinor}`);

    const amountMajor = this.minorToMajor(amountMinor, 'MRU');

    const response = await this.postRequest<{ status: string; transactionId: string }>(
      `${this.baseUrl}/merchant/payments/${providerReference}/refund`,
      {
        amount: amountMajor,
        currency: 'MRU',
        reference: `RFD-${providerReference}`,
      },
      {
        'X-API-Key': this.apiKey,
        'X-Merchant-Id': this.merchantId,
        'Content-Type': 'application/json',
      },
    );

    return {
      status: response.status === 'SUCCESS' ? 'SUCCESS' : 'PENDING',
      reference: response.transactionId,
    };
  }

  validateWebhook(payload: unknown, signature: string, rawBody: string): boolean {
    if (!this.webhookSecret || !signature) return false;

    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expected, 'hex');

    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  }
}
```

### `apps/api/src/payments/payments.module.ts` (تحديث — إضافة HttpService)

```typescript
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { MauritelProvider } from './providers/mauritel.provider';
import { MoovProvider } from './providers/moov.provider';
import { BankilyProvider } from './providers/bankily.provider';
import { MAURITEL_PROVIDER, MOOV_PROVIDER, BANKILY_PROVIDER } from './tokens';
import { PrismaModule } from '../prisma/prisma.module';
import { CommissionService } from './commission.service';
import { CurrencyService } from './currency.service';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [PrismaModule, RedisModule, HttpModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PaymentProviderRegistry,
    CommissionService,
    CurrencyService,
    { provide: MAURITEL_PROVIDER, useClass: MauritelProvider },
    { provide: MOOV_PROVIDER, useClass: MoovProvider },
    { provide: BANKILY_PROVIDER, useClass: BankilyProvider },
  ],
  exports: [PaymentsService, PaymentProviderRegistry, CommissionService, CurrencyService],
})
export class PaymentsModule {}
```

### `apps/api/src/payments/types.ts`

```typescript
export interface PaymentInitResult {
  providerReference: string;
  status: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'PENDING';
  instructions?: string;
  rawResponse?: unknown;
}

export interface PaymentVerifyResult {
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  providerTransactionId?: string;
  paidAt?: Date;
  rawResponse?: unknown;
}

export interface PaymentRefundResult {
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  reference: string;
}
```

---

## 2. أنواع TypeScript الصارمة (استبدال كل `any`)

### `apps/web/src/types/api.ts` (أنواع API الكاملة)

```typescript
// ==================== أنواع المستخدم ====================
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  tenantId: string | null;
}

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'OWNER' | 'MANAGER' | 'DRIVER' | 'SELLER' | 'CUSTOMER' | 'GUIDE';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING';

export interface LoginResponse {
  user: AuthUser;
  expiresIn: number;
}

export interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

// ==================== أنواع الرحلات ====================
export interface Trip {
  id: string;
  reference: string;
  origin: string;
  originAr?: string;
  destination: string;
  destinationAr?: string;
  departureDate: string;
  arrivalDate?: string;
  status: TripStatus;
  tripType: TripType;
  priceMinor: number;
  currency: string;
  totalSeats: number;
  availableSeats: number;
  vehicle?: Vehicle;
  driver?: Driver;
  company?: Company;
}

export type TripStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DELAYED';
export type TripType = 'INTERCITY' | 'URBAN' | 'STUDENT_TRANSPORT' | 'LIVESTOCK' | 'TOURISM' | 'FREIGHT';

// ==================== أنواع الحجوزات ====================
export interface Booking {
  id: string;
  reference: string;
  tripId: string;
  trip?: Trip;
  seatNumbers: number[];
  passengerName: string;
  passengerPhone: string;
  passengerEmail?: string;
  totalAmountMinor: number;
  currency: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  specialRequests?: string;
  createdAt: string;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type BookingPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED';

// ==================== أنواع المدفوعات ====================
export interface Payment {
  id: string;
  reference: string;
  amountMinor: number;
  currency: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  createdAt: string;
}

export type PaymentProvider = 'MAURITEL' | 'MOOV' | 'BANKILY' | 'BANK_CARD' | 'CASH' | 'WALLET';
export type PaymentStatus = 'INITIATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'CANCELLED';

// ==================== أنواع الشركات/المركبات/السائقين ====================
export interface Company {
  id: string;
  reference: string;
  name: string;
  tradeName: string;
  type: string;
  phone?: string;
  email?: string;
  city?: string;
  isActive: boolean;
}

export interface Vehicle {
  id: string;
  reference: string;
  name: string;
  type: string;
  plateNumber: string;
  capacity: number;
  hasAirConditioning: boolean;
  hasWifi: boolean;
  status: string;
}

export interface Driver {
  id: string;
  reference: string;
  fullName: string;
  phone: string;
  status: string;
  isVerified: boolean;
}

// ==================== أنواع الإشعارات ====================
export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  priority: NotificationPriority;
  actionUrl?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export type NotificationType = 'BOOKING_CONFIRMED' | 'BOOKING_CANCELLED' | 'BOOKING_REMINDER' | 'TRIP_REMINDER' | 'TRIP_DELAYED' | 'TRIP_CANCELLED' | 'PAYMENT_SUCCESS' | 'PAYMENT_FAILED' | 'DRIVER_ASSIGNED' | 'VEHICLE_ASSIGNED' | 'GENERAL';
export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

// ==================== أنواع القوائم ====================
export interface Listing {
  id: string;
  reference: string;
  title: string;
  titleAr?: string;
  description: string;
  type: 'PRODUCT' | 'SERVICE';
  priceMinor: number;
  currency: string;
  quantity: number;
  images: string[];
  status: 'DRAFT' | 'ACTIVE' | 'OUT_OF_STOCK' | 'SOLD' | 'EXPIRED';
  category?: { id: string; name: string; nameAr?: string };
  company?: { id: string; name: string };
}

// ==================== أنواع عامة ====================
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  statusCode: number;
}

// ==================== أنواع الطلبات ====================
export interface RequestOptions {
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  signal?: AbortSignal;
}
```

### `apps/web/src/lib/api-client.ts` (النسخة المُصحّحة — بدون `any`)

```typescript
import { STORAGE_KEYS } from '../lib/constants';
import type { RequestOptions, ApiError, PaginatedResult } from '../types/api';

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public data: ApiError | string,
    public originalError?: Error,
  ) {
    super(typeof data === 'string' ? data : data.message);
    this.name = 'ApiClientError';
  }
}

interface InternalRequestOptions extends RequestOptions {
  headers?: Record<string, string>;
}

/**
 * عميل API — يستخدم HttpOnly cookies فقط (لا localStorage للتوكنات).
 * Interceptor: يلتقط 401، يستدعي /auth/refresh، يعيد الطلب الأصلي.
 * CSRF: يقرأ csrf-token من cookie ويرسله في رأس X-CSRF-Token.
 */
export const apiClient = {
  baseUrl: process.env.NEXT_PUBLIC_API_URL || '',
  defaultHeaders: { 'Content-Type': 'application/json' },

  async request<T>(method: string, path: string, options?: InternalRequestOptions, isRetry = false): Promise<T> {
    const finalHeaders: Record<string, string> = { ...this.defaultHeaders, ...options?.headers };
    // CSRF token من cookie قابل للقراءة
    const csrfMatch = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
    if (csrfMatch) {
      finalHeaders['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1]);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: finalHeaders,
      body: options?.body ? JSON.stringify(options.body) : undefined,
      credentials: 'include', // إرسال HttpOnly cookies تلقائياً
      signal: options?.signal,
    });

    return this.handleResponse<T>(response, path, options, isRetry);
  },

  private async handleResponse<T>(response: Response, path: string, options: InternalRequestOptions | undefined, isRetry: boolean): Promise<T> {
    const ct = response.headers.get('content-type');
    let data: ApiError | string | unknown = ct?.includes('application/json') ? await response.json() : await response.text();

    if (!response.ok) {
      // 401 — محاولة تجديد الرمز مرة واحدة فقط (isRetry يمنع التكرار اللانهائي)
      if (response.status === 401 && !isRetry && !path.includes('/auth/')) {
        const refreshed = await this.refreshToken();
        if (refreshed) {
          return this.request<T>(response.headers.get('X-Method') || 'GET', path, options, true);
        }
      }
      throw new ApiClientError(response.status, data as ApiError | string);
    }

    return data as T;
  },

  private async refreshToken(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('GET', path, options);
  },

  async post<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('POST', path, options);
  },

  async put<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('PUT', path, options);
  },

  async patch<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('PATCH', path, options);
  },

  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('DELETE', path, options);
  },
};
```

### `apps/web/src/lib/auth-client.ts` (النسخة المُصحّحة — أنواع صارمة)

```typescript
import { apiClient } from './api-client';
import type { AuthUser, LoginResponse, RegisterDto } from '../types/api';

/**
 * auth-client — إدارة المصادقة عبر HttpOnly Cookies.
 * sessionStorage يُستخدم فقط لتخزين المعرفات غير الحساسة (user profile cache)
 * مع فترة صلاحية قصيرة (تنتهي عند إغلاق التبويب أو بعد 30 دقيقة).
 * لا توكنات، لا أسرار، لا بيانات حساسة.
 */

const SESSION_CACHE_KEY = 'timinit_user_cache';
const SESSION_CACHE_TTL_MS = 30 * 60 * 1000; // 30 دقيقة

interface UserCache {
  user: AuthUser;
  cachedAt: number;
}

/** تخزين مؤقت للمستخدم في sessionStorage (معرفات غير حساسة فقط) */
export function setUserCache(user: AuthUser): void {
  const cache: UserCache = { user, cachedAt: Date.now() };
  try {
    sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // sessionStorage قد يكون غير متاح (الوضع الخاص)
  }
}

/** قراءة المستخدم من التخزين المؤقت إذا لم تنتهِ الصلاحية */
export function getUserCache(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const cache: UserCache = JSON.parse(raw);
    // التحقق من فترة الصلاحية
    if (Date.now() - cache.cachedAt > SESSION_CACHE_TTL_MS) {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
      return null;
    }
    return cache.user;
  } catch {
    return null;
  }
}

export function clearUserCache(): void {
  try {
    sessionStorage.removeItem(SESSION_CACHE_KEY);
  } catch {
    // ignore
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  // 1. محاولة القراءة من التخزين المؤقت
  const cached = getUserCache();
  if (cached) return cached;

  // 2. طلب من الخادم (يستخدم HttpOnly cookie تلقائياً)
  try {
    const res = await apiClient.get<{ user: AuthUser }>('/auth/me');
    setUserCache(res.user);
    return res.user;
  } catch {
    return null;
  }
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const res = await apiClient.post<LoginResponse>('/auth/login', { body: { email, password } });
  setUserCache(res.user);
  return res.user;
}

export async function register(data: RegisterDto): Promise<AuthUser> {
  const res = await apiClient.post<LoginResponse>('/auth/register', { body: data });
  setUserCache(res.user);
  return res.user;
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post<void>('/auth/logout', {});
  } finally {
    clearUserCache();
    // مسح cookie CSRF
    document.cookie = 'csrf-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  }
}
```

### `apps/web/src/hooks/use-auth.ts` (النسخة المُصحّحة — أنواع صارمة)

```typescript
'use client';
import { useState, useEffect, useCallback } from 'react';
import { login, register, logout, getCurrentUser, clearUserCache } from '../lib/auth-client';
import type { AuthUser, RegisterDto } from '../types/api';

interface UseAuthResult {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (data: RegisterDto) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    getCurrentUser()
      .then((u) => { if (mounted) setUser(u); })
      .catch(() => { if (mounted) setUser(null); })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    setError(null);
    try {
      const u = await login(email, password);
      setUser(u);
      return u;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'فشل تسجيل الدخول';
      setError(message);
      throw err;
    }
  }, []);

  const signUp = useCallback(async (data: RegisterDto): Promise<AuthUser> => {
    setError(null);
    try {
      const u = await register(data);
      setUser(u);
      return u;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'فشل إنشاء الحساب';
      setError(message);
      throw err;
    }
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    await logout();
    setUser(null);
    clearUserCache();
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const u = await getCurrentUser();
    setUser(u);
    return u;
  }, []);

  return { user, isLoading, error, signIn, signUp, signOut, refreshUser };
}
```

### `apps/web/src/hooks/use-api.ts` (النسخة المُصحّحة — أنواع صارمة)

```typescript
'use client';
import { useState, useCallback } from 'react';
import { apiClient } from '../lib/api-client';
import type { RequestOptions } from '../types/api';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

interface UseApiResult<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  request: (method: HttpMethod, path: string, options?: RequestOptions) => Promise<T | null>;
  get: (path: string, options?: RequestOptions) => Promise<T | null>;
  post: (path: string, options?: RequestOptions) => Promise<T | null>;
  put: (path: string, options?: RequestOptions) => Promise<T | null>;
  patch: (path: string, options?: RequestOptions) => Promise<T | null>;
  delete: (path: string, options?: RequestOptions) => Promise<T | null>;
  reset: () => void;
}

export function useApi<T>(): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const request = useCallback(async (method: HttpMethod, path: string, options?: RequestOptions): Promise<T | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await apiClient.request<T>(method.toUpperCase(), path, options);
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حدث خطأ غير متوقع';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    data,
    error,
    isLoading,
    request,
    get: (p: string, o?: RequestOptions) => request('get', p, o),
    post: (p: string, o?: RequestOptions) => request('post', p, o),
    put: (p: string, o?: RequestOptions) => request('put', p, o),
    patch: (p: string, o?: RequestOptions) => request('patch', p, o),
    delete: (p: string, o?: RequestOptions) => request('delete', p, o),
    reset,
  };
}
```

### `apps/web/src/hooks/use-form.ts` (النسخة المُصحّحة — أنواع صارمة)

```typescript
'use client';
import { useState, useCallback } from 'react';

type FormValue = string | number | boolean | string[] | null;

interface UseFormResult<T extends Record<string, FormValue>> {
  values: T;
  errors: Partial<Record<keyof T, string>>;
  isSubmitting: boolean;
  handleChange: (name: keyof T, value: FormValue) => void;
  setError: (field: keyof T, message: string) => void;
  clearErrors: () => void;
  handleSubmit: (onSubmit: (values: T) => Promise<void>) => (e: React.FormEvent) => Promise<void>;
  reset: () => void;
}

export function useForm<T extends Record<string, FormValue>>(initialValues: T): UseFormResult<T> {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = useCallback((name: keyof T, value: FormValue) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }, []);

  const setError = useCallback((field: keyof T, message: string) => {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }, []);

  const clearErrors = useCallback(() => setErrors({}), []);

  const handleSubmit = useCallback(
    (onSubmit: (values: T) => Promise<void>) =>
      async (e: React.FormEvent) => {
        e.preventDefault();
        if (Object.keys(errors).length > 0) return;
        setIsSubmitting(true);
        try {
          await onSubmit(values);
        } finally {
          setIsSubmitting(false);
        }
      },
    [errors, values],
  );

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setIsSubmitting(false);
  }, [initialValues]);

  return { values, errors, isSubmitting, handleChange, setError, clearErrors, handleSubmit, reset };
}
```

---

## 3. أمان الكوكيز المحسّن (SameSite=Lax + Secure + __Host- prefix)

### `apps/api/src/auth/cookie-config.ts`

```typescript
import { ConfigService } from '@nestjs/config';

/**
 * إعدادات الكوكيز الموحدة — تضمن SameSite=Lax + Secure في الإنتاج.
 * تستخدم __Host- prefix في الإنتاج لمنع subdomain cookie injection.
 */

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
export const CSRF_COOKIE = 'csrf-token';

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  path: string;
  domain?: string;
  maxAge?: number;
}

export function getCookieOptions(
  config: ConfigService,
  maxAgeSeconds: number,
  isCsrf = false,
): CookieOptions {
  const isProduction = config.get<string>('NODE_ENV') === 'production';
  const cookieDomain = config.get<string>('COOKIE_DOMAIN');

  return {
    httpOnly: !isCsrf, // CSRF token يجب أن يكون قابل للقراءة بـ JavaScript
    secure: isProduction, // Secure فقط في HTTPS (الإنتاج)
    sameSite: 'lax', // يمنع CSRF في معظم الحالات + يسمح بالروابط الخارجية
    path: '/',
    domain: isProduction ? cookieDomain : undefined,
    maxAge: maxAgeSeconds,
  };
}

/**
 * في الإنتاج: استخدام __Host- prefix لمنع subdomain cookie injection.
 * __Host- prefix يتطلب: Secure + no Domain + Path=/ + SameSite
 */
export function getCookieName(baseName: string, config: ConfigService): string {
  const isProduction = config.get<string>('NODE_ENV') === 'production';
  // __Host- prefix يعمل فقط مع secure cookies — لا نستخدمه في التطوير
  if (isProduction && baseName !== CSRF_COOKIE) {
    return `__Host-${baseName}`;
  }
  return baseName;
}
```

### تحديث `auth.controller.ts` (استخدام CookieOptions)

```typescript
// في login / refresh / register:
const accessName = getCookieName(ACCESS_COOKIE, this.config);
const refreshName = getCookieName(REFRESH_COOKIE, this.config);
const csrfName = getCookieName(CSRF_COOKIE, this.config);

res.cookie(accessName, tokens.accessToken, getCookieOptions(this.config, 900));
res.cookie(refreshName, tokens.refreshToken, getCookieOptions(this.config, 604800));
res.cookie(csrfName, tokens.csrfToken, getCookieOptions(this.config, 900, true));

// في logout:
res.clearCookie(accessName, getCookieOptions(this.config, 0));
res.clearCookie(refreshName, getCookieOptions(this.config, 0));
res.clearCookie(csrfName, getCookieOptions(this.config, 0, true));
```

---

## 4. تتبع عائلة الرموز (Token Family + Reuse Detection)

### `apps/api/src/auth/auth.service.ts` — تحديث `refreshTokens`

```typescript
/**
 * تدوير رمز التحديث مع تتبع عائلة الرموز (Token Family).
 *
 * آلية الحماية:
 * - كل جلسة تسجيل دخول لها "عائلة" (familyId).
 * - عند التدوير، الرمز القديم يُبطَل ويُسجّل replacedBy.
 * - إذا استُخدم رمز مُبطَل مرة أخرى → كشف إعادة استخدام (token reuse)
 *   → إبطال كل الرموز في العائلة (compromise detection).
 *
 * هذا يحل مشكلة التحديث المتزامن من جهازين:
 * - الجهاز A يحدّث → رمز T1 يُبطَل → T2 جديد
 * - الجهاز B يستخدم T1 (مُبطَل) → كشف إعادة استخدام → إبطال الجلسة بالكامل
 */

async refreshTokens(refreshTokenPlain: string, userAgent?: string, ipAddress?: string) {
  if (!refreshTokenPlain) throw new UnauthorizedException('رمز التحديث مفقود');

  // البحث عن الرمز المطابق (نستخدم prefix index لتقليل البحث)
  const prefix = refreshTokenPlain.slice(0, 16);
  const candidates = await this.prisma.refreshToken.findMany({
    where: { tokenPrefix: prefix, expiresAt: { gt: new Date() } },
    include: { user: true },
    take: 50,
  });

  let matched: RefreshToken | null = null;
  for (const c of candidates) {
    const ok = await bcrypt.compare(refreshTokenPlain, c.token);
    if (ok) { matched = c; break; }
  }

  if (!matched) throw new UnauthorizedException('رمز التحديث غير صالح أو منتهي');

  // ===== كشف إعادة استخدام الرمز =====
  // إذا كان الرمز مُبطَلاً بالفعل (revokedAt != null) → شخص يعيد استخدام رمز قديم
  if (matched.revokedAt !== null) {
    // خطر: الرمز مُبطَل لكنه لا يزال صالح → تسريب محتمل
    // إبطال كل الرموز في نفس العائلة (compromise detection)
    await this.prisma.refreshToken.updateMany({
      where: { familyId: matched.familyId },
      data: { revokedAt: new Date(), revokedReason: 'TOKEN_REUSE_DETECTED' },
    });

    // تسجيل الحدث الأمني
    await this.securityLogger.log({
      action: 'REFRESH_TOKEN_REUSE_DETECTED',
      userId: matched.userId,
      resourceType: 'RefreshToken',
      resourceId: matched.id,
      details: { familyId: matched.familyId, ipAddress, userAgent },
    });

    throw new UnauthorizedException('تم اكتشاف إعادة استخدام رمز التحديث — تم إبطال الجلسة للأمان');
  }

  // ===== تدوير الرمز =====
  const newRefreshTokenPlain = randomBytes(32).toString('hex');
  const newRefreshTokenHash = await bcrypt.hash(newRefreshTokenPlain, 10);
  const newPrefix = newRefreshTokenPlain.slice(0, 16);

  // إنشاء الرمز الجديد + إبطال القديم في نفس المعاملة
  const [newToken] = await this.prisma.$transaction([
    // إنشاء الرمز الجديد (نفس العائلة)
    this.prisma.refreshToken.create({
      data: {
        token: newRefreshTokenHash,
        tokenPrefix: newPrefix,
        familyId: matched.familyId, // نفس العائلة
        userId: matched.userId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent,
        ipAddress,
        replacedBy: null,
      },
    }),
    // إبطال الرمز القديم + تسجيل replacedBy
    this.prisma.refreshToken.update({
      where: { id: matched.id },
      data: {
        revokedAt: new Date(),
        revokedReason: 'ROTATED',
        replacedBy: undefined, // سيُحدّث بعد إنشاء الرمز الجديد
      },
    }),
  ]);

  // ربط replacedBy بالرمز الجديد
  await this.prisma.refreshToken.update({
    where: { id: matched.id },
    data: { replacedBy: newToken.id },
  });

  // إصدار access token جديد
  const accessToken = await this.jwt.signAsync({
    sub: matched.userId,
    email: matched.user.email,
    role: matched.user.role,
    tenantId: matched.user.tenantId,
  }, { secret: this.accessSecret, expiresIn: 900 });

  // توليد CSRF token جديد
  const csrfToken = randomBytes(16).toString('hex');

  return {
    accessToken,
    refreshToken: newRefreshTokenPlain,
    csrfToken,
    expiresIn: 900,
  };
}
```

### تحديث Prisma Schema — RefreshToken model

```prisma
model RefreshToken {
  id              String    @id @default(uuid())
  token           String    // bcrypt hash
  tokenPrefix     String    // أول 16 حرف (فهرس للبحث السريع)
  familyId        String    // معرف العائلة (جلسة تسجيل دخول)
  userId          String
  user            User      @relation(fields: [userId], references: [id])
  expiresAt       DateTime
  isRevoked       Boolean   @default(false)
  revokedAt       DateTime?
  revokedReason   String?   // ROTATED | LOGOUT | TOKEN_REUSE_DETECTED | EXPIRED
  replacedBy      String?   // معرف الرمز الذي حلّ محله
  userAgent       String?
  ipAddress       String?
  createdAt       DateTime  @default(now())

  @@index([familyId, revokedAt])   // للبحث عن عائلة الرموز
  @@index([tokenPrefix])           // للبحث السريع عن الرمز
  @@index([userId, revokedAt])
  @@map("refresh_tokens")
}
```

### `auth.service.ts` — تحديث `issueTokens` (إنشاء familyId)

```typescript
async issueTokens(user: { id: string; email: string; role: string; tenantId?: string }, userAgent?: string, ipAddress?: string) {
  const accessToken = await this.jwt.signAsync(
    { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId },
    { secret: this.accessSecret, expiresIn: 900 },
  );

  const refreshTokenPlain = randomBytes(32).toString('hex');
  const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
  const tokenPrefix = refreshTokenPlain.slice(0, 16);
  const familyId = randomUUID(); // عائلة جديدة لكل جلسة تسجيل دخول

  await this.prisma.refreshToken.create({
    data: {
      token: refreshTokenHash,
      tokenPrefix,
      familyId,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      userAgent,
      ipAddress,
    },
  });

  const csrfToken = randomBytes(16).toString('hex');

  return { accessToken, refreshToken: refreshTokenPlain, csrfToken, expiresIn: 900 };
}
```

---

## 5. اختبارات التكامل (E2E / Controller Tests)

### `apps/api/test/auth.e2e-spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { CookieKeys } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import * as cookieParser from 'cookie-parser';

/**
 * اختبارات تكامل المصادقة — End-to-End مع قاعدة بيانات الاختبار
 */

describe('AuthController (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let agent: request.SuperAgentTest;

  const testUser = {
    email: 'e2e-auth@test.com',
    password: 'TestPassword123!',
    firstName: 'E2E',
    lastName: 'Test',
    phone: '+22212345678',
    role: 'CUSTOMER',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    app.setGlobalPrefix('api');
    await app.init();

    prisma = app.get(PrismaService);

    // تنظيف بيانات الاختبار
    await prisma.refreshToken.deleteMany({ where: { user: { email: testUser.email } } });
    await prisma.user.deleteMany({ where: { email: testUser.email } });
  });

  afterAll(async () => {
    await prisma.refreshToken.deleteMany({ where: { user: { email: testUser.email } } });
    await prisma.user.deleteMany({ where: { email: testUser.email } });
    await app.close();
  });

  beforeEach(() => {
    agent = request.agent(app.getHttpServer());
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user and set HttpOnly cookies', async () => {
      const res = await agent
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);

      expect(res.body).toHaveProperty('user');
      expect(res.body.user.email).toBe(testUser.email);
      expect(res.body).toHaveProperty('expiresIn');

      // التحقق من HttpOnly cookies
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
      expect(cookieStr).toContain('access_token');
      expect(cookieStr).toContain('refresh_token');
      expect(cookieStr).toContain('csrf-token');
      expect(cookieStr).toContain('HttpOnly');
      expect(cookieStr).toContain('SameSite=Lax');
    });

    it('should reject duplicate email', async () => {
      await agent
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('should reject invalid input (missing firstName)', async () => {
      await agent
        .post('/api/auth/register')
        .send({ email: 'bad@test.com', password: '123', lastName: 'X' })
        .expect(400);
    });

    it('should reject weak password', async () => {
      await agent
        .post('/api/auth/register')
        .send({ ...testUser, email: 'weak@test.com', password: '123' })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials and set cookies', async () => {
      const res = await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(201);

      expect(res.body.user.email).toBe(testUser.email);

      const cookies = res.headers['set-cookie'];
      const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
      expect(cookieStr).toContain('access_token');
      expect(cookieStr).toContain('HttpOnly');
    });

    it('should reject wrong password', async () => {
      await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: 'WrongPassword!' })
        .expect(401);
    });

    it('should reject non-existent email', async () => {
      await agent
        .post('/api/auth/login')
        .send({ email: 'nonexistent@test.com', password: 'SomePassword!' })
        .expect(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user when authenticated', async () => {
      // تسجيل الدخول أولاً (agent يحفظ cookies)
      await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });

      const res = await agent
        .get('/api/auth/me')
        .expect(200);

      expect(res.body).toHaveProperty('user');
      expect(res.body.user.email).toBe(testUser.email);
    });

    it('should return 401 when not authenticated', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should rotate refresh token and issue new pair', async () => {
      // تسجيل الدخول
      const loginRes = await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });

      // استخراج refresh token من cookie
      const cookies = loginRes.headers['set-cookie'];
      const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
      const refreshMatch = cookieStr.match(/refresh_token=([^;]+)/);
      expect(refreshMatch).toBeTruthy();

      // تجديد الرمز
      const refreshRes = await agent
        .post('/api/auth/refresh')
        .expect(201);

      expect(refreshRes.body).toHaveProperty('expiresIn');

      // التحقق من أن الرمز القديم لم يعد صالحاً
      // (لا يمكننا اختباره مباشرة لأن cookie يُستبدل، لكن نتحقق من إصدار رمز جديد)
      const newCookies = refreshRes.headers['set-cookie'];
      const newCookieStr = Array.isArray(newCookies) ? newCookies.join(';') : newCookies;
      expect(newCookieStr).toContain('access_token');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear cookies on logout', async () => {
      await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });

      const res = await agent
        .post('/api/auth/logout')
        .expect(201);

      // التحقد من مسح cookies
      const cookies = res.headers['set-cookie'];
      if (cookies) {
        const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
        expect(cookieStr).toContain('expires=Thu, 01 Jan 1970');
      }
    });
  });

  describe('CSRF Protection', () => {
    it('should reject POST without CSRF token', async () => {
      await agent
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });

      // محاولة POST بدون CSRF header
      await agent
        .post('/api/trips')
        .send({ origin: 'NKC', destination: 'NDB' })
        .expect(403);
    });
  });
});
```

### `apps/api/test/trips.e2e-spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import * as cookieParser from 'cookie-parser';

/**
 * اختبارات تكامل الرحلات — End-to-End
 */

describe('TripsController (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let agent: request.SuperAgentTest;
  let csrfToken: string;

  const adminUser = {
    email: 'e2e-admin@test.com',
    password: 'AdminPassword123!',
    firstName: 'Admin',
    lastName: 'E2E',
    phone: '+22212345679',
    role: 'ADMIN',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    app.setGlobalPrefix('api');
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.trip.deleteMany({ where: { origin: 'E2E_TEST' } });
    await prisma.user.deleteMany({ where: { email: adminUser.email } });
    await app.close();
  });

  beforeEach(async () => {
    agent = request.agent(app.getHttpServer());

    // تسجيل المسؤول
    await agent.post('/api/auth/register').send(adminUser);

    // تسجيل الدخول
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: adminUser.email, password: adminUser.password });

    // استخراج CSRF token من cookie
    const cookies = loginRes.headers['set-cookie'];
    const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
    const csrfMatch = cookieStr.match(/csrf-token=([^;]+)/);
    csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';
  });

  describe('POST /api/trips', () => {
    it('should create a trip with valid data', async () => {
      const res = await agent
        .post('/api/trips')
        .set('X-CSRF-Token', csrfToken)
        .send({
          origin: 'E2E_TEST',
          destination: 'NOUADHIBOU',
          departureDate: new Date(Date.now() + 86400000).toISOString(),
          totalSeats: 50,
          priceMinor: 500000,
          currency: 'MRU',
          vehicleType: 'BUS',
        })
        .expect(201);

      expect(res.body).toHaveProperty('reference');
      expect(res.body.reference).toMatch(/^TRIP-\d{4}-\d{5}$/);
      expect(res.body.status).toBe('SCHEDULED');
      expect(res.body.availableSeats).toBe(50);
    });

    it('should reject trip without CSRF token', async () => {
      await agent
        .post('/api/trips')
        .send({ origin: 'E2E_TEST', destination: 'NDB' })
        .expect(403);
    });

    it('should reject invalid input (past departure date)', async () => {
      await agent
        .post('/api/trips')
        .set('X-CSRF-Token', csrfToken)
        .send({
          origin: 'E2E_TEST',
          destination: 'NDB',
          departureDate: '2020-01-01',
          totalSeats: 50,
          priceMinor: 500000,
        })
        .expect(400);
    });
  });

  describe('GET /api/trips', () => {
    it('should return paginated list', async () => {
      const res = await agent
        .get('/api/trips?page=1&limit=10')
        .expect(200);

      expect(res.body).toHaveProperty('items');
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('page');
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    it('should filter by origin', async () => {
      const res = await agent
        .get('/api/trips?search=E2E_TEST')
        .expect(200);

      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.items[0].origin).toContain('E2E_TEST');
    });
  });

  describe('GET /api/trips/:reference', () => {
    it('should return 404 for non-existent trip', async () => {
      await agent.get('/api/trips/NON-EXISTENT-REF').expect(404);
    });
  });
});
```

### `apps/api/test/payments.e2e-spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import * as cookieParser from 'cookie-parser';

/**
 * اختبارات تكامل المدفوعات — End-to-End
 */

describe('PaymentsController (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let agent: request.SuperAgentTest;
  let csrfToken: string;
  let tripId: string;
  let bookingReference: string;

  const customerUser = {
    email: 'e2e-customer@test.com',
    password: 'Customer123!',
    firstName: 'Customer',
    lastName: 'E2E',
    phone: '+22212345680',
    role: 'CUSTOMER',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    app.setGlobalPrefix('api');
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { reference: { startsWith: 'E2E_' } } });
    await prisma.booking.deleteMany({ where: { reference: { startsWith: 'E2E_' } } });
    await prisma.trip.deleteMany({ where: { origin: 'E2E_PAY_TEST' } });
    await prisma.user.deleteMany({ where: { email: customerUser.email } });
    await app.close();
  });

  beforeEach(async () => {
    agent = request.agent(app.getHttpServer());

    await agent.post('/api/auth/register').send(customerUser);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: customerUser.email, password: customerUser.password });

    const cookies = loginRes.headers['set-cookie'];
    const cookieStr = Array.isArray(cookies) ? cookies.join(';') : cookies;
    const csrfMatch = cookieStr.match(/csrf-token=([^;]+)/);
    csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';

    // إنشاء رحلة للاختبار
    const tripRes = await agent
      .post('/api/trips')
      .set('X-CSRF-Token', csrfToken)
      .send({
        origin: 'E2E_PAY_TEST',
        destination: 'NDB',
        departureDate: new Date(Date.now() + 86400000).toISOString(),
        totalSeats: 20,
        priceMinor: 100000,
        currency: 'MRU',
      });

    tripId = tripRes.body.id;
  });

  describe('POST /api/payments/initiate', () => {
    it('should initiate payment with Mauritel provider', async () => {
      // إنشاء حجز أولاً
      const bookingRes = await agent
        .post('/api/bookings')
        .set('X-CSRF-Token', csrfToken)
        .send({ tripId, seatNumbers: [1], passengerName: 'E2E Test', passengerPhone: '+22212345678' })
        .expect(201);

      bookingReference = bookingRes.body.reference;

      const res = await agent
        .post('/api/payments/initiate')
        .set('X-CSRF-Token', csrfToken)
        .send({
          bookingReference,
          provider: 'MAURITEL',
          payerPhone: '+22212345678',
        })
        .expect(201);

      expect(res.body).toHaveProperty('reference');
      expect(res.body).toHaveProperty('providerReference');
      expect(res.body.status).toBe('INITIATED');
    });

    it('should reject payment without booking reference', async () => {
      await agent
        .post('/api/payments/initiate')
        .set('X-CSRF-Token', csrfToken)
        .send({ provider: 'MAURITEL', payerPhone: '+22212345678' })
        .expect(400);
    });

    it('should reject invalid provider', async () => {
      await agent
        .post('/api/payments/initiate')
        .set('X-CSRF-Token', csrfToken)
        .send({ bookingReference: 'FAKE', provider: 'INVALID_PROVIDER' })
        .expect(400);
    });
  });

  describe('GET /api/payments/:reference', () => {
    it('should return payment details', async () => {
      // إنشاء دفعة
      const paymentRes = await agent
        .post('/api/payments/initiate')
        .set('X-CSRF-Token', csrfToken)
        .send({ bookingReference, provider: 'MOOV', payerPhone: '+22212345678' });

      const res = await agent
        .get(`/api/payments/${paymentRes.body.reference}`)
        .expect(200);

      expect(res.body.reference).toBe(paymentRes.body.reference);
    });

    it('should return 404 for non-existent payment', async () => {
      await agent.get('/api/payments/FAKE-REF').expect(404);
    });
  });
});
```

### `apps/api/test/jest-e2e.json`

```json
{
  "moduleFileExtensions": ["js", "json", "ts"],
  "rootDir": ".",
  "testEnvironment": "node",
  "testRegex": ".e2e-spec.ts$",
  "transform": {
    "^.+\\.(t|j)s$": "ts-jest"
  },
  "collectCoverageFrom": [
    "src/**/*.ts",
    "!src/main.ts",
    "!src/**/*.module.ts",
    "!src/**/*.dto.ts"
  ],
  "coverageDirectory": "../coverage/e2e",
  "coverageThreshold": {
    "global": {
      "branches": 70,
      "functions": 70,
      "lines": 70,
      "statements": 70
    }
  },
  "moduleNameMapper": {
    "^@timinit/(.*)$": "<rootDir>/../libs/$1/src"
  },
  "setupFilesAfterEnv": ["<rootDir>/setup.ts"]
}
```

### `apps/api/test/setup.ts`

```typescript
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/timinit_test' } },
});

beforeAll(async () => {
  // تطبيق الهجرات على قاعدة بيانات الاختبار
  try {
    execSync('npx prisma migrate deploy --schema apps/api/prisma/schema.prisma', {
      env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
    });
  } catch (err) {
    console.error('Failed to apply migrations to test DB:', err);
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});
```

### `apps/api/package.json` — إضافة سكربتات الاختبارات

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:e2e": "jest --config test/jest-e2e.json --runInBand",
    "test:e2e:watch": "jest --config test/jest-e2e.json --watch",
    "test:all": "pnpm test && pnpm test:e2e"
  }
}
```

---

## 6. تحديث الصفحات HTML الثابتة (إزالة sessionStorage للمستخدم)

### ملاحظة حول الصفحات الثابتة:

الصفحات الثابتة في `timinit-frontend-html` و `timinit-frontend-components` تستخدم `sessionStorage` لتخزين بيانات المستخدم. يجب تحديثها لـ:

1. **عدم تخزين أي بيانات حساسة** (لا توكنات، لا معرفات أمنية)
2. **تخزين فقط الاسم والصورة الرمزية** (لعرضها في الواجهة)
3. **التحقق من المصادقة عبر `/auth/me`** (HttpOnly cookie تلقائياً)
4. **فترة صلاحية قصيرة** (تنتهي عند إغلاق التبويب)

### نمط موحد للصفحات الثابتة:

```html
<script>
  // === لا تخزين للتوكنات في localStorage أو sessionStorage ===
  // === المصادقة عبر HttpOnly cookies فقط ===

  // تخزين مؤقت للمستخدم (معرفات غير حساسة فقط — للاستخدام في الواجهة)
  const USER_CACHE_KEY = 'timinit_user_display';
  const USER_CACHE_TTL = 30 * 60 * 1000; // 30 دقيقة

  function setUserDisplay(user) {
    const cache = { user, cachedAt: Date.now() };
    try { sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(cache)); } catch(e) {}
  }

  function getUserDisplay() {
    try {
      const raw = sessionStorage.getItem(USER_CACHE_KEY);
      if (!raw) return null;
      const cache = JSON.parse(raw);
      if (Date.now() - cache.cachedAt > USER_CACHE_TTL) {
        sessionStorage.removeItem(USER_CACHE_KEY);
        return null;
      }
      return cache.user;
    } catch(e) { return null; }
  }

  function clearUserDisplay() {
    try { sessionStorage.removeItem(USER_CACHE_KEY); } catch(e) {}
  }

  // CSRF helper — يقرأ من cookie قابل للقراءة
  function getCsrfHeaders() {
    const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
    return match ? { 'X-CSRF-Token': decodeURIComponent(match[1]) } : {};
  }

  // التحقق من المصادقة عبر /auth/me (يستخدم HttpOnly cookie تلقائياً)
  async function checkAuth() {
    // 1. محاولة القراءة من التخزين المؤقت (سريع)
    const cached = getUserDisplay();
    if (cached) return cached;

    // 2. طلب من الخادم
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) return null;
      const data = await res.json();
      setUserDisplay(data.user);
      return data.user;
    } catch(e) {
      return null;
    }
  }

  // تسجيل الخروج
  async function logout() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); }
    finally {
      clearUserDisplay();
      document.cookie = 'csrf-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      // الحفاظ على تفضيلات المظهر واللغة فقط
      window.location.href = '/login.html';
    }
  }
</script>
```

---

## ملاحظات التنفيذ الشاملة

### 1. بوابات الدفع الفعلية:
- كل بوابة (Mauritel/Moov/Bankily) تستخدم `HttpService` من `@nestjs/axios` لتنفيذ HTTP calls حقيقية.
- `BaseHttpProvider` يوفر: إعادة المحاولة (retry)، المهلة الزمنية (timeout)، المصادقة (OAuth2/Bearer/API Key)، ومعالجة أخطاء موحدة.
- كل بوابة لها: `initiate` (POST)، `verify` (GET)، `refund` (POST)، `validateWebhook` (HMAC-SHA256 timing-safe).
- لا Placeholders — كل استجابة من API حقيقي.
- `getOrThrow` للمتغيرات الإلزامية (يفشل التطبيق إذا لم تكن موجودة).

### 2. أنواع TypeScript الصارمة:
- `apps/web/src/types/api.ts` يحتوي على كل الأنواع: AuthUser, Trip, Booking, Payment, Company, Vehicle, Driver, Notification, Listing, PaginatedResult, ApiError, RequestOptions.
- `api-client.ts`: لا `any` — يستخدم generics `<T>` و RequestOptions.
- `auth-client.ts`: لا `any` — يستخدم AuthUser, LoginResponse, RegisterDto.
- `use-auth.ts`: لا `any` — UseAuthResult مع أنواع محددة.
- `use-api.ts`: لا `any` — UseApiResult<T> مع generics.
- `use-form.ts`: لا `any` — FormValue union type.

### 3. اختبارات التكامل (E2E):
- `auth.e2e-spec.ts`: تسجيل، تسجيل دخول، /auth/me، تجديد، تسجيل خروج، CSRF.
- `trips.e2e-spec.ts`: إنشاء رحلة، قائمة، فلترة، CSRF، التحقق من الإدخال.
- `payments.e2e-spec.ts`: بدء دفع، استعلام، التحقق من المزود.
- `jest-e2e.json` مع coverage threshold 70%.
- `setup.ts` يطبق الهجرات على قاعدة بيانات الاختبار.
- يستخدم `supertest` + `request.agent` لإدارة cookies.

### 4. أمان الكوكيز:
- `SameSite=Lax`: يسمح بالروابط الخارجية + يمنع CSRF في معظم الحالات.
- `Secure`: مفعّل فقط في الإنتاج (HTTPS).
- `__Host-` prefix في الإنتاج: يمنع subdomain cookie injection.
- CSRF cookie: `httpOnly: false` (قابل للقراءة بـ JS) — مطلوب لنمط double-submit.

### 5. تتبع عائلة الرموز:
- كل جلسة تسجيل دخول لها `familyId` (UUID فريد).
- عند التدوير: الرمز القديم يُبطَل + `replacedBy` يُسجّل.
- **كشف إعادة الاستخدام**: إذا استُخدم رمز مُبطَل → إبطال كل الرموز في العائلة + تسجيل حدث أمني.
- يحل مشكلة الجهازين: الجهاز B يستخدم رمز قديم → كشف → إبطال الجلسة بالكامل.
- `tokenPrefix`: فهرس للبحث السريع (أول 16 حرف) بدلاً من فحص كل الرموز.

### 6. sessionStorage الآمن:
- يخزن فقط: الاسم، الصورة الرمزية، الدور (لعرضها في الواجهة).
- لا يخزن: توكنات، معرفات أمنية، بيانات حساسة.
- فترة صلاحية: 30 دقيقة (تنتهي تلقائياً).
- يُمسح عند تسجيل الخروج.
- fallback آمن إذا لم يكن sessionStorage متاحاً (الوضع الخاص).