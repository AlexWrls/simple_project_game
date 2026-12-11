import {ctx, GAME_OBJ, GRID_SIZE, SOUND, state} from "../constants";
import Ladder from "../objects/Ladder";
import Barrel from "../objects/Barrel";
import Box from "../objects/Box";
import Gun from "../effects/Gun";
import {playClickSound} from "./UIButton";

// Панель — одна строка у левого верхнего края; слоты прижимаются к левому углу,
// а при нехватке места ужимаются, чтобы строка не переносилась.
const PANEL_PADDING = 9;
const MAX_ICON_SIZE = 40;
const MIN_ICON_SIZE = 18;
const CARD_WIDTH = 58;
const CARD_HEIGHT = 72;
const SLOT_GAP = 6;
const PANEL_MARGIN = GRID_SIZE / 3;

const COLORS = {
    panel: 'rgba(8, 12, 28, 0.9)',
    border: 'rgba(105, 209, 227, 0.45)',
    card: 'rgba(20, 26, 48, 0.85)',
    cardHover: 'rgba(45, 70, 120, 0.95)',
    borderHover: 'rgba(160, 240, 255, 1)',
    text: '#dbe7ff',
    textMuted: 'rgba(219, 231, 255, 0.5)',
    count: '#8ef0a6',
};

// У каждого типа предмета свой способ создания в мире и звук использования
const ITEM_ACTIONS = new Map([
    [GAME_OBJ.BOX, {
        create: (x, y) => state.boxes.push(new Box(x / GRID_SIZE, y / GRID_SIZE, 1, 1, 'rgba(183,113,28,1)')),
        sound: SOUND.NEW_OBJ
    }],
    [GAME_OBJ.BARREL, {
        create: (x, y) => state.boxes.push(new Barrel(x / GRID_SIZE, y / GRID_SIZE, 1, 1, 'rgba(183,113,28,1)')),
        sound: SOUND.NEW_OBJ
    }],
    [GAME_OBJ.LADDER, {
        create: (x, y) => state.ladders.push(new Ladder(x / GRID_SIZE, y / GRID_SIZE, 1, 1, 'rgba(183,113,28,1)')),
        sound: SOUND.NEW_OBJ
    }],
    [GAME_OBJ.GUN, {
        create: (x, y) => state.guns.push(new Gun(x / GRID_SIZE, y / GRID_SIZE, 1, 1, 'rgb(72,183,28)')),
        sound: SOUND.SHOT
    }],
]);

export default class Inventory {
    bucket;
    images;
    timeDisable;
    hoveredObj;
    slots;
    activeSlots;
    panel;
    cardWidth;

    constructor(boxCount, barrelCount, ladderCount, gunCount) {
        this.timeDisable = 0
        this.hoveredObj = null
        this.activeSlots = []
        this.panel = {x: 0, y: 0, width: 0, height: 0}
        this.cardWidth = CARD_WIDTH
        this.bucket = new Map()
        this.bucket.set(GAME_OBJ.BOX, boxCount)
        this.bucket.set(GAME_OBJ.BARREL, barrelCount)
        this.bucket.set(GAME_OBJ.LADDER, ladderCount)
        this.bucket.set(GAME_OBJ.GUN, gunCount)
        // Спрайты предметов — полосы из 4 кадров по 100px, для иконки берётся первый кадр
        this.images = new Map();
        for (const [obj] of ITEM_ACTIONS) {
            const img = new Image();
            img.src = obj;
            this.images.set(obj, img);
        }
        // Панель обновляется первой в кадре, до отрисовки сцены
        state.inventoryOverlay = this
    }

    // Использование предмета: ставит его в клетку игрока и тратит единицу из запаса
    useObject(obj) {
        if (!state.player || state.player.isMoving || this.timeDisable !== 0) {
            return false
        }
        const action = ITEM_ACTIONS.get(obj)
        const count = this.bucket.get(obj)
        if (!action || !count) {
            return false
        }
        this.timeDisable = 1000
        action.create(state.player.x, state.player.y)
        state.audio.get(action.sound).playSound()
        this.bucket.set(obj, count - 1)
        setTimeout(() => {
            this.timeDisable = 0
        }, this.timeDisable)
        return true
    }

    // Добавление объектов в инвентарь
    addObject(obj) {
        if (!ITEM_ACTIONS.has(obj)) {
            return
        }
        this.bucket.set(obj, this.bucket.get(obj) + 1)
        state.audio.get(SOUND.NEW_OBJ).playSound();
    }

