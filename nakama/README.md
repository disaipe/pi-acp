# pi-acp для nakama

Ветка `nakama` этого форка: upstream [`regadas/pi-acp`](https://github.com/regadas/pi-acp) плюс сборка для nakama (десктоп-приложение, подключает pi как ACP-агента) и наши правки, пока их не приняли в upstream.

## Что публикуется

Релиз `nakama-<upstream>-<ветка nakama>` (короткие хэши коммитов):

- `pi-acp-<тег>.tar.gz`: папка `pi-acp/` с `index.js`, `acp-extension.js` и своим `package.json`. SDK ACP собран внутрь, `node_modules` не нужен; запуск: `node pi-acp/index.js`. Архив воспроизводим: те же исходники дают те же байты.
- `pi-acp-<тег>.tar.gz.sha256`;
- `pi-acp.json`: версия, коммиты upstream и ветки, `sha256`, точка входа, нужный Node, версия pi, на которой проверено.

nakama читает последний релиз форка, показывает «доступно обновление» и ставит его только по кнопке пользователя, сверив `sha256`.

## Как собирается

`.github/workflows/nakama-release.yml`, каждый день и вручную (Actions → nakama release → Run workflow):

1. ветка `nakama` накладывается на свежий upstream `main` (`git rebase` в раннере, ветку не пушит);
2. проверки upstream: `npm run validate`, `smoke`, `eval:acp` с pi той же версии, что в CI upstream;
3. `nakama/tsup.config.ts`: сборка одним файлом; `nakama/check.mjs`: запуск копии вне репозитория без ключей и проверка того, на что опирается nakama (возможности `initialize`, `configOptions` с моделью, `session/list`, `close`, `delete`);
4. `nakama/package.mjs`: архив, `sha256`, `pi-acp.json`, затем релиз.

Новый релиз только при новом upstream или новых коммитах ветки. Сбой (конфликт rebase, проверки) открывает issue, если они включены в форке (иначе остаётся письмо GitHub о неудачном запуске); прежний релиз остаётся последним.

Локально:

```bash
npm ci
npx tsup --config nakama/tsup.config.ts && node nakama/check.mjs
node nakama/package.mjs local <upstream sha> <nakama sha> <версия pi>   # → .dist/nakama-release/
```

## Наши правки

Отдельными коммитами в ветке `nakama`, каждая с расчётом на PR в upstream. Слой nakama (папка `nakama/` и workflow) upstream не трогает, конфликтов с ним не даёт.

Когда правку приняли в upstream или ветка сильно отстала: `git fetch upstream && git rebase upstream/main`, затем `git push --force-with-lease origin nakama`.

## Настройка форка (один раз)

1. Форк `regadas/pi-acp` в личный аккаунт, `git push origin nakama`.
2. Settings → General → Default branch: `nakama` (расписание GitHub запускает только из ветки по умолчанию).
3. Actions: включить для форка (в форках выключены), включить workflow `nakama release`; первый запуск вручную.
4. GitHub отключает расписание после 60 дней без активности в репозитории: тогда включить снова на вкладке Actions.
