import {GRID_SIZE, SOUND, state} from "../constants";
import Block from "./Block";

export default class MoveBlock extends Block {

    isMoving;
    targetX;
    targetY;
    steps;
    moveSpeed;
    isFalling;
    direction;
    onLadder;


    constructor(x, y, width, height, color) {
        super(x, y, width, height, color);
        this.isMoving = false;
        this.targetX = x * GRID_SIZE;
        this.targetY = y * GRID_SIZE;
        this.steps = 0;
        this.moveSpeed = 2;
        this.isFalling = false;
        this.direction = 0;
        this.onLadder = false;
    }

    collision(x, y, objs) {
        for (const obj of objs) {
            if (this.id === obj.id) {
                continue
            }
            if (x < obj.targetX + obj.width &&
                this.width + x > obj.targetX &&
                y < obj.targetY + obj.height &&
                this.height + y > obj.targetY) {
                return true
            }
        }
        return false
    }

    move() {
        this.isMoving = true
        const dx = this.x - this.targetX;
        const dy = this.y - this.targetY;

        if (dy === 0 && dx === 0) {
            this.isMoving = false
            if (this.isFalling) {
                state.audio.get(SOUND.FALL).playSound()
                if (this.x === state.player.x && this.y + GRID_SIZE === state.player.y) {
                    state.audio.get(SOUND.BLOW_TO_HEAD).playSound()
                    state.player.frees = true
                    state.player.freesUntil = performance.now() + 500
                    state.eventKey.clear()
                }
            }
            this.isFalling = false
            return
        }
        const moveSpeed = this.moveSpeed * state.deltaScale
        this.steps += moveSpeed

        if (dx !== 0) {
            const dirX = dx < 0 ? moveSpeed : -moveSpeed;
            if (Math.abs(dx) <= moveSpeed) {
                this.x = this.targetX;
            } else {
                this.x += dirX;
            }
        }

        if (dy !== 0) {
            const dirY = dy < 0 ? moveSpeed : -moveSpeed;
            if (Math.abs(dy) <= moveSpeed) {
                this.y = this.targetY;
            } else {
                this.y += dirY;
            }
        }
    }

}