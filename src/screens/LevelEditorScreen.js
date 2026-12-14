import Screen from "./Screen";
import {assetUrl, baseHeight, baseWidth, canvas, ctx} from "../constants";
import {actionForEvent, KEY_ACTIONS} from "../core/KeyBindings";
import {playClickSound} from "../ui/UIButton";
import LevelData from "../core/LevelData";
import {
    collectionForType,
    createEmptyLevel,
    imageForType,
    normalizeLevel,
    OBJECT_COLLECTIONS,
    OBJECT_TYPES,
    PARAM_IMAGES,
    validateLevels,
} from "../core/LevelSchema";

const CELL = 50;
const VIEW_COLS = 24;
const VIEW_ROWS = 17;

// Палитра кистей — вертикальный столбец слева от сетки, сетка сдвинута правее
const PALETTE_COLUMNS = 1;
const PALETTE_CELL = 50;
const PALETTE_ICON = 40;
const PALETTE_STRIP_WIDTH = PALETTE_ICON + 24;
const PALETTE_GAP = 8;

const VIEW_LEFT = PALETTE_STRIP_WIDTH + 20;
const VIEW_TOP = 132;

const SIDEBAR_X = baseWidth - 348;
const SIDEBAR_WIDTH = 324;

const PALETTE_TOP = 74;
// 12 кистей в PALETTE_ORDER, шаг 50 + подпись 15
const PALETTE_HEIGHT = 8 + 36 + 12 * (PALETTE_CELL + 15);
const PARAMS_TOP = Math.max(VIEW_TOP, PALETTE_TOP + PALETTE_HEIGHT + 8);
const PARAMS_HEIGHT = 84;
const LEVELS_TOP = PARAMS_TOP + PARAMS_HEIGHT + 8;
const LEVELS_HEIGHT = 300;
const LEVEL_ROW = 32;
const LEVEL_VISIBLE = 7;

const FORM_TOP = VIEW_TOP + VIEW_ROWS * CELL + 12;
const FORM_LEFT = VIEW_LEFT;
const FIELD_WIDTH = 150;
const DESCRIPTION_WIDTH = VIEW_COLS * CELL - FIELD_WIDTH * 2 - 24;

// Инвентарь уровня ограничен тем, что реально видно на панели во время игры
// (Inventory показывает по одному слоту на тип предмета: ящик, бочка, лестница, пушка)
const MAX_INVENTORY_ITEMS = 4;

// Панель действий — вверху экрана, слева заголовок и список уровней справа
const ACTIONS_Y = 12;
const ACTION_HEIGHT = 42;

const COLORS = {
    bg: '#0c0c1f',
    panel: 'rgba(20, 26, 48, 0.85)',
    panelDark: 'rgba(12, 16, 34, 0.9)',
    panelHover: 'rgba(45, 70, 120, 0.85)',
    panelBorder: 'rgba(105, 209, 227, 0.35)',
    grid: 'rgba(105, 209, 227, 0.10)',
    gridMajor: 'rgba(105, 209, 227, 0.22)',
    hover: 'rgba(160, 240, 255, 0.22)',
    text: '#dbe7ff',
    textMuted: 'rgba(200, 214, 245, 0.6)',
    accent: '#69d1e3',
    accentBright: '#aef4ff',
    good: '#8ef0a6',
    bad: '#ff8080',
};

const PALETTE_ORDER = ['wall', 'sand', 'ladder', 'box', 'button', 'gate', 'portal', 'item', 'player', 'target', 'eraser'];
const DRAW_ORDER = ['sands', 'ladders', 'walls', 'boxes', 'buttons', 'gates', 'portals', 'guns', 'items'];
const INVENTORY_KEYS = ['box', 'barrel', 'ladder', 'gun'];

const TYPE_FOR_COLLECTION = {
    walls: 'wall',
    sands: 'sand',
    ladders: 'ladder',
    boxes: 'box',
    buttons: 'button',
    gates: 'gate',
    portals: 'portal',
    items: 'item',
    guns: 'gun',
};

const ACTIONS = [
    {key: 'prev', label: '◀'},
    {key: 'next', label: '▶'},
    {key: 'new', label: 'Новый'},
    {key: 'delete', label: 'Удалить'},
    {key: 'form', label: 'Свойства'},
    {key: 'test', label: 'Проверить'},
    {key: 'exportOne', label: 'Скачать уровень'},
    {key: 'exportAll', label: 'Скачать levels.json'},
];

// Экран конструктора уровней: редактирование данных уровня на сетке,
// экспорт/импорт JSON и запуск уровня для проверки.
export default class LevelEditorScreen extends Screen {
    // Кадр рисуется только при изменениях: 1200×1000 в каждом rAF — лишняя нагрузка
    staticDraw = true;
    levels = [];
    activeIndex = 0;
    brush = {type: 'wall', params: {}};
    hoverCell = null;
    hoveredPalette = null;
    hoveredParam = null;
    hoveredLevel = null;
    hoverKey = null;
    notice = '';
    noticeIsError = false;
    noticeTimer = null;
    images = new Map();
    iconImages = new Map();
    paletteRects = [];
    paramRects = [];
    levelRects = [];
    buttonRects = {};
    overlay = null;
    overlayWidth = 0;

    constructor(router) {
        super();
        this.router = router;
        this.handleViewportChange = this.handleViewportChange.bind(this);
    }

    enter({levelNumber} = {}) {
        // Копия уровней приводится к актуальной схеме: высота остаётся только
        // у лестниц, у остальных спрайтов она не нужна
        this.levels = LevelData.all().map(level => dropHeights(JSON.parse(JSON.stringify(level))));
        if (this.levels.length === 0) {
            this.levels.push(createEmptyLevel(1));
        }
        const index = levelNumber ? this.levels.findIndex(level => level.number === levelNumber) : 0;
        this.activeIndex = index === -1 ? 0 : Math.min(index, this.levels.length - 1);
        this.selectBrush('wall');
        this.notice = '';
        this.hoverCell = null;
        this.createImages();
        this.buildOverlay();
        // Поля правки пока не активны: появляются по кнопке/клавише, чтобы не мешать рисованию
        this.setOverlayActive(false);
        window.addEventListener('resize', this.handleViewportChange);
        window.addEventListener('scroll', this.handleViewportChange);
        this.handleViewportChange();
        this.syncOverlay(true);
        this.invalidate();
    }

    exit() {
        if (this.noticeTimer !== null) {
            clearTimeout(this.noticeTimer);
            this.noticeTimer = null;
        }
        window.removeEventListener('resize', this.handleViewportChange);
        window.removeEventListener('scroll', this.handleViewportChange);
        if (this.overlay) {
            this.overlay.root.remove();
            this.overlay = null;
        }
        canvas.style.cursor = 'default';
    }

