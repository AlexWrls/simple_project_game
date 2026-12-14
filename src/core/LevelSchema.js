import {GAME_OBJ} from "../constants";

// Максимальные размеры сетки уровня — ограничивают и валидацию, и редактор
export const MAX_COLS = 24;
export const MAX_ROWS = 20;

export const GATE_TYPES = Object.freeze(['blue', 'yellow', 'red']);
export const PORTAL_TYPES = Object.freeze(['blue', 'yellow', 'red']);
export const ITEM_KINDS = Object.freeze(['BOX', 'BARREL', 'LADDER', 'GUN']);
export const BOX_KINDS = Object.freeze(['box', 'barrel']);

// Спрайты вариантов параметров (кисти «Предмет» и «Ящик/Бочка») — только для конструктора
export const PARAM_IMAGES = Object.freeze({
    item: {kind: {BOX: 'resource/obj/m_box.png', BARREL: 'resource/obj/m_barrel.png', LADDER: 'resource/obj/ladder/1.png', GUN: 'resource/obj/m_gun.png'}},
    box: {kind: {box: 'resource/obj/box.png', barrel: 'resource/obj/barrel.png'}},
    button: {type: {blue: 'resource/obj/gate/btn_blue.png', yellow: 'resource/obj/gate/btn_yellow.png', red: 'resource/obj/gate/btn_red.png'}},
    gate: {type: {blue: 'resource/obj/gate/gate_blue.png', yellow: 'resource/obj/gate/gate_yellow.png', red: 'resource/obj/gate/gate_red.png'}},
});

// Иконка типа с учётом выбранного цвета (кнопка, ворота):
// для остальных типов возвращается спрайт из палитры
export function imageForType(type, params = {}) {
    const config = OBJECT_TYPES[type];
    if (!config?.palette) return null;
    for (const [param, images] of Object.entries(PARAM_IMAGES[type] ?? {})) {
        const value = params[param] ?? config.defaults?.[param];
        if (value && images[value]) return images[value];
    }
    return config.palette;
}

// Описание типов объектов: единственный источник правды для загрузчика и редактора.
// editor-only поля (label, palette) используются исключительно конструктором.
export const OBJECT_TYPES = Object.freeze({
    wall: {
        label: 'Стена',
        palette: 'resource/obj/ground/1.png',
        defaults: {w: 1, color: 'rgba(2,138,12,1)'},
        stretch: 'horizontal',
        minWidth: 1,
    },
    sand: {
        label: 'Песок',
        palette: 'resource/obj/sands/1.png',
        defaults: {w: 1, color: 'rgb(168,160,8)'},
        stretch: 'horizontal',
        minWidth: 1,
    },
    ladder: {
        label: 'Лестница',
        palette: 'resource/obj/ladder/1.png',
        defaults: {w: 1, h: 1, color: 'rgba(225,225,224,1)'},
        stretch: 'vertical',
        minWidth: 1,
        minHeight: 1,
    },
    box: {
        label: 'Объект',
        palette: 'resource/obj/box.png',
        defaults: {w: 1, kind: 'box', color: 'rgba(183,113,28,1)'},
        params: {kind: BOX_KINDS},
        minWidth: 1,
    },
    button: {
        label: 'Кнопка',
        palette: 'resource/obj/gate/btn_blue.png',
        defaults: {w: 1, type: 'blue', color: 'rgba(138,22,2,0.5)'},
        params: {type: GATE_TYPES},
        minWidth: 1,
    },
    gate: {
        label: 'Ворота',
        palette: 'resource/obj/gate/gate_common_close.png',
        defaults: {w: 1, type: 'blue', color: 'rgb(138,22,2)'},
        params: {type: GATE_TYPES},
        minWidth: 1,
    },
    portal: {
        label: 'Портал',
        palette: 'resource/obj/portal/portal.png',
        defaults: {w: 1, type: 'blue', color: '#69d1e3'},
        params: {type: PORTAL_TYPES},
        minWidth: 1,
    },
    item: {
        label: 'Предмет',
        palette: 'resource/obj/m_box.png',
        defaults: {w: 1, kind: 'BOX', color: 'rgb(164,105,227)'},
        params: {kind: ITEM_KINDS},
        minWidth: 1,
    },
    gun: {
        label: 'Пушка',
        palette: 'resource/obj/bul.png',
        defaults: {w: 1, color: 'rgb(72,183,28)'},
        minWidth: 1,
    },
    player: {
        label: 'Игрок',
        palette: 'resource/player/cat-stand.png',
        single: true,
    },
    target: {
        label: 'Цель',
        palette: 'resource/obj/target1.png',
        single: true,
    },
    eraser: {
        label: 'Ластик',
        toolOnly: true,
    },
});

