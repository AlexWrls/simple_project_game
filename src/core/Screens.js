import MainScreen from "../screens/MainScreen";
import LevelMapScreen from "../screens/LevelMapScreen";
import GameScreen from "../screens/GameScreen";
import PauseScreen from "../screens/PauseScreen";
import SettingsScreen from "../screens/SettingsScreen";
import LevelEditorScreen from "../screens/LevelEditorScreen";

// Единственное место, знающее о переходах между экранами.
export default class Screens {
    constructor(manager) {
        this.manager = manager;
        this.welcome = new MainScreen(this);
        this.levelMap = new LevelMapScreen(this);
        this.settings = new SettingsScreen(this);
        this.levelEditor = new LevelEditorScreen(this);
        this.activeGame = null;
        this.pausedGame = null;
    }

    openWelcome() {
        this.activeGame = null;
        this.pausedGame = null;
        this.manager.replace(this.welcome);
    }

    openLevelMap() {
        this.activeGame = null;
        this.pausedGame = null;
        this.manager.replace(this.levelMap);
    }

    openSettings() {
        this.manager.replace(this.settings);
    }

    openLevelEditor(levelNumber = null) {
        this.activeGame = null;
        this.pausedGame = null;
        this.manager.replace(this.levelEditor, {levelNumber});
    }

    // Поддерживает два режима: открытие по номеру уровня с карты
    // и открытие произвольных данных из конструктора.
    openLevel(target) {
        let stage;
        let levelData = null;
        let origin = 'map';
        if (typeof target === 'object' && target !== null) {
            levelData = target.levelData ?? null;
            origin = target.origin ?? 'map';
            stage = target.stage ?? levelData?.number ?? 1;
        } else {
            stage = target ?? 1;
        }
        // Новый экземпляр на каждый запуск: состояние уровня не переиспользуется
        this.activeGame = new GameScreen(this);
        this.pausedGame = null;
        this.manager.replace(this.activeGame, {stage, levelData, origin});
    }

    openLevelData(levelData, origin = 'editor') {
        if (!levelData) {
            this.openLevelMap();
            return;
        }
        this.openLevel({levelData, origin, stage: levelData.number});
    }

    openPause(gameScreen) {
        this.pausedGame = gameScreen;
        this.manager.replace(new PauseScreen(this));
    }

    resumeGame() {
        if (!this.pausedGame) {
            this.openLevelMap();
            return;
        }
        const game = this.pausedGame;
        this.pausedGame = null;
        game.resumeOnEnter = true;
        this.manager.replace(game);
    }
}