    get level() {
        return this.levels[this.activeIndex] ?? null;
    }

    createImages() {
        this.images.clear();
        for (const [type, config] of Object.entries(OBJECT_TYPES)) {
            if (!config.palette) continue;
            const image = new Image();
            image.src = assetUrl(config.palette);
            this.images.set(type, image);
        }
    }

    // Иконка кисти: для «ящика» и «бочки» — соответствующий спрайт из resources
    iconFor(type, params = {}) {
        // Кисти с выбором цвета (кнопка, ворота) получают спрайт под свой цвет
        const config = OBJECT_TYPES[type];
        const path = imageForType(type, params) ?? config?.palette;
        if (!path) return null;
        const cacheKey = `icon:${path}`;
        if (this.iconImages.has(cacheKey)) return this.iconImages.get(cacheKey);
        const image = new Image();
        image.src = assetUrl(path);
        this.iconImages.set(cacheKey, image);
        return image;
    }

    // Иконка варианта параметра (тип предмета у кисти «Предмет» и «Ящик/Бочка»)
    paramIcon(type, param, value) {
        const path = PARAM_IMAGES[type]?.[param]?.[value];
        if (!path) return null;
        const cacheKey = `param:${type}:${param}:${value}`;
        if (this.iconImages.has(cacheKey)) return this.iconImages.get(cacheKey);
        const image = new Image();
        image.src = assetUrl(path);
        this.iconImages.set(cacheKey, image);
        return image;
    }

    // ------------------------- DOM overlay -----------------------------

    buildOverlay() {
        if (this.overlay) {
            this.overlay.root.remove();
            this.overlay = null;
        }
        const host = canvas.parentElement ?? document.body;
        if (getComputedStyle(host).position === 'static') {
            host.style.position = 'relative';
        }

        // Оверлей прозрачен (не перекрывает canvas) и виден только в момент редактирования
        const root = document.createElement('div');
        Object.assign(root.style, {
            position: 'absolute',
            left: '0',
            top: '0',
            pointerEvents: 'none',
            zIndex: '10',
            fontFamily: '"Comic Sans MS", cursive, sans-serif',
            opacity: '0',
            transition: 'opacity 0.12s linear',
        });

        const idInput = createInput('text');
        const numberInput = createInput('number');
        numberInput.min = '1';
        const description = document.createElement('textarea');
        styleField(description);
        description.style.height = '46px';
        description.style.resize = 'none';

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'application/json,.json';
        fileInput.style.display = 'none';

        const inventoryInputs = new Map();
        INVENTORY_KEYS.forEach(key => {
            const input = createInput('number');
            input.min = '0';
            input.style.width = '54px';
            inventoryInputs.set(key, input);
        });

        const idField = field('Id', idInput);
        const numberField = field('Номер', numberInput);
        const descriptionField = field('Описание', description);
        const inventoryField = field('Инвентарь: ящик / бочка / лестница / пушка',
            row([...inventoryInputs.values()]));

        root.append(idField.root, numberField.root, descriptionField.root, inventoryField.root, fileInput);
        host.appendChild(root);

        const fields = {idField, numberField, descriptionField, inventoryField};
        this.overlay = {root, idInput, numberInput, description, inventoryInputs, fileInput, fields, host, active: null};

        const markDirty = () => this.invalidate();
        idInput.addEventListener('input', () => {
            if (this.level) this.level.id = idInput.value.trim();
            markDirty();
        });
        numberInput.addEventListener('change', () => {
            if (!this.level) return;
            const value = Math.max(1, Math.round(Number(numberInput.value) || 1));
            this.level.number = value;
            numberInput.value = String(value);
            markDirty();
        });
        description.addEventListener('input', () => {
            if (this.level) this.level.description = description.value;
            markDirty();
        });
        inventoryInputs.forEach((input, key) => {
            input.addEventListener('change', () => {
                if (!this.level) return;
                const max = this.inventoryLimit();
                let value = Math.max(0, Math.round(Number(input.value) || 0));
                if (value > max) {
                    value = max;
                    this.showNotice(`Инвентарь ограничен: не больше ${max} предметов`, true);
                }
                this.level.inventory[key] = value;
                input.value = String(value);
                markDirty();
            });
        });
        fileInput.addEventListener('change', () => {
            const file = fileInput.files?.[0];
            if (file) {
                // Оверлей скрыт — применяем выбранный файл и закрываем форму
                this.setOverlayActive(false);
                this.importFromFile(file);
            }
            fileInput.value = '';
        });
    }

    // Показывать поля только в режиме ввода: в обычном режиме оверлей не мешает курсору
    setOverlayActive(active) {
        if (!this.overlay) return;
        if (this.overlay.active === active) return;
        this.overlay.active = active;
        this.overlay.root.style.opacity = active ? '1' : '0';
        // Скрытый оверлей не должен ловить события мыши над canvas
        Object.values(this.overlay.fields).forEach(entry => {
            entry.root.style.pointerEvents = active ? 'auto' : 'none';
        });
        if (active) {
            this.syncOverlay(true);
        } else {
            const focused = document.activeElement;
            if (focused && this.overlay.root.contains(focused)) focused.blur();
        }
        this.invalidate();
    }

    openForm() {
        this.setOverlayActive(true);
        this.overlay?.idInput.focus();
        this.overlay?.idInput.select();
    }

    toggleForm() {
        if (this.overlay?.active) {
            this.setOverlayActive(false);
        } else {
            this.openForm();
        }
    }

    handleViewportChange() {
        if (!this.overlay) return;
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0) return;
        const scale = rect.width / canvas.width;
        if (this.overlayWidth === rect.width) return;
        this.overlayWidth = rect.width;
        const {root, fields} = this.overlay;
        Object.assign(root.style, {
            left: `${rect.left + window.scrollX}px`,
            top: `${rect.top + window.scrollY}px`,
            width: `${canvas.width}px`,
            height: `${canvas.height}px`,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
        });

