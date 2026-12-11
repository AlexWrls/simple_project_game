import ScreenManager from "./core/ScreenManager";
import Screens from "./core/Screens";
import LevelData from "./core/LevelData";
import {initAudio} from "./core/audio";
import resizeCanvas, {assetUrl, canvas, ctx, initCanvas} from "./constants";
import drawSpaceBackground from "./effects/DrawSpaceBackground";

// Файл уровней грузится до экранов: Stage читает данные синхронно.
function drawLoadError(message) {
    ctx.save();
    drawSpaceBackground(ctx, {starCount: 120, speed: 0});
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff8080';
    ctx.font = '40px "Comic Sans MS", cursive, sans-serif';
    ctx.fillText('Не удалось загрузить уровни', canvas.width / 2, 120);
    ctx.fillStyle = '#dbe7ff';
    ctx.font = '18px "Comic Sans MS", cursive, sans-serif';
    const lines = String(message).split('\n').slice(0, 14);
    lines.forEach((line, index) => {
        const text = line.length > 110 ? `${line.slice(0, 107)}...` : line;
        ctx.fillText(text, canvas.width / 2, 190 + index * 26);
    });
    ctx.fillStyle = 'rgba(200, 214, 245, 0.7)';
    ctx.fillText(`Адрес: ${assetUrl('resource/levels/levels.json')}`, canvas.width / 2, canvas.height - 110);
    ctx.fillText('Подробности ошибки — в консоли браузера', canvas.width / 2, canvas.height - 78);
    ctx.restore();
}

window.addEventListener('DOMContentLoaded', async () => {
    const canvasElement = document.getElementById('stateCanvas');
    if (!canvasElement) {
        console.error('Canvas element not found!');
        return;
    }
    const loader = document.getElementById('loader');

    if (initCanvas(canvasElement)) {
        if (loader) {
            loader.style.display = 'none';
        }
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        // Звук инициализируется до экранов: настройки должны работать до входа в игру
        initAudio();

        // Загрузка уровней не ждёт события load: файл доступен независимо от картинок
        const result = await LevelData.load();
        if (!result.ok) {
            drawLoadError(result.error);
            return;
        }

        const manager = new ScreenManager();
        const screens = new Screens(manager);
        manager.start(screens.welcome);
    }
});
