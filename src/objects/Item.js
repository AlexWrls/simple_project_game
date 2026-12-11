import Gold from "./Gold";
import {ctx, GRID_SIZE} from "../constants";

export default class Item extends Gold {
    // Параметры эффекта парения
    floatPhase;
    floatPeriod;
    floatAmplitude;

    constructor(x, y, color, imgStandSrc) {
        super(x, y, color, imgStandSrc);
        this.floatPhase = Math.random() * Math.PI * 2;
        this.floatPeriod = 1600 + Math.random() * 600;
        this.floatAmplitude = 4;
    }

    // Смещение по вертикали, общее для спрайта и тени
    getFloatOffset() {
        return Math.sin(performance.now() / this.floatPeriod * Math.PI * 2 + this.floatPhase) * this.floatAmplitude;
    }

    draw() {
        let frame = this.tick % 10;
        let xf = frame * 100;
        const srcWidth = 100;
        const srcHeight = 100;
        //  масштаб по меньшей стороне
        const size = GRID_SIZE * 0.8
        const scale = Math.min(size / srcWidth, size / srcHeight);
        const scaledWidth = srcWidth * scale;
        const scaledHeight = srcHeight * scale;

        // Парение и лёгкое покачивание масштаба
        const floatOffset = this.getFloatOffset();
        const breathe = 1 + Math.sin(performance.now() / this.floatPeriod * Math.PI * 2 + this.floatPhase) * 0.03;
        const drawWidth = Math.floor(scaledWidth * breathe);
        const drawHeight = Math.floor(scaledHeight * breathe);
        const drawX = Math.floor(this.x + (scaledWidth - drawWidth) / 2);
        const drawY = Math.floor(this.y + (scaledHeight - drawHeight) / 2 + floatOffset);

        ctx.drawImage(
            this.imgStand,        // изображение спрайт-листа
            Math.floor(xf), 0, Math.floor(srcWidth), Math.floor(srcHeight),  // исходные координаты (x,y,w,h)
            drawX, drawY,
            drawWidth, drawHeight,  // конечные координаты (x,y,w,h)
        );
    }
}
