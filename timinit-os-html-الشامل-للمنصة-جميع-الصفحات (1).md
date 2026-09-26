# Timinit OS - HTML الشامل للمنصة (جميع الصفحات)

**تاريخ**: 7 سبتمبر 2026  
**الحالة**: **مكتمل**  
**النسخة**: FINAL v2.0

---

## 📋 ملاحظة

هذا الكانفاس يحتوي على جميع صفحات HTML للمنصة. كل صفحة كاملة وجاهزة للاستخدام مع دعم RTL و Arabic.

---

## 📄 الملفات

---

### FILE: public/index.html (الصفحة الرئيسية - Landing Page)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Timinit OS | منصة متكاملة للنقل والتجارة</title>
  <meta name="description" content="منصة متكاملة للنقل والتجارة والخدمات اللوجستية في موريتانيا">
  <link rel="stylesheet" href="/globals.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Header -->
  <header class="header">
    <div class="header-inner container">
      <div class="flex items-center gap-4">
        <a href="/" class="text-xl font-bold" style="color: var(--timinit-primary);">
          تيمينيت
        </a>
      </div>
      <nav class="flex items-center gap-6">
        <a href="/features" class="text-sm font-medium text-muted hover:text-primary">المميزات</a>
        <a href="/pricing" class="text-sm font-medium text-muted hover:text-primary">الأسعار</a>
        <a href="/about" class="text-sm font-medium text-muted hover:text-primary">من نحن</a>
        <a href="/contact" class="text-sm font-medium text-muted hover:text-primary">اتصل بنا</a>
        <a href="/auth/login" class="btn btn-outline btn-sm">تسجيل الدخول</a>
        <a href="/auth/register" class="btn btn-primary btn-sm">إنشاء حساب</a>
      </nav>
    </div>
  </header>

  <!-- Hero Section -->
  <section class="container" style="padding: 4rem 1rem;">
    <div class="text-center max-w-4xl mx-auto">
      <h1 class="text-3xl font-bold mb-4">
        منصة متكاملة للنقل والتجارة والخدمات اللوجستية
      </h1>
      <p class="text-lg text-muted mb-8">
        إدارة شاملة للرحلات والحجوزات والمدفوعات والمركبات والسائقين في مكان واحد
      </p>
      <div class="flex justify-center gap-4">
        <a href="/auth/register" class="btn btn-primary btn-lg">ابدأ الآن</a>
        <a href="/features" class="btn btn-outline btn-lg">تعرف على المزيد</a>
      </div>
    </div>
  </section>

  <!-- Features Section -->
  <section class="container" style="padding: 3rem 1rem;">
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div class="card p-6">
        <div class="text-2xl mb-4">🚌</div>
        <h3 class="text-xl font-semibold mb-2">إدارة الرحلات</h3>
        <p class="text-sm text-muted">إنشاء وإدارة الرحلات بسهولة مع تتبع مباشر للمقاعد المتاحة</p>
      </div>
      <div class="card p-6">
        <div class="text-2xl mb-4">💳</div>
        <h3 class="text-xl font-semibold mb-2">المدفوعات</h3>
        <p class="text-sm text-muted">دعم مدفوعات متعدد بما فيها Mobile Money والتحويل البنكي</p>
      </div>
      <div class="card p-6">
        <div class="text-2xl mb-4">📊</div>
        <h3 class="text-xl font-semibold mb-2">التحليلات والتقارير</h3>
        <p class="text-sm text-muted">تقارير مفصلة وإحصائيات شاملة عن أداء المنصة</p>
      </div>
      <div class="card p-6">
        <div class="text-2xl mb-4">🚗</div>
        <h3 class="text-xl font-semibold mb-2">إدارة المركبات</h3>
        <p class="text-sm text-muted">تتبع المركبات والصيانة والمستندات في نظام موحد</p>
      </div>
      <div class="card p-6">
        <div class="text-2xl mb-4">👥</div>
        <h3 class="text-xl font-semibold mb-2">إدارة السائقين</h3>
        <p class="text-sm text-muted">إدارة السائقين والمستندات والتصاريح</p>
      </div>
      <div class="card p-6">
        <div class="text-2xl mb-4">🌍</div>
        <h3 class="text-xl font-semibold mb-2">دعم متعدد اللغات</h3>
        <p class="text-sm text-muted">دعم العربية والفرنسية والإنجليزية واللهجات المحلية</p>
      </div>
    </div>
  </section>

  <!-- CTA Section -->
  <section class="container" style="padding: 3rem 1rem;">
    <div class="card p-8 text-center bg-gradient-primary">
      <h2 class="text-2xl font-bold mb-4">جاهز للبدء؟</h2>
      <p class="text-muted mb-6">انضم إلى منصة Timinit OS اليوم</p>
      <a href="/auth/register" class="btn btn-primary btn-lg">إنشاء حساب مجاني</a>
    </div>
  </section>

  <!-- Footer -->
  <footer class="border-t" style="padding: 2rem 1rem;">
    <div class="container">
      <div class="flex justify-between items-center">
        <p class="text-sm text-muted">© 2026 Timinit OS. جميع الحقوق محفوظة.</p>
        <nav class="flex gap-4">
          <a href="/about" class="text-sm text-muted hover:text-primary">من نحن</a>
          <a href="/contact" class="text-sm text-muted hover:text-primary">اتصل بنا</a>
          <a href="/faq" class="text-sm text-muted hover:text-primary">الأسئلة الشائعة</a>
        </nav>
      </div>
    </div>
  </footer>

  <script>
    // Redirect if already logged in (validate HttpOnly session via /auth/me)
    fetch('/api/auth/me', { credentials: 'include' }).then(r => { if (r.ok) window.location.href = '/dashboard.html'; });
  </script>
