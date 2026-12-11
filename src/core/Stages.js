import {state} from "../constants";
import Inventory from "../ui/Inventory";
import LevelData from "./LevelData";
import LevelFactory from "./LevelFactory";

// данные берутся из resource/levels/levels.json (LevelData),
// а игровые объекты создаются фабрикой (LevelFactory).
export default class Stages {
    loadLevel(num) {
        state.player = null
        state.target = null
        state.boxes = []
        state.walls = []
        state.sands = []
        state.ladders = []
        state.buttons = []
        state.gates = []
        state.portals = []
        state.guns = []
        state.objects = []
        state.inventory = new Inventory(0, 0, 0, 0)
        state.eventKey = new Set()
        const stage = this.initLevels().get(num)
        if (stage) {
            stage()
        } else {
            console.error(`Уровень ${num} не найден в файле уровней`)
        }
    }

    getReloadLevelText() {
        const txt = [
            'Повернуть бы время вспать!',
            'Сдаюсь. Ты подебил!',
            'Просто будь совой!',
            'Русалка утопилась!',
            'Ты не ты, когды ты холоден!',
            'Больше знаешь, крепче мстишь!',
            'Удачного дна!',
        ]
        return txt[Math.floor(Math.random() * txt.length)] + ' Попробую еще раз =)';
    }

    initLevels() {
        const stages = new Map();
        for (const level of LevelData.all()) {
            stages.set(level.number, () => {
                LevelFactory.build(level);
                const inventory = level.inventory ?? {};
                state.inventory = new Inventory(inventory.box ?? 0, inventory.barrel ?? 0, inventory.ladder ?? 0, inventory.gun ?? 0);
            });
        }
        return stages;
    }
}
