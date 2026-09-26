# Timinit OS - UI Components & Additional HTML Pages

---

## 📄 الملفات

---

### FILE: apps/web/src/components/ui/button.tsx

```typescript
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'underline-offset-4 hover:underline text-primary'
      },
      size: { default: 'h-10 py-2 px-4', sm: 'h-9 px-3 rounded-md', lg: 'h-11 px-8 rounded-md' }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = 'Button';
export { Button, buttonVariants };
```

---

### FILE: apps/web/src/components/ui/input.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return <input type={type} ref={ref} className={cn('flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50', className)} {...props} />;
  }
);
Input.displayName = 'Input';
export { Input };
```

---

### FILE: apps/web/src/components/ui/card.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('rounded-lg border bg-card text-card-foreground shadow-card', className)} {...props} />
));
Card.displayName = 'Card';

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...props }, ref) => (
  <h3 ref={ref} className={cn('text-2xl font-semibold leading-none tracking-tight', className)} {...props} />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('flex items-center p-6 pt-0', className)} {...props} />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
```

---

### FILE: apps/web/src/components/ui/select.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn('flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50', className)} {...props}>
      {children}
    </select>
  )
);
Select.displayName = 'Select';

const SelectOption = React.forwardRef<HTMLOptionElement, React.OptionHTMLAttributes<HTMLOptionElement>>(
  ({ className, children, ...props }, ref) => (
    <option ref={ref} className={cn('py-1.5', className)} {...props}>{children}</option>
  )
);
SelectOption.displayName = 'SelectOption';

export { Select, SelectOption };
```

---

### FILE: apps/web/src/components/ui/checkbox.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

const Checkbox = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input type="checkbox" ref={ref} className={cn('h-4 w-4 rounded border border-input ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)} {...props} />
  )
);
Checkbox.displayName = 'Checkbox';

export { Checkbox };
```

---

### FILE: apps/web/src/components/ui/modal.tsx

```typescript
'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface ModalProps {
  open: boolean; onClose: () => void; title?: string; children: React.ReactNode; className?: string;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children, className }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className={cn('w-full max-w-lg rounded-lg border bg-card p-6 shadow-xl', className)} onClick={e => e.stopPropagation()}>
        {title && <h2 className="text-lg font-semibold mb-4">{title}</h2>}
        {children}
        <div className="mt-4 flex justify-end">
          <Button variant="outline" onClick={onClose}>إغلاق</Button>
        </div>
      </div>
    </div>
  );
};
```

---

### FILE: apps/web/src/components/ui/badge.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'danger' | 'outline';
}

const variants = {
  default: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  success: 'bg-success-500 text-white',
  warning: 'bg-warning-500 text-white',
  danger: 'bg-danger-500 text-white',
  outline: 'border border-border text-foreground'
};

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => (
    <div ref={ref} className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', variants[variant], className)} {...props} />
  )
);
Badge.displayName = 'Badge';
```

---

### FILE: apps/web/src/components/ui/alert.tsx

```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';

const Alert = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} role="alert" className={cn('relative w-full rounded-lg border px-4 py-3', className)} {...props} />
  )
);
Alert.displayName = 'Alert';

const AlertDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('text-sm', className)} {...props} />
  )
);
AlertDescription.displayName = 'AlertDescription';

