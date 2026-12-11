import Screen from "./Screen";
import {baseHeight, baseWidth, canvas, ctx} from "../constants";
import drawSpaceBackground from "../effects/DrawSpaceBackground";
import ProgressStore from "../core/ProgressStore";
import {actionForEvent, KEY_ACTIONS} from "../core/KeyBindings";
import {playClickSound} from "../ui/UIButton";

const ORBIT_RADIUS = 300;
const BUTTON_RADIUS = 28;
const PLANET_SPIN_SPEED = 0.28; // радиан в секунду: вращаются материки внутри сферы
const PLANET_RADIUS = 130;
const PLANET_SPHERE_OFFSET = 440; // насколько далеко «прокручена» карта материков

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

    drawPlanet() {
        const {cx, cy} = this.orbitCenter();
        ctx.save();

        const glow = ctx.createRadialGradient(cx, cy, PLANET_RADIUS * 0.6, cx, cy, PLANET_RADIUS * 1.9);
        glow.addColorStop(0, 'rgba(80, 170, 235, 0.28)');
        glow.addColorStop(1, 'rgba(80, 170, 235, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, PLANET_RADIUS * 1.9, 0, Math.PI * 2);
        ctx.fill();

        const ocean = ctx.createRadialGradient(cx - 45, cy - 55, 20, cx, cy, PLANET_RADIUS);
        ocean.addColorStop(0, '#6fc4e8');
        ocean.addColorStop(0.55, COLORS.planet);
        ocean.addColorStop(1, '#123f66');
        ctx.beginPath();
        ctx.arc(cx, cy, PLANET_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = ocean;
        ctx.fill();
        ctx.clip();

        // Материки прокручиваются: каждая точка смещается по фазе и «заворачивается»
        // на другую сторону сферы — получается вращение поверхности внутри шара
        const lands = [
            {x: -55, y: -45, rx: 90, ry: 70, r: -0.4, color: COLORS.land},
            {x: 50, y: -20, rx: 72, ry: 92, r: 0.7, color: COLORS.landDark},
            {x: -20, y: 62, rx: 96, ry: 62, r: 0.2, color: COLORS.land},
            {x: 82, y: 74, rx: 52, ry: 44, r: -0.9, color: COLORS.landDark},
            {x: -78, y: 18, rx: 38, ry: 26, r: 0.3, color: COLORS.spot, alpha: 0.75},
            {x: 78, y: -62, rx: 30, ry: 22, r: -0.6, color: COLORS.spot, alpha: 0.7},
            {x: 10, y: 96, rx: 26, ry: 18, r: 0.9, color: COLORS.spot, alpha: 0.65},
            {x: -30, y: -96, rx: 22, ry: 16, r: 0.1, color: COLORS.spot, alpha: 0.6},
        ];

        for (const land of lands) {
            const angle = Math.atan2(land.y, land.x) + this.planetSpin;
            const radius = Math.hypot(land.x, land.y);
            this.drawBlob(
                cx + Math.cos(angle) * radius,
                cy + Math.sin(angle) * radius,
                land.rx, land.ry, land.r + this.planetSpin, land.color, land.alpha ?? 1,
            );
        }

        // Тень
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