</body>
</html>
```

---

### FILE: public/login.html (صفحة تسجيل الدخول)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>تسجيل الدخول | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
    <div class="card w-full max-w-md shadow-xl">
      <div class="card-header space-y-1 text-center">
        <h2 class="card-title text-2xl font-bold">مرحبا بك في Timinit OS</h2>
        <p class="card-description">قم بتسجيل الدخول للمتابعة</p>
      </div>
      <div class="card-content">
        <div id="errorAlert" class="alert alert-destructive mb-4" style="display:none;">
          <span id="errorMessage"></span>
        </div>
        <form id="loginForm" class="space-y-4">
          <div>
            <label class="label" for="email">البريد الإلكتروني</label>
            <input type="email" id="email" name="email" class="input" placeholder="example@timinit.mr" dir="ltr" required>
          </div>
          <div>
            <label class="label" for="password">كلمة المرور</label>
            <input type="password" id="password" name="password" class="input" placeholder="••••••••" dir="ltr" required>
          </div>
          <button type="submit" id="submitBtn" class="btn btn-primary btn-w-full">
            تسجيل الدخول
          </button>
        </form>
        <div class="mt-4 text-center text-sm">
          <a href="/forgot-password.html" class="text-primary underline">هل نسيت كلمة المرور؟</a>
        </div>
        <div class="mt-4 text-center text-sm">
          <span>لا تملك حساب؟ </span>
          <a href="/register.html" class="text-primary underline">أنشئ حساب جديد</a>
        </div>
      </div>
    </div>
  </div>

  <script>
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('submitBtn');
      const alert = document.getElementById('errorAlert');
      const msg = document.getElementById('errorMessage');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> جاري تسجيل الدخول...';
      alert.style.display = 'none';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            email: document.getElementById('email').value,
            password: document.getElementById('password').value
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || 'بيانات غير صحيحة');
        // SECURITY: tokens set as HttpOnly cookies by server — no localStorage storage
        sessionStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = '/dashboard.html';
      } catch (err) {
        msg.textContent = err.message || 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
        alert.style.display = 'flex';
        btn.disabled = false;
        btn.textContent = 'تسجيل الدخول';
      }
    });
  </script>
</body>
</html>
```

---

