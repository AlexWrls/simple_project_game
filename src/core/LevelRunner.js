import Stages from './Stages.js';
import {baseHeight, baseWidth, canvas, ctx, game_debug, GRID_SIZE, SOUND, state} from "../constants";
import drawSpaceBackground from "../effects/DrawSpaceBackground";
import {KEY_ACTIONS, actionForEvent} from "./KeyBindings";

const TICK_MS = 10;

// Механика уровня: игровой цикл, ввод игрока, прохождение и перезапуск.
// Не управляет экранами — о событиях сообщает через колбэки.
export default class LevelRunner {
    stages = new Stages();
    intervalId = null;
    collectorId = null;
    callbacks;
    active = false;
    // Пока идёт пауза, таймеры остановлены, но кадр продолжаем дорисовывать
    renderLoop = false;

    constructor(callbacks = {}) {
        this.callbacks = callbacks;
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
    }

    loadLevel(stage) {
        state.stage = stage;
        this.stages.loadLevel(stage);
    }

    startLoop() {
        this.stopLoop();
        this.active = true;
        this.renderLoop = true;
        state.eventKey = new Set();
        state.lastTime = null;
        state.lastKey = null;
        this.intervalId = setInterval(() => this.main(performance.now()), TICK_MS);
        this.collectorId = setInterval(() => this.garbageCollector(), 1000);
    }

    stopLoop() {
        this.active = false;
        if (this.intervalId !== null) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        if (this.collectorId !== null) {
            clearInterval(this.collectorId);
            this.collectorId = null;
        }
    }

    freeze() {
        this.stopLoop();
        // Превью и пауза рисуют один замороженный кадр
        this.renderLoop = false;
    }

    destroy() {
        this.stopLoop();
        this.renderLoop = false;
        state.eventKey = new Set();
    }

    // Отрисовка статичного кадра (превью и пауза), без шага физики
    render() {
        if (!state.player) return;
        this.drawScene();
    }

