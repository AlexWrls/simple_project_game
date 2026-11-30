export const CONTROL_ACTIONS = [
    {id: 'moveUp', label: 'Движение вверх', input: 'ArrowUp', defaultCode: 'ArrowUp'},
    {id: 'moveDown', label: 'Движение вниз', input: 'ArrowDown', defaultCode: 'ArrowDown'},
    {id: 'moveLeft', label: 'Движение влево', input: 'ArrowLeft', defaultCode: 'ArrowLeft'},
    {id: 'moveRight', label: 'Движение вправо', input: 'ArrowRight', defaultCode: 'ArrowRight'},
    {id: 'slot1', label: 'Предмет из слота 1', input: '1', defaultCode: 'Digit1'},
    {id: 'slot2', label: 'Предмет из слота 2', input: '2', defaultCode: 'Digit2'},
    {id: 'slot3', label: 'Предмет из слота 3', input: '3', defaultCode: 'Digit3'},
    {id: 'slot4', label: 'Предмет из слота 4', input: '4', defaultCode: 'Digit4'},
    {id: 'startEnter', label: 'Начать / перезапустить', input: 'Enter', defaultCode: 'Enter'},
    {id: 'startSpace', label: 'Дополнительная клавиша запуска', input: ' ', defaultCode: 'Space'},
    {id: 'pause', label: 'Пауза / меню', input: 'Escape', defaultCode: 'Escape'},
    {id: 'previousLevel', label: 'Предыдущий уровень в меню', input: 'z', defaultCode: 'KeyZ'},
    {id: 'nextLevel', label: 'Следующий уровень в меню', input: 'x', defaultCode: 'KeyX'},
    {id: 'muteMusic', label: 'Вкл. / выкл. музыку', input: 'm', defaultCode: 'KeyM'},
];

const STORAGE_KEY = 'space-cat-controls';

export function createDefaultControls() {
    return Object.fromEntries(CONTROL_ACTIONS.map(({id, defaultCode}) => [id, defaultCode]));
}

export function loadControls() {
    const defaults = createDefaultControls();

    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (!saved) return defaults;

        const parsed = JSON.parse(saved);
        const controls = {};
        const usedCodes = new Set();
        for (const {id, defaultCode} of CONTROL_ACTIONS) {
            const code = typeof parsed[id] === 'string' && parsed[id] ? parsed[id] : defaultCode;
            if (usedCodes.has(code)) {
                console.error('В сохранённых настройках управления обнаружены совпадающие клавиши.');
                return defaults;
            }
            controls[id] = code;
            usedCodes.add(code);
        }
        return controls;
    } catch (error) {
        console.error('Не удалось загрузить настройки управления:', error);
        return defaults;
    }
}

export function saveControls(controls) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(controls));
        return true;
    } catch (error) {
        console.error('Не удалось сохранить настройки управления:', error);
        return false;
    }
}

export function formatControlCode(code) {
    const names = {
        ArrowUp: 'UP',
        ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT',
        ArrowRight: 'RIGHT',
        ShiftLeft: 'Shift',
        ShiftRight: 'Shift',
        ControlLeft: 'Ctrl',
        ControlRight: 'Ctrl',
        AltLeft: 'Alt',
        AltRight: 'Alt',
        Space: 'Пробел',
        Escape: 'Esc',
        Enter: 'Enter',
        Backspace: 'Backspace',
        Tab: 'Tab',
    };

    if (names[code]) return names[code];
    if (code.startsWith('Key')) return code.slice(3).toUpperCase();
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
    return code;
}