    // Одна строка у левого верхнего угла; при нехватке ширины слоты ужимаются
    layout(topLimit, viewWidth, viewHeight) {
        const count = Math.max(this.activeSlots.length, 1)
        const available = Math.max(viewWidth - PANEL_MARGIN - PANEL_PADDING * 2, 0)
        const cardLimit = Math.floor((available - (count - 1) * SLOT_GAP) / count)
        this.cardWidth = Math.max(Math.min(CARD_WIDTH, cardLimit), MIN_ICON_SIZE + 16)
        this.panel.width = count * this.cardWidth + (count - 1) * SLOT_GAP + PANEL_PADDING * 2
        this.panel.height = CARD_HEIGHT + PANEL_PADDING * 2
        this.panel.x = PANEL_MARGIN
        // Панель у верхнего края, но не ниже игрока, чтобы не закрывать его
        const maxY = Math.max(Math.min(topLimit ?? viewHeight, viewHeight) - this.panel.height, 0)
        this.panel.y = Math.min(PANEL_MARGIN, maxY)
    }

    // Позиция слота с предметом внутри панели (все слоты в одной строке)
    slotRect(index) {
        return {
            x: this.panel.x + PANEL_PADDING + index * (this.cardWidth + SLOT_GAP),
            y: this.panel.y + PANEL_PADDING,
            width: this.cardWidth,
            height: CARD_HEIGHT,
            obj: this.activeSlots[index],
        }
    }

    cardAt(px, py) {
        for (let i = 0; i < this.activeSlots.length; i++) {
            const slot = this.slotRect(i)
            if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
                return slot
            }
        }
        return null
    }

    handleMouseMove(px, py) {
        const slot = this.cardAt(px, py)
        this.hoveredObj = slot ? slot.obj : null
        return !!slot
    }

    handleClick(px, py) {
        const slot = this.cardAt(px, py)
        if (!slot || !this.bucket.get(slot.obj)) {
            return false
        }
        playClickSound()
        this.useObject(slot.obj)
        return true
    }

    draw() {
        // Список предметов зависит от запаса, а размер панели — от их числа
        this.activeSlots = [...ITEM_ACTIONS.keys()].filter(obj => this.bucket.get(obj) > 0)
        const topLimit = state.player.gravity ? state.player.y + GRID_SIZE : state.player.y
        this.layout(topLimit, ctx.canvas.width, ctx.canvas.height)

        ctx.save()
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (this.activeSlots.length === 0) {
            // Ширина панели в одну карточку, чтобы надпись помещалась внутри рамки
            this.panel.width = CARD_WIDTH + PANEL_PADDING * 2
            this.drawPanel()
            this.drawText('Инвентарь пуст', this.panel.x + this.panel.width / 2, this.panel.y + this.panel.height / 2, 13, COLORS.textMuted)
            ctx.restore()
            return
        }

        this.drawPanel()

        this.activeSlots.forEach((obj, index) => {
            const slot = this.slotRect(index)
            const hovered = this.hoveredObj === obj

            ctx.fillStyle = hovered ? COLORS.cardHover : COLORS.card
            ctx.fillRect(slot.x, slot.y, slot.width, slot.height)
            ctx.lineWidth = 2
            ctx.strokeStyle = hovered ? COLORS.borderHover : COLORS.border
            ctx.strokeRect(slot.x + 1, slot.y + 1, slot.width - 2, slot.height - 2)

            const size = Math.max(Math.min(MAX_ICON_SIZE, slot.width - 10), MIN_ICON_SIZE)
            const iconX = slot.x + (slot.width - size) / 2
            const iconY = slot.y + 6
            const img = this.images.get(obj)
            if (img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, 0, 0, 100, 100, iconX, iconY, size, size)
            } else {
                ctx.fillStyle = COLORS.textMuted
                ctx.fillRect(iconX, iconY, size, size)
            }

            // Количество элементов — под иконкой
            this.drawText(`${this.bucket.get(obj)}`, slot.x + slot.width / 2, slot.y + slot.height - 14, 16, COLORS.count, slot.width - 12)
        })
        ctx.restore()
    }

    drawPanel() {
        ctx.fillStyle = COLORS.panel
        ctx.fillRect(this.panel.x, this.panel.y, this.panel.width, this.panel.height)
        ctx.lineWidth = 2
        ctx.strokeStyle = COLORS.border
        ctx.strokeRect(this.panel.x + 1, this.panel.y + 1, this.panel.width - 2, this.panel.height - 2)
    }

    // Текст уменьшается, если не влезает в заданную ширину — подписи остаются внутри слотов
    drawText(text, x, y, fontSize, color, maxWidth = this.cardWidth - 6) {
        ctx.fillStyle = color
        let size = fontSize
        ctx.font = `${size}px "Comic Sans MS", cursive, sans-serif`
        let width = ctx.measureText(text).width
        if (width > maxWidth) {
            size = Math.max(Math.floor(fontSize * maxWidth / width), 6)
            ctx.font = `${size}px "Comic Sans MS", cursive, sans-serif`
        }
        ctx.fillText(text, x, y)
    }
}