    main(timestamp) {
        if (!state.player) return;

        this.drawScene();
        this.drawOverlay();
        // Панель инвентаря живёт поверх кадра уровня
        state.inventory.draw();

        state.lastTime = timestamp;
        if (!state.player.isMoving && !state.player.gravity && state.eventKey.size > 0) {
            const actionKeys = Array.from(state.eventKey);
            const lastAction = actionKeys[actionKeys.length - 1];
            // if ([KEY_ACTIONS.MOVE_UP, KEY_ACTIONS.MOVE_DOWN, KEY_ACTIONS.MOVE_LEFT, KEY_ACTIONS.MOVE_RIGHT].includes(lastKey)) {
            //     this.handlePlayerInput(lastKey);
            // }
            if ([KEY_ACTIONS.MOVE_UP,KEY_ACTIONS.MOVE_DOWN,KEY_ACTIONS.MOVE_LEFT,KEY_ACTIONS.MOVE_RIGHT].includes(lastAction)){
                this.handlePlayerInput(lastAction);
            }
        }

        //------ Основное перемещение -------------
        state.player.gravity = !state.player.collision(state.player.x, state.player.y, [...state.ladders])
            && !state.player.collision(state.player.x, state.player.y + GRID_SIZE, [...state.walls, ...state.sands, ...state.boxes, ...state.ladders])
        if (state.player.gravity) {
            state.player.targetY = state.player.y + GRID_SIZE;
            state.player.isFalling = true;
            state.player.isMoving = true;
        }
        state.player.move()
        for (const box of state.boxes) {
            box.checkState()
            box.gravity = !box.collision(box.x, box.y + GRID_SIZE, [...state.walls, ...state.sands, ...state.boxes, ...state.ladders, state.player])
            if (box.gravity) {
                box.targetY = box.y + GRID_SIZE;
                box.isFalling = true;
                box.isMoving = true;
            }
            box.move()
        }
        //------ /Кнопки - Ворота-------------
        for (const button of state.buttons) {
            button.checkState()
            button.active = state.boxes.some(box => box.collision(box.targetX, box.targetY, [button])) ||
                state.player.collision(state.player.targetX, state.player.targetY, [button])
        }
        for (const gate of state.gates) {
            gate.checkState()
            if (!gate.open && !state.walls.includes(gate)) {
                state.walls.push(gate)
            }
            if (gate.open && state.walls.includes(gate)) {
                state.walls = state.walls.filter(wall => !wall.open)
            }
        }
        //------ /Выстрелы -------------
        for (const gun of [...state.guns]) {
            gun.checkState()
            gun.move()
        }
        //------ /Объекты -------------
        for (const obj of [...state.objects]) {
            if (state.player.collision(state.player.x, state.player.y, [obj])) {
                state.inventory.addObject(obj.imgStandSrc)
                state.objects = state.objects.filter(i => i.id !== obj.id)
            }
        }
        //------ Порталы -------------
        for (const portal of [...state.portals]) {
            const outPortal = portal.getAnotherPortal();
            if (!state.player.isMoving && portal.collision(portal.x, portal.y, [state.player])) {
                state.audio.get(SOUND.PORTAL).playSound()
                const dirX = state.player.direction === KEY_ACTIONS.MOVE_LEFT ? -GRID_SIZE : GRID_SIZE;
                if (!this.handlePlayerMove(outPortal.x, outPortal.y, outPortal.x + dirX)) {
                    state.player.x = portal.x;
                    state.player.targetX = portal.x - dirX;
                    state.player.y = state.player.targetY = portal.y;
                    state.player.isPush = false;
                    state.player.isMoving = true;
                }
            }
            for (const obj of [...state.boxes]) {
                const dirX = obj.x - state.player.targetX > 1 ? GRID_SIZE : -GRID_SIZE;
                if (!obj.isMoving && portal.collision(portal.x, portal.y, [obj])) {
                    state.audio.get(SOUND.PORTAL).playSound()
                    const objX = obj.x
                    const objY = obj.y
                    obj.x = outPortal.x
                    obj.targetX = outPortal.x + dirX
                    obj.y = obj.targetY = outPortal.y;
                    if (obj.collision(obj.targetX, obj.y, [...state.boxes])) {
                        obj.direction = 0
                        obj.x = objX
                        obj.targetX = portal.x - dirX
                        obj.y = obj.targetY = objY
                        if (obj.collision(obj.targetX, obj.y, [state.player])) {
                            state.player.targetX = state.player.targetX - dirX;
                            state.player.isPush = false;
                            state.player.isMoving = true;
                        }
                    }
                }
            }
            for (const obj of [...state.guns]) {
                const dirX = obj.x - state.player.targetX > 1 ? GRID_SIZE : -GRID_SIZE;
                if (portal.collision(portal.x, portal.y, [obj])) {
                    state.audio.get(SOUND.PORTAL).playSound()
                    obj.x = outPortal.x + dirX
                    obj.targetX = outPortal.x + dirX
                    obj.y = obj.targetY = outPortal.y;
                }
            }
        }

        state.lastTime = timestamp;

        // Прохождение
        if (state.player.x === state.target.x && state.player.y === state.target.y) {
            const step = Math.round(state.player.steps / GRID_SIZE);
            state.audio.get(SOUND.STEP).setLoop(false)
            state.audio.get(SOUND.NEW_LEVEL).playSound()
            this.stopLoop();
            this.callbacks.onLevelComplete?.(state.stage, step);
        }
    }

