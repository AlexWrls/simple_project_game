import SoundEffect from "./SoundEffect";
import {SOUND, state} from "../constants";

const SOUND_CONFIG = [
    [SOUND.BACKGROUND, 'back_sound.mp3', 1, 0.3, 1],
    [SOUND.STEP, 'step.mp3', 1.5, 0.4, 1],
    [SOUND.BTN, 'btn.mp3', 1, 0.2, 5],
    [SOUND.OPEN, 'open.mp3', 3, 0.8, 5],
    [SOUND.CLOSE, 'close.mp3', 3, 0.8, 5],
    [SOUND.FALL, 'fall.mp3', 1.5, 0.6, 5],
    [SOUND.NEW_OBJ, 'new_obj.mp3', 1.5, 0.6, 5],
    [SOUND.PORTAL, 'portal.mp3', 1.5, 0.8, 5],
    [SOUND.NEW_LEVEL, 'new_level.mp3', 1, 0.4, 5],
    [SOUND.RELOAD_LEVEL, 'reload_level.mp3', 1, 1, 1],
    [SOUND.BANG, 'bang.mp3', 1, 0.8, 5],
    [SOUND.SHOT, 'fire.mp3', 1, 0.6, 5],
    [SOUND.BLOW_TO_HEAD, 'blow_to_head.mp3', 1, 0.6, 5],
];

export function initAudio() {
    const map = new Map();
    for (const [key, src, playbackRate, volume, maxOverlap] of SOUND_CONFIG) {
        map.set(key, new SoundEffect(src, playbackRate, volume, maxOverlap));
    }
    state.audio = map;
    return map;
}

export function isMusicMuted() {
    const music = state.audio?.get(SOUND.BACKGROUND);
    return music ? music.mute : false;
}

export function toggleMusicMute() {
    state.audio?.get(SOUND.BACKGROUND)?.muteSound();
}

export function stopGameplaySounds() {
    state.audio?.get(SOUND.BACKGROUND)?.pauseSound();
    state.audio?.get(SOUND.STEP)?.setLoop(false);
    state.audio?.get(SOUND.STEP)?.pauseSound();
}

export function playMusic() {
    const music = state.audio?.get(SOUND.BACKGROUND);
    if (!music || music.mute) return;
    music.setLoop(true);
    music.playSound();
}