export { Alert, AlertDescription };
```

---

### FILE: apps/web/src/components/ui/spinner.tsx

```typescript
import { cn } from '@/lib/utils';

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin h-5 w-5', className)} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}
```

---

### FILE: apps/web/src/components/ui/skeleton.tsx

```typescript
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />;
}
```

---

### FILE: public/trips.html (صفحة الرحلات)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>الرحلات | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen bg-background">
    <header class="header"><div class="header-inner container">
      <a href="/dashboard.html" class="text-lg font-bold" style="color:var(--timinit-primary)">تيمينيت</a>
      <div class="flex items-center gap-4">
        <button class="btn btn-ghost btn-icon" onclick="toggleTheme()">🌙</button>
        <a href="/dashboard.html" class="btn btn-outline btn-sm">لوحة التحكم</a>
      </div>
    </div></header>

    <main class="container p-6">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold">الرحلات</h1>
        <a href="#" class="btn btn-primary">+ رحلة جديدة</a>
      </div>

      <div class="flex gap-4 mb-6">
        <input type="text" class="input flex-1" placeholder="ابحث عن رحلة..." id="searchInput">
        <select class="input" style="width:200px" id="statusFilter">
          <option value="">كل الحالات</option>
          <option value="SCHEDULED">مجدولة</option>
          <option value="IN_PROGRESS">قيد التنفيذ</option>
          <option value="COMPLETED">مكتملة</option>
          <option value="CANCELLED">ملغاة</option>
        </select>
      </div>

      <div class="table-wrapper card">
        <table class="table">
          <thead>
            <tr>
              <th>المرجع</th><th>الم起点</th><th>الوجهة</th><th>تاريخ المغادرة</th>
              <th>المقاعد</th><th>السعر (UM)</th><th>الحالة</th><th>إجراءات</th>
            </tr>
          </thead>
          <tbody id="tripsTable">
            <tr><td colspan="8" class="text-center text-muted p-8">جاري التحميل...</td></tr>
          </tbody>
        </table>
      </div>
    </main>
  </div>

  <script>
    // Auth check via HttpOnly session cookie
    fetch('/api/auth/me', { credentials: 'include' }).then(r => { if (!r.ok) window.location.href = '/login.html'; });

    function toggleTheme() { document.documentElement.classList.toggle('dark'); }

    // CSRF helper: reads csrf-token cookie and adds X-CSRF-Token header
    function getCsrfHeaders() {
      const m = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
      return m ? { 'X-CSRF-Token': decodeURIComponent(m[1]) } : {};
    }

    async function loadTrips() {
      try {
        const res = await fetch('/api/trips', { credentials: 'include', headers: getCsrfHeaders() });
        const data = await res.json();
        const tbody = document.getElementById('tripsTable');
        if (!data.items || data.items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted p-8">لا توجد رحلات</td></tr>';
          return;
        }
        tbody.innerHTML = data.items.map(t => '<tr>' +
          '<td>' + (t.reference || '') + '</td>' +
          '<td>' + (t.origin || '') + '</td>' +
          '<td>' + (t.destination || '') + '</td>' +
          '<td>' + new Date(t.departureTime).toLocaleDateString('ar-MR') + '</td>' +
          '<td>' + t.bookedSeats + '/' + t.capacity + '</td>' +
          '<td>' + (t.pricePerSeatMinor / 100).toFixed(0) + '</td>' +
          '<td><span class="badge badge-' + getStatusVariant(t.status) + '">' + getStatusLabel(t.status) + '</span></td>' +
          '<td><a href="/trip-details.html?id=' + t.id + '" class="btn btn-outline btn-sm">عرض</a></td>' +
          '</tr>'
        ).join('');
      } catch { document.getElementById('tripsTable').innerHTML = '<tr><td colspan="8" class="text-center text-muted p-8">فشل تحميل الرحلات</td></tr>'; }
    }

    function getStatusLabel(s) { return { SCHEDULED: 'مجدولة', IN_PROGRESS: 'قيد التنفيذ', COMPLETED: 'مكتملة', CANCELLED: 'ملغاة', DRAFT: 'مسودة', BOARDING: 'صعود', DELAYED: 'متأخرة' }[s] || s; }
    function getStatusVariant(s) { return { SCHEDULED: 'secondary', IN_PROGRESS: 'warning', COMPLETED: 'success', CANCELLED: 'danger', DRAFT: 'outline', BOARDING: 'warning', DELAYED: 'danger' }[s] || 'default'; }

    loadTrips();

    document.getElementById('searchInput').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll('#tripsTable tr').forEach(tr => {
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
    });
  </script>
</body>
</html>
```

---

