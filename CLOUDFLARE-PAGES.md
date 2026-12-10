# Публикация Fitness Tracker на Cloudflare Pages

Проект собирается в статический сайт. Используйте бесплатный тариф Pages и HTTPS-адрес `*.pages.dev`, который выдаст Cloudflare. Папка приложения в репозитории должна содержать `package.json` и `pnpm-lock.yaml`.

## Публикация через GitHub с автоматическими обновлениями

1. В GitHub создайте пустой репозиторий. Для исходников можно выбрать **Private**. Откройте PowerShell в папке `fitness-tracker` и выполните команды ниже. Подставьте HTTPS-адрес своего репозитория вместо `<URL репозитория>`. Если вы используете уже настроенный `origin`, проверьте его через `git remote -v` и пропустите `git remote add`.

```powershell
git init -b main
git add -- .gitignore .node-version ARCHITECTURE.md CLOUDFLARE-PAGES.md README.md index.html package.json pnpm-lock.yaml tsconfig.json vite.config.ts public src tests
git diff --cached --name-only
git commit -m "Prepare Fitness Tracker for Cloudflare Pages"
git remote add origin '<URL репозитория>'
git push -u origin main
```

2. В панели Cloudflare откройте **Workers & Pages → Create application → Pages → Connect to Git**. Выберите GitHub и предоставьте Cloudflare доступ к репозиторию Fitness Tracker.
3. Выберите репозиторий и задайте параметры сборки.

| Поле | Значение |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite) |
| Root directory | Оставьте пустым, если `package.json` в корне репозитория |
| Build command | `npx --yes pnpm@11.25.0 install --frozen-lockfile && npm run build` |
| Build output directory | `dist` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL=1` |

Версия Node.js задаётся в `.node-version`. Команда использует зафиксированные версии зависимостей из `pnpm-lock.yaml`.

4. Нажмите **Save and Deploy**. Откройте HTTPS-адрес проекта после успешного развёртывания. После подключения каждый `git push origin main` запускает сборку и обновляет сайт на том же адресе. [Руководство Cloudflare по Git](https://developers.cloudflare.com/pages/get-started/git-integration/), [настройки среды сборки](https://developers.cloudflare.com/pages/configuration/build-image/).

## Загрузка готовой сборки

1. В панели Cloudflare откройте **Workers & Pages → Create application → Get started → Drag and drop your files**.
2. Введите имя проекта и загрузите `fitness-tracker-pages.zip`. При самостоятельной пересборке можно загрузить папку `dist`. В корне загружаемой сборки должен быть `index.html`.
3. Нажмите **Deploy site** и откройте выданный HTTPS-адрес.

При ручной загрузке новая версия публикуется через **Create a new deployment**. Для встроенной интеграции с GitHub нужен проект Pages, созданный через **Connect to Git**. Если автоматические обновления нужны сразу, начните с этого способа. [Руководство Cloudflare по Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).

## Проверка опубликованного сайта

- Откройте главную страницу и прямые ссылки `/profile`, `/calendar?view=measurements` и `/progress`. Обновите каждую страницу. Pages передаёт эти маршруты в React Router через `index.html`. Это штатное поведение Pages для сборки без корневого `404.html`. [Правила маршрутизации Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/).
- Проверьте, что `/manifest.webmanifest`, `/icons/icon-192.png`, `/icons/icon-512.png` и ресурсы из `/assets/` загружаются по HTTPS.
- Откройте публичный адрес в отдельном тестовом профиле браузера. Сохраните тестовое имя в профиле приложения и обновите страницу. Имя должно сохраниться. IndexedDB привязана к адресу сайта и профилю браузера. Данные, сохранённые на локальном адресе, остаются доступны там.
- **iPhone.** Откройте сайт в Safari. Нажмите «Поделиться» → «На экран „Домой“», включите «Открыть как веб-приложение», если переключатель доступен, и нажмите «Добавить». [Инструкция Apple](https://support.apple.com/ru-ru/guide/iphone/iphea86e5236/27/ios/27).
- **Android.** Откройте сайт в Chrome. В меню выберите «Добавить на главный экран» и подтвердите установку, если браузер её предложит. [Справка Chrome](https://support.google.com/chrome/answer/9658361).
- **Windows.** Откройте сайт в Chrome или Edge. Если нужен отдельный ярлык, используйте значок установки в адресной строке или пункт установки сайта в меню браузера. [Справка Chrome](https://support.google.com/chrome/answer/9658361), [документация Edge](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps-chromium/how-to/).