        placeField(fields.idField, FORM_LEFT, FORM_TOP, FIELD_WIDTH);
        placeField(fields.numberField, FORM_LEFT + FIELD_WIDTH + 12, FORM_TOP, FIELD_WIDTH);
        placeField(fields.descriptionField, FORM_LEFT + (FIELD_WIDTH + 12) * 2, FORM_TOP, DESCRIPTION_WIDTH);
        placeField(fields.inventoryField, FORM_LEFT, FORM_TOP + 62, VIEW_COLS * CELL);
    }

    // force — перезаписать и активное поле (после смены уровня)
    syncOverlay(force = false) {
        if (!this.overlay || !this.level) return;
        const {idInput, numberInput, description, inventoryInputs} = this.overlay;
        const check = element => force || document.activeElement !== element;
        if (check(idInput)) idInput.value = this.level.id ?? '';
        if (check(numberInput)) numberInput.value = String(this.level.number ?? 1);
        if (check(description)) description.value = this.level.description ?? '';
        inventoryInputs.forEach((input, key) => {
            if (check(input)) input.value = String(this.level.inventory?.[key] ?? 0);
        });
    }

    update() {
        if (this.overlay && this.overlayWidth !== canvas.getBoundingClientRect().width) {
            this.handleViewportChange();
            this.invalidate();
        }
    }

    // --------------------------- Отрисовка ------------------------------

    draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = COLORS.bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        this.paletteRects = [];
        this.paramRects = [];
        this.levelRects = [];
        this.buttonRects = {};

        this.drawHeader();
        this.drawGrid();
        this.drawPreview();
        this.drawPalette();
        this.drawParams();
        this.drawLevelList();
        this.drawActions();
        this.drawFormLabels();
        this.drawNotice();
    }

    drawHeader() {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = COLORS.accent;
        ctx.font = '22px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Конструктор уровней', VIEW_LEFT, ACTIONS_Y + ACTION_HEIGHT + 24);

        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '15px "Comic Sans MS", cursive, sans-serif';
        const level = this.level;
        const label = level ? `Уровень ${level.number} · ${level.id}` : 'Уровень не выбран';
        ctx.fillText(label, VIEW_LEFT + 250, ACTIONS_Y + ACTION_HEIGHT + 24);

        ctx.textAlign = 'right';
        ctx.font = '14px "Comic Sans MS", cursive, sans-serif';
        ctx.fillText('Esc — в меню · ЛКМ поставить · ПКМ удалить', VIEW_LEFT + VIEW_COLS * CELL, ACTIONS_Y + ACTION_HEIGHT + 24);
        ctx.restore();
    }

    drawGrid() {
        ctx.save();
        ctx.fillStyle = '#10142c';
        ctx.fillRect(VIEW_LEFT, VIEW_TOP, VIEW_COLS * CELL, VIEW_ROWS * CELL);

        ctx.lineWidth = 1;
        for (let i = 0; i <= VIEW_COLS; i++) {
            ctx.strokeStyle = i % 5 === 0 ? COLORS.gridMajor : COLORS.grid;
            line(ctx, VIEW_LEFT + i * CELL, VIEW_TOP, VIEW_LEFT + i * CELL, VIEW_TOP + VIEW_ROWS * CELL);
        }
        for (let j = 0; j <= VIEW_ROWS; j++) {
            ctx.strokeStyle = j % 5 === 0 ? COLORS.gridMajor : COLORS.grid;
            line(ctx, VIEW_LEFT, VIEW_TOP + j * CELL, VIEW_LEFT + VIEW_COLS * CELL, VIEW_TOP + j * CELL);
        }

        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '11px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let i = 0; i < VIEW_COLS; i += 2) {
            ctx.fillText(`${i}`, VIEW_LEFT + i * CELL + CELL / 2, VIEW_TOP - 4);
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let j = 0; j < VIEW_ROWS; j += 2) {
            ctx.fillText(`${j}`, VIEW_LEFT - 4, VIEW_TOP + j * CELL + CELL / 2);
        }

        ctx.lineWidth = 2;
        ctx.strokeStyle = COLORS.panelBorder;
        ctx.strokeRect(VIEW_LEFT, VIEW_TOP, VIEW_COLS * CELL, VIEW_ROWS * CELL);
        ctx.restore();
    }

    drawPreview() {
        const level = this.level;
        if (!level) return;
        ctx.save();
        ctx.translate(VIEW_LEFT, VIEW_TOP);
        ctx.scale(CELL / 60, CELL / 60);

        for (const collection of DRAW_ORDER) {
            (level[collection] ?? []).forEach(data => this.drawPrefab(collection, data));
        }
        this.drawCellMarker(level.target, '#ffd166', 'Ц');
        this.drawCellMarker(level.player, '#4f9dff', 'И');
        ctx.restore();

        const cell = this.hoverCell;
        if (!cell) return;
        // Кисть растягивается как в игре: стена и песок — вправо; лестница
        // ставится одним квадратом, длина набирается кликами вниз
        const config = OBJECT_TYPES[this.brush.type];
        const size = this.brushSize();
        let w = size.w;
        let h = size.h;
        if (config?.stretch) h = 1;
        if (config?.stretch === 'vertical') w = 1;
        ctx.save();
        ctx.fillStyle = COLORS.hover;
        ctx.fillRect(VIEW_LEFT + cell.x * CELL, VIEW_TOP + cell.y * CELL, CELL * w, CELL * h);
        ctx.strokeStyle = COLORS.accentBright;
        ctx.lineWidth = 2;
        ctx.strokeRect(VIEW_LEFT + cell.x * CELL + 1, VIEW_TOP + cell.y * CELL + 1, CELL * w - 2, CELL * h - 2);
        ctx.restore();
    }

    drawPrefab(collection, data) {
        const config = OBJECT_TYPES[TYPE_FOR_COLLECTION[collection]] ?? OBJECT_TYPES.wall;
        const x = data.x * 60;
        const y = data.y * 60;
        const w = (data.w ?? 1) * 60;
        const h = CELL;
        const image = this.imageFor(collection, data);
        if (image && image.complete && image.naturalWidth > 0) {
                ctx.drawImage(image, x, y, w, h);
        } else {
            ctx.fillStyle = data.color ?? '#888';
            ctx.fillRect(x, y, w, h * (config.stretch === 'vertical' ? (data.h ?? 1) : 1));
        }
        const param = data.type ?? data.kind;
        if (param) {
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(x + 2, y + 2, 40, 14);
            ctx.fillStyle = COLORS.text;
            ctx.font = '10px "Comic Sans MS", cursive, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(String(param), x + 5, y + 4);
            ctx.restore();
        }
    }

    // Спрайт должен соответствовать длине объекта: ground/2.png — две клетки.
    imageFor(collection, data) {
        const type = TYPE_FOR_COLLECTION[collection] ?? 'wall';
        const path = imageForType(type, data);
        if (!path) return null;

        const length = data.w ?? 1;
        const cacheKey = `${path}:${length}`;
        if (this.iconImages.has(cacheKey)) return this.iconImages.get(cacheKey);

        // У кнопки и ворот спрайт зависит от цвета и по длине не растягивается
        const sized = /\/\d+\.png$/.test(path) ? path.replace(/\/\d+\.png$/, `/${length}.png`) : path;
        const image = new Image();
        image.src = assetUrl(sized);
        this.iconImages.set(cacheKey, image);
        image.onerror = () => {
            // Своего спрайта такой длины нет (например, объект длиннее 15 клеток) —
            // остаётся базовый спрайт из палитры, растянутый на нужный размер
            const fallbackImage = new Image();
            fallbackImage.src = assetUrl(path);
            this.iconImages.set(cacheKey, fallbackImage);
        };
        return image;
    }

    drawCellMarker(cell, color, letter) {
        if (!cell) return;
        const x = cell.x * 60;
        const y = cell.y * 60;
        drawMarkerSquare(x, y, 60, color, letter);
    }

    drawPalette() {
        // Вертикальная лента кистей у левого края: все кисти в один столбец
        const stripX = PALETTE_GAP;
        panel(stripX, PALETTE_TOP, PALETTE_STRIP_WIDTH, PALETTE_HEIGHT);
        ctx.save();
        ctx.fillStyle = COLORS.text;
        ctx.font = '14px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Кисти', stripX + PALETTE_STRIP_WIDTH / 2, PALETTE_TOP + 6);

        PALETTE_ORDER.forEach((type, index) => {
            const col = index % PALETTE_COLUMNS;
            const row = Math.floor(index / PALETTE_COLUMNS);
            const x = stripX + (PALETTE_STRIP_WIDTH - PALETTE_ICON) / 2 + col * PALETTE_CELL;
            const y = PALETTE_TOP + 26 + row * (PALETTE_CELL + 15);
            const rect = {x, y, width: PALETTE_ICON, height: PALETTE_ICON, type};
            this.paletteRects.push(rect);

            const active = this.brush.type === type;
            const hovered = this.hoveredPalette === type;
            ctx.beginPath();
            roundRect(ctx, x, y, PALETTE_ICON, PALETTE_ICON, 8);
            ctx.fillStyle = active ? 'rgba(105, 209, 227, 0.25)' : (hovered ? COLORS.panelHover : COLORS.panelDark);
            ctx.fill();
            ctx.lineWidth = active ? 2.5 : 1.5;
            ctx.strokeStyle = active ? COLORS.accentBright : COLORS.panelBorder;
            ctx.stroke();

            if (type === 'eraser') {
                ctx.strokeStyle = active ? COLORS.accentBright : COLORS.textMuted;
                ctx.lineWidth = 2;
                ctx.strokeRect(x + 12, y + 12, 16, 16);
            } else if (type === 'target') {
                // Цель на карте — жёлтый квадрат с буквой «Ц», тем же иконка в палитре
                drawMarkerSquare(x + 4, y + 4, PALETTE_ICON - 8, '#ffd166', 'Ц');
            } else {
                const image = this.iconFor(type, this.brush.params);
                if (image && image.complete && image.naturalWidth > 0) {
                    ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight, x + 4, y + 4, PALETTE_ICON - 8, PALETTE_ICON - 8);
                } else {
                    ctx.fillStyle = COLORS.panelBorder;
                    ctx.fillRect(x + 4, y + 4, PALETTE_ICON - 8, PALETTE_ICON - 8);
                }
            }
            ctx.fillStyle = active ? COLORS.accentBright : COLORS.text;
            ctx.font = '10px "Comic Sans MS", cursive, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(OBJECT_TYPES[type].label, x + PALETTE_ICON / 2, y + PALETTE_ICON + 2);
        });
        ctx.restore();
    }

    drawParams() {
        const config = OBJECT_TYPES[this.brush.type];
        const top = PARAMS_TOP;
        if (!config?.params) return;
        panel(SIDEBAR_X, top, SIDEBAR_WIDTH, PARAMS_HEIGHT);
        ctx.save();
        ctx.fillStyle = COLORS.text;
        ctx.font = '14px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`Параметр: ${config.label}`, SIDEBAR_X + 14, top + 10);

        let x = SIDEBAR_X + 12;
        let y = top + 36;
        for (const [param, values] of Object.entries(config.params)) {
            const current = this.brush.params?.[param] ?? values[0];
            for (const value of values) {
                const image = this.paramIcon(this.brush.type, param, value);
                // Варианты с картинкой рисуются плиткой: иконка + подпись
                const width = image ? 52 : value.length * 9 + 24;
                if (x + width > SIDEBAR_X + SIDEBAR_WIDTH - 12) {
                    x = SIDEBAR_X + 12;
                    y += 32;
                }
                this.paramRects.push({x, y, width, height: 26, param, value});
                const active = current === value;
                const hovered = this.hoveredParam?.param === param && this.hoveredParam?.value === value;
                ctx.beginPath();
                roundRect(ctx, x, y, width, 26, 7);
                ctx.fillStyle = active ? 'rgba(105, 209, 227, 0.25)' : (hovered ? COLORS.panelHover : COLORS.panelDark);
                ctx.fill();
                ctx.lineWidth = active ? 2 : 1;
                ctx.strokeStyle = active ? COLORS.accentBright : COLORS.panelBorder;
                ctx.stroke();
                if (image && image.complete && image.naturalWidth > 0) {
                    ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight, x + 3, y + 3, 20, 20);
                    ctx.fillStyle = active ? '#ffffff' : COLORS.text;
                    ctx.font = '10px "Comic Sans MS", cursive, sans-serif';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(value.slice(0, 3), x + 26, y + 14);
                } else {
                    ctx.fillStyle = active ? '#ffffff' : COLORS.text;
                    ctx.font = '12px "Comic Sans MS", cursive, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(value, x + width / 2, y + 14);
                }
                x += width + 8;
            }
        }
        ctx.restore();
    }

    drawLevelList() {
        panel(SIDEBAR_X, LEVELS_TOP, SIDEBAR_WIDTH, LEVELS_HEIGHT);
        ctx.save();
        ctx.fillStyle = COLORS.text;
        ctx.font = '17px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`Уровни (${this.levels.length})`, SIDEBAR_X + 14, LEVELS_TOP + 10);

        // Активный уровень всегда виден в списке
        const start = Math.max(0, Math.min(this.activeIndex - Math.floor(LEVEL_VISIBLE / 2), this.levels.length - LEVEL_VISIBLE));
        const visible = this.levels.slice(start, start + LEVEL_VISIBLE);
        visible.forEach((level, offset) => {
            const index = start + offset;
            const y = LEVELS_TOP + 38 + offset * LEVEL_ROW;
            this.levelRects.push({x: SIDEBAR_X + 12, y, width: SIDEBAR_WIDTH - 24, height: LEVEL_ROW - 4, index});
            const active = index === this.activeIndex;
            const hovered = this.hoveredLevel === index;
            ctx.fillStyle = active ? 'rgba(105, 209, 227, 0.25)' : (hovered ? COLORS.panelHover : 'transparent');
            ctx.fillRect(SIDEBAR_X + 12, y, SIDEBAR_WIDTH - 24, LEVEL_ROW - 4);
            ctx.fillStyle = active ? COLORS.accentBright : COLORS.text;
            ctx.font = '14px "Comic Sans MS", cursive, sans-serif';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${level.number}. ${level.id}`, SIDEBAR_X + 20, y + (LEVEL_ROW - 4) / 2);
        });
        ctx.restore();
    }

    drawActions() {
        let x = VIEW_LEFT;
        for (const action of ACTIONS) {
            const width = measureActionWidth(action.label);
            const rect = {x, y: ACTIONS_Y, width, height: ACTION_HEIGHT};
            this.buttonRects[action.key] = rect;
            const hovered = this.hoverKey === action.key;
            const disabled = this.isActionDisabled(action.key);
            ctx.save();
            ctx.beginPath();
            roundRect(ctx, x, ACTIONS_Y, width, ACTION_HEIGHT, 10);
            ctx.fillStyle = disabled ? 'rgba(20, 26, 48, 0.5)' : (hovered ? COLORS.panelHover : COLORS.panel);
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = COLORS.panelBorder;
            ctx.stroke();
            ctx.fillStyle = disabled ? COLORS.textMuted : COLORS.text;
            ctx.font = '15px "Comic Sans MS", cursive, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(action.label, x + width / 2, ACTIONS_Y + ACTION_HEIGHT / 2 + 1);
            ctx.restore();
            x += width + 8;
        }

        const importRect = {x, y: ACTIONS_Y, width: measureActionWidth('Импорт файла'), height: ACTION_HEIGHT};
        this.buttonRects.import = importRect;
        const hovered = this.hoverKey === 'import';
        ctx.save();
        ctx.beginPath();
        roundRect(ctx, importRect.x, ACTIONS_Y, importRect.width, ACTION_HEIGHT, 10);
        ctx.fillStyle = hovered ? COLORS.panelHover : COLORS.panel;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = COLORS.panelBorder;
        ctx.stroke();
        ctx.fillStyle = COLORS.text;
        ctx.font = '15px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Импорт файла', importRect.x + importRect.width / 2, ACTIONS_Y + ACTION_HEIGHT / 2 + 1);
        ctx.restore();

        // Счётчик уровней рядом со стрелками переключения
        const prev = this.buttonRects.prev;
        if (prev) {
            ctx.save();
            ctx.fillStyle = COLORS.textMuted;
            ctx.font = '14px "Comic Sans MS", cursive, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${this.activeIndex + 1} / ${this.levels.length}`, importRect.x + importRect.width + 16, ACTIONS_Y + ACTION_HEIGHT / 2 + 1);
            ctx.restore();
        }
    }

    drawFormLabels() {
        ctx.save();
        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '12px "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Id', FORM_LEFT, FORM_TOP - 4);
        ctx.fillText('Номер', FORM_LEFT + FIELD_WIDTH + 12, FORM_TOP - 4);
        ctx.fillText('Описание', FORM_LEFT + (FIELD_WIDTH + 12) * 2, FORM_TOP - 4);
        ctx.fillText('Инвентарь: ящик / бочка / лестница / пушка', FORM_LEFT, FORM_TOP + 58);
        ctx.fillText(`Предметы на карте: ${this.itemsUsed()} из ${MAX_INVENTORY_ITEMS}`, FORM_LEFT + 420, FORM_TOP + 58);
        ctx.restore();
    }

    drawNotice() {
        if (!this.notice) return;
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.noticeIsError ? COLORS.bad : COLORS.good;
        ctx.font = '16px "Comic Sans MS", cursive, sans-serif';
        const bottom = baseHeight - 24;
        ctx.fillText(this.notice, VIEW_LEFT, bottom);
        ctx.restore();
    }

    brushSize() {
        const config = OBJECT_TYPES[this.brush.type];
        if (!config || config.toolOnly || config.single) return {w: 1, h: 1};
        return {w: 1, h: 1};
    }

    // Предел инвентаря: столько предметов уровня реально можно взять с собой
    // (Inventory хранит их в одном ряду на панели, лишние не помещаются)
    inventoryLimit() {
        return MAX_INVENTORY_ITEMS;
    }

    itemsUsed() {
        return this.level?.items?.length ?? 0;
    }

    // ------------------------------ Ввод --------------------------------

    cellAt(x, y) {
        const col = Math.floor((x - VIEW_LEFT) / CELL);
        const row = Math.floor((y - VIEW_TOP) / CELL);
        if (col < 0 || row < 0 || col >= VIEW_COLS || row >= VIEW_ROWS) return null;
        return {x: col, y: row};
    }

    handleMouseMove(x, y) {
        const palette = this.paletteRects.find(rect => inside(rect, x, y)) ?? null;
        const param = this.paramRects.find(rect => inside(rect, x, y)) ?? null;
        const level = this.levelRects.find(rect => inside(rect, x, y)) ?? null;
        const button = this.buttonAt(x, y);

        const next = {
            hoveredPalette: palette?.type ?? null,
            hoveredParam: param ? {param: param.param, value: param.value} : null,
            hoveredLevel: level?.index ?? null,
            hoverKey: button,
            hoverCell: (palette || param || level || button) ? null : this.cellAt(x, y),
        };
        // Кадр нужен только когда меняется подсветка — иначе движение мыши бесплатно
        const changed = Object.keys(next).some(key => {
            const current = this[key];
            const value = next[key];
            if (key === 'hoverCell') {
                return (current?.x ?? null) !== (value?.x ?? null)
                    || (current?.y ?? null) !== (value?.y ?? null);
            }
            if (key === 'hoveredParam') {
                return (current?.param ?? null) !== (value?.param ?? null)
                    || (current?.value ?? null) !== (value?.value ?? null);
            }
            return current !== value;
        });
        if (!changed) return;
        Object.assign(this, next);

        const clickable = !!(palette || param || level || button);
        canvas.style.cursor = clickable ? 'pointer' : (this.hoverCell ? 'crosshair' : 'default');
        this.invalidate();
    }

    handleClick(x, y) {
        const palette = this.paletteRects.find(rect => inside(rect, x, y));
        if (palette) {
            playClickSound();
            this.selectBrush(palette.type);
            return true;
        }
        const param = this.paramRects.find(rect => inside(rect, x, y));
        if (param) {
            playClickSound();
            this.brush.params = {...this.brush.params, [param.param]: param.value};
            this.invalidate();
            return true;
        }
        const level = this.levelRects.find(rect => inside(rect, x, y));
        if (level) {
            playClickSound();
            this.openLevelAt(level.index);
            return true;
        }
        const button = this.buttonAt(x, y);
        if (button) {
            this.handleAction(button);
            return true;
        }
        const cell = this.cellAt(x, y);
        if (cell) {
            this.placeAt(cell.x, cell.y);
            return true;
        }
        return false;
    }

    // Правый клик по сетке — удаление (дублирует ластик, не меняя выбранную кисть)
    handleRightClick(x, y) {
        const cell = this.cellAt(x, y);
        if (!cell) return false;
        this.eraseAt(cell.x, cell.y);
        return true;
    }

    handleKeyDown(event) {
        const active = document.activeElement;
        // В полях ввода клавиши переключения не перехватываем
        const inField = active && active !== document.body;
        if (!inField && (event.key === '[' || event.key === ']')) {
            this.openLevelAt(this.activeIndex + (event.key === '[' ? -1 : 1));
            return true;
        }
        const action = actionForEvent(event);
        if (action === KEY_ACTIONS.PAUSE || event.key === 'Escape') {
            if (inField) {
                active.blur();
                return true;
            }
            this.router.openWelcome();
            return true;
        }
        return false;
    }

    buttonAt(x, y) {
        for (const [key, rect] of Object.entries(this.buttonRects)) {
            if (inside(rect, x, y)) return key;
        }
        return null;
    }

    selectBrush(type) {
        const config = OBJECT_TYPES[type];
        const params = {};
        if (config?.params) {
            for (const [param, values] of Object.entries(config.params)) {
                const current = this.brush.params?.[param];
                params[param] = values.includes(current) ? current : values[0];
            }
        }
        this.brush = {type, params};
    }

    placeAt(cx, cy) {
        const level = this.level;
        if (!level) return;
        const type = this.brush.type;

        if (type === 'eraser') {
            this.eraseAt(cx, cy);
            return;
        }
        if (type === 'player') {
            level.player = {x: cx, y: cy};
            playClickSound();
            return;
        }
        if (type === 'target') {
            level.target = {x: cx, y: cy};
            playClickSound();
            return;
        }

        const collection = collectionForType(type);
        const config = OBJECT_TYPES[type];
        if (!collection || !config) return;

        const defaults = config.defaults ?? {};
        const obj = {
            x: cx,
            y: cy,
            w: defaults.w ?? 1,
            color: defaults.color ?? '#888',
        };
        if (config.params) {
            for (const [param, values] of Object.entries(config.params)) {
                obj[param] = this.brush.params?.[param] ?? defaults[param] ?? values[0];
            }
        }

        // Та же клетка с тем же объектом уже есть — повторный клик ничего не меняет
        const list = level[collection];
        const existing = list.find(item => coversCell(item, cx, cy));
        if (existing && sameObject(existing, obj, cx, cy)) {
            return;
        }

        // Предметов на карте не может быть больше, чем помещается в инвентарь
        if (type === 'item' && !existing && this.itemsUsed() >= MAX_INVENTORY_ITEMS) {
            this.showNotice(`Предметов не больше ${MAX_INVENTORY_ITEMS} — столько слотов в инвентаре`, true);
            return;
        }

        // Клетки, где объект уже стоит, заменяются; затем соседние однотипные
        // прямоугольники сливаются — так уровни остаются компактными, как в levels.json
        // Список меняем на месте: level[collection] может ссылаться на тот же массив
        for (let i = list.length - 1; i >= 0; i--) {
            if (overlapsObject(list[i], obj)) list.splice(i, 1);
        }
        list.push(obj);
        mergeRects(list, collection);
        playClickSound();
    }

    eraseAt(cx, cy) {
        const level = this.level;
        if (!level) return;
        // Верхний слой по порядку отрисовки стирается первым
        for (const collection of [...DRAW_ORDER].reverse()) {
            const list = level[collection];
            // Стирается одна клетка, остаток большого прямоугольника распадается на куски
            const next = [];
            let erased = false;
            for (const item of list) {
                if (erased || !coversCell(item, cx, cy)) {
                    next.push(item);
                    continue;
                }
                erased = true;
                const w = item.w ?? 1;
                const h = item.h ?? 1;
                if (w > 1 || h > 1) {
                    next.push(...cutCell(item, cx, cy, stretchOf(collection)));
                }
            }
            if (erased) {
                // Массив уровня обновляем на месте, чтобы ссылки не разъезжались
                level[collection] = next;
                mergeRects(next, collection);
                playClickSound();
                return;
            }
        }
    }

    // --------------------------- Действия -------------------------------

    handleAction(key) {
        playClickSound();
        switch (key) {
            case 'prev':
                this.openLevelAt(this.activeIndex - 1);
                break;
            case 'next':
                this.openLevelAt(this.activeIndex + 1);
                break;
            case 'new':
                this.addLevel();
                break;
            case 'delete':
                this.deleteLevel();
                break;
            case 'form':
                this.toggleForm();
                break;
            case 'test':
                this.testLevel();
                break;
            case 'exportOne':
                this.exportOne();
                break;
            case 'exportAll':
                this.exportAll();
                break;
            case 'import':
                this.overlay?.fileInput.click();
                break;
            default:
                break;
        }
    }

    // Переключение уровней: стрелки в шапке, список справа и клавиши [ ]
    isActionDisabled(key) {
        if (key === 'delete') return this.levels.length <= 1;
        if (key === 'prev') return this.activeIndex <= 0;
        if (key === 'next') return this.activeIndex >= this.levels.length - 1;
        return false;
    }

    openLevelAt(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.levels.length) return false;
        if (index === this.activeIndex) return true;
        this.activeIndex = index;
        // Поля свойств переезжают на выбранный уровень
        this.syncOverlay(true);
        this.invalidate();
        return true;
    }

    addLevel() {
        const number = this.levels.reduce((max, level) => Math.max(max, level.number), 0) + 1;
        let id = `level-${number}`;
        let suffix = 1;
        while (this.levels.some(level => level.id === id)) {
            id = `level-${number}-${suffix++}`;
        }
        const level = createEmptyLevel(number, id);
        level.player = {x: 2, y: 2};
        level.target = {x: 5, y: 2};
        level.walls.push({x: 1, y: 3, w: 6, h: 1, color: 'rgba(2,138,12,1)'});
        this.levels.push(level);
        this.activeIndex = this.levels.length - 1;
        this.showNotice(`Добавлен уровень ${number}`);
    }

    deleteLevel() {
        if (this.levels.length <= 1) return;
        const removed = this.levels.splice(this.activeIndex, 1)[0];
        this.activeIndex = Math.max(0, Math.min(this.activeIndex, this.levels.length - 1));
        this.showNotice(`Удалён уровень ${removed.id}`);
    }

    testLevel() {
        const errors = this.validateActive();
        if (errors.length) {
            this.showNotice(`Ошибка: ${errors[0].message}`, true);
            return;
        }
        const level = this.normalizedActive();
        this.router.openLevel({levelData: level, origin: 'editor', stage: level.number});
    }

    exportOne() {
        const errors = this.validateActive();
        if (errors.length) {
            this.showNotice(`Ошибка: ${errors[0].message}`, true);
            return;
        }
        const level = this.normalizedActive();
        downloadJson(level, `${level.id || `level-${level.number}`}.json`);
        this.showNotice('Уровень скачан');
    }

    exportAll() {
        const payload = {version: 1, levels: this.normalizedLevels()};
        const errors = validateLevels(payload);
        if (errors.length) {
            this.showNotice(`Ошибка: ${errors[0].message}`, true);
            return;
        }
        downloadJson(payload, 'levels.json');
        this.showNotice('Набор уровней скачан — положите файл в resource/levels/');
    }

    importFromFile(file) {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const raw = JSON.parse(String(reader.result));
                const isSet = !Array.isArray(raw) && Array.isArray(raw.levels);
                const levels = Array.isArray(raw) ? raw : raw?.levels;
                if (!Array.isArray(levels) || levels.length === 0) {
                    throw new Error('в файле нет уровней');
                }
                const errors = validateLevels({version: 1, levels});
                if (errors.length) {
                    this.showNotice(`Импорт отклонён: ${errors[0].message}`, true);
                    return;
                }
                this.applyImported(levels, isSet);
            } catch (error) {
                this.showNotice(`Импорт отклонён: ${error.message}`, true);
            }
        };
        reader.onerror = () => this.showNotice('Не удалось прочитать файл', true);
        reader.readAsText(file);
    }

    applyImported(levels, isSet) {
        const normalized = levels.map((level, index) => dropHeights(normalizeLevel(level, index)));
        if (!isSet) {
            // Одиночный уровень заменяет активный
            this.levels[this.activeIndex] = normalized[0];
            this.showNotice(`Загружен уровень ${normalized[0].id}`);
        } else {
            this.levels = normalized;
            this.activeIndex = 0;
            this.showNotice(`Загружено уровней: ${normalized.length}`);
        }
    }

    normalizedActive() {
        return normalizeLevel(JSON.parse(JSON.stringify(this.level)), this.activeIndex);
    }

    normalizedLevels() {
        return this.levels.map((level, index) => normalizeLevel(dropHeights(JSON.parse(JSON.stringify(level))), index));
    }

    validateActive() {
        if (!this.level) return [{message: 'Уровень не выбран'}];
        return validateLevels({version: 1, levels: [this.normalizedActive()]});
    }

    showNotice(text, isError = false) {
        this.notice = text;
        this.noticeIsError = isError;
        if (this.noticeTimer !== null) clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(() => {
            this.notice = '';
            this.noticeTimer = null;
        }, 3000);
    }
}