### FILE: public/settings.html (صفحة الإعدادات)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>الإعدادات | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen bg-background">
    <header class="header"><div class="header-inner container">
      <a href="/dashboard.html" class="text-lg font-bold" style="color:var(--timinit-primary)">تيمينيت</a>
      <a href="/dashboard.html" class="btn btn-outline btn-sm">لوحة التحكم</a>
    </div></header>

    <main class="container p-6 max-w-2xl">
      <h1 class="text-2xl font-bold mb-6">الإعدادات</h1>

      <div class="card mb-6">
        <div class="card-header"><h3 class="card-title text-lg">اللغة والعملة</h3></div>
        <div class="card-content space-y-4">
          <div>
            <label class="label">اللغة الافتراضية</label>
            <select class="input" id="localeSelect">
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="mey">الحسانية</option>
              <option value="ff">Pulaar</option>
              <option value="snk">Soninké</option>
              <option value="wo">Wolof</option>
            </select>
          </div>
          <div>
            <label class="label">العملة الافتراضية</label>
            <select class="input" id="currencySelect">
              <option value="MRU">أوقية (UM)</option>
              <option value="USD">دولار ($)</option>
              <option value="EUR">يورو (€)</option>
            </select>
          </div>
        </div>
      </div>

      <div class="card mb-6">
        <div class="card-header"><h3 class="card-title text-lg">المظهر</h3></div>
        <div class="card-content space-y-4">
          <div class="flex items-center justify-between p-3 border rounded">
            <div><span class="font-medium">الوضع الليلي</span><p class="text-sm text-muted">تفعيل الوضع الداكن</p></div>
            <input type="checkbox" id="darkModeToggle" class="w-5 h-5 cursor-pointer" onchange="toggleDarkMode()">
          </div>
        </div>
      </div>

      <div class="card mb-6">
        <div class="card-header"><h3 class="card-title text-lg">الإشعارات</h3></div>
        <div class="card-content space-y-4">
          <div class="flex items-center justify-between p-3 border rounded">
            <div><span class="font-medium">إشعارات البريد الإلكتروني</span></div>
            <input type="checkbox" id="emailNotif" class="w-5 h-5 cursor-pointer" checked>
          </div>
          <div class="flex items-center justify-between p-3 border rounded">
            <div><span class="font-medium">إشعارات الحجوزات</span></div>
            <input type="checkbox" id="bookingNotif" class="w-5 h-5 cursor-pointer" checked>
          </div>
          <div class="flex items-center justify-between p-3 border rounded">
            <div><span class="font-medium">إشعارات المدفوعات</span></div>
            <input type="checkbox" id="paymentNotif" class="w-5 h-5 cursor-pointer" checked>
          </div>
        </div>
      </div>

      <button class="btn btn-primary btn-w-full" onclick="saveSettings()">حفظ الإعدادات</button>
    </main>
  </div>

  <script>
    // Auth check via HttpOnly session cookie
    fetch('/api/auth/me', { credentials: 'include' }).then(r => { if (!r.ok) window.location.href = '/login.html'; });

    const savedLocale = localStorage.getItem('locale') || 'ar';
    document.getElementById('localeSelect').value = savedLocale;

    const isDark = localStorage.getItem('theme') === 'dark';
    document.getElementById('darkModeToggle').checked = isDark;

    function toggleDarkMode() {
      const isDark = document.getElementById('darkModeToggle').checked;
      document.documentElement.classList.toggle('dark', isDark);
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    }

    function saveSettings() {
      localStorage.setItem('locale', document.getElementById('localeSelect').value);
      localStorage.setItem('currency', document.getElementById('currencySelect').value);
      alert('تم حفظ الإعدادات بنجاح');
    }
  </script>
</body>
</html>
```

---

### FILE: public/profile.html (الملف الشخصي)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>الملف الشخصي | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen bg-background">
    <header class="header"><div class="header-inner container">
      <a href="/dashboard.html" class="text-lg font-bold" style="color:var(--timinit-primary)">تيمينيت</a>
      <a href="/dashboard.html" class="btn btn-outline btn-sm">لوحة التحكم</a>
    </div></header>

    <main class="container p-6 max-w-2xl">
      <h1 class="text-2xl font-bold mb-6">الملف الشخصي</h1>

      <div class="card mb-6">
        <div class="card-header"><h3 class="card-title text-lg">المعلومات الشخصية</h3></div>
        <div class="card-content space-y-4">
          <div class="flex items-center gap-4 mb-4">
            <div class="w-20 h-20 rounded-full bg-primary flex items-center justify-center text-white text-2xl font-bold" id="avatar">م</div>
            <button class="btn btn-outline btn-sm">تغيير الصورة</button>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="label">الاسم الأول</label><input type="text" class="input" id="firstName"></div>
            <div><label class="label">اسم العائلة</label><input type="text" class="input" id="lastName"></div>
          </div>
          <div><label class="label">البريد الإلكتروني</label><input type="email" class="input" id="email" dir="ltr"></div>
          <div><label class="label">رقم الهاتف</label><input type="tel" class="input" id="phone" dir="ltr"></div>
        </div>
      </div>

      <div class="card mb-6">
        <div class="card-header"><h3 class="card-title text-lg">الأمان</h3></div>
        <div class="card-content space-y-4">
          <div><label class="label">كلمة المرور الحالية</label><input type="password" class="input" placeholder="••••••••" dir="ltr"></div>
          <div><label class="label">كلمة المرور الجديدة</label><input type="password" class="input" placeholder="••••••••" dir="ltr"></div>
          <div><label class="label">تأكيد كلمة المرور</label><input type="password" class="input" placeholder="••••••••" dir="ltr"></div>
          <button class="btn btn-outline">تغيير كلمة المرور</button>
        </div>
      </div>

      <button class="btn btn-primary btn-w-full" onclick="saveProfile()">حفظ التغييرات</button>
    </main>
  </div>

  <script>
    // Auth check via HttpOnly session cookie
    // Load profile from server (session cookie), fall back to sessionStorage cache
    fetch('/api/auth/me', { credentials: 'include' })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(u => {
        if (u.firstName) document.getElementById('firstName').value = u.firstName;
        if (u.lastName) document.getElementById('lastName').value = u.lastName;
      })
      .catch(() => { window.location.href = '/login.html'; });
    if (user.email) document.getElementById('email').value = user.email;
    if (user.phone) document.getElementById('phone').value = user.phone;
    if (user.firstName) document.getElementById('avatar').textContent = user.firstName[0];

    function saveProfile() { alert('تم حفظ التغييرات بنجاح'); }
  </script>
</body>
</html>
```

