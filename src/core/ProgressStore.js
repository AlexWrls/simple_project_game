const completed = new Set();
let total = 0;
// Номера уровней из файла данных могут не совпадать с 1..total
let stageNumbers = null;

const ProgressStore = {
    setTotal(value) {
        total = value;
    },

    getTotal() {
        return total;
    },

    // Список номеров уровней (порядок определяет порядок прохождения)
    setStages(numbers) {
        stageNumbers = Array.isArray(numbers) && numbers.length > 0 ? [...numbers].sort((a, b) => a - b) : null;
        total = stageNumbers ? stageNumbers.length : 0;
    },

    getStages() {
        return stageNumbers ? [...stageNumbers] : null;
    },

    markCompleted(stage) {
        completed.add(stage);
    },

    isCompleted(stage) {
        return completed.has(stage);
    },

    isLast(stage) {
        if (stageNumbers) return stage >= stageNumbers[stageNumbers.length - 1];
        return stage >= total;
    },

    nextAfter(stage) {
        if (!stageNumbers) return Math.min(stage + 1, total);
        const next = stageNumbers.find(number => number > stage);
        return next ?? stageNumbers[stageNumbers.length - 1];
    },

    // Номер первого непройденного уровня, либо последний, если пройдены все
    firstOpen() {
        const list = stageNumbers ?? Array.from({length: total}, (_, index) => index + 1);
        for (const number of list) {
            if (!completed.has(number)) return number;
        }
        return Math.max(list[list.length - 1] ?? 1, 1);
    },

    reset() {
        completed.clear();
    },
};

export default ProgressStore;