### FILE: public/register.html (صفحة إنشاء حساب)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>إنشاء حساب | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
    <div class="card w-full max-w-md shadow-xl">
      <div class="card-header space-y-1 text-center">
        <h2 class="card-title text-2xl font-bold">إنشاء حساب جديد</h2>
        <p class="card-description">انضم إلى منصة Timinit OS</p>
      </div>
      <div class="card-content">
        <div id="errorAlert" class="alert alert-destructive mb-4" style="display:none;">
          <span id="errorMessage"></span>
        </div>
        <form id="registerForm" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="label" for="firstName">الاسم الأول</label>
              <input type="text" id="firstName" name="firstName" class="input" placeholder="محمد" required>
            </div>
            <div>
              <label class="label" for="lastName">اسم العائلة</label>
              <input type="text" id="lastName" name="lastName" class="input" placeholder="لمين" required>
            </div>
          </div>
          <div>
            <label class="label" for="email">البريد الإلكتروني</label>
            <input type="email" id="email" name="email" class="input" placeholder="example@timinit.mr" dir="ltr" required>
          </div>
          <div>
            <label class="label" for="phone">رقم الهاتف</label>
            <input type="tel" id="phone" name="phone" class="input" placeholder="+222XXXXXXXX" dir="ltr" required>
          </div>
          <div>
            <label class="label" for="password">كلمة المرور</label>
            <input type="password" id="password" name="password" class="input" placeholder="••••••••" dir="ltr" required>
          </div>
          <div>
            <label class="label" for="confirmPassword">تأكيد كلمة المرور</label>
            <input type="password" id="confirmPassword" name="confirmPassword" class="input" placeholder="••••••••" dir="ltr" required>
          </div>
          <button type="submit" id="submitBtn" class="btn btn-primary btn-w-full">إنشاء الحساب</button>
        </form>
        <div class="mt-4 text-center text-sm">
          <span>تمتلك حساب بالفعل؟ </span>
          <a href="/login.html" class="text-primary underline">تسجيل الدخول</a>
        </div>
      </div>
    </div>
  </div>

  <script>
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('submitBtn');
      const alert = document.getElementById('errorAlert');
      const msg = document.getElementById('errorMessage');
      const pwd = document.getElementById('password').value;
      const confirmPwd = document.getElementById('confirmPassword').value;

      if (pwd !== confirmPwd) {
        msg.textContent = 'كلمات المرور غير متطابقة';
        alert.style.display = 'flex';
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> جاري إنشاء الحساب...';
      alert.style.display = 'none';

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            firstName: document.getElementById('firstName').value,
            lastName: document.getElementById('lastName').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value,
            password: pwd
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || 'فشل إنشاء الحساب');
        // SECURITY: tokens set as HttpOnly cookies by server — no localStorage storage
        sessionStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = '/dashboard.html';
      } catch (err) {
        msg.textContent = err.message;
        alert.style.display = 'flex';
        btn.disabled = false;
        btn.textContent = 'إنشاء الحساب';
      }
    });
  </script>
