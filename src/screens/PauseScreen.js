import Screen from "./Screen";
import UIButton from "../ui/UIButton";
import {baseHeight, baseWidth, canvas, ctx} from "../constants";
import {actionForEvent, KEY_ACTIONS} from "../core/KeyBindings";

export default class PauseScreen extends Screen {
    buttons = [];

    constructor(router) {
        super();
        this.router = router;
        const width = 360;
        const height = 66;
        const x = (baseWidth - width) / 2;
        this.buttons = [
            new UIButton({
                x, y: 380, width, height, label: 'Продолжить', fontSize: 26,
                onClick: () => this.router.resumeGame(),
            }),
            new UIButton({
                x, y: 464, width, height, label: 'Карта уровней', fontSize: 26,
                onClick: () => this.router.openLevelMap(),
            }),
            new UIButton({
                x, y: 548, width, height, label: 'Главное меню', fontSize: 26,
                onClick: () => this.router.openWelcome(),
            }),
            new UIButton({
                x, y: 632, width, height, label: 'Конструктор уровней', fontSize: 24,
                onClick: () => this.router.openLevelEditor(),
            }),
        ];
    }

    enter() {
        canvas.style.cursor = 'default';
    }

    draw() {
        // Оставляем замороженный кадр игры и затемняем его
        ctx.save();
        ctx.fillStyle = 'rgba(6, 10, 24, 0.78)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#69d1e3';
        ctx.font = '52px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('ПАУЗА', baseWidth / 2, 250);

        ctx.fillStyle = 'rgba(200, 214, 245, 0.75)';
        ctx.font = '20px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Esc — вернуться в игру', baseWidth / 2, baseHeight - 80);
        ctx.restore();

        this.buttons.forEach(button => button.draw(ctx));
    }

    handleMouseMove(x, y) {
        this.buttons.forEach(button => button.handleMove(x, y));
        canvas.style.cursor = this.buttons.some(button => button.hovered) ? 'pointer' : 'default';
    }

    handleClick(x, y) {
        for (const button of this.buttons) {
            if (button.handleClick(x, y)) return true;
        }
        return false;
    }

    handleKeyDown(event) {
        const action = actionForEvent(event);
        if (action === KEY_ACTIONS.PAUSE || event.key === 'Escape' || action === KEY_ACTIONS.START) {
            this.router.resumeGame();
            return true;
        }
        if (action === KEY_ACTIONS.BACK) {
            this.router.openLevelMap();
            return true;
        }
        return false;
    }
}
