import MoveBlock from "../entities/MoveBlock";
import {ctx, GRID_SIZE, SOUND, state} from "../constants";

export default class Barrel extends MoveBlock {
    isSands;
    imgStand;
    imgMove;
    zIndex;

    constructor(x, y, width, height, color) {
        super(x, y, width, height, color);
        this.zIndex = 2
        this.isSands = false
        this.imgStand = new Image()
        this.imgMove = new Image()
        this.imgStand.src = 'resource/obj/barrel.png'
        this.imgMove.src = 'resource/obj/barrel_move.png'
    }

    checkState() {
        if (this.collision(this.x, this.y + 1, [...state.sands])) {
            this.isSands = true;
            this.direction = 0
            this.isMoving = false;
        } else if (this.direction !== 0 && !this.isMoving && !this.collision(this.x + this.direction, this.y, [...state.walls, ...state.boxes, state.player])) {
            this.isSands = false;
            this.targetX = this.x + this.direction
        } else if (!this.isMoving && this.direction !== 0) {
            this.isSands = false;
            state.audio.get(SOUND.FALL).playSound()
            this.targetX = this.x
            this.direction = 0
        } else {
            this.isSands = false;
        }
    }

    draw() {
        if (!this.isMoving) {
            ctx.drawImage(this.imgStand, this.x, this.y, GRID_SIZE + 35, GRID_SIZE + 35)
        } else {
            const frame = Math.floor(performance.now() / 120) % 4;
            let xf = frame * 100;
            const srcWidth = 100;
            const srcHeight = 100;
            //  масштаб по меньшей стороне
            const scale = Math.min(GRID_SIZE / srcWidth, GRID_SIZE / srcHeight);
            const scaledWidth = srcWidth * scale;
            const scaledHeight = srcHeight * scale;

            ctx.drawImage(
                this.imgMove,        // изображение спрайт-листа
                Math.floor(xf), 0, Math.floor(srcWidth), Math.floor(srcHeight),  // исходные координаты (x,y,w,h)
                Math.floor(this.x), Math.floor(this.y),
                Math.floor(scaledWidth + 35), Math.floor(scaledHeight + 35),  // конечные координаты (x,y,w,h)
            );
        }
    }
}