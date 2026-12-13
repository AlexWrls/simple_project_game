import Screen from "./Screen";
import {baseHeight, baseWidth, canvas, ctx, planetSprite} from "../constants";
import drawSpaceBackground from "../effects/DrawSpaceBackground";
import ProgressStore from "../core/ProgressStore";
import {actionForEvent, KEY_ACTIONS} from "../core/KeyBindings";
import {playClickSound} from "../ui/UIButton";

const ORBIT_RADIUS = 300;
const BUTTON_RADIUS = 28;
const PLANET_SPIN_SPEED = 0.28; // радиан в секунду: вращаются материки внутри сферы
const PLANET_RADIUS = 130;

const COLS = 5;              // 5 колонок
const ROWS = 6;              // 6 строк
const TOTAL_FRAMES = COLS * ROWS; // 30 кадров
const SPRITE_FRAMES = 30
const SPRITE_FPS = 7

let currentFrame = 0
let lastFrameTime = 0;

const COLORS = {
    planet: '#2f7fb5',
    land: '#3f9e5a',
    landDark: '#2d7a45',
    spot: '#7a5230',
    locked: 'rgba(24, 28, 44, 0.92)',
    lockedHover: 'rgba(52, 60, 92, 0.98)',
    lockedBorder: 'rgba(140, 160, 200, 0.45)',
    done: 'rgba(58, 178, 92, 0.95)',
    doneHover: 'rgba(88, 214, 122, 1)',
    doneBorder: 'rgba(180, 255, 200, 0.9)',
};

export default class LevelMapScreen extends Screen {
    planetSpin = 0;
    hoveredStage = null;
    stageNumbers = [1];

    constructor(router) {
        super();
        this.router = router;
    }

    enter() {
        this.stageNumbers = ProgressStore.getStages() ?? Array.from({length: ProgressStore.getTotal()}, (_, index) => index + 1);
        this.planetSpin = 0;
        this.hoveredStage = null;
    }

    orbitCenter() {
        return {cx: baseWidth / 2, cy: baseHeight / 2};
    }

    // Уровни стоят на месте: позиция зависит только от индекса
    stagePosition(index) {
        const {cx, cy} = this.orbitCenter();
        const angle = index * (Math.PI * 2 / this.stageNumbers.length) - Math.PI / 2;
        return {
            x: cx + ORBIT_RADIUS * Math.cos(angle),
            y: cy + ORBIT_RADIUS * Math.sin(angle),
        };
    }

    update(dt) {
        this.planetSpin += PLANET_SPIN_SPEED * dt;
        if (this.planetSpin > Math.PI * 2) this.planetSpin -= Math.PI * 2;
    }

    draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSpaceBackground(ctx, {starCount: 300, speed: 0.1});
        this.drawOrbitPath();
        this.drawPlanet();

        this.stageNumbers.forEach((stage, index) => {
            const {x, y} = this.stagePosition(index);
            this.drawStageButton(x, y, stage);
        });