// Коллекции, в которые попадают массивы объектов уровня
export const OBJECT_COLLECTIONS = Object.freeze(['walls', 'sands', 'ladders', 'boxes', 'buttons', 'gates', 'portals', 'items', 'guns']);

const TYPE_FOR_COLLECTION = Object.freeze({
    walls: 'wall',
    sands: 'sand',
    ladders: 'ladder',
    boxes: 'box',
    buttons: 'button',
    gates: 'gate',
    portals: 'portal',
    items: 'item',
    guns: 'gun',
});

const DEFAULT_INVENTORY = Object.freeze({box: 0, barrel: 0, ladder: 0, gun: 0});

export function itemImage(kind) {
    return GAME_OBJ[kind] ?? GAME_OBJ.BOX;
}

// Название типа объекта по имени коллекции уровня
export function typeForCollection(collection) {
    return TYPE_FOR_COLLECTION[collection] ?? null;
}

// Коллекция по типу кисти (ластик и одиночные объекты не входят)
export function collectionForType(type) {
    const entry = Object.entries(TYPE_FOR_COLLECTION).find(([, value]) => value === type);
    return entry ? entry[0] : null;
}

export function createEmptyLevel(number = 1, id = null) {
    const level = {
        id: id ?? `level-${number}`,
        number,
        description: '',
        player: {x: 1, y: 1},
        target: {x: 2, y: 1},
        inventory: {...DEFAULT_INVENTORY},
    };
    for (const collection of OBJECT_COLLECTIONS) {
        level[collection] = [];
    }
    return level;
}

// Нормализация «сырых» данных: добиваем дефолтные поля и приводим числа к int.
export function normalizeLevel(raw, index = 0) {
    const number = Number.isFinite(raw?.number) ? Math.round(raw.number) : index + 1;
    const level = createEmptyLevel(number, raw?.id ?? `level-${number}`);
    level.description = typeof raw?.description === 'string' ? raw.description : '';
    level.player = {x: toInt(raw?.player?.x), y: toInt(raw?.player?.y)};
    level.target = {x: toInt(raw?.target?.x), y: toInt(raw?.target?.y)};

    const inventory = raw?.inventory ?? {};
    level.inventory = {...DEFAULT_INVENTORY};
    for (const key of Object.keys(DEFAULT_INVENTORY)) {
        const value = Number(inventory[key]);
        level.inventory[key] = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
    }

    for (const collection of OBJECT_COLLECTIONS) {
        const type = TYPE_FOR_COLLECTION[collection];
        const defaults = OBJECT_TYPES[type].defaults ?? {};
        const list = Array.isArray(raw?.[collection]) ? raw[collection] : [];
        level[collection] = list.map(obj => normalizeObject(type, defaults, obj));
    }
    return level;
}

function normalizeObject(type, defaults, raw) {
    const config = OBJECT_TYPES[type];
    const obj = {
        x: toInt(raw?.x),
        y: toInt(raw?.y),
        w: Math.max(toInt(raw?.w ?? defaults.w ?? 1), 1),
    };
    // Высота только у лестниц: остальные спрайты одноклеточные по вертикали
    if (config.stretch === 'vertical') {
        obj.h = Math.max(toInt(raw?.h ?? defaults.h ?? 1), 1);
    }
    const params = config.params;
    if (params) {
        for (const [param, values] of Object.entries(params)) {
            const fallback = defaults[param] ?? values[0];
            obj[param] = values.includes(raw?.[param]) ? raw[param] : fallback;
        }
    }
    obj.color = typeof raw?.color === 'string' ? raw.color : (defaults.color ?? '#888');
    return obj;
}

function toInt(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.round(number) : 0;
}

