# NovaTrade прокси для Render.com

Бесплатный прокси на Render. Лимит: 750 часов/месяц free tier (= 24/7 один сервис).

**Минусы Render free**: сервис «засыпает» через 15 минут неактивности. Первый запрос после сна лагает ~30 секунд (cold start). После этого работает быстро.

## Способ 1 — через GitHub (рекомендую, проще)

### Шаг 1. Создай GitHub репозиторий
- Открой https://github.com → **New repository**
- Имя: `novatrade-proxy`
- Public (или Private — не важно)
- Без README/.gitignore — просто **Create repository**

### Шаг 2. Загрузить файлы
На странице нового репо жми **uploading an existing file** (синяя ссылка) и перетащи туда:
- `package.json`
- `server.js`
- `README.md`

Кнопка **Commit changes**.

### Шаг 3. Render: создать Web Service
- Открой https://dashboard.render.com → **New** → **Web Service**
- Connect GitHub → выбери репо `novatrade-proxy`
- Заполни:
  - **Name**: `novatrade-proxy`
  - **Region**: Frankfurt (ближе всего к Берлину)
  - **Branch**: `main`
  - **Runtime**: Node
  - **Build Command**: оставь пустым (нет зависимостей)
  - **Start Command**: `node server.js`
  - **Instance Type**: **Free**
- Жми **Create Web Service**

Ждёшь ~2 минуты. Получаешь URL вида:
```
https://novatrade-proxy.onrender.com
```

### Шаг 4. Проверка
Открой в браузере:
```
https://novatrade-proxy.onrender.com/health
```
Должно вернуть `{"ok":true,"service":"NovaTrade proxy",...}`. **Первый запрос может занять 30 секунд** (cold start).

Потом проверь Tradegate:
```
https://novatrade-proxy.onrender.com/tg?isin=DE0005933931
```

## Способ 2 — без GitHub (Public Git URL)

Если не хочешь GitHub — Render умеет деплоить из любого публичного git репо. Можешь использовать **Gitea** или **Codeberg** (бесплатные альтернативы GitHub).

## Способ 3 — Manual Deploy (загрузка через CLI)

Если ничего не работает — поставь Render CLI и деплой локально:
```bash
npm install -g @render/cli
render login
render services create web --name novatrade-proxy --runtime node --start-command "node server.js" --root .
```

## Безопасность
- Whitelist Origins: только `novatrade.pplx.app` и `localhost`
- Whitelist хостов: только Tradegate, Frankfurter, Yahoo Finance
- Никаких API ключей не нужно — все источники публичные

## После деплоя
Пришли мне URL `https://novatrade-proxy.onrender.com` — я подставлю его в код NovaTrade и переопубликую.

Или сам в `client/.env`:
```
VITE_PROXY_URL=https://novatrade-proxy.onrender.com
```
и `cd client && npm run build`.
