export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>تعذر تحميل الصفحة | TIMINIT</title>
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0D5F3C" />
    <style>
      * { box-sizing: border-box; }
      body { font: 16px/1.8 system-ui, sans-serif; background: #f7faf8; color: #18372b; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 30rem; width: 100%; text-align: center; padding: 2rem; border: 1px solid #e1eae4; border-radius: 1.25rem; background: #fff; box-shadow: 0 16px 48px rgb(24 55 43 / 8%); }
      .brand { color: #0d5f3c; font-weight: 800; letter-spacing: .04em; }
      h1 { font-size: 1.4rem; margin: 1rem 0 .5rem; }
      p { color: #66766d; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: .75rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: .65rem 1rem; border-radius: .65rem; font: inherit; font-weight: 700; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #0d5f3c; color: #fff; }
      .secondary { background: #fff; color: #18372b; border-color: #d6e2da; }
      a:focus-visible, button:focus-visible { outline: 3px solid #f5a623; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand">TIMINIT · تيمينيت</div>
      <h1>تعذر تحميل الصفحة</h1>
      <p>حدث خلل مؤقت أثناء فتح الصفحة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة، أو ارجع إلى الصفحة الرئيسية.</p>
      <div class="actions">
        <button class="primary" type="button" onclick="location.reload()">إعادة المحاولة</button>
        <a class="secondary" href="/">العودة للرئيسية</a>
      </div>
    </main>
  </body>
</html>`;
}
