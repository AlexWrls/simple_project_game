import {SOUND, state} from "../constants";

const COLORS = {
    base: 'rgba(20, 26, 48, 0.85)',
    hover: 'rgba(45, 70, 120, 0.95)',
    border: 'rgba(105, 209, 227, 0.55)',
    borderHover: 'rgba(160, 240, 255, 1)',
    text: '#dbe7ff',
};

export function playClickSound() {
    state.audio?.get(SOUND.BTN)?.playSound();
}

export default class UIButton {
    constructor({x, y, width, height, label, onClick, fontSize = 28}) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.label = label;
        this.onClick = onClick;
        this.fontSize = fontSize;
        this.hovered = false;
        this.selected = false;
        this.enabled = true;
    }

    contains(px, py) {
        return px >= this.x && px <= this.x + this.width
            && py >= this.y && py <= this.y + this.height;
    }

    handleMove(px, py) {
        this.hovered = this.enabled && this.contains(px, py);
        return this.hovered;
    }

    handleClick(px, py) {
        if (!this.enabled || !this.contains(px, py)) return false;
        playClickSound();
        this.onClick?.();
        return true;
    }

    draw(ctx) {
        const {x, y, width, height} = this;
        const radius = Math.min(18, height / 2);
        const active = this.hovered || this.selected;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
        ctx.fillStyle = active ? COLORS.hover : COLORS.base;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = active ? COLORS.borderHover : COLORS.border;
        ctx.stroke();

        ctx.globalAlpha = this.enabled ? 1 : 0.45;
        ctx.fillStyle = active ? '#ffffff' : COLORS.text;
        ctx.font = `${this.fontSize}px "Comic Sans MS", cursive, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.label, x + width / 2, y + height / 2 + 1);
        ctx.restore();
    }
}