// ----------------------------- Хелперы -------------------------------

// Приведение уровня к схеме: h остаётся только у лестниц (там спрайт
// выбирается по высоте), у остальных объектов он не нужен и удаляется
export function dropHeights(level) {
    if (!level) return level;
    for (const collection of OBJECT_COLLECTIONS) {
        const vertical = OBJECT_TYPES[TYPE_FOR_COLLECTION[collection]]?.stretch === 'vertical';
        if (vertical || !Array.isArray(level[collection])) continue;
        level[collection].forEach(obj => {
            delete obj.h;
        });
    }
    return level;
}

function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function coversCell(obj, cx, cy) {
    const w = obj.w ?? 1;
    const h = obj.h ?? 1;
    return cx >= obj.x && cx < obj.x + w && cy >= obj.y && cy < obj.y + h;
}

// Пересекаются ли прямоугольники объектов (проверка перед заменой клетки)
function overlapsObject(obj, other) {
    const aw = obj.w ?? 1;
    const ah = obj.h ?? 1;
    const bw = other.w ?? 1;
    const bh = other.h ?? 1;
    return obj.x < other.x + bw && other.x < obj.x + aw && obj.y < other.y + bh && other.y < obj.y + ah;
}

// Ключ «одинаковости» прямоугольников: тип, цвет и параметры (kind/type)
function sameKindKey(obj) {
    const rest = {...obj};
    delete rest.x;
    delete rest.y;
    delete rest.w;
    delete rest.h;
    return JSON.stringify(Object.keys(rest).sort().map(key => [key, rest[key]]));
}

