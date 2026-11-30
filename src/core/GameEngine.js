import Stages from './Stages.js';
import {baseHeight, baseWidth, canvas, cat, ctx, game_debug, GRID_SIZE, SOUND, state} from "../constants";
import SoundEffect from "./SoundEffect";
import drawSpeechBubble from "../effects/DrawSpeechBubble";
import drawSpaceBackground from "../effects/DrawSpaceBackground";
import {CONTROL_ACTIONS, createDefaultControls, formatControlCode, loadControls} from "./Controls";

export default class GameEngine {

    stages
    isRunning = false
    isPaused = false
    isAboutOpen = false
    controls

    constructor() {
        state.audio = this.initSound()
        this.stages = new Stages();
        this.controls = loadControls();
        state.controls = this.controls;
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);
        this.preview(undefined, undefined);
    }

    initSound() {
        let map = new Map()

        map.set(SOUND.BACKGROUND, new SoundEffect('back_sound.mp3', 1, 0.3, 1));
        map.set(SOUND.STEP, new SoundEffect('step.mp3', 1.5, 0.4, 1));
        map.set(SOUND.BTN, new SoundEffect('btn.mp3', 1, 1, 5));
        map.set(SOUND.OPEN, new SoundEffect('open.mp3', 3, 0.8, 5));
        map.set(SOUND.CLOSE, new SoundEffect('close.mp3', 3, 0.8, 5));
        map.set(SOUND.FALL, new SoundEffect('fall.mp3', 1.5, 0.6, 5));
        map.set(SOUND.NEW_OBJ, new SoundEffect('new_obj.mp3', 1.5, 0.6, 5));
        map.set(SOUND.PORTAL, new SoundEffect('portal.mp3', 1.5, 0.8, 5));
        map.set(SOUND.NEW_LEVEL, new SoundEffect('new_level.mp3', 1, 0.4, 5));
        map.set(SOUND.RELOAD_LEVEL, new SoundEffect('reload_level.mp3', 1, 1, 1));
        map.set(SOUND.BANG, new SoundEffect('bang.mp3', 1, 0.8, 5));
        map.set(SOUND.SHOT, new SoundEffect('fire.mp3', 1, 0.6, 5));
        map.set(SOUND.BLOW_TO_HEAD, new SoundEffect('blow_to_head.mp3', 1, 0.6, 5));

        return map
    }

    preview(step, reloadText) {
        state.audio.get(SOUND.BACKGROUND).pauseSound()
        state.audio.get(SOUND.STEP).pauseSound()
        clearInterval(state.time)
        clearInterval(state.garbageCollector)
        state.time = null
        state.garbageCollector = null
        this.isRunning = false
        this.isPaused = false
        this.isAboutOpen = false
        if (this.onStop) this.onStop()
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.stages.loadLevel(state.stage)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (step !== undefined || reloadText !== undefined) {
            ctx.fillStyle = '#fff';
            ctx.font = '32px "Press Start 2P", monospace';
            if (step !== undefined) {
                ctx.fillText(`Уровень ${state.stage - 1} пройден за ${step} шагов`, 60, 110);
            }
            drawSpeechBubble(
                ctx,
                100,
                180,
                850,
                120,
                210,
                350,
                reloadText !== undefined ? this.stages.getReloadLevelText() : state.stageDescription
            );
            ctx.drawImage(cat, 350, 325, 92, 110);
        }
    }

    initial() {
        this.preview()
        this.start()
    }

    start() {
        this.isRunning = true
        this.isPaused = false
        state.audio.get(SOUND.BACKGROUND).setLoop(true)
        state.audio.get(SOUND.BACKGROUND).playSound()
        state.audio.get(SOUND.STEP).setLoop(true)
        state.time = setInterval(() => {
            this.main()
        }, 10)
        state.garbageCollector = setInterval(() => {
            this.garbageCollector()
        }, 1000)
        if (this.onStart) this.onStart()
    }

    pause() {
        if (!this.isRunning) return

        clearInterval(state.time)
        clearInterval(state.garbageCollector)
        state.time = null
        state.garbageCollector = null
        state.eventKey.clear()
        state.audio.get(SOUND.BACKGROUND).pauseSound()
        state.audio.get(SOUND.STEP).pauseSound()
        this.isRunning = false
        this.isPaused = true
        if (this.onPause) this.onPause()
    }

    resume() {
        if (!this.isPaused) return
        this.start()
    }

    setMusicVolume(value) {
        state.audio.get(SOUND.BACKGROUND).setVolumeLevel(value)
    }

    setEffectsVolume(value) {
        for (const [name, sound] of state.audio) {
            if (name !== SOUND.BACKGROUND) sound.setVolumeLevel(value)
        }
    }

    setControl(actionId, code) {
        const action = CONTROL_ACTIONS.find(({id}) => id === actionId);
        if (!action) throw new Error(`Unknown control action: ${actionId}`);

        const conflict = CONTROL_ACTIONS.find(({id}) => id !== actionId && this.controls[id] === code);
        if (conflict) this.controls[conflict.id] = this.controls[actionId];
        this.controls[actionId] = code;
    }

    resetControls() {
        this.controls = createDefaultControls();
        state.controls = this.controls;
    }

    getInputForCode(code) {
        const action = CONTROL_ACTIONS.find(({id}) => this.controls[id] === code);
        return action ? action.input : null;
    }


    main(timestamp) {
        // Очистка canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!game_debug) {
            drawSpaceBackground(ctx, {
                starCount: 300,
                speed: 0.1,
                stage: state.stage,
            });
        }
        // Расчет FPS
        if (state.lastTime) {
            state.fps = Math.round(1000 / (timestamp - state.lastTime));
        }

        // зажатые клавиши
        if (!state.player.isMoving && !state.player.gravity && state.eventKey.size > 0) {
            const keys = Array.from(state.eventKey);
            const lastKey = keys[keys.length - 1];

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(lastKey)) {
                this.handlePlayerInput(lastKey);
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
        //------ Порталы/ -------------
        for (const portal of [...state.portals]) {
            const outPortal = portal.getAnotherPortal();
            if (!state.player.isMoving && portal.collision(portal.x, portal.y, [state.player])) {
                state.audio.get(SOUND.PORTAL).playSound()
                const dirX = state.player.direction === 'ArrowLeft' ? -GRID_SIZE : GRID_SIZE;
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

        if (game_debug) {
            for (const obj of [...state.guns, ...state.portals, ...state.walls, ...state.sands, ...state.ladders, ...state.boxes, ...state.buttons, state.target, ...state.objects, state.player]) {
                ctx.fillStyle = obj.color;
                ctx.fillRect(obj.x, obj.y, obj.width, obj.height);
                ctx.fillText(`${obj.id}`, obj.x, obj.y);
            }
            //сетка
            for (let i = 0; i < canvas.width; i += GRID_SIZE) {
                for (let j = 0; j < canvas.height; j += GRID_SIZE) {
                    ctx.fillStyle = '#e1e1e0';
                    ctx.font = '10px "Press Start 2P", monospace';
                    ctx.fillText(`x:${i / GRID_SIZE} y:${j / GRID_SIZE}`, i + 3, j + 25);
                    ctx.strokeRect(i, j, GRID_SIZE, GRID_SIZE);
                }
            }
        } else {
            for(const backGage of  state.gates){
                backGage.drawCommon();
            }
            const drawObj = [...state.portals, state.target, ...state.walls, ...state.sands, ...state.boxes, ...state.buttons]
                .sort((a, b) => a.targetX - b.targetX || b.targetY - a.targetY || b.zIndex - a.zIndex)
            // drawObj.forEach(i=>console.log(i.x))
            for (const obj of [...state.ladders, ...drawObj, ...state.objects, ...state.guns]) {
                obj.draw()
            }
            state.player.draw()
            for(const backGage of  state.gates){
                backGage.draw();
            }
        }

        // Отрисовка информации
        ctx.fillStyle = '#fff';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.fillText(
            `${formatControlCode(this.controls.pause)}: МЕНЮ  ${formatControlCode(this.controls.muteMusic)}: МУЗЫКА`,
            10,
            baseHeight - 20
        );
        ctx.font = '18px "Press Start 2P", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`Шаги: ${Math.round(state.player.steps / GRID_SIZE)}`, baseWidth - 20, baseHeight - GRID_SIZE / 2);
        ctx.textAlign = 'left';
        state.inventory.draw()
        state.lastTime = timestamp;
        //Проверка прохождения
        if (state.player.x === state.target.x && state.player.y === state.target.y) {
            state.audio.get(SOUND.STEP).setLoop(false)
            state.audio.get(SOUND.NEW_LEVEL).playSound()
            const completedStage = state.stage
            const completedSteps = Math.round(state.player.steps / GRID_SIZE)
            state.stage = Math.min(state.stage + 1, this.stages.stages.size)
            this.preview(completedSteps)
            if (this.onLevelComplete) this.onLevelComplete(completedStage, completedSteps)
        }
    }


    garbageCollector(){
        //Проверка ухода за границу
        if (state.player.x > canvas.width || state.player.y > canvas.height) {
            state.audio.get(SOUND.STEP).setLoop(false)
            state.audio.get(SOUND.RELOAD_LEVEL).playSound()
            this.preview(undefined, true)
        }
        // очистка объектов
        ['guns', 'boxes'].forEach(key => {
            console.log(key+ ' = ' +state[key].length)
            state[key] = state[key].filter(obj => obj.x < canvas.width && obj.y < canvas.height);
        });
    }

    handleKeyDown(event) {
        const key = this.getInputForCode(event.code);
        if (!key) return;
        if (key === 'Escape') {
            event.preventDefault()
            if (this.onEscape) this.onEscape()
            return
        }
        if (event.target instanceof HTMLElement && event.target.closest('button, input, select, textarea')) {
            return
        }
        if (this.isPaused) return
        if (this.isAboutOpen) return
        if (!this.isRunning) {
            if (!['Enter', ' ', 'z', 'x', 'm'].includes(key)) return
            event.preventDefault()
            this.handlePlayerInput(key)
            return
        }
        if (state.player.isGun || state.player.frees) {
            return;
        }
        event.preventDefault();
        state.eventKey.add(key);
        state.lastKey = key
        this.handlePlayerInput(key);
    }

    handleKeyUp(event) {
        if (this.isPaused || (event.target instanceof HTMLElement && event.target.closest('button, input, select, textarea'))) {
            return
        }
        event.preventDefault();
        const key = this.getInputForCode(event.code);
        if (key) state.eventKey.delete(key);
        if (state.eventKey.size === 0) {
            state.keys = 'stop';
        }
    }

    handlePlayerInput = (key) => {
        const normalizedKey = key.toLowerCase();
        if (normalizedKey === 'enter' || key === ' ') {
            this.initial();
            return;
        }
        if (normalizedKey === 'z' || normalizedKey === 'я') {
            if (!this.isRunning) {
                if (state.stage > 1) state.stage--;
                this.preview();
            }
            return;
        }
        if (normalizedKey === 'x' || normalizedKey === 'ч') {
            if (!this.isRunning) {
                if (state.stage < this.stages.stages.size) state.stage++;
                this.preview();
            }
            return;
        }
        if (normalizedKey === 'm' || normalizedKey === 'ь') {
            state.audio.get(SOUND.BACKGROUND).muteSound();
            return;
        }

        // Если игрок уже движется или падает - игнорируем
        if (state.player.isMoving || state.player.gravity) {
            return;
        }

        state.inventory.handleCreate(key)
        state.keys = key;

        let targetY = key === 'ArrowDown' ? state.player.y + GRID_SIZE : state.player.y - GRID_SIZE;
        let targetX = key === 'ArrowRight' ? state.player.x + GRID_SIZE : state.player.x - GRID_SIZE;

        // Логика движения по лестнице
        state.player.onLadder = state.player.collision(state.player.x, state.player.y, [...state.ladders]) ||
            (key === 'ArrowDown' && state.player.collision(state.player.x, state.player.y + GRID_SIZE, [...state.ladders]));

        if (state.player.onLadder && !state.player.isMoving && !state.player.collision(state.player.x, targetY, [...state.walls,...state.sands]) && ['ArrowUp', 'ArrowDown'].includes(key)) {
            state.player.isPush = false;
            state.player.targetY = targetY;
            state.player.isMoving = true;

            // Логика горизонтального движения
        } else if (['ArrowLeft', 'ArrowRight'].includes(key)) {
            this.handlePlayerMove(state.player.x, state.player.y, targetX)
        }
    };

    //Проверяет перемещение игрока, устанавливает координаты в случае успеха
    // return true - перемещение возможно / false - иначе
    handlePlayerMove(x, y, targetX) {
        state.player.x = x
        state.player.y = y
        let isCollisionBox = false;
        state.audio.get(SOUND.STEP).playSound();

        if (!state.player.isMoving && !state.player.collision(targetX, state.player.y, [...state.walls,...state.sands])) {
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