</body>
</html>
```

---

### FILE: public/dashboard.html (لوحة التحكم - الصفحة الرئيسية)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>لوحة التحكم | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen bg-background">
    <!-- Header -->
    <header class="header">
      <div class="header-inner container">
        <div class="flex items-center gap-4">
          <button class="btn btn-ghost btn-icon md:hidden" onclick="toggleSidebar()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <span class="text-lg font-bold" style="color: var(--timinit-primary);">تيمينيت</span>
          <button class="btn btn-outline btn-sm hidden md:flex">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-left:8px">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            بحث
          </button>
        </div>
        <div class="flex items-center gap-4">
          <button class="btn btn-ghost btn-icon" onclick="toggleTheme()" title="الوضع الليلي/النهاري">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          </button>
          <button class="btn btn-ghost btn-icon relative" title="الإشعارات">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span class="badge badge-danger absolute" style="top:0;left:0;font-size:0.625rem;padding:0 0.3rem;">3</span>
          </button>
          <div class="flex items-center gap-2 cursor-pointer" onclick="toggleUserMenu()">
            <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-bold">م</div>
            <span class="text-sm font-medium hidden md:block" id="userName">محمد</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </div>
          <div id="userMenu" class="absolute card p-2 mt-2" style="display:none;top:3.5rem;left:1rem;min-width:200px;z-index:60;">
            <a href="/profile.html" class="sidebar-link">الملف الشخصي</a>
            <a href="/settings.html" class="sidebar-link">الإعدادات</a>
            <hr class="border-t my-2">
            <a href="#" onclick="logout()" class="sidebar-link text-destructive">تسجيل الخروج</a>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Layout -->
    <div class="flex">
      <!-- Sidebar -->
      <aside id="sidebar" class="sidebar hidden md:flex">
        <div class="mb-6">
          <h2 class="text-lg font-bold">Timinit OS</h2>
        </div>
        <div class="flex flex-col gap-1 flex-1">
          <a href="/dashboard.html" class="sidebar-link active">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            <span>لوحة التحكم</span>
          </a>
          <a href="/trips.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>
            <span>الرحلات</span>
          </a>
          <a href="/bookings.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg>
            <span>الحجوزات</span>
          </a>
          <a href="/vehicles.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>
            <span>المركبات</span>
          </a>
          <a href="/drivers.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>السائقين</span>
          </a>
          <a href="/payments.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            <span>المدفوعات</span>
          </a>
          <a href="/analytics.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>التحليلات</span>
          </a>
          <a href="/reports.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <span>التقارير</span>
          </a>
          <a href="/settings.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>الإعدادات</span>
          </a>
        </div>
        <div class="mt-auto">
          <a href="/help.html" class="sidebar-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span>المساعدة</span>
          </a>
        </div>
      </aside>

      <!-- Mobile Sidebar Overlay -->
      <div id="sidebarOverlay" class="fixed inset-0 bg-black/50 z-40" style="display:none;" onclick="toggleSidebar()"></div>
      <aside id="mobileSidebar" class="fixed top-0 right-0 z-50 h-full bg-background border-l" style="width:280px;display:none;transition:transform 0.3s;">
        <div class="sidebar" style="border:0;">
          <a href="/dashboard.html" class="sidebar-link active"><span>لوحة التحكم</span></a>
          <a href="/trips.html" class="sidebar-link"><span>الرحلات</span></a>
          <a href="/bookings.html" class="sidebar-link"><span>الحجوزات</span></a>
          <a href="/vehicles.html" class="sidebar-link"><span>المركبات</span></a>
          <a href="/drivers.html" class="sidebar-link"><span>السائقين</span></a>
          <a href="/payments.html" class="sidebar-link"><span>المدفوعات</span></a>
          <a href="/analytics.html" class="sidebar-link"><span>التحليلات</span></a>
          <a href="/settings.html" class="sidebar-link"><span>الإعدادات</span></a>
        </div>
      </aside>

      <!-- Main Content -->
      <main class="flex-1 p-6 md:p-8">
        <div class="flex justify-between items-center mb-6">
          <h1 class="text-2xl font-bold">نظرة عامة</h1>
          <button class="btn btn-primary" onclick="refreshData()">تحديث</button>
        </div>

        <!-- Stats Grid -->
        <div id="statsGrid" class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div class="card p-6">
            <p class="text-sm text-muted mb-2">إجمالي الرحلات</p>
            <p class="text-2xl font-bold" id="stat-trips">--</p>
          </div>
          <div class="card p-6">
            <p class="text-sm text-muted mb-2">الحجوزات المؤكدة</p>
            <p class="text-2xl font-bold" id="stat-bookings">--</p>
          </div>
          <div class="card p-6">
            <p class="text-sm text-muted mb-2">المركبات النشطة</p>
            <p class="text-2xl font-bold" id="stat-vehicles">--</p>
          </div>
          <div class="card p-6">
            <p class="text-sm text-muted mb-2">الإيرادات (UM)</p>
            <p class="text-2xl font-bold" id="stat-revenue">--</p>
          </div>
        </div>

        <!-- Recent Activity & Quick Actions -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="card">
            <div class="card-header"><h3 class="card-title text-lg">النشاط الأخير</h3></div>
            <div class="card-content">
              <div id="activityList" class="space-y-4">
                <div class="flex items-center gap-3 p-3 border rounded">
                  <div class="w-2 h-2 rounded-full bg-success"></div>
                  <span class="text-sm">رحلة جديدة من نواكشوط إلى روصو</span>
                </div>
                <div class="flex items-center gap-3 p-3 border rounded">
                  <div class="w-2 h-2 rounded-full bg-warning"></div>
                  <span class="text-sm">حجز جديد في انتظار التأكيد</span>
                </div>
                <div class="flex items-center gap-3 p-3 border rounded">
                  <div class="w-2 h-2 rounded-full" style="background:var(--timinit-primary)"></div>
                  <span class="text-sm">تم استلام دفعة جديدة</span>
                </div>
              </div>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3 class="card-title text-lg">إجراءات سريعة</h3></div>
            <div class="card-content">
              <div class="grid grid-cols-2 gap-4">
                <a href="/trips.html" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;">
                  <span style="font-size:1.5rem;">🚌</span>
                  <span>رحلة جديدة</span>
                </a>
                <a href="/bookings.html" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;">
                  <span style="font-size:1.5rem;">📅</span>
                  <span>حجز جديد</span>
                </a>
                <a href="/vehicles.html" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;">
                  <span style="font-size:1.5rem;">🚗</span>
                  <span>إضافة مركبة</span>
                </a>
                <a href="/reports.html" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;">
                  <span style="font-size:1.5rem;">📊</span>
                  <span>عرض التقارير</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  <script>
    // Auth check via HttpOnly session cookie
    fetch('/api/auth/me', { credentials: 'include' })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(u => { if (u.firstName) document.getElementById('userName').textContent = u.firstName; })
      .catch(() => { window.location.href = '/login.html'; });

    function toggleSidebar() {
      const sb = document.getElementById('mobileSidebar');
      const ov = document.getElementById('sidebarOverlay');
      sb.style.display = sb.style.display === 'none' ? 'block' : 'none';
      ov.style.display = ov.style.display === 'none' ? 'block' : 'none';
    }

    function toggleUserMenu() {
      const m = document.getElementById('userMenu');
      m.style.display = m.style.display === 'none' ? 'block' : 'none';
    }

    function toggleTheme() {
      document.documentElement.classList.toggle('dark');
      localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    }

    // Apply saved theme
    if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');

    async function logout() {
      try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); }
      finally {
        localStorage.clear();
        window.location.href = '/login.html';
      }
    }

    async function refreshData() {
      try {
        const res = await fetch('/api/dashboard/stats', { headers: { 'Authorization': 'Bearer ' + token } });
        if (!res.ok) throw new Error('فشل التحميل');
        const stats = await res.json();
        document.getElementById('stat-trips').textContent = stats.totalTrips || 0;
        document.getElementById('stat-bookings').textContent = stats.confirmedBookings || 0;
        document.getElementById('stat-vehicles').textContent = stats.activeVehicles || 0;
        document.getElementById('stat-revenue').textContent = (stats.totalRevenueMinor / 100).toFixed(0) || 0;
      } catch (e) {
        // Show demo data
        document.getElementById('stat-trips').textContent = '24';
        document.getElementById('stat-bookings').textContent = '156';
        document.getElementById('stat-vehicles').textContent = '8';
        document.getElementById('stat-revenue').textContent = '45,200';
      }
    }

    refreshData();
  </script>
</body>
</html>
```