// Совпадает ли уже стоящий объект с кистью. Для слитых блоков (w/h > 1) достаточно
// совпадения типа/цвета/параметров: клик по блоку ничего не меняет и не дробит его.
// Клик по пустой клетке создаёт новый кусок, который затем сливается с блоком.
function sameObject(a, b, cellX = null, cellY = null) {
    if (sameKindKey(a) !== sameKindKey(b)) return false;
    const aw = a.w ?? 1;
    const ah = a.h ?? 1;
    if (aw === 1 && ah === 1) {
        return aw === (b.w ?? 1) && ah === (b.h ?? 1);
    }
    if (cellX === null) return true;
    return cellX >= a.x && cellX < a.x + aw && cellY >= a.y && cellY < a.y + ah;
}

// Слияние соседних прямоугольников одного типа в строки/столбцы и затем в блоки.
// Сливаются только тянущиеся объекты: стены и песок — вправо, лестницы — вниз
// (ящики, кнопки и т.п. — нет).
const MERGEABLE_COLLECTIONS = new Set(['walls', 'sands', 'ladders']);

// Направление растяжения коллекции: 'horizontal' (стена, песок), 'vertical' (лестница)
function stretchOf(collection) {
    return OBJECT_TYPES[TYPE_FOR_COLLECTION[collection]]?.stretch ?? null;
}

