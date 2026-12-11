import Screen from "./Screen";
import UIButton from "../ui/UIButton";
import {baseHeight, baseWidth, canvas, ctx} from "../constants";
import {isMusicMuted, toggleMusicMute} from "../core/audio";
import {
    ACTION_LABELS,
    assignBinding,
    bindingLabel,
    isCodeTaken,
    REMAPPABLE_ACTIONS,
    resetBindings,
} from "../core/KeyBindings";

const ROW_HEIGHT = 58;
const LIST_TOP = 250;

export default class SettingsScreen extends Screen {
    buttons = [];
    actionRows = [];
    awaitingAction = null;
    notice = '';
    noticeTimer = null;

    constructor(router) {
        super();
        this.router = router;

        const listWidth = 620;
        const listX = (baseWidth - listWidth) / 2;
        REMAPPABLE_ACTIONS.forEach((action, index) => {
            this.actionRows.push({
                action,
                x: listX,
                y: LIST_TOP + index * ROW_HEIGHT,
                width: listWidth,
                height: ROW_HEIGHT - 16,
            });
        });

        this.muteButton = new UIButton({
            x: (baseWidth - 320) / 2, y: 116, width: 320, height: 52,
            label: this.muteLabel(),
            fontSize: 22,
            onClick: () => {
                // muteSound() переключает состояние, поэтому вызываем только по клику
                toggleMusicMute();
                this.muteButton.label = this.muteLabel();
            },
        });

        this.buttons = [
            this.muteButton,
            new UIButton({
                x: (baseWidth - 320) / 2, y: baseHeight - 168, width: 320, height: 52,
                label: 'Сбросить клавиши', fontSize: 22,
                onClick: () => {
                    resetBindings();
                    this.showNotice('Клавиши по умолчанию восстановлены');
                },
            }),
            new UIButton({
                x: (baseWidth - 320) / 2, y: baseHeight - 168 + 68, width: 320, height: 52,
                label: 'Назад', fontSize: 22,
                onClick: () => this.router.openWelcome(),
            }),
        ];
    }

    enter() {
        this.awaitingAction = null;
        this.notice = '';
        this.muteButton.label = this.muteLabel();
        canvas.style.cursor = 'default';
    }

    exit() {
        if (this.noticeTimer !== null) {
            clearTimeout(this.noticeTimer);
            this.noticeTimer = null;
        }
        this.awaitingAction = null;
    }

    muteLabel() {
        return isMusicMuted() ? 'Музыка: выкл' : 'Музыка: вкл';
    }

    showNotice(text) {
        this.notice = text;
        if (this.noticeTimer !== null) clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(() => {
            this.notice = '';
            this.noticeTimer = null;
        }, 2200);
    }

    draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#0c0c1f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#69d1e3';
        ctx.font = '46px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('НАСТРОЙКИ', baseWidth / 2, 60);
        ctx.restore();

        this.muteButton.draw(ctx);

        // Заголовок списка клавиш с линией-разделителем от блока звука
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(200, 214, 245, 0.85)';
        ctx.font = '24px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Управление', (baseWidth - 620) / 2, LIST_TOP - 44);

        ctx.beginPath();
        ctx.moveTo((baseWidth - 620) / 2, LIST_TOP - 22);
        ctx.lineTo((baseWidth + 620) / 2, LIST_TOP - 22);
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(105, 209, 227, 0.25)';
        ctx.stroke();
        ctx.restore();

        this.actionRows.forEach(row => this.drawRow(row));

        if (this.notice) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#8ef0a6';
            ctx.font = '22px "Comic Sans MS", cursive, sans-serif';
            ctx.fillText(this.notice, baseWidth / 2, baseHeight - 220);
            ctx.restore();
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(200, 214, 245, 0.6)';
        ctx.font = '18px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Клавиши 1–4 для предметов не переназначаются', baseWidth / 2, baseHeight - 245);
        ctx.restore();

        this.buttons.forEach(button => button.draw(ctx));
    }

    drawRow(row) {
        const hovered = row === this.hoveredRow;
        const awaiting = this.awaitingAction === row.action;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(row.x + 12, row.y);
        ctx.arcTo(row.x + row.width, row.y, row.x + row.width, row.y + row.height, 12);
        ctx.arcTo(row.x + row.width, row.y + row.height, row.x, row.y + row.height, 12);
        ctx.arcTo(row.x, row.y + row.height, row.x, row.y, 12);
        ctx.arcTo(row.x, row.y, row.x + row.width, row.y, 12);
        ctx.closePath();
        ctx.fillStyle = awaiting
            ? 'rgba(105, 209, 227, 0.28)'
            : (hovered ? 'rgba(45, 70, 120, 0.85)' : 'rgba(20, 26, 48, 0.85)');
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = awaiting ? 'rgba(160, 240, 255, 0.95)' : 'rgba(105, 209, 227, 0.35)';
        ctx.stroke();

        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#dbe7ff';
        ctx.font = '22px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(ACTION_LABELS[row.action], row.x + 24, row.y + row.height / 2);

        ctx.textAlign = 'right';
        ctx.fillStyle = awaiting ? '#aef4ff' : '#69d1e3';
        ctx.font = '22px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(awaiting ? 'нажми клавишу…' : bindingLabel(row.action), row.x + row.width - 24, row.y + row.height / 2);
        ctx.restore();
    }

    rowAt(x, y) {
        return this.actionRows.find(row => x >= row.x && x <= row.x + row.width && y >= row.y && y <= row.y + row.height) ?? null;
    }

    handleMouseMove(x, y) {
        this.hoveredRow = this.rowAt(x, y);
        this.buttons.forEach(button => button.handleMove(x, y));
        const clickable = this.hoveredRow !== null || this.buttons.some(button => button.hovered);
        canvas.style.cursor = clickable ? 'pointer' : 'default';
    }

    handleClick(x, y) {
        for (const button of this.buttons) {
            if (button.handleClick(x, y)) return true;
        }
        const row = this.rowAt(x, y);
        if (row) {
            this.awaitingAction = row.action;
            return true;
        }
        return false;
    }

    handleKeyDown(event) {
        if (this.awaitingAction !== null) {
            const code = event.code;

            if (code === 'Escape') {
                this.awaitingAction = null;
                return true;
            }

            if (isCodeTaken(code, this.awaitingAction)) {
                this.showNotice('Эта клавиша уже занята другим действием');
                this.awaitingAction = null;
                return true;
            }

            assignBinding(this.awaitingAction, event);
            this.awaitingAction = null;
            return true;
        }

        if (event.key === 'Escape') {
            this.router.openWelcome();
            return true;
        }
        if (event.code === 'KeyM') {
            toggleMusicMute();
            this.muteButton.label = this.muteLabel();
            return true;
        }
        return false;
    }
}
