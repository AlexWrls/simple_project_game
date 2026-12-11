import {ctx as gameCtx, GAME_OBJ, GRID_SIZE, state} from "../constants";
import Ground from "../objects/Ground";
import Sands from "../objects/Sands";
import Ladder from "../objects/Ladder";
import Box from "../objects/Box";
import Barrel from "../objects/Barrel";
import Button from "../objects/Button";
import Gate from "../objects/Gate";
import Portal from "../objects/Portal";
import Item from "../objects/Item";
import Player from "../objects/Player";
import Gold from "../objects/Gold";
import Gun from "../effects/Gun";
import {OBJECT_TYPES, itemImage, normalizeLevel} from "./LevelSchema";

// Создание игровых объектов из данных уровня и упрощённая отрисовка для редактора.
// Порядок важен: ворота в конструкторе фильтруют state.buttons, поэтому кнопки
// должны быть добавлены раньше ворот.
const LevelFactory = {
    build(levelData) {
        const level = normalizeLevel(levelData);
        state.stageDescription = level.description ?? '';

        for (const data of level.walls) {
            state.walls.push(new Ground(data.x, data.y, data.w, data.h, data.color));
        }
        for (const data of level.sands) {
            state.sands.push(new Sands(data.x, data.y, data.w, data.h, data.color));
        }
        for (const data of level.ladders) {
            state.ladders.push(new Ladder(data.x, data.y, data.w, data.h, data.color));
        }
        for (const data of level.boxes) {
            const Ctor = data.kind === 'barrel' ? Barrel : Box;
            state.boxes.push(new Ctor(data.x, data.y, data.w, data.h, data.color));
        }
        for (const data of level.buttons) {
            state.buttons.push(new Button(data.x, data.y, data.w, data.h, data.color, data.type));
        }
        for (const data of level.gates) {
            state.gates.push(new Gate(data.x, data.y, data.w, data.h, data.color, data.type));
        }
        for (const data of level.portals) {
            state.portals.push(new Portal(data.x, data.y, data.w, data.h, data.color, data.type));
        }
        for (const data of level.items) {
            state.objects.push(new Item(data.x, data.y, data.color, itemImage(data.kind)));
        }
        for (const data of level.guns) {
            state.guns.push(new Gun(data.x, data.y, data.w, data.h, data.color));
        }

        state.player = new Player(level.player.x, level.player.y, 1, 1, 'rgba(15,75,208,1)');
        state.player.x = state.player.targetX = level.player.x * GRID_SIZE;
        state.player.y = state.player.targetY = level.player.y * GRID_SIZE;
        state.target = new Gold(level.target.x, level.target.y, 'rgba(105,209,227,1)', GAME_OBJ.GOLD);
        return level;
    },

    // Упрощённая отрисовка объекта для редактора — без анимаций и звуков.
    drawObject(context, collection, data, images) {
        const x = data.x * GRID_SIZE;
        const y = data.y * GRID_SIZE;
        const w = (data.w ?? 1) * GRID_SIZE;
        const h = (data.h ?? 1) * GRID_SIZE;
        const image = images?.get(`${collection}:${data.kind ?? data.type ?? ''}`);
        if (image && image.complete && image.naturalWidth > 0) {
            context.drawImage(image, x, y, w, h);
            return;
        }
        context.fillStyle = data.color ?? '#888';
        context.fillRect(x, y, w, h);
    },

    // Статичный предпросмотр уровня без создания игровых объектов.
    drawPreview(context, levelData, images, {cols = 20, rows = 16} = {}) {
        LEVEL_COLLECTION_ORDER.forEach(collection => {
            const list = levelData[collection] ?? [];
            list.forEach(data => this.drawObject(context, collection, data, images));
        });

        if (levelData.target) {
            drawMarker(context, levelData.target.x, levelData.target.y, '#ffd166', 'Ц');
        }
        if (levelData.player) {
            drawMarker(context, levelData.player.x, levelData.player.y, '#4f9dff', 'И');
        }

        context.strokeStyle = 'rgba(105, 209, 227, 0.15)';
        context.lineWidth = 1;
        for (let i = 1; i <= cols; i++) {
            context.beginPath();
            context.moveTo(i * GRID_SIZE, 0);
            context.lineTo(i * GRID_SIZE, rows * GRID_SIZE);
            context.stroke();
        }
        for (let j = 1; j <= rows; j++) {
            context.beginPath();
            context.moveTo(0, j * GRID_SIZE);
            context.lineTo(cols * GRID_SIZE, j * GRID_SIZE);
            context.stroke();
        }
    },
};

const LEVEL_COLLECTION_ORDER = ['sands', 'ladders', 'walls', 'boxes', 'buttons', 'gates', 'portals', 'guns', 'items'];

function drawMarker(context, gridX, gridY, color, letter) {
    const x = gridX * GRID_SIZE;
    const y = gridY * GRID_SIZE;
    context.save();
    context.globalAlpha = 0.7;
    context.fillStyle = color;
    context.fillRect(x + 4, y + 4, GRID_SIZE - 8, GRID_SIZE - 8);
    context.globalAlpha = 1;
    context.fillStyle = '#07203f';
    context.font = '26px "Comic Sans MS", cursive, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(letter, x + GRID_SIZE / 2, y + GRID_SIZE / 2 + 1);
    context.restore();
}

export {OBJECT_TYPES, gameCtx};
export default LevelFactory;
