# الجزء 8

خدمات التعددية (I18n, Currency, Phone)
packages/core/src/services/i18n.service.ts
typescript
Copy
Download
import { Injectable } from '@nestjs/common';
import * as ar from '../locales/ar.json';
import * as fr from '../locales/fr.json';
import * as en from '../locales/en.json';
import * as ff from '../locales/ff.json';
import * as son from '../locales/son.json';
import * as wol from '../locales/wol.json';
@Injectable()
export class I18nService {
  private locales = { ar, fr, en, ff, son, wol };
  translate(key: string, locale: string = 'ar', params?: Record<string, string>): string {
    const dict = this.locales[locale] || this.locales['ar'];
    let text = dict[key] || key;
    if (params) for (const [k, v] of Object.entries(params)) text = text.replace(`{{${k}}}`, v);
    return text;
  }
}
packages/core/src/services/currency.service.ts
typescript
Copy
Download
import { Injectable } from '@nestjs/common';
@Injectable()
export class CurrencyService {
  private rates: Record<string, number> = { MRU: 1, XOF: 0.005, DZD: 0.04, MAD: 0.09, USD: 0.027, EUR: 0.025 };
  convert(amount: number, from: string, to: string): number {
    if (from === to) return amount;
    const base = amount / (this.rates[from] || 1);
    return base * (this.rates[to] || 1);
  }
}