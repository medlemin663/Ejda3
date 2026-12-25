# الجزء 14

واتساب والبريد الإلكتروني (WhatsApp + Email Integration)

الملفات:

apps/api/src/modules/integration/whatsapp.service.ts

apps/api/src/modules/integration/email.service.ts

apps/api/src/modules/integration/whatsapp.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  constructor(private config: ConfigService) {}

  async sendMessage(to: string, message: string) {
    // Use Twilio or WhatsApp Business API
    // For now, simulate
    this.logger.log(`WhatsApp message to ${to}: ${message}`);
    // Return success
    return { success: true };
  }

  async sendBookingConfirmation(to: string, bookingRef: string, details: any) {
    const msg = `Booking ${bookingRef} confirmed. From ${details.from} to ${details.to} at ${details.time}`;
    return this.sendMessage(to, msg);
  }

  async sendDeliveryNotification(to: string, deliveryId: string, status: string) {
    const msg = `Delivery ${deliveryId} status: ${status}`;
    return this.sendMessage(to, msg);
  }
}
apps/api/src/modules/integration/email.service.ts
typescript
Copy
Download
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private config: ConfigService) {
    const host = this.config.get('SMTP_HOST');
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: this.config.get('SMTP_PORT') || 587,
        secure: false,
        auth: {
          user: this.config.get('SMTP_USER'),
          pass: this.config.get('SMTP_PASS'),
        },
      });
    }
  }

  async sendEmail(to: string, subject: string, html: string) {
    if (!this.transporter) {
      this.logger.warn('SMTP not configured, email not sent');
      return { success: false, error: 'SMTP not configured' };
    }
    try {
      const info = await this.transporter.sendMail({
        from: this.config.get('SMTP_FROM') || 'noreply@timinit.com',
        to,
        subject,
        html,
      });
      this.logger.log(`Email sent to ${to}: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      this.logger.error('Email failed', error);
      return { success: false, error: error.message };
    }
  }

  async sendBookingConfirmation(to: string, bookingRef: string, details: any) {
    const html = `<h1>Booking Confirmed</h1><p>Reference: ${bookingRef}</p><p>From: ${details.from}</p><p>To: ${details.to}</p><p>Time: ${details.time}</p>`;
    return this.sendEmail(to, 'Booking Confirmation', html);
  }

  async sendDeliveryNotification(to: string, deliveryId: string, status: string) {
    const html = `<h1>Delivery Update</h1><p>Delivery ID: ${deliveryId}</p><p>Status: ${status}</p>`;
    return this.sendEmail(to, 'Delivery Status Update', html);
  }
}