        this.drawHeader();
        this.drawHoverInfo();
    }

    drawOrbitPath() {
        const {cx, cy} = this.orbitCenter();
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, ORBIT_RADIUS, 0, Math.PI * 2);
        ctx.setLineDash([8, 12]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(105, 209, 227, 0.25)';
        ctx.stroke();
        ctx.restore();
    }

    drawPlanet() { // Добавили дефолтное значение
        const {cx, cy} = this.orbitCenter();
        ctx.save();

        // Свечение
        const glow = ctx.createRadialGradient(cx, cy, PLANET_RADIUS * 0.6, cx, cy, PLANET_RADIUS * 1.9);
        glow.addColorStop(0, 'rgba(80, 170, 235, 0.28)');
        glow.addColorStop(1, 'rgba(80, 170, 235, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, PLANET_RADIUS * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, PLANET_RADIUS, 0, Math.PI * 2);
        ctx.clip();

        // Отрисовка спрайта
        if (planetSprite.complete && planetSprite.naturalWidth > 0) {

            const now =  performance.now();
            if (now - lastFrameTime > 1000 / SPRITE_FPS) {
                currentFrame = (currentFrame - 1 + SPRITE_FRAMES) % SPRITE_FRAMES;
                lastFrameTime = now;
            }

            // Приводим currentFrame к диапазону 0..29 (на случай, если пришёл больше)
            const frameIndex = ((currentFrame % TOTAL_FRAMES) + TOTAL_FRAMES) % TOTAL_FRAMES;

            // Вычисляем номер строки и столбца для текущего кадра
            const col = frameIndex % COLS;
            const row = Math.floor(frameIndex / COLS);

            // Размер одной ячейки (кадра) в спрайт-листе
            const frameWidth  = planetSprite.naturalWidth  / COLS;
            const frameHeight = planetSprite.naturalHeight / ROWS;

            // --- ВПИСЫВАНИЕ В КРУГ С ЗАПАСОМ ---
            const scaleX = (PLANET_RADIUS * 2) / frameWidth;
            const scaleY = (PLANET_RADIUS * 2) / frameHeight;

            const zoomFactor = 1.23; // убивает чёрную кайму по краям
            const scale = Math.max(scaleX, scaleY) * zoomFactor;

            const drawWidth  = frameWidth  * scale;
            const drawHeight = frameHeight * scale;

            const drawX = cx - (drawWidth  / 2);
            const drawY = cy - (drawHeight / 2);

            // Координаты исходного кадра в спрайте
            const srcX = col * frameWidth;
            const srcY = row * frameHeight;

            ctx.drawImage(
                planetSprite,
                srcX, srcY,               // откуда брать кадр (x, y в спрайте)
                frameWidth, frameHeight,  // размер кадра в спрайте
                drawX, drawY,             // куда рисовать на канвасе
                drawWidth, drawHeight     // размер отрисовки
            );
        } else {
       // заглушка
            ctx.fillStyle = '#123f66';
            ctx.fill();
        }

        // Тень поверх спрайта
        const shadow = ctx.createLinearGradient(cx - PLANET_RADIUS, cy - PLANET_RADIUS, cx + PLANET_RADIUS, cy + PLANET_RADIUS);
        shadow.addColorStop(0, 'rgba(255,255,255,0.16)');
        shadow.addColorStop(0.45, 'rgba(0,0,0,0)');
        shadow.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = shadow;
        ctx.fillRect(cx - PLANET_RADIUS, cy - PLANET_RADIUS, PLANET_RADIUS * 2, PLANET_RADIUS * 2);

        ctx.restore();
    }

    drawBlob(cx, cy, radiusX, radiusY, rotation, color, alpha = 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.beginPath();
        ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
    }

    drawStageButton(x, y, stage) {
        const done = ProgressStore.isCompleted(stage);
        const hovered = this.hoveredStage === stage;

        const fill = done
            ? (hovered ? COLORS.doneHover : COLORS.done)
            : (hovered ? COLORS.lockedHover : COLORS.locked);
        const border = done ? COLORS.doneBorder : COLORS.lockedBorder;

        ctx.save();
        if (hovered) {
            ctx.shadowColor = done ? 'rgba(88, 214, 122, 0.9)' : 'rgba(120, 170, 230, 0.8)';
            ctx.shadowBlur = 18;
        }
        ctx.beginPath();
        ctx.arc(x, y, BUTTON_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = border;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = done ? '#08240f' : '#dbe7ff';
        ctx.font = '24px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(`${stage}`, x, y + 1);
        ctx.restore();
    }

    drawHeader() {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#dbe7ff';
        ctx.font = '30px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Выбери уровень', baseWidth / 2, 60);
        ctx.font = '20px "Comic Sans MS", cursive, sans-serif';
        ctx.fillStyle = 'rgba(200, 214, 245, 0.7)';
        ctx.fillText('Esc — назад в меню', baseWidth / 2, baseHeight - 40);
        ctx.restore();
    }

    drawHoverInfo() {
        if (this.hoveredStage === null) return;
        const done = ProgressStore.isCompleted(this.hoveredStage);
        const text = `Уровень ${this.hoveredStage} · ${done ? 'пройден' : 'не пройден'}`;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '24px "Comic Sans MS", cursive, sans-serif';
        ctx.fillStyle = done ? '#8ef0a6' : '#b9c8ea';
        ctx.fillText(text, baseWidth / 2, 118);
        ctx.restore();
    }

    stageAt(x, y) {
        for (let index = 0; index < this.stageNumbers.length; index++) {
            const position = this.stagePosition(index);
            const dx = x - position.x;
            const dy = y - position.y;
            if (dx * dx + dy * dy <= BUTTON_RADIUS * BUTTON_RADIUS) {
                return this.stageNumbers[index];
            }
        }
        return null;
    }

    handleMouseMove(x, y) {
        this.hoveredStage = this.stageAt(x, y);
        canvas.style.cursor = this.hoveredStage ? 'pointer' : 'default';
    }

    handleClick(x, y) {
        const stage = this.stageAt(x, y);
        if (!stage) return false;
        playClickSound();
        this.router.openLevel(stage);
        return true;
    }

    handleKeyDown(event) {
        const action = actionForEvent(event);
        if (action === KEY_ACTIONS.PAUSE || action === KEY_ACTIONS.BACK || event.key === 'Escape') {
            this.router.openWelcome();
            return true;
        }
        return false;
    }
}
