import {canvas} from "../constants";

export default class ScreenManager {
    current = null;
    mouse = {x: 0, y: 0};
    frameId = null;
    lastTime = 0;
    running = false;

    constructor() {
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
        this.handleClick = this.handleClick.bind(this);
        this.handleContextMenu = this.handleContextMenu.bind(this);
        this.handleMouseMove = this.handleMouseMove.bind(this);
        this.loop = this.loop.bind(this);
    }

    start(initialScreen) {
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);
        canvas.addEventListener('click', this.handleClick);
        canvas.addEventListener('contextmenu', this.handleContextMenu);
        canvas.addEventListener('mousemove', this.handleMouseMove);
        this.running = true;
        if (initialScreen) {
            this.replace(initialScreen);
        }
        this.lastTime = performance.now();
        this.frameId = requestAnimationFrame(this.loop);
    }

    stop() {
        this.running = false;
        if (this.frameId !== null) {
            cancelAnimationFrame(this.frameId);
            this.frameId = null;
        }
        if (this.current) {
            this.current.exit();
            this.current = null;
        }
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        canvas.removeEventListener('click', this.handleClick);
        canvas.removeEventListener('contextmenu', this.handleContextMenu);
        canvas.removeEventListener('mousemove', this.handleMouseMove);
    }

    replace(screen, params) {
        if (this.current) {
            this.current.exit();
        }
        this.current = screen;
        screen.manager = this;
        screen.needsRedraw = true;
        screen.enter(params);
    }

    loop(timestamp) {
        if (!this.running) return;
        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
        this.lastTime = timestamp;
        if (this.current) {
            this.current.update(dt, timestamp);
            // Статичные экраны перерисовываются только по запросу
            if (!this.current.staticDraw || this.current.needsRedraw) {
                this.current.draw(dt, timestamp);
                this.current.needsRedraw = false;
            }
        }
        this.frameId = requestAnimationFrame(this.loop);
    }

    // Переводит координаты указателя в систему координат canvas (baseWidth x baseHeight)
    toCanvasPoint(event) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY,
        };
    }

    handleKeyDown(event) {
        if (!this.current) return;
        const consumed = this.current.handleKeyDown(event);
        this.current.needsRedraw = true;
        if (consumed) {
            event.preventDefault();
        }
    }

    handleKeyUp(event) {
        if (!this.current) return;
        this.current.handleKeyUp(event);
    }

    // Экран может запросить кадр (реакция на движение мыши, ввод и т.п.)
    requestDraw() {
        if (this.current) this.current.needsRedraw = true;
    }

    handleClick(event) {
        if (!this.current) return;
        const point = this.toCanvasPoint(event);
        this.current.needsRedraw = true;
        // Экран может объявить клик правой кнопкой (например, ластик в конструкторе)
        if (event.button === 2 && typeof this.current.handleRightClick === 'function') {
            this.current.handleRightClick(point.x, point.y);
            return;
        }
        this.current.handleClick(point.x, point.y, event);
    }

    handleContextMenu(event) {
        if (!this.current) return;
        if (typeof this.current.handleRightClick === 'function') {
            event.preventDefault();
            this.current.needsRedraw = true;
            const point = this.toCanvasPoint(event);
            this.current.handleRightClick(point.x, point.y);
        }
    }

    handleMouseMove(event) {
        if (!this.current) return;
        const point = this.toCanvasPoint(event);
        this.mouse = point;
        this.current.needsRedraw = true;
        this.current.handleMouseMove(point.x, point.y, event);
    }
}
