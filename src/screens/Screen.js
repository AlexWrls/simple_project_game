export default class Screen {
    manager = null;
    // Статичные экраны (редактор) рисуют кадр только при изменениях
    staticDraw = false;
    needsRedraw = true;

    // Пометить экран как «нужен новый кадр»
    invalidate() {
        this.needsRedraw = true;
    }

    enter() {
    }

    update() {
    }

    draw() {
    }

    handleKeyDown() {
        return false;
    }

    handleKeyUp() {
    }

    handleClick() {
    }

    handleMouseMove() {
    }

    exit() {
    }
}
