# SPACE-CAT

<div align="center">

<img src="https://img.shields.io/badge/stack-JavaScript_%C2%B7_HTML_%C2%B7_CSS-0ea5e9?style=for-the-badge" alt="Stack">
<img src="https://img.shields.io/badge/сборка-npm_%2F_Webpack-f59e0b?style=for-the-badge" alt="Build">
<a href="https://github.com/shishka59/simple_project_game/stargazers"><img src="https://img.shields.io/github/stars/shishka59/simple_project_game?style=for-the-badge&color=f59e0b" alt="Stars"></a>
<a href="https://github.com/shishka59/simple_project_game/commits/main"><img src="https://img.shields.io/github/last-commit/shishka59/simple_project_game?style=for-the-badge&color=38bdf8" alt="Last commit"></a>

</div>

Пиксельная браузерная игра про кота. Помоги герою добраться до золота, преодолевай препятствия и используй предметы из инвентаря.
## Давай валяй :
 https://alexwrls.github.io/simple_project_game/

## Требования

- Node.js 18 или новее
- npm

## Запуск локально

1. Перейди в папку проекта:

   ```bash
   cd /home/Art/simple_project_game
   ```

2. Установи зависимости:

   ```bash
   npm install
   ```

   Для чистой установки по `package-lock.json` также можно использовать `npm ci`.

3. Запусти сервер разработки:

   ```bash
   npm run start
   ```

4. Открой в браузере:

   ```text
   http://localhost:8080
   ```

Сервер отслеживает изменения в исходниках. Для остановки нажми `Ctrl+C` в терминале.

## Управление по умолчанию

- Стрелки `↑`, `↓`, `←`, `→` — движение.
- `Enter` или `Пробел` — начать игру и перезапустить.
- `1`, `2`, `3`, `4` — выбрать предмет из соответствующего слота.
- `Z` и `X` — предыдущий и следующий уровень в меню.
- `Esc` — пауза или меню.
- `M` — включить или выключить музыку.

Клавиши можно изменить в разделе **Настройки** в игре.

## Сборка

Создать готовую production-сборку:

```bash
npm run build
```

Файлы сборки будут записаны в папку `docs/`.

## Скриншот

![Screenshot](public/resource/screenshot.png)

## Что к чему:
1) подтянуть кучу хлама командой: `npm install`
2) запустить все это командой: `npm run start`
3) собрать все в кучу с нзванием dist командой: `npm run build`