    drawScene() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!game_debug) {
            drawSpaceBackground(ctx, {starCount: 300, speed: 0.1});
        }

        if (game_debug) {
            for (const obj of [...state.guns, ...state.portals, ...state.walls, ...state.sands, ...state.ladders, ...state.boxes, ...state.buttons, state.target, ...state.objects, state.player]) {
                ctx.fillStyle = obj.color;
                ctx.fillRect(obj.x, obj.y, obj.width, obj.height);
                ctx.fillText(`${obj.id}`, obj.x, obj.y);
            }
            for (let i = 0; i < canvas.width; i += GRID_SIZE) {
                for (let j = 0; j < canvas.height; j += GRID_SIZE) {
                    ctx.fillStyle = '#e1e1e0';
                    ctx.font = '12px Calibri';
                    ctx.fillText(`x:${i / GRID_SIZE} y:${j / GRID_SIZE}`, i + 3, j + 25);
                    ctx.strokeRect(i, j, GRID_SIZE, GRID_SIZE);
                }
            }
            return;
        }

        for (const backGate of state.gates) {
            backGate.drawCommon();
        }
        const drawObj = [...state.portals, state.target, ...state.walls, ...state.sands, ...state.boxes, ...state.buttons]
            .sort((a, b) => a.targetX - b.targetX || b.targetY - a.targetY || b.zIndex - a.zIndex)
        for (const obj of [...state.ladders, ...drawObj, ...state.objects, ...state.guns]) {
            obj.draw()
        }
        state.player.draw()
        for (const backGate of state.gates) {
            backGate.draw();
        }
    }

    drawOverlay() {
        if (!state.player || game_debug) return;
        ctx.fillStyle = '#fff';
        ctx.font = '20px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(`Для начала уровня заново жми 'Enter'`, 10, baseHeight - 20);
        ctx.fillText(`Esc — пауза и карта уровней`, 10, baseHeight - 40);
        ctx.font = '24px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(`Шаги: ${Math.round(state.player.steps / GRID_SIZE)}`, baseWidth - GRID_SIZE * 2, baseHeight - GRID_SIZE / 2);
    }

    garbageCollector() {
        if (!state.player) return;
        if (state.player.x > canvas.width || state.player.y > canvas.height) {
            state.audio.get(SOUND.STEP).setLoop(false)
            state.audio.get(SOUND.RELOAD_LEVEL).playSound()
            this.callbacks.onLevelFailed?.(state.stage);
            return;
        }
        ['guns', 'boxes'].forEach(key => {
            state[key] = state[key].filter(obj => obj.x < canvas.width && obj.y < canvas.height);
        });
    }

    handleKeyDown(event) {
        if (!this.active || !state.player) return false;
        if (state.player.isGun || state.player.frees) {
            return false;
        }
        const action = actionForEvent(event);
        state.lastKey = action;
        this.handlePlayerInput(action);
        return true;
    }

    handleKeyUp(event) {
        state.eventKey.delete(actionForEvent(event));
    }

    // Клик по слоту инвентаря использует предмет; true — событие поглощено
    handleClick(x, y) {
        if (!this.active || !state.player) return false;
        return state.inventory?.handleClick(x, y) === true;
    }

    // Возвращает true, если указатель над инвентарём — экран может сменить курсор
    handleMouseMove(x, y) {
        if (!this.active || !state.player) return false;
        return state.inventory?.handleMouseMove(x, y) === true;
    }

    restart() {
        if (!this.active) return;
        this.loadLevel(state.stage);
        this.startLoop();
    }

    handlePlayerInput = (action) => {
        state.eventKey.add(action);
        if (action === KEY_ACTIONS.START) {
            this.restart();
            return;
        }
        if (state.player.isMoving || state.player.gravity) {
            return;
        }

        let targetY = action === KEY_ACTIONS.MOVE_DOWN ? state.player.y + GRID_SIZE : state.player.y - GRID_SIZE;
        let targetX = action === KEY_ACTIONS.MOVE_RIGHT ? state.player.x + GRID_SIZE : state.player.x - GRID_SIZE;

        // Логика движения по лестнице
        state.player.onLadder = state.player.collision(state.player.x, state.player.y, [...state.ladders]) ||
            (action === KEY_ACTIONS.MOVE_DOWN && state.player.collision(state.player.x, state.player.y + GRID_SIZE, [...state.ladders]));

        if (state.player.onLadder && !state.player.isMoving && !state.player.collision(state.player.x, targetY, [...state.walls,...state.sands]) 
            && [KEY_ACTIONS.MOVE_UP, KEY_ACTIONS.MOVE_DOWN].includes(action)) {
            state.player.isPush = false;
            state.player.targetY = targetY;
            state.player.isMoving = true;

            // Логика горизонтального движения
        } else if ([KEY_ACTIONS.MOVE_LEFT, KEY_ACTIONS.MOVE_RIGHT].includes(action)) {
            this.handlePlayerMove(state.player.x, state.player.y, targetX)
        }
    };

    handlePlayerMove(x, y, targetX) {
        state.player.x = x
        state.player.y = y
        let isCollisionBox = false;
        state.audio.get(SOUND.STEP).playSound();

        if (!state.player.isMoving && !state.player.collision(targetX, state.player.y, [...state.walls, ...state.sands])) {
            for (const box of [...state.boxes]) {
                if (!box.isMoving && !box.gravity && state.player.collision(targetX, state.player.y, [box])) {
                    const dirX = state.player.x - targetX > 0 ? -GRID_SIZE : GRID_SIZE;
                    const boxTargetX = box.x + dirX;
                    state.player.isPush = true;
                    isCollisionBox = true;
                    if (!box.isSands && !box.collision(boxTargetX, box.y, [...state.boxes, ...state.walls, ...state.sands])) {
                        box.targetX = boxTargetX;
                        box.direction = dirX;
                        box.isMoving = true;
                        state.player.targetX = targetX;
                        state.player.targetY = y;
                        state.player.isMoving = true;
                        return true
                    }
                }
            }
            if (!isCollisionBox) {
                state.player.isPush = false;
                state.player.targetX = targetX;
                state.player.targetY = y;
                state.player.isMoving = true;
                return true
            }
        }
        return false
    }
}