// Полная валидация набора уровней. Возвращает массив ошибок {levelId, field, message}.
export function validateLevels(payload) {
    const errors = [];
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.levels)) {
        errors.push({levelId: null, field: 'levels', message: 'Файл уровней должен содержать массив "levels"'});
        return errors;
    }

    const ids = new Set();
    const numbers = new Set();

    payload.levels.forEach((raw, index) => {
        const levelId = raw?.id ?? `#${index + 1}`;
        if (typeof raw?.id !== 'string' || raw.id.trim() === '') {
            errors.push({levelId, field: 'id', message: 'Уровень должен иметь непустой строковый id'});
        } else if (ids.has(raw.id)) {
            errors.push({levelId, field: 'id', message: `Дублирующийся id уровня: ${raw.id}`});
        } else {
            ids.add(raw.id);
        }

        if (!Number.isFinite(raw?.number) || raw.number < 1) {
            errors.push({levelId, field: 'number', message: 'Номер уровня должен быть положительным числом'});
        } else if (numbers.has(raw.number)) {
            errors.push({levelId, field: 'number', message: `Дублирующийся номер уровня: ${raw.number}`});
        } else {
            numbers.add(raw.number);
        }

        validatePoint(errors, levelId, 'player', raw?.player);
        validatePoint(errors, levelId, 'target', raw?.target);

        const inventory = raw?.inventory;
        if (inventory !== undefined) {
            if (typeof inventory !== 'object' || inventory === null) {
                errors.push({levelId, field: 'inventory', message: 'Инвентарь должен быть объектом'});
            } else {
                for (const [key, value] of Object.entries(inventory)) {
                    if (!(key in DEFAULT_INVENTORY)) {
                        errors.push({levelId, field: `inventory.${key}`, message: `Неизвестный тип предмета: ${key}`});
                    } else if (!Number.isFinite(Number(value)) || Number(value) < 0) {
                        errors.push({levelId, field: `inventory.${key}`, message: 'Количество предметов должно быть неотрицательным числом'});
                    }
                }
            }
        }

        for (const collection of OBJECT_COLLECTIONS) {
            const value = raw?.[collection];
            if (value === undefined) continue;
            if (!Array.isArray(value)) {
                errors.push({levelId, field: collection, message: `Поле "${collection}" должно быть массивом`});
                continue;
            }
            const type = TYPE_FOR_COLLECTION[collection];
            const config = OBJECT_TYPES[type];
            const params = config.params;
            value.forEach((obj, objIndex) => {
                const field = `${collection}[${objIndex}]`;
                if (typeof obj !== 'object' || obj === null) {
                    errors.push({levelId, field, message: 'Объект должен быть объектом'});
                    return;
                }
                if (!isCoordinate(obj.x) || !isCoordinate(obj.y)) {
                    errors.push({levelId, field, message: 'Координаты объекта вне допустимого диапазона'});
                }
                if (obj.w !== undefined && (!isCoordinate(obj.w) || obj.w < 1)) {
                    errors.push({levelId, field, message: 'Ширина объекта должна быть ≥ 1 и в пределах сетки'});
                }
                // Высота допустима только у тянущихся по вертикали (лестницы)
                if (config.stretch !== 'vertical') {
                    if (obj.h !== undefined) {
                        errors.push({levelId, field, message: 'Высота задаётся только для лестниц'});
                    }
                } else if (obj.h !== undefined && (!isCoordinate(obj.h) || obj.h < 1)) {
                    errors.push({levelId, field, message: 'Высота объекта должна быть ≥ 1 и в пределах сетки'});
                }
                if (params) {
                    for (const [param, values] of Object.entries(params)) {
                        if (obj[param] !== undefined && !values.includes(obj[param])) {
                            errors.push({levelId, field: `${field}.${param}`, message: `Недопустимое значение ${param}: ${obj[param]}`});
                        }
                    }
                }
            });
        }
    });

    return errors;
}

function validatePoint(errors, levelId, field, point) {
    if (!point || !isCoordinate(point.x) || !isCoordinate(point.y)) {
        errors.push({levelId, field, message: `Позиция "${field}" обязательна и должна быть в пределах сетки`});
    }
}

function isCoordinate(value) {
    return Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) < Math.max(MAX_COLS, MAX_ROWS) * 2;
}

export default {
    OBJECT_TYPES,
    OBJECT_COLLECTIONS,
    PARAM_IMAGES,
    imageForType,
    MAX_COLS,
    MAX_ROWS,
    createEmptyLevel,
    normalizeLevel,
    validateLevels,
    typeForCollection,
    collectionForType,
    itemImage,
};