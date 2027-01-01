export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>تعذر تحميل الصفحة | TIMINIT</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0D5F3C" />
    <style>
      body { font: 15px/1.8 system-ui, -apple-system, sans-serif; background: #f8faf9; color: #10231a; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 30rem; width: 100%; text-align: center; padding: 2rem; border: 1px solid #dce6df; border-radius: 1.25rem; background: #fff; box-shadow: 0 16px 48px -32px rgba(0,0,0,.25); }
      h1 { font-size: 1.35rem; margin: 0 0 .5rem; }
      p { color: #52645a; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: .65rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: .65rem 1rem; border-radius: .6rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #0D5F3C; color: #fff; }
      .secondary { background: #fff; color: #10231a; border-color: #d1d5db; }
      :focus-visible { outline: 3px solid #1A73E8; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main class="card" role="alert">
      <h1>تعذر تحميل الصفحة</h1>
      <p>حدث خطأ غير متوقع. يمكنك إعادة المحاولة أو العودة إلى الصفحة الرئيسية.</p>
      <div class="actions">
        <button class="primary" type="button" onclick="location.reload()">إعادة المحاولة</button>
        <a class="secondary" href="/">العودة للرئيسية</a>
      </div>
    </main>
  </body>
</html>`;
}
