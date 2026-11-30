import GameEngine from "./core/GameEngine";
import resizeCanvas, {initCanvas, state} from "./constants";
import {CONTROL_ACTIONS, formatControlCode, saveControls} from "./core/Controls";

const COMPLETED_LEVELS_STORAGE_KEY = 'space-cat-completed-levels';

function loadCompletedLevels(levelCount) {
    try {
        const saved = window.localStorage.getItem(COMPLETED_LEVELS_STORAGE_KEY);
        if (saved === null) return new Set();

        const levels = JSON.parse(saved);
        if (!Array.isArray(levels) || levels.some(level =>
            !Number.isInteger(level) || level < 1 || level > levelCount
        )) {
            throw new TypeError('Сохранённый прогресс уровней имеет неверный формат.');
        }
        return new Set(levels);
    } catch (error) {
        console.error('Не удалось загрузить прогресс уровней:', error);
        return new Set();
    }
}

function saveCompletedLevels(levels) {
    try {
        window.localStorage.setItem(COMPLETED_LEVELS_STORAGE_KEY, JSON.stringify(levels));
    } catch (error) {
        console.error('Не удалось сохранить прогресс уровней:', error);
    }
}

function selectLevel(game, level) {
    state.stage = level;
    game.preview();
}

window.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM loaded');

    const canvasElement = document.getElementById('stateCanvas');
    if (!canvasElement) {
        console.error('Canvas element not found!');
        return;
    }
    const loader = document.getElementById('loader');

    if (initCanvas(canvasElement)) {
        await new Promise(resolve => {
            if (document.readyState === 'complete') {
                resolve();
            } else {
                window.addEventListener('load', resolve);
            }
        });
        if (loader) {
            loader.style.display = 'none';
        }
        resizeCanvas();
        const game = new GameEngine();
        await game.preview();

        const levelMenu = document.getElementById('levelMenu');
        const levelList = document.getElementById('levelList');
        const completedLevels = loadCompletedLevels(game.stages.stages.size);
        const levelName = document.getElementById('levelName');
        const levelQuote = document.getElementById('levelQuote');
        const playButton = document.getElementById('playButton');
        const pauseButton = document.getElementById('pauseButton');
        const gameMenu = document.getElementById('gameMenu');
        const pausePanel = document.getElementById('pausePanel');
        const settingsPanel = document.getElementById('settingsPanel');
        const aboutPanel = document.getElementById('aboutPanel');
        const settingsControlsList = document.getElementById('settingsControlsList');
        const aboutControlsList = document.getElementById('aboutControlsList');
        const controlsFeedback = document.getElementById('controlsFeedback');
        let pendingControl = null;
        let settingsReturnTo = null;

        const showPauseMenu = () => {
            gameMenu.classList.remove('hidden');
            pausePanel.classList.remove('hidden');
            settingsPanel.classList.add('hidden');
            aboutPanel.classList.add('hidden');
            pauseButton.classList.add('hidden');
        };

        const showSettings = (returnTo) => {
            pendingControl = null;
            controlsFeedback.textContent = '';
            settingsReturnTo = returnTo;
            pausePanel.classList.add('hidden');
            aboutPanel.classList.add('hidden');
            settingsPanel.classList.remove('hidden');
            gameMenu.classList.remove('hidden');
        };

        const closeSettings = () => {
            pendingControl = null;
            controlsFeedback.textContent = '';
            updateControlsLists();
            settingsPanel.classList.add('hidden');
            const returnToPause = settingsReturnTo === 'pause' && game.isPaused;
            settingsReturnTo = null;
            if (returnToPause) {
                pausePanel.classList.remove('hidden');
            } else {
                gameMenu.classList.add('hidden');
            }
        };

        const startGame = () => {
            levelMenu.classList.add('hidden');
            gameMenu.classList.add('hidden');
            pauseButton.classList.remove('hidden');
            game.initial();
        };

        game.onStart = () => {
            pendingControl = null;
            settingsReturnTo = null;
            levelMenu.classList.add('hidden');
            gameMenu.classList.add('hidden');
            pauseButton.classList.remove('hidden');
        };
        game.onStop = () => {
            pendingControl = null;
            settingsReturnTo = null;
            pauseButton.classList.add('hidden');
            gameMenu.classList.add('hidden');
            settingsPanel.classList.add('hidden');
            aboutPanel.classList.add('hidden');
            game.isAboutOpen = false;
        };
        game.onPause = showPauseMenu;
        game.onEscape = () => {
            if (!aboutPanel.classList.contains('hidden')) {
                pendingControl = null;
                aboutPanel.classList.add('hidden');
                game.isAboutOpen = false;
                updateControlsLists();
                if (game.isPaused) {
                    pausePanel.classList.remove('hidden');
                } else {
                    gameMenu.classList.add('hidden');
                }
            } else if (!settingsPanel.classList.contains('hidden')) {
                closeSettings();
            } else if (game.isPaused) {
                gameMenu.classList.add('hidden');
                game.resume();
            } else if (game.isRunning) {
                game.pause();
            }
        };

        const createControlRow = (action, keyElement) => {
            const row = document.createElement('div');
            row.className = 'control-row';

            const label = document.createElement('span');
            label.className = 'control-name';
            label.textContent = action.label;
            row.append(label, keyElement);
            return row;
        };

        const updateControlsLists = () => {
            settingsControlsList.replaceChildren();
            aboutControlsList.replaceChildren();
            for (const action of CONTROL_ACTIONS) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'key-bind-button';
                button.textContent = formatControlCode(game.controls[action.id]);
                button.setAttribute('aria-label', `${action.label}: ${button.textContent}. Нажмите, чтобы переназначить`);
                button.addEventListener('click', () => {
                    if (pendingControl === action.id) {
                        pendingControl = null;
                        controlsFeedback.textContent = 'Назначение отменено.';
                        updateControlsLists();
                        return;
                    }
                    pendingControl = action.id;
                    controlsFeedback.textContent = `Нажмите клавишу для действия «${action.label}». Повторное нажатие кнопки отменит.`;
                    updateControlsLists();
                });

                if (pendingControl === action.id) {
                    button.classList.add('listening');
                    button.textContent = 'Жду...';
                }

                settingsControlsList.appendChild(createControlRow(action, button));

                const key = document.createElement('span');
                key.className = 'control-key';
                key.textContent = formatControlCode(game.controls[action.id]);
                aboutControlsList.appendChild(createControlRow(action, key));
            }
        };

        const showAbout = () => {
            pendingControl = null;
            settingsReturnTo = null;
            game.isAboutOpen = true;
            updateControlsLists();
            pausePanel.classList.add('hidden');
            settingsPanel.classList.add('hidden');
            aboutPanel.classList.remove('hidden');
            gameMenu.classList.remove('hidden');
        };

        const updateLevelMenu = () => {
            levelName.textContent = `Уровень ${state.stage}`;
            levelQuote.textContent = state.stageDescription;
            levelList.querySelectorAll('.level-button').forEach((button, index) => {
                const level = index + 1;
                button.classList.toggle('active', level === state.stage);
                button.classList.toggle('completed', completedLevels.has(level));
                button.setAttribute('aria-label', completedLevels.has(level)
                    ? `Выбрать уровень ${level} — пройден`
                    : `Выбрать уровень ${level}`);
            });
        };

        game.onLevelComplete = (level, steps) => {
            completedLevels.add(level);
            saveCompletedLevels([...completedLevels]);
            updateLevelMenu();
            levelQuote.textContent = `Уровень ${level} пройден за ${steps} шагов`;
            levelMenu.classList.remove('hidden');
        };

        for (let level = 1; level <= game.stages.stages.size; level++) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'level-button';
            button.textContent = String(level).padStart(2, '0');
            button.setAttribute('aria-label', `Выбрать уровень ${level}`);
            button.addEventListener('click', () => {
                selectLevel(game, level);
                updateLevelMenu();
            });
            levelList.appendChild(button);
        }

        playButton.addEventListener('click', () => {
            startGame();
        });
        document.getElementById('mainAboutButton').addEventListener('click', showAbout);
        document.getElementById('mainSettingsButton').addEventListener('click', () => {
            showSettings('main');
        });

        pauseButton.addEventListener('click', () => game.pause());
        document.getElementById('resumeButton').addEventListener('click', () => {
            gameMenu.classList.add('hidden');
            game.resume();
        });
        document.getElementById('settingsButton').addEventListener('click', () => {
            showSettings('pause');
        });
        document.getElementById('settingsBackButton').addEventListener('click', () => {
            closeSettings();
        });
        document.getElementById('pauseAboutButton').addEventListener('click', showAbout);
        document.getElementById('aboutBackButton').addEventListener('click', () => {
            pendingControl = null;
            aboutPanel.classList.add('hidden');
            game.isAboutOpen = false;
            updateControlsLists();
            if (game.isPaused) {
                pausePanel.classList.remove('hidden');
            } else {
                gameMenu.classList.add('hidden');
            }
        });
        document.getElementById('resetControlsButton').addEventListener('click', () => {
            pendingControl = null;
            game.resetControls();
            const saved = saveControls(game.controls);
            controlsFeedback.textContent = saved
                ? 'Управление сброшено.'
                : 'Не удалось сохранить управление в браузере.';
            updateControlsLists();
        });
        document.getElementById('restartButton').addEventListener('click', startGame);
        document.getElementById('homeButton').addEventListener('click', () => {
            game.preview();
            updateLevelMenu();
            levelMenu.classList.remove('hidden');
        });
        document.getElementById('musicVolume').addEventListener('input', (event) => {
            const value = Number(event.target.value);
            game.setMusicVolume(value);
            document.getElementById('musicValue').textContent = `${Math.round(value * 100)}%`;
        });
        document.getElementById('effectsVolume').addEventListener('input', (event) => {
            const value = Number(event.target.value);
            game.setEffectsVolume(value);
            document.getElementById('effectsValue').textContent = `${Math.round(value * 100)}%`;
        });

        document.addEventListener('keydown', (event) => {
            if (!pendingControl) return;

            event.preventDefault();
            event.stopPropagation();
            game.setControl(pendingControl, event.code);
            pendingControl = null;
            const saved = saveControls(game.controls);
            controlsFeedback.textContent = saved
                ? 'Управление сохранено.'
                : 'Не удалось сохранить управление в браузере.';
            updateControlsLists();
        }, true);

        document.addEventListener('keydown', (event) => {
            if (!levelMenu.classList.contains('hidden') && [
                game.controls.previousLevel,
                game.controls.nextLevel,
            ].includes(event.code)) {
                setTimeout(updateLevelMenu, 0);
            }
        });

        updateControlsLists();
        updateLevelMenu();

        window.addEventListener('resize', updateLevelMenu);

        window.addEventListener('resize', resizeCanvas);
    }
});