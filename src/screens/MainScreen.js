import Screen from "./Screen";
import UIButton from "../ui/UIButton";
import {baseWidth, canvas, cat, ctx} from "../constants";
import drawSpaceBackground from "../effects/DrawSpaceBackground";

export default class MainScreen extends Screen {
    buttons = [];

    constructor(router) {
        super();
        this.router = router;
        const width = 320;
        const height = 74;
        const x = (baseWidth - width) / 2;
        this.buttons = [
            new UIButton({
                x, y: 536, width, height, label: 'Старт',
                onClick: () => this.router.openLevelMap(),
            }),
            new UIButton({
                x, y: 620, width, height, label: 'Настройки',
                onClick: () => this.router.openSettings(),
            }),
            new UIButton({
                x, y: 704, width, height, label: 'Редактор Уровней', fontSize: 22,
                onClick: () => this.router.openLevelEditor(),
            }),
        ];
    }

    draw(dt, time) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSpaceBackground(ctx, {starCount: 300, speed: 0.1});

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#69d1e3';
        ctx.font = '76px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('SPACE CAT', baseWidth / 2, 260);

        ctx.fillStyle = '#dbe7ff';
        ctx.font = '26px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText( 'Космический', baseWidth / 2, 330);

        if (cat.complete && cat.naturalWidth > 0) {
            ctx.drawImage(cat, 550, 380, 92, 110);
        }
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
        if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.key === ' ') {
            this.router.openLevelMap();
            return true;
        }
        return false;
    }
}
