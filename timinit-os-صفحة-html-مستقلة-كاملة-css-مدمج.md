# Timinit OS - صفحة HTML مستقلة كاملة

هذا الملف يحتوي على صفحة HTML كاملة مع CSS مدمج مباشرة - يمكن فتحها في المتصفح بدون أي ملفات خارجية.

---

### FILE: public/timinit-standalone.html (صفحة كاملة مستقلة)

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Timinit OS | لوحة التحكم</title>
  <style>
    /* === CSS Variables (Theme) === */
    :root {
      --background: 0 0% 100%; --foreground: 240 10% 3.9%;
      --card: 0 0% 100%; --card-foreground: 240 10% 3.9%;
      --primary: 221.2 83.2% 53.3%; --primary-foreground: 210 40% 98%;
      --secondary: 240 4.8% 95.9%; --secondary-foreground: 240 5.9% 10%;
      --muted: 240 4.8% 95.9%; --muted-foreground: 240 3.8% 46.1%;
      --accent: 240 4.8% 95.9%; --accent-foreground: 240 5.9% 10%;
      --destructive: 0 84.2% 60.2%; --destructive-foreground: 210 40% 98%;
      --border: 240 5.9% 90%; --input: 240 5.9% 90%;
      --ring: 221.2 83.2% 53.3%; --radius: 0.5rem;
      --timinit-primary: #0D5F3C; --timinit-secondary: #F5A623;
      --timinit-accent: #1A73E8; --timinit-success: #2E7D32;
      --font-inter: 'Inter', system-ui, sans-serif;
      --font-amiri: 'Amiri', 'Traditional Arabic', serif;
      --shadow-card: 0 0 0 1px hsl(var(--border)), 0 2px 4px rgba(0,0,0,0.05);
    }
    .dark {
      --background: 240 10% 3.9%; --foreground: 0 0% 98%;
      --card: 240 10% 3.9%; --card-foreground: 0 0% 98%;
      --primary: 217.2 91.2% 59.8%; --primary-foreground: 222.2 47.4% 11.2%;
      --secondary: 217.2 32.6% 17.5%; --secondary-foreground: 210 40% 98%;
      --muted: 217.2 32.6% 17.5%; --muted-foreground: 215 20.2% 65.1%;
      --accent: 217.2 32.6% 17.5%; --accent-foreground: 210 40% 98%;
      --destructive: 0 62.8% 30.6%; --destructive-foreground: 210 40% 98%;
      --border: 217.2 32.6% 17.5%; --input: 217.2 32.6% 17.5%;
    }

    /* === Reset === */
    *,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      background-color: hsl(var(--background)); color: hsl(var(--foreground));
      font-family: var(--font-inter); font-size: 16px; line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    [dir="rtl"] body { font-family: var(--font-amiri), serif; }

    /* === Layout === */
    .container { width: 100%; max-width: 1280px; margin: 0 auto; padding: 0 1rem; }
    .min-h-screen { min-height: 100vh; }
    .flex { display: flex; } .flex-col { flex-direction: column; }
    .items-center { align-items: center; } .justify-between { justify-content: space-between; }
    .justify-center { justify-content: center; }
    .gap-1{gap:.25rem} .gap-2{gap:.5rem} .gap-3{gap:.75rem}
    .gap-4{gap:1rem} .gap-6{gap:1.5rem} .flex-1{flex:1}
    .grid{display:grid} .grid-cols-1{grid-template-columns:1fr}
    .grid-cols-2{grid-template-columns:repeat(2,1fr)}
    .grid-cols-3{grid-template-columns:repeat(3,1fr)}
    .grid-cols-4{grid-template-columns:repeat(4,1fr)}
    .hidden{display:none} .block{display:block} .inline-flex{display:inline-flex}
    @media(min-width:768px){.md\:flex{display:flex}.md\:hidden{display:none}.md\:grid-cols-2{grid-template-columns:repeat(2,1fr)}.md\:grid-cols-4{grid-template-columns:repeat(4,1fr)}.md\:p-8{padding:2rem}}
    @media(min-width:1024px){.lg\:grid-cols-2{grid-template-columns:repeat(2,1fr)}}
    @media(max-width:640px){.grid-cols-2,.grid-cols-3,.grid-cols-4{grid-template-columns:1fr}.sidebar{display:none}}

    /* === Spacing === */
    .p-0{padding:0} .p-2{padding:.5rem} .p-3{padding:.75rem} .p-4{padding:1rem}
    .p-6{padding:1.5rem} .p-8{padding:2rem}
    .px-4{padding:0 1rem} .py-2{padding:.5rem 0} .py-4{padding:1rem 0}
    .px-6{padding:0 1.5rem} .py-6{padding:1.5rem 0}
    .mt-2{margin-top:.5rem} .mt-4{margin-top:1rem} .mt-6{margin-top:1.5rem}
    .mb-2{margin-bottom:.5rem} .mb-4{margin-bottom:1rem} .mb-6{margin-bottom:1.5rem}
    .mx-auto{margin:0 auto}
    .space-y-2>*+*{margin-top:.5rem} .space-y-4>*+*{margin-top:1rem} .space-y-6>*+*{margin-top:1.5rem}

    /* === Text === */
    .text-center{text-align:center} .text-right{text-align:right} .text-left{text-align:left}
    .text-xs{font-size:.75rem} .text-sm{font-size:.875rem} .text-lg{font-size:1.125rem}
    .text-xl{font-size:1.25rem} .text-2xl{font-size:1.5rem} .text-3xl{font-size:1.875rem}
    .font-medium{font-weight:500} .font-semibold{font-weight:600} .font-bold{font-weight:700}
    .text-muted{color:hsl(var(--muted-foreground))} .text-primary{color:hsl(var(--primary))}
    .text-destructive{color:hsl(var(--destructive))}

    /* === Width === */
    .w-full{width:100%} .max-w-md{max-width:28rem} .max-w-lg{max-width:32rem}
    .max-w-4xl{max-width:56rem} .w-8{width:2rem} .h-8{height:2rem}
    .h-16{height:4rem} .h-10{height:2.5rem} .h-5{height:1.25rem} .h-4{height:1rem}

    /* === Border === */
    .border{border:1px solid hsl(var(--border))} .border-b{border-bottom:1px solid hsl(var(--border))}
    .border-t{border-top:1px solid hsl(var(--border))} .border-r{border-right:1px solid hsl(var(--border))}
    .rounded{border-radius:var(--radius)} .rounded-md{border-radius:calc(var(--radius) - .125rem)}
    .rounded-lg{border-radius:calc(var(--radius) + .125rem)} .rounded-full{border-radius:9999px}

    /* === Background === */
    .bg-background{background-color:hsl(var(--background))}
    .bg-card{background-color:hsl(var(--card))}
    .bg-muted{background-color:hsl(var(--muted))}
    .bg-primary{background-color:hsl(var(--primary))}
    .bg-gradient{background:linear-gradient(135deg,hsl(var(--primary)/.1),hsl(var(--secondary)/.1))}
    .bg-success{background-color:#16a34a} .bg-warning{background-color:#f59e0b}

    /* === Shadow === */
    .shadow{box-shadow:var(--shadow-card)}
    .shadow-xl{box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 10px 10px -5px rgba(0,0,0,.04)}

    /* === Position === */
    .relative{position:relative} .absolute{position:absolute}
    .fixed{position:fixed} .sticky{position:sticky} .top-0{top:0} .z-50{z-index:50}

    /* === Buttons === */
    .btn{display:inline-flex;align-items:center;justify-content:center;border-radius:var(--radius);
      font-size:.875rem;font-weight:500;transition:all .15s;cursor:pointer;border:none;outline:none;
      padding:.5rem 1rem;height:2.5rem;gap:.5rem;text-decoration:none}
    .btn:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px}
    .btn:disabled{opacity:.5;pointer-events:none}
    .btn-primary{background-color:hsl(var(--primary));color:hsl(var(--primary-foreground))}
    .btn-primary:hover{background-color:hsl(var(--primary)/.9)}
    .btn-secondary{background-color:hsl(var(--secondary));color:hsl(var(--secondary-foreground))}
    .btn-outline{border:1px solid hsl(var(--input));background:hsl(var(--background));color:hsl(var(--foreground))}
    .btn-outline:hover{background-color:hsl(var(--accent))}
    .btn-ghost{background:transparent;color:hsl(var(--foreground))}
    .btn-ghost:hover{background-color:hsl(var(--accent))}
    .btn-danger{background-color:hsl(var(--destructive));color:hsl(var(--destructive-foreground))}
    .btn-sm{height:2.25rem;padding:0 .75rem;font-size:.75rem}
    .btn-lg{height:2.75rem;padding:0 2rem;font-size:1rem}
    .btn-icon{width:2.5rem;height:2.5rem;padding:0}
    .btn-w-full{width:100%}
    a{text-decoration:none;color:hsl(var(--primary));transition:color .15s}
    a:hover{text-decoration:underline}

    /* === Cards === */
    .card{border-radius:var(--radius);border:1px solid hsl(var(--border));
      background-color:hsl(var(--card));color:hsl(var(--card-foreground));box-shadow:var(--shadow-card)}
    .card-header{display:flex;flex-direction:column;gap:.375rem;padding:1.5rem}
    .card-title{font-size:1.5rem;font-weight:600;line-height:1}
    .card-description{font-size:.875rem;color:hsl(var(--muted-foreground))}
    .card-content{padding:1.5rem;padding-top:0}
    .card-footer{display:flex;align-items:center;padding:1.5rem;padding-top:0}

    /* === Inputs === */
    .input{display:flex;width:100%;height:2.5rem;border-radius:var(--radius);
      border:1px solid hsl(var(--input));background:hsl(var(--background));
      padding:.5rem .75rem;font-size:.875rem;color:hsl(var(--foreground));outline:none;
      transition:border-color .15s,box-shadow .15s}
    .input:focus{outline:2px solid hsl(var(--ring));outline-offset:2px}
    .label{font-size:.875rem;font-weight:500;display:block;margin-bottom:.5rem}

    /* === Badges === */
    .badge{display:inline-flex;align-items:center;border-radius:9999px;
      padding:.125rem .625rem;font-size:.75rem;font-weight:600;line-height:1}
    .badge-default{background:hsl(var(--primary));color:hsl(var(--primary-foreground))}
    .badge-secondary{background:hsl(var(--secondary));color:hsl(var(--secondary-foreground))}
    .badge-success{background:#16a34a;color:#fff}
    .badge-warning{background:#f59e0b;color:#fff}
    .badge-danger{background:#dc2626;color:#fff}
    .badge-outline{border:1px solid hsl(var(--border));color:hsl(var(--foreground))}

    /* === Table === */
    .table-wrapper{width:100%;overflow-x:auto}
    .table{width:100%;font-size:.875rem;border-collapse:collapse}
    .table thead tr{border-bottom:1px solid hsl(var(--border))}
    .table th{height:3rem;padding:0 1rem;text-align:right;font-weight:500;color:hsl(var(--muted-foreground))}
    .table td{padding:1rem;text-align:right}
    .table tbody tr{border-bottom:1px solid hsl(var(--border));transition:background .15s}
    .table tbody tr:hover{background:hsl(var(--muted)/.5)}
    [dir="ltr"] .table th,[dir="ltr"] .table td{text-align:left}

    /* === Header === */
    .header{position:sticky;top:0;z-index:50;width:100%;
      border-bottom:1px solid hsl(var(--border));
      background-color:hsl(var(--background)/.95);backdrop-filter:blur(8px)}
    .header-inner{display:flex;align-items:center;justify-content:space-between;height:4rem;padding:0 1rem}

    /* === Sidebar === */
    .sidebar{width:280px;border-right:1px solid hsl(var(--border));
      display:flex;flex-direction:column;gap:.5rem;padding:1rem;
      height:calc(100vh - 4rem);overflow-y:auto;position:sticky;top:4rem}
    .sidebar-link{display:flex;align-items:center;gap:.75rem;border-radius:var(--radius);
      padding:.5rem .75rem;font-size:.875rem;font-weight:500;color:hsl(var(--muted-foreground));
      transition:all .15s;text-decoration:none}
    .sidebar-link:hover{background:hsl(var(--accent));color:hsl(var(--accent-foreground))}
    .sidebar-link.active{background:hsl(var(--accent));color:hsl(var(--accent-foreground))}
    .sidebar-link svg{width:1.25rem;height:1.25rem;flex-shrink:0}

    /* === Spinner === */
    .spinner{animation:spin 1s linear infinite;width:1rem;height:1rem;
      border:2px solid hsl(var(--muted-foreground));border-top-color:transparent;
      border-radius:50%;display:inline-block}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
    @keyframes fade-in{from{opacity:0}to{opacity:1}}
    .animate-fade-in{animation:fade-in .2s ease-in-out}
    .skeleton{animation:pulse 2s cubic-bezier(.4,0,.6,1) infinite;background:hsl(var(--muted));border-radius:var(--radius)}
  </style>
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
          <span class="text-xl font-bold" style="color:var(--timinit-primary)">تيمينيت OS</span>
        </div>
        <div class="flex items-center gap-4">
          <button class="btn btn-ghost btn-icon" onclick="toggleTheme()" title="تبديل الوضع">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          </button>
          <button class="btn btn-ghost btn-icon relative">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span class="badge badge-danger absolute" style="top:-4px;left:-4px;font-size:.625rem">3</span>
          </button>
          <div class="flex items-center gap-2 cursor-pointer">
            <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-bold">م</div>
          </div>
        </div>
      </div>
    </header>

    <!-- Layout -->
    <div class="flex">
      <!-- Sidebar -->
      <aside class="sidebar">
        <div class="mb-6"><h2 class="text-lg font-bold">Timinit OS</h2></div>
        <div class="flex flex-col gap-1 flex-1">
          <a href="#" class="sidebar-link active"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg><span>لوحة التحكم</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg><span>الرحلات</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg><span>الحجوزات</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg><span>المركبات</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg><span>السائقين</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg><span>المدفوعات</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><span>التحليلات</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><span>التقارير</span></a>
          <a href="#" class="sidebar-link"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>الإعدادات</span></a>
        </div>
      </aside>

      <!-- Main -->
      <main class="flex-1 p-6 md:p-8">
        <div class="flex justify-between items-center mb-6">
          <h1 class="text-2xl font-bold">نظرة عامة</h1>
          <button class="btn btn-primary" onclick="refreshData()">تحديث البيانات</button>
        </div>

        <!-- Stats -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div class="card p-6"><p class="text-sm text-muted mb-2">إجمالي الرحلات</p><p class="text-2xl font-bold" id="stat1">24</p></div>
          <div class="card p-6"><p class="text-sm text-muted mb-2">الحجوزات المؤكدة</p><p class="text-2xl font-bold" id="stat2">156</p></div>
          <div class="card p-6"><p class="text-sm text-muted mb-2">المركبات النشطة</p><p class="text-2xl font-bold" id="stat3">8</p></div>
          <div class="card p-6"><p class="text-sm text-muted mb-2">الإيرادات (UM)</p><p class="text-2xl font-bold" id="stat4">45,200</p></div>
        </div>

        <!-- Charts Row -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div class="card">
            <div class="card-header"><h3 class="card-title text-lg">النشاط الأخير</h3></div>
            <div class="card-content">
              <div class="space-y-4">
                <div class="flex items-center gap-3 p-3 border rounded"><div class="w-2 h-2 rounded-full bg-success"></div><span class="text-sm">رحلة جديدة من نواكشوط إلى روصو</span><span class="text-xs text-muted mr-auto">قبل 5 دقائق</span></div>
                <div class="flex items-center gap-3 p-3 border rounded"><div class="w-2 h-2 rounded-full bg-warning"></div><span class="text-sm">حجز جديد في انتظار التأكيد</span><span class="text-xs text-muted mr-auto">قبل 10 دقائق</span></div>
                <div class="flex items-center gap-3 p-3 border rounded"><div class="w-2 h-2 rounded-full" style="background:var(--timinit-primary)"></div><span class="text-sm">تم استلام دفعة جديدة</span><span class="text-xs text-muted mr-auto">قبل 15 دقيقة</span></div>
                <div class="flex items-center gap-3 p-3 border rounded"><div class="w-2 h-2 rounded-full bg-success"></div><span class="text-sm">تم إكمال رحلة نواكشوط - كيفه</span><span class="text-xs text-muted mr-auto">قبل ساعة</span></div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3 class="card-title text-lg">إجراءات سريعة</h3></div>
            <div class="card-content">
              <div class="grid grid-cols-2 gap-4">
                <a href="#" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;text-decoration:none"><span style="font-size:1.5rem">🚌</span><span>رحلة جديدة</span></a>
                <a href="#" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;text-decoration:none"><span style="font-size:1.5rem">📅</span><span>حجز جديد</span></a>
                <a href="#" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;text-decoration:none"><span style="font-size:1.5rem">🚗</span><span>إضافة مركبة</span></a>
                <a href="#" class="btn btn-outline p-4 flex-col gap-2" style="height:auto;text-decoration:none"><span style="font-size:1.5rem">📊</span><span>عرض التقارير</span></a>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Trips Table -->
        <div class="card mb-6">
          <div class="card-header"><h3 class="card-title text-lg">الرحلات الأخيرة</h3></div>
          <div class="card-content">
            <div class="table-wrapper">
              <table class="table">
                <thead>
                  <tr><th>المرجع</th><th>الم起点</th><th>الوجهة</th><th>المقاعد</th><th>السعر</th><th>الحالة</th></tr>
                </thead>
                <tbody>
                  <tr><td>TRP-001</td><td>نواكشوط</td><td>روصو</td><td>42/45</td><td>3,500 UM</td><td><span class="badge badge-success">مكتملة</span></td></tr>
                  <tr><td>TRP-002</td><td>نواكشوط</td><td>كيفه</td><td>28/30</td><td>5,000 UM</td><td><span class="badge badge-warning">قيد التنفيذ</span></td></tr>
                  <tr><td>TRP-003</td><td>نواكشوط</td><td>نواذيبو</td><td>5/50</td><td>4,200 UM</td><td><span class="badge badge-secondary">مجدولة</span></td></tr>
                  <tr><td>TRP-004</td><td>روصو</td><td>نواكشوط</td><td>40/40</td><td>3,500 UM</td><td><span class="badge badge-success">مكتملة</span></td></tr>
                  <tr><td>TRP-005</td><td>كيفه</td><td>أطار</td><td>12/25</td><td>2,800 UM</td><td><span class="badge badge-secondary">مجدولة</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="text-center text-sm text-muted mt-8">
          © 2026 Timinit OS - منصة متكاملة للنقل والتجارة | موريتانيا
        </div>
      </main>
    </div>
  </div>

  <script>
    function toggleTheme() {
      document.documentElement.classList.toggle('dark');
      localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    }
    if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');

    function toggleSidebar() {
      const sb = document.querySelector('.sidebar');
      sb.style.display = sb.style.display === 'none' ? 'flex' : 'none';
    }

    function refreshData() {
      const stats = [
        [Math.floor(Math.random()*50)+10, Math.floor(Math.random()*200)+50, Math.floor(Math.random()*15)+5, (Math.floor(Math.random()*100)+10)*1000]
      ];
      document.getElementById('stat1').textContent = stats[0][0];
      document.getElementById('stat2').textContent = stats[0][1];
      document.getElementById('stat3').textContent = stats[0][2];
      document.getElementById('stat4').textContent = stats[0][3].toLocaleString();
    }
  </script>
</body>
</html>
```

---