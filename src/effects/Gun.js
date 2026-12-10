import MoveBlock from "../entities/MoveBlock";
import {ctx, GRID_SIZE, SOUND, state} from "../constants";

export default class Gun extends MoveBlock {
    direction;
    zIndex;
    imgBang;
    imgBull;
    animationStartedAt;
    coll;

    constructor(x, y, width, height, color) {
        super(x, y, width / 2, height / 2, color);
        this.zIndex = 99
        this.imgBang = new Image();
        this.imgBull = new Image();
        this.imgBang.src = 'resource/obj/bang.png'
        this.imgBull.src = 'resource/obj/bul.png'
        this.moveSpeed = 10
        this.coll = false
        this.direction = state.player.direction === 'ArrowLeft' ? -2 : 2
        this.animationStartedAt = performance.now()
        const player = state.player
        player.isGun = true
        setTimeout(() => {
            player.isGun = false
        }, 300)
    }

    checkState() {
        this.targetX = this.x + this.direction
        if (this.collision(this.x, this.y, [...state.walls, ...state.sands])) {
            this.direction = 0
            state.guns = state.guns.filter(g => g !== this)
            state.audio.get(SOUND.NEW_OBJ).playSound();
            return
        }
        for (const box of [...state.boxes]) {
            if (!this.coll && box.collision(box.x, box.y, [this])) {
                this.x = box.x
                this.direction = 0
                this.animationStartedAt = performance.now()
                state.audio.get(SOUND.BANG).playSound()
                this.coll = true
                setTimeout(() => {
                    state.guns = state.guns.filter(g => g !== this)
                    state.boxes = state.boxes.filter(b => b !== box)
                }, 300)
                break
            }
        }
    }

    draw() {
        if (!this.coll) {
            ctx.drawImage(this.imgBull, this.x, this.y + GRID_SIZE / 4, GRID_SIZE, GRID_SIZE / 2)
        } else {
            const frame = Math.floor((performance.now() - this.animationStartedAt) / 30) % 4;
            let xf = frame * 100;
            const srcWidth = 100;
            const srcHeight = 100;
            //  масштаб по меньшей стороне
            const scale = Math.min(GRID_SIZE / srcWidth, GRID_SIZE / srcHeight);
            const scaledWidth = srcWidth * scale;
            const scaledHeight = srcHeight * scale;

            ctx.drawImage(
                this.imgBang,        // изображение спрайт-листа
                Math.floor(xf), 0, Math.floor(srcWidth), Math.floor(srcHeight + GRID_SIZE),  // исходные координаты (x,y,w,h)
                Math.floor(this.x), Math.floor(this.y),
                Math.floor(scaledWidth * 2), Math.floor(scaledHeight * 2.5),  // конечные координаты (x,y,w,h)
            );
        }
    }

    move() {
        this.isMoving = true
        const dx = this.x - this.targetX;

        if (dx === 0) {
            this.isMoving = false
            if (this.isFalling) {
                state.audio.get(SOUND.FALL).playSound()
            }
            this.isFalling = false
            return
        }
        const moveSpeed = this.moveSpeed * state.deltaScale
        this.steps += state.deltaScale
        const dirX = dx < 1 ? moveSpeed : -moveSpeed
        this.x += dirX

    }
}