---

### FILE: public/bookings.html (صفحة الحجوزات)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>الحجوزات | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen bg-background">
    <header class="header"><div class="header-inner container">
      <a href="/dashboard.html" class="text-lg font-bold" style="color:var(--timinit-primary)">تيمينيت</a>
      <a href="/dashboard.html" class="btn btn-outline btn-sm">لوحة التحكم</a>
    </div></header>

    <main class="container p-6">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold">الحجوزات</h1>
      </div>

      <div class="table-wrapper card">
        <table class="table">
          <thead>
            <tr>
              <th>المرجع</th><th>الرحلة</th><th>المقعد</th><th>المبلغ (UM)</th>
              <th>الحالة</th><th>الدفع</th><th>تاريخ</th>
            </tr>
          </thead>
          <tbody id="bookingsTable">
            <tr><td colspan="7" class="text-center text-muted p-8">جاري التحميل...</td></tr>
          </tbody>
        </table>
      </div>
    </main>
  </div>

  <script>
    // Auth check via HttpOnly session cookie
    fetch('/api/auth/me', { credentials: 'include' }).then(r => { if (!r.ok) window.location.href = '/login.html'; });

    // CSRF helper for this page
    function getCsrfHeaders() {
      const m = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
      return m ? { 'X-CSRF-Token': decodeURIComponent(m[1]) } : {};
    }

    async function loadBookings() {
      try {
        const res = await fetch('/api/bookings', { credentials: 'include', headers: getCsrfHeaders() });
        const data = await res.json();
        const tbody = document.getElementById('bookingsTable');
        if (!data.items || data.items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted p-8">لا توجد حجوزات</td></tr>';
          return;
        }
        tbody.innerHTML = data.items.map(b => '<tr>' +
          '<td>' + (b.reference || '') + '</td>' +
          '<td>' + (b.trip?.origin || '') + ' ← ' + (b.trip?.destination || '') + '</td>' +
          '<td>' + (b.seatNumber || '-') + '</td>' +
          '<td>' + (b.totalAmountMinor / 100).toFixed(0) + '</td>' +
          '<td><span class="badge badge-' + getBookingStatusVariant(b.status) + '">' + getBookingStatusLabel(b.status) + '</span></td>' +
          '<td><span class="badge badge-' + getPaymentVariant(b.paymentStatus) + '">' + getPaymentLabel(b.paymentStatus) + '</span></td>' +
          '<td>' + new Date(b.createdAt).toLocaleDateString('ar-MR') + '</td>' +
          '</tr>'
        ).join('');
      } catch { document.getElementById('bookingsTable').innerHTML = '<tr><td colspan="7" class="text-center text-muted p-8">فشل التحميل</td></tr>'; }
    }

    function getBookingStatusLabel(s) { return { PENDING: 'قيد الانتظار', CONFIRMED: 'مؤكد', BOARDING: 'صعود', IN_PROGRESS: 'قيد التنفيذ', COMPLETED: 'مكتمل', CANCELLED: 'ملغى', NO_SHOW: 'لم يحضر' }[s] || s; }
    function getBookingStatusVariant(s) { return { PENDING: 'warning', CONFIRMED: 'success', CANCELLED: 'danger', COMPLETED: 'secondary', NO_SHOW: 'danger' }[s] || 'default'; }
    function getPaymentLabel(s) { return { PENDING: 'قيد الانتظار', PAID: 'مدفوع', PARTIAL: 'جزئي', REFUNDED: 'مسترد', FAILED: 'فشل', CANCELLED: 'ملغى' }[s] || s; }
    function getPaymentVariant(s) { return { PENDING: 'warning', PAID: 'success', PARTIAL: 'warning', REFUNDED: 'secondary', FAILED: 'danger', CANCELLED: 'danger' }[s] || 'default'; }

    loadBookings();
  </script>
</body>
</html>
```

---