// Слияние выполняется «на месте»: экран и данные уровня держат одну и ту же ссылку на массив,
// и замена ссылки ломает отрисовку (кисть указывает на старый массив).
export function mergeRects(list, collection = null) {
    if (!Array.isArray(list) || list.length < 2) return list;
    if (collection && !MERGEABLE_COLLECTIONS.has(collection)) return list;

    const groups = new Map();
    for (const obj of list) {
        const key = sameKindKey(obj);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(obj);
    }

    const stretch = collection ? stretchOf(collection) : null;
    const result = [];
    for (const group of groups.values()) {
        result.push(...mergeGroup(toCells(group), stretch));
    }
    list.length = 0;
    list.push(...result);
    return list;
}

// Прямоугольники группы разворачиваются в отдельные клетки с сохранением параметров
function toCells(group) {
    const cells = [];
    for (const obj of group) {
        const w = obj.w ?? 1;
        const h = obj.h ?? 1;
        for (let y = obj.y; y < obj.y + h; y++) {
            for (let x = obj.x; x < obj.x + w; x++) {
                cells.push({...obj, x, y, w: 1, h: 1});
            }
        }
    }
    return cells;
}

// Остаток объекта после стирания одной клетки. Кусок отрезается по направлению
// растяжения: стена и песок распадаются на горизонтальные полосы (h = 1),
// лестница — на вертикальные (w = 1).
function cutCell(obj, cx, cy, stretch) {
    const w = obj.w ?? 1;
    const h = obj.h ?? 1;
    const pieces = [];
    if (stretch === 'vertical') {
        if (cy > obj.y) pieces.push({...obj, h: cy - obj.y, w: 1});
        if (cy + 1 < obj.y + h) pieces.push({...obj, y: cy + 1, h: obj.y + h - (cy + 1), w: 1});
        return pieces;
    }
    if (cx > obj.x) pieces.push({...obj, w: cx - obj.x, h: 1});
    if (cx + 1 < obj.x + w) pieces.push({...obj, x: cx + 1, w: obj.x + w - (cx + 1), h: 1});
    return pieces;
}

