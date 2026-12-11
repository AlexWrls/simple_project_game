export const KEY_ACTIONS = Object.freeze({
    MOVE_UP: 'moveUp',
    MOVE_DOWN: 'moveDown',
    MOVE_LEFT: 'moveLeft',
    MOVE_RIGHT: 'moveRight',
    START: 'start',
    MUTE: 'mute',
    PAUSE: 'pause',
    BACK: 'back',
});

// Храним и физический код клавиши, и символ под текущую раскладку:
// код обеспечивает работу при смене раскладки, символ — совместимость с прежним поведением.
const DEFAULT_BINDINGS = Object.freeze({
    [KEY_ACTIONS.MOVE_UP]: {code: 'ArrowUp', key: 'ArrowUp'},
    [KEY_ACTIONS.MOVE_DOWN]: {code: 'ArrowDown', key: 'ArrowDown'},
    [KEY_ACTIONS.MOVE_LEFT]: {code: 'ArrowLeft', key: 'ArrowLeft'},
    [KEY_ACTIONS.MOVE_RIGHT]: {code: 'ArrowRight', key: 'ArrowRight'},
    [KEY_ACTIONS.START]: {code: 'Enter', key: 'Enter'},
    [KEY_ACTIONS.MUTE]: {code: 'KeyM', key: 'm'},
    [KEY_ACTIONS.PAUSE]: {code: 'Escape', key: 'Escape'},
    [KEY_ACTIONS.BACK]: {code: 'Backspace', key: 'Backspace'},
});

export const ACTION_LABELS = Object.freeze({
    [KEY_ACTIONS.MOVE_UP]: 'Вверх',
    [KEY_ACTIONS.MOVE_DOWN]: 'Вниз',
    [KEY_ACTIONS.MOVE_LEFT]: 'Влево',
    [KEY_ACTIONS.MOVE_RIGHT]: 'Вправо',
    [KEY_ACTIONS.START]: 'Старт/рестарт уровня',
    [KEY_ACTIONS.MUTE]: 'Мьют музыки',
    [KEY_ACTIONS.PAUSE]: 'Пауза',
    [KEY_ACTIONS.BACK]: 'Назад',
});

export const REMAPPABLE_ACTIONS = Object.freeze([
    KEY_ACTIONS.MOVE_UP,
    KEY_ACTIONS.MOVE_DOWN,
    KEY_ACTIONS.MOVE_LEFT,
    KEY_ACTIONS.MOVE_RIGHT,
    KEY_ACTIONS.START,
    KEY_ACTIONS.MUTE,
    KEY_ACTIONS.PAUSE,
    KEY_ACTIONS.BACK,
]);

const bindings = new Map();
resetBindings();

export function resetBindings() {
    bindings.clear();
    Object.entries(DEFAULT_BINDINGS).forEach(([action, binding]) => {
        bindings.set(action, {...binding});
    });
}

export function getBinding(action) {
    return bindings.get(action);
}

export function actionForEvent(event) {
    for (const [action, binding] of bindings) {
        if (binding.code === event.code || binding.key === event.key) return action;
    }
    return null;
}

export function actionForKey(key) {
    for (const [action, binding] of bindings) {
        if (binding.key === key) return action;
    }
    return null;
}

export function actionForCode(code) {
    for (const [action, binding] of bindings) {
        if (binding.code === code) return action;
    }
    return null;
}

export function isCodeTaken(code, exceptAction) {
    return REMAPPABLE_ACTIONS.some(action => action !== exceptAction && bindings.get(action)?.code === code);
}

export function assignBinding(action, event) {
    if (!bindings.has(action)) return false;
    if (isCodeTaken(event.code, action)) return false;
    bindings.set(action, {code: event.code, key: event.key});
    return true;
}

const CODE_ALIASES = {
    Escape: 'Esc',
    Space: 'Пробел',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    ShiftLeft: 'LShift',
    ShiftRight: 'RShift',
    ControlLeft: 'LCtrl',
    ControlRight: 'RCtrl',
    AltLeft: 'LAlt',
    AltRight: 'RAlt',
};

export function bindingLabel(action) {
    const binding = bindings.get(action);
    if (!binding) return '—';
    const code = binding.code;
    if (CODE_ALIASES[code]) return CODE_ALIASES[code];
    if (code.startsWith('Key')) return code.slice(3).toUpperCase();
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
    return binding.key && binding.key.length === 1 ? binding.key.toUpperCase() : code;
}
