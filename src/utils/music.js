import musicUrl from '../assets/drift.mp3';

/*
 * The background music. Browsers only allow sound after a click, tap or key, so it starts with
 * the first one, unless it was turned off on an earlier visit. How quiet it is lies in the file,
 * as iPhones ignore the volume set here.
 */
const STORAGE_KEY = 'app-music';
const FADE_TIME = 1200; // ms
const FADE_STEP = 40; // ms
const GESTURES = ['pointerup', 'keydown'];

let audio = null; // fetched only once it is to play
let isPlaying = false; // what the button shows; stays true while the page is hidden
let fade = null;
const listeners = new Set();

export const getIsPlaying = () => isPlaying;
export const subscribe = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

function setIsPlaying(value) {
    isPlaying = value;
    listeners.forEach(listener => listener());
}

function fadeTo(volume, onEnd) {
    clearInterval(fade);
    const step = (volume - audio.volume) * FADE_STEP / FADE_TIME;
    fade = setInterval(() => {
        const next = Math.min(1, Math.max(0, audio.volume + step));
        audio.volume = next;
        const isIgnored = Math.abs(audio.volume - next) > 0.01;
        if (!isIgnored && Math.abs(volume - next) > Math.abs(step) / 2) return;
        clearInterval(fade);
        audio.volume = volume;
        onEnd?.();
    }, FADE_STEP);
}

function createAudio() {
    audio = new Audio(musicUrl);
    audio.loop = true;
    audio.volume = 0;
    // Stopped from outside, such as with the keys of a headset
    audio.addEventListener('pause', () => {
        if (isPlaying && !document.hidden) setIsPlaying(false);
    });
    // On iPhones: leave other music playing, and respect the silent switch
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
}

async function play() {
    if (!audio) createAudio();
    setIsPlaying(true);
    fadeTo(1);
    try {
        await audio.play();
    } catch (error) {
        if (error.name === 'AbortError') return; // paused again before it had loaded
        clearInterval(fade);
        setIsPlaying(false);
        if (error.name === 'NotAllowedError') waitForGesture();
        else console.error('Failed to play the music:', error);
    }
}

function handleGesture(event) {
    if (event.target.closest?.('.music-button')) return; // it does the same by itself
    stopWaiting();
    play();
}

function waitForGesture() {
    GESTURES.forEach(name => window.addEventListener(name, handleGesture, true));
}

function stopWaiting() {
    GESTURES.forEach(name => window.removeEventListener(name, handleGesture, true));
}

export function toggleMusic() {
    stopWaiting();
    localStorage.setItem(STORAGE_KEY, isPlaying ? 'off' : 'on');
    if (isPlaying) {
        setIsPlaying(false);
        fadeTo(0, () => audio.pause());
    } else {
        play();
    }
}

/** Call once, when the app opens. */
export function startMusic() {
    if (localStorage.getItem(STORAGE_KEY) !== 'off') waitForGesture();
    document.addEventListener('visibilitychange', () => {
        if (!audio) return;
        if (document.hidden) {
            clearInterval(fade);
            audio.pause();
            audio.volume = 0;
        } else if (isPlaying) {
            play();
        }
    });
}