// Жадное слияние по направлению растяжения: стена и песок сливаются в строки
// (высота всегда 1, длина — по w), лестница — в столбцы (ширина всегда 1,
// длина — по h): спрайт одной клетки по толщине, N клеток по длине.
function mergeGroup(cells, stretch = null) {
//     if (stretch === 'vertical') return mergeColumns(cells);
    const rects = [];
    const taken = new Set();
    const index = new Map(cells.map(cell => [`${cell.x},${cell.y}`, cell]));
    const sorted = [...cells].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const cell of sorted) {
        const key = `${cell.x},${cell.y}`;
        if (taken.has(key)) continue;

        let width = 1;
        while (index.has(`${cell.x + width},${cell.y}`) && !taken.has(`${cell.x + width},${cell.y}`)) {
            width += 1;
        }
        let height = 1;
        if (stretch === null) {
            // Без явного направления (вызов вне коллекции) — прежнее слияние в блоки
            outer: while (true) {
                for (let dx = 0; dx < width; dx++) {
                    const nextKey = `${cell.x + dx},${cell.y + height}`;
                    if (!index.has(nextKey) || taken.has(nextKey)) break outer;
                }
                height += 1;
            }
        }
        for (let dy = 0; dy < height; dy++) {
            for (let dx = 0; dx < width; dx++) {
                taken.add(`${cell.x + dx},${cell.y + dy}`);
            }
        }
        rects.push(cellWith({...cell, w: width, h: height}, stretch));
    }
    return rects;
}

// Слияние лестниц: только вниз, ширина объекта всегда одна клетка
function mergeColumns(cells) {
    const rects = [];
    const taken = new Set();
    const index = new Map(cells.map(cell => [`${cell.x},${cell.y}`, cell]));
    const sorted = [...cells].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const cell of sorted) {
        const key = `${cell.x},${cell.y}`;
        if (taken.has(key)) continue;

        let height = 1;
        while (index.has(`${cell.x},${cell.y + height}`) && !taken.has(`${cell.x},${cell.y + height}`)) {
            height += 1;
        }
        for (let dy = 0; dy < height; dy++) {
            taken.add(`${cell.x},${cell.y + dy}`);
        }
        rects.push(cellWith({...cell, w: 1, h: height}, 'vertical'));
    }
    return rects;
}

// У стены и песка высота не хранится (спрайт одноклеточный по Y), у лестницы — хватает одной клетки по X
function cellWith(obj, stretch) {
    if (stretch === 'horizontal') {
        delete obj.h;
        return obj;
    }
    if (stretch === 'vertical') {
        obj.w = 1;
    }
    return obj;
}

function line(context, x1, y1, x2, y2) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
}

function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
}

// Маркер клетки (цель, игрок) — квадрат с буквой; тот же вид в палитре кистей
function drawMarkerSquare(x, y, size, color, letter) {
    const pad = Math.round(size * 0.067);
    const inner = size - pad * 2;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = color;
    ctx.fillRect(x + pad, y + pad, Math.round(inner * 0.867), Math.round(inner * 0.867));
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#07203f';
    ctx.font = `bold ${Math.round(size * 0.433)}px "Comic Sans MS", cursive, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + size / 2, y + size / 2 + 1);
    ctx.restore();
}


function panel(x, y, width, height) {
    ctx.save();
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    ctx.restore();
}

function measureActionWidth(label) {
    return Math.max(96, label.length * 8 + 26);
}

function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

function styleField(element) {
    Object.assign(element.style, {
        background: COLORS.panelDark,
        border: `1px solid ${COLORS.panelBorder}`,
        borderRadius: '6px',
        color: COLORS.text,
        padding: '4px 8px',
        fontFamily: '"Comic Sans MS", cursive, sans-serif',
        fontSize: '13px',
        boxSizing: 'border-box',
        outline: 'none',
    });
}

function createInput(type) {
    const input = document.createElement('input');
    input.type = type;
    styleField(input);
    input.style.width = '100%';
    return input;
}

function field(label, element) {
    const root = document.createElement('div');
    Object.assign(root.style, {
        position: 'absolute',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        pointerEvents: 'auto',
    });
    const title = document.createElement('span');
    title.textContent = label;
    title.style.color = COLORS.textMuted;
    title.style.fontSize = '12px';
    root.append(title, element);
    return {root, element};
}

function row(elements) {
    const root = document.createElement('div');
    Object.assign(root.style, {display: 'flex', gap: '6px'});
    root.append(...elements);
    return root;
}

function placeField(entry, x, y, width) {
    entry.root.style.left = `${x}px`;
    entry.root.style.top = `${y}px`;
    entry.root.style.width = `${width}px`;
    entry.element.style.width = '100%';
}