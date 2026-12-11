import {assetUrl} from "../constants";
import ProgressStore from "./ProgressStore";
import {normalizeLevel, validateLevels} from "./LevelSchema";

const DEFAULT_URL = 'resource/levels/levels.json';

// Загрузчик уровней из data-файла. Кэшируется на время сессии:
// игровые экраны читают данные синхронно после await load().
const LevelData = {
    payload: null,
    levels: [],
    total: 0,
    error: null,
    loaded: false,
    originalLevels: null,

    async load(url = DEFAULT_URL) {
        this.error = null;
        this.loaded = false;
        let payload;
        // Запасной адрес: если страница открыта не из корня сборки, файл может лежать в docs/
        const candidates = [...new Set([assetUrl(url), assetUrl(`docs/${url}`)])];
        const failures = [];
        for (const candidate of candidates) {
            try {
                payload = await this.fetchPayload(candidate);
                break;
            } catch (error) {
                failures.push(`${candidate} — ${error.message}`);
            }
        }
        if (!payload) {
            this.error = failures.join('\n');
            console.error('Не удалось загрузить файл уровней:', failures);
            return {ok: false, error: this.error};
        }

        const errors = validateLevels(payload);
        if (errors.length > 0) {
            this.error = errors.map(e => `${e.levelId ?? '?'}: ${e.field} — ${e.message}`).join('\n');
            console.error('Ошибки в файле уровней:', errors);
            return {ok: false, error: this.error, errors};
        }

        this.payload = payload;
        this.levels = [...payload.levels]
            .sort((a, b) => a.number - b.number)
            .map((raw, index) => normalizeLevel(raw, index));
        this.total = this.levels.length;
        this.loaded = true;
        // Прогресс зависит от набора уровней — обновляем границы сразу после загрузки
        ProgressStore.setStages(this.numbers());
        return {ok: true, total: this.total};
    },

    async fetchPayload(url) {
        const response = await fetch(url, {cache: 'no-cache'});
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        return response.json();
    },

    // Замена набора уровней в памяти (импорт из редактора, тесты)
    setLevels(levels) {
        this.levels = levels.map((raw, index) => normalizeLevel(raw, index)).sort((a, b) => a.number - b.number);
        this.total = this.levels.length;
        this.loaded = true;
        this.error = null;
        this.payload = {version: 1, levels: this.toJSON()};
    },

    all() {
        return this.levels;
    },

    byNumber(number) {
        return this.levels.find(level => level.number === number) ?? null;
    },

    byId(id) {
        return this.levels.find(level => level.id === id) ?? null;
    },

    numbers() {
        return this.levels.map(level => level.number);
    },

    nextNumber() {
        return this.levels.reduce((max, level) => Math.max(max, level.number), 0) + 1;
    },

    toJSON() {
        return this.levels.map(level => ({
            ...level,
            player: {...level.player},
            target: {...level.target},
            inventory: {...level.inventory},
            walls: level.walls.map(o => ({...o})),
            sands: level.sands.map(o => ({...o})),
            ladders: level.ladders.map(o => ({...o})),
            boxes: level.boxes.map(o => ({...o})),
            buttons: level.buttons.map(o => ({...o})),
            gates: level.gates.map(o => ({...o})),
            portals: level.portals.map(o => ({...o})),
            items: level.items.map(o => ({...o})),
            guns: level.guns.map(o => ({...o})),
        }));
    },

    cloneLevel(number) {
        const level = this.byNumber(number);
        return level ? JSON.parse(JSON.stringify(level)) : null;
    },

    // Временная подмена уровня (запуск из конструктора) без изменения остальных уровней
    overrideLevel(level) {
        if (!level) return;
        // Исходный набор запоминается один раз за сессию, иначе restoreOriginal()
        // вернул бы уже подменённый уровень
        if (this.originalLevels === null) this.originalLevels = [...this.levels];
        const index = this.levels.findIndex(item => item.number === level.number);
        if (index === -1) {
            this.levels.push(level);
            this.levels.sort((a, b) => a.number - b.number);
        } else {
            this.levels[index] = level;
        }
        this.total = this.levels.length;
    },

    // Возврат к загруженному файлу/импортированному состоянию после запуска из конструктора
    restoreOriginal() {
        if (this.originalLevels !== null) {
            this.levels = [...this.originalLevels].sort((a, b) => a.number - b.number);
            this.originalLevels = null;
            this.total = this.levels.length;
        }
    },
};

export default LevelData;