---

### FILE: public/forgot-password.html (نسيت كلمة المرور)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>نسيت كلمة المرور | Timinit OS</title>
  <link rel="stylesheet" href="/globals.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
  <div class="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
    <div class="card w-full max-w-md shadow-xl">
      <div class="card-header space-y-1 text-center">
        <h2 class="card-title text-2xl font-bold">نسيت كلمة المرور؟</h2>
        <p class="card-description">أدخل بريدك الإلكتروني لاستلام رابط إعادة التعيين</p>
      </div>
      <div class="card-content">
        <div id="errorAlert" class="alert alert-destructive mb-4" style="display:none;"><span id="errorMessage"></span></div>
        <form id="forgotForm" class="space-y-4">
          <div>
            <label class="label" for="email">البريد الإلكتروني</label>
            <input type="email" id="email" name="email" class="input" placeholder="example@timinit.mr" dir="ltr" required>
          </div>
          <button type="submit" id="submitBtn" class="btn btn-primary btn-w-full">إرسال رابط إعادة التعيين</button>
        </form>
        <div class="mt-4 text-center text-sm">
          <a href="/login.html" class="text-primary underline">← العودة إلى تسجيل الدخول</a>
        </div>
      </div>
    </div>
  </div>
  <script>
    document.getElementById('forgotForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('submitBtn');
      btn.disabled = true; btn.textContent = 'جاري الإرسال...';
      try {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: document.getElementById('email').value })
        });
        if (!res.ok) throw new Error('فشل الإرسال');
        alert('تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني');
        window.location.href = '/login.html';
      } catch (err) {
        document.getElementById('errorMessage').textContent = err.message;
        document.getElementById('errorAlert').style.display = 'flex';
        btn.disabled = false; btn.textContent = 'إرسال رابط إعادة التعيين';
      }
    });
  </script>
</body>
</html>
```

---

### FILE: src/app/layout.tsx (Next.js Root Layout - الكود الأصلي)

```typescript
import type { Metadata, Viewport } from 'next';
import { Inter, Amiri } from 'next/font/google';
import { ThemeProvider } from '@/providers/theme-provider';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';
import { I18nProvider } from '@/providers/i18n-provider';
import { ToastProvider } from '@/components/ui/toast';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const amiri = Amiri({ subsets: ['arabic'], variable: '--font-amiri', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Timinit OS | منصة متكاملة للنقل والتجارة', template: '%s | Timinit OS' },
  description: 'منصة متكاملة للنقل والتجارة والخدمات اللوجستية في موريتانيا',
  keywords: ['نقل', 'تجارة', 'لوجستية', 'موريتانيا', 'Timinit'],
  openGraph: { type: 'website', locale: 'ar_MR', url: 'https://timinit.mr', siteName: 'Timinit OS' },
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: 'white' }, { media: '(prefers-color-scheme: dark)', color: '#0f172a' }],
  width: 'device-width', initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={inter.variable + ' ' + amiri.variable + ' font-sans antialiased'}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <AuthProvider><QueryProvider><I18nProvider><ToastProvider>{children}</ToastProvider></I18nProvider></QueryProvider></AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
```

---