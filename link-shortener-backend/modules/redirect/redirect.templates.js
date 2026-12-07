'use strict';

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const page = ({ title, body }) => `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)} · Click.me</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  font-family: 'Manrope', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: #e9e3ff;
  background:
    radial-gradient(900px 600px at 12% -10%, rgba(204, 64, 255, 0.35), transparent 60%),
    radial-gradient(800px 560px at 100% 0%, rgba(255, 77, 210, 0.28), transparent 60%),
    #05040a;
}
.card {
  width: min(460px, 100%);
  padding: 32px;
  border-radius: 22px;
  background: rgba(12, 10, 22, 0.86);
  border: 1px solid rgba(204, 64, 255, 0.32);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(14px);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 22px;
  font-family: 'Space Grotesk', 'Manrope', sans-serif;
  font-weight: 700;
  font-size: 20px;
  letter-spacing: -0.02em;
}
.dot {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  background: linear-gradient(135deg, #cc40ff, #ff4dd2);
  color: #150a24;
  font-size: 17px;
}
h1 { margin: 0 0 10px; font-size: 24px; line-height: 1.2; }
p { margin: 0 0 18px; color: #a99bc9; line-height: 1.55; }
label { display: block; margin-bottom: 8px; font-size: 14px; color: #cfc2ef; }
input {
  width: 100%;
  padding: 13px 15px;
  border-radius: 12px;
  border: 1px solid rgba(204, 64, 255, 0.35);
  background: rgba(5, 4, 10, 0.7);
  color: #f4efff;
  font: inherit;
  outline: none;
}
input:focus { border-color: #cc40ff; box-shadow: 0 0 0 3px rgba(204, 64, 255, 0.28); }
button {
  width: 100%;
  margin-top: 16px;
  padding: 13px 18px;
  border: 0;
  border-radius: 12px;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  color: #150a24;
  background: linear-gradient(135deg, #cc40ff, #ff4dd2);
  box-shadow: 0 16px 36px rgba(204, 64, 255, 0.32);
}
button:hover { filter: brightness(1.06); }
.error {
  margin: 0 0 16px;
  padding: 11px 14px;
  border-radius: 10px;
  color: #ffb3c6;
  background: rgba(255, 59, 107, 0.14);
  border: 1px solid rgba(255, 59, 107, 0.35);
  font-size: 14px;
}
.hint { margin: 18px 0 0; font-size: 13px; color: #7f719f; }
a { color: #d98bff; text-decoration: none; }
a:hover { text-decoration: underline; }
</style>
</head>
<body>
<main class="card">
  <div class="brand"><span class="dot">↗</span> Click.me</div>
  ${body}
</main>
</body>
</html>`;

const brandLink = '<p class="hint"><a href="/">Перейти на Click.me</a></p>';

const passwordPage = ({ shortCode, error = null }) => page({
  title: 'Ссылка защищена паролем',
  body: `
    <h1>Ссылка защищена паролем</h1>
    <p>Введите пароль, чтобы перейти по адресу <strong>/${escapeHtml(shortCode)}</strong>.</p>
    ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}
    <form method="post" action="/${encodeURIComponent(shortCode)}/verify" autocomplete="off">
      <label for="password">Пароль</label>
      <input id="password" name="password" type="password" required autofocus maxlength="72" />
      <button type="submit">Перейти</button>
    </form>
    ${brandLink}
  `
});

const statusMessages = {
  missing: {
    code: 404,
    title: 'Ссылка не найдена',
    message: 'Такой короткой ссылки не существует. Проверьте адрес и попробуйте снова.'
  },
  deleted: {
    code: 404,
    title: 'Ссылка удалена',
    message: 'Владелец удалил эту ссылку, поэтому переход невозможен.'
  },
  inactive: {
    code: 410,
    title: 'Ссылка отключена',
    message: 'Ссылка временно отключена её владельцем.'
  },
  expired: {
    code: 410,
    title: 'Срок действия истёк',
    message: 'Срок действия этой ссылки закончился.'
  },
  exhausted: {
    code: 410,
    title: 'Лимит переходов исчерпан',
    message: 'Для этой ссылки достигнуто максимальное количество переходов.'
  }
};

const statusPage = (status) => {
  const info = statusMessages[status] || statusMessages.missing;
  return {
    statusCode: info.code,
    html: page({
      title: info.title,
      body: `<h1>${escapeHtml(info.title)}</h1><p>${escapeHtml(info.message)}</p>${brandLink}`
    })
  };
};

module.exports = { passwordPage, statusPage, escapeHtml };
