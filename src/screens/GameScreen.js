import Screen from "./Screen";
import LevelRunner from "../core/LevelRunner";
import ProgressStore from "../core/ProgressStore";
import LevelData from "../core/LevelData";
import {baseHeight, cat, canvas, ctx, SOUND, state} from "../constants";
import drawSpeechBubble from "../effects/DrawSpeechBubble";
import {actionForEvent, bindingLabel, KEY_ACTIONS} from "../core/KeyBindings";
import {playMusic, stopGameplaySounds} from "../core/audio";

export const GAME_MODE = Object.freeze({
    PREVIEW: 'PREVIEW',
    PLAYING: 'PLAYING',
});

export default class GameScreen extends Screen {
    mode = GAME_MODE.PREVIEW;
    stage = 1;
    completedStep = null;
    reload = false;
    reloadText = '';
    // Откуда открыт уровень: 'map' или 'editor' (возврат в конструктор по Esc)
    origin = 'map';
    // Данные уровня из конструктора; при null уровень берётся из LevelData
    levelData = null;
    // При возврате из паузы enter() не должен сбрасывать состояние уровня
    resumeOnEnter = false;

    constructor(router) {
        super();
        this.router = router;
        this.runner = new LevelRunner({
            onLevelComplete: (stage, step) => this.onLevelComplete(stage, step),
            onLevelFailed: (stage) => this.showPreview(stage, {reload: true}),
        });
    }

    enter({stage, levelData = null, origin = 'map'} = {}) {
        if (this.resumeOnEnter) {
            this.resumeOnEnter = false;
            this.resumeLevel();
            return;
        }
        this.resumeOnEnter = false;
        this.origin = origin;
        this.levelData = levelData;
        if (!this.levelData) {
            // Данные запоминаются сразу: если при завершении уровня поле сбросить,
            // следующий уровень не найдёт номер в LevelData
            this.levelData = LevelData.cloneLevel(stage ?? ProgressStore.firstOpen());
        }
        this.stage = stage ?? this.levelData?.number ?? ProgressStore.firstOpen();
        this.completedStep = null;
        this.showPreview(this.stage);
    }

    // PREVIEW: уровень загружен, игровой цикл не идёт, механика не шагает
    showPreview(stage, {reload = false} = {}) {
        this.mode = GAME_MODE.PREVIEW;
        this.stage = stage;
        this.reload = reload;
        if (reload) {
            this.reloadText = this.runner.stages.getReloadLevelText();
        }
        this.loadStageData();
        this.runner.loadLevel(stage);
        this.runner.freeze();
    }

    // Данные уровня из конструктора регистрируются в LevelData на время запуска,
    // чтобы Stage мог найти уровень по номеру.
    loadStageData() {
        if (this.levelData) {
            LevelData.overrideLevel(this.levelData);
            return;
        }
        this.levelData = LevelData.cloneLevel(this.stage);
    }

    startLevel() {
        playMusic();
        state.audio.get(SOUND.STEP).setLoop(true);
        this.mode = GAME_MODE.PLAYING;
        // Перезапуск с чистого состояния, чтобы счётчик шагов не накапливался
        this.loadStageData();
        this.runner.loadLevel(this.stage);
        this.runner.startLoop();
    }

    resumeLevel() {
        if (this.mode !== GAME_MODE.PLAYING) return;
        playMusic();
        state.audio.get(SOUND.STEP).setLoop(true);
        this.runner.startLoop();
    }

    pause() {
        if (this.mode !== GAME_MODE.PLAYING) return;
        this.runner.freeze();
        stopGameplaySounds();
        this.router.openPause(this);
    }

    onLevelComplete(stage, step) {
        ProgressStore.markCompleted(stage);
        stopGameplaySounds();

        // Уровень из конструктора не участвует в прогрессе: возврат в редактор
        if (this.origin === 'editor') {
            this.runner.destroy();
            this.router.openLevelEditor(this.levelData?.number ?? stage);
            return;
        }

        if (ProgressStore.isLast(stage)) {
            this.runner.destroy();
            this.router.openLevelMap();
            return;
        }

        this.completedStep = step;
        this.stage = ProgressStore.nextAfter(stage);
        // Данные следующего уровня подтянутся в loadStageData()
        this.levelData = null;
        this.showPreview(this.stage);
    }

    draw() {
        if (this.mode === GAME_MODE.PLAYING) {
            // Игровой цикл рисует кадр сам
            return;
        }
        this.drawPreview();
    }

    drawPreview() {
        // Превью рисуется на плотной заливке, а не поверх кадра уровня
        ctx.save();
        ctx.fillStyle = '#0c0c1f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#69d1e3';
        ctx.font = '40px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(`Уровень ${this.stage}`, 100, 120);

        if (this.completedStep !== null) {
            ctx.fillStyle = '#8ef0a6';
            ctx.font = '28px "Comic Sans MS", cursive, sans-serif';
            ctx.fillText(`Уровень ${this.stage - 1} пройден за ${this.completedStep} шагов`, 100, 60);
        }

        const text = this.reload ? this.reloadText : state.stageDescription;
        if (text) {
            drawSpeechBubble(ctx, 150, 200, 800, 130, 250, 420, text);
        }

        ctx.fillStyle = '#dbe7ff';
        ctx.font = '28px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText(`Для начала уровня жми '${bindingLabel(KEY_ACTIONS.START)}' или 'Пробел'`, 100, baseHeight - 220);
        ctx.fillText(`'${bindingLabel(KEY_ACTIONS.PAUSE)}' — пауза и карта уровней`, 100, baseHeight - 180);

        if (cat.complete && cat.naturalWidth > 0) {
            ctx.drawImage(cat, 350, 420, 92, 110);
        }
        ctx.restore();
    }

    handleKeyDown(event) {
        const action = actionForEvent(event);

        if (action === KEY_ACTIONS.PAUSE || event.key === 'Escape') {
            if (this.mode === GAME_MODE.PLAYING) {
                this.pause();
                return true;
            }
            if (this.origin === 'editor') {
                this.router.openLevelEditor(this.levelData?.number ?? this.stage);
                return true;
            }
            this.router.openLevelMap();
            return true;
        }

        if (this.mode === GAME_MODE.PREVIEW) {
            if (action === KEY_ACTIONS.START || event.key === ' ' || event.key === 'Enter') {
                this.startLevel();
                return true;
            }
            return false;
        }

        if (action === KEY_ACTIONS.MUTE) {
            state.audio.get(SOUND.BACKGROUND).muteSound();
            return true;
        }

        return this.runner.handleKeyDown(event);
    }

    handleKeyUp(event) {
        this.runner.handleKeyUp(event);
    }

    handleClick(x, y) {
        if (this.mode !== GAME_MODE.PLAYING) return;
        this.runner.handleClick(x, y);
    }

    handleMouseMove(x, y) {
        if (this.mode !== GAME_MODE.PLAYING) {
            canvas.style.cursor = 'default';
            return;
        }
        const overInventory = this.runner.handleMouseMove(x, y);
        canvas.style.cursor = overInventory ? 'pointer' : 'default';
    }

    exit() {
        this.runner.destroy();
        stopGameplaySounds();
        canvas.style.cursor = 'default';
        // Уровень из конструктора — временная подмена, возвращаем исходный набор
        LevelData.restoreOriginal();
    }
}
