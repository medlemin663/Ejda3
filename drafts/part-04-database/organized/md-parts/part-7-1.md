# الجزء 7

التكامل النهائي – Main, AppModule, TenantGuard, Frontend
apps/api/src/main.ts
typescript
Copy
Download
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { AppModule } from './app.module';
import { env } from '@timinit/config';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ZodValidationPipe } from '@timinit/core';
import { z } from 'zod';
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: env.NODE_ENV === 'production' ? ['error', 'warn', 'log'] : ['error', 'warn', 'log', 'debug', 'verbose'] });
  app.use(helmet({ contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false, crossOriginEmbedderPolicy: false }));
  app.use(compression());
  const corsOrigins = env.CORS_ORIGINS.split(',').filter(o => o.trim().length > 0);
  app.enableCors({ origin: corsOrigins.length ? corsOrigins : ['http://localhost:3000'], credentials: env.CORS_CREDENTIALS, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Correlation-ID', 'X-Tenant-ID'] });
  app.useGlobalPipes(new ZodValidationPipe(z.object({})));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.setGlobalPrefix('api');
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('Timinit OS API').setDescription('API documentation for Timinit OS platform').setVersion('1.0.0').addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth').addApiKey({ type: 'apiKey', in: 'header', name: 'X-Tenant-ID' }, 'Tenant-ID').build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document, { swaggerOptions: { persistAuthorization: true } });
  }
  app.getHttpAdapter().get('/health', (req, res) => res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() }));
  await app.listen(env.PORT, '0.0.0.0');
  console.log(`🚀 Timinit OS API running on port ${env.PORT}`);
  console.log(`📚 API Docs: http://localhost:${env.PORT}/docs`);
}
bootstrap();
apps/api/src/app.module.ts
typescript
Copy
Download
import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { env } from '@timinit/config';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';
import { EncryptionService } from './services/encryption.service';
import { StorageService } from './services/storage.service';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { TenantGuard } from './common/guards/tenant.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { AuthModule } from './modules/auth/auth.module';
import { ListingsModule } from './modules/listings/listings.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { InquiriesModule } from './modules/inquiries/inquiries.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { DriversModule } from './modules/drivers/drivers.module';
import { TripsModule } from './modules/trips/trips.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { MahramModule } from './modules/mahram/mahram.module';
import { SeatsModule } from './modules/seats/seats.module';
import { CommissionModule } from './modules/commission/commission.module';
import { TokenCleanupJob } from './jobs/token-cleanup.job';
import { createRequestContextMiddleware } from '@timinit/database';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [() => env] }),
    JwtModule.register({ global: true, secret: env.JWT_SECRET, signOptions: { issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE } }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: env.RATE_LIMIT_WINDOW_MS, limit: env.RATE_LIMIT_MAX_REQUESTS }]),
    ScheduleModule.forRoot(),
    AuthModule,
    ListingsModule,
    CategoriesModule,
    FavoritesModule,
    InquiriesModule,
    VehiclesModule,
    DriversModule,
    TripsModule,
    BookingsModule,
    TrackingModule,
    NotificationsModule,
    PaymentsModule,
    MahramModule,
    SeatsModule,
    CommissionModule,
  ],
  providers: [
    PrismaService,
    RedisService,
    EncryptionService,
    StorageService,
    TokenCleanupJob,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) { consumer.apply(createRequestContextMiddleware()).forRoutes('*'); }
}
apps/api/src/common/guards/tenant.guard.ts
typescript
Copy
Download
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SKIP_TENANT_KEY } from '@timinit/core';
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const skipTenant = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_KEY, [context.getHandler(), context.getClass()]);
    if (skipTenant) return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) { request.tenantId = 'default'; return true; }
    if (user.tenantId) {
      request.tenantId = user.tenantId;
    } else {
      request.tenantId = 'default';
    }
    return true;
  }
}
apps/web/src/lib/api-client.ts (مع withCredentials: true)
typescript
Copy
Download
import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
class ApiClient {
  private client: AxiosInstance;
  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' },
      withCredentials: true,
    });
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          try { await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true }); return this.client(originalRequest); } catch { window.location.href = '/login'; }
        }
        return Promise.reject(error);
      }
    );
  }
  get(url: string, config?: any) { return this.client.get(url, config); }
  post(url: string, data?: any, config?: any) { return this.client.post(url, data, config); }
  patch(url: string, data?: any, config?: any) { return this.client.patch(url, data, config); }
  delete(url: string, config?: any) { return this.client.delete(url, config); }
}
export const apiClient = new ApiClient();