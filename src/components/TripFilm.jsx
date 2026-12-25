import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { photoCredit } from '../data/travelData';
import { excerpt, filmScenes } from '../utils/film';
import { formatDate, splitName } from '../utils/locations';
import { tripDates, tripDistance } from '../utils/trips';
import MusicButton from './MusicButton';
import './TripFilm.css';

const CONTROLS_TIME = 2500; // ms the controls stay after the last movement
const LONGEST_WAIT = 15000; // ms for a photo to load before the film goes on without it
const LEAST_SHOWN = 0.62; // of a photo; one that would be cropped more is shown whole
const MOST_ENLARGED = 2;

/** Sizes of the photos of this stop and the next, or 'failed'. Missing while still loading. */
function usePhotoSizes(scenes, stop) {
    const [sizes, setSizes] = useState({});
    const started = useRef(new Set());

    useEffect(() => {
        const settle = (src, result) => setSizes(previous => (previous[src] ? previous : { ...previous, [src]: result }));
        scenes.filter(scene => scene.src && (scene.stop === stop || scene.stop === stop + 1)).forEach(({ src }) => {
            if (started.current.has(src)) return;
            started.current.add(src);
            const image = new Image();
            image.src = src;
            image.decode().then(
                () => settle(src, { width: image.naturalWidth, height: image.naturalHeight }),
                () => settle(src, 'failed')
            );
            setTimeout(() => settle(src, 'failed'), LONGEST_WAIT);
        });
    }, [scenes, stop]);
    return sizes;
}

function useWindowSize() {
    const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
    useEffect(() => {
        const handleResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    return size;
}

/** Whether a photo can fill the screen without losing much of it or turning soft. */
function fillsScreen(photo, screen) {
    const across = screen.width / photo.width;
    const down = screen.height / photo.height;
    return Math.min(across, down) / Math.max(across, down) >= LEAST_SHOWN && Math.max(across, down) <= MOST_ENLARGED;
}

function StopCaption({ place, scene, hasPhotos, isWide }) {
    const { t, language } = useLanguage();
    const { city, region } = splitName(place.name);
    const text = hasPhotos ? '' : excerpt(place.description);
    const credit = scene.src && photoCredit(scene.src);
    return (
        <div className={`film-caption ${hasPhotos ? 'has-photos' : ''} ${isWide ? 'is-wide' : ''}`}>
            <p className="film-date">{formatDate(place.date, language)}</p>
            <h2>{city}</h2>
            {(place.title || region) && <p className="film-title">{place.title || region}</p>}
            {text && <p className="film-text">{text}</p>}
            {scene.caption && <p key={scene.src} className="film-photo-caption">{scene.caption}</p>}
            {credit && <p key={credit.url} className="film-credit">{t('locationDetails.photoBy', { author: credit.author })}</p>}
        </div>
    );
}

/**
 * A trip played on the whole screen: the camera flies to each stop and its photos open out of the light there.
 * The globe behind belongs to the app, which follows `onStopChange` (see filmScenes for its values).
 */
export default function TripFilm({ title, stops, isPaused, onPausedChange, onStopChange, onExit }) {
    const { t, language } = useLanguage();
    const scenes = useMemo(() => filmScenes(stops), [stops]);
    const [current, setCurrent] = useState(0);
    const [leaving, setLeaving] = useState(null); // the photo fading out below the current scene
    const [isIdle, setIsIdle] = useState(false);
    const [movedAt, setMovedAt] = useState(0);
    const clock = useRef({ scene: 0, left: scenes[0].time });
    const pointer = useRef(null);
    const rootRef = useRef(null);
    const screen = useWindowSize();

    const scene = scenes[current];
    const sizes = usePhotoSizes(scenes, scene.stop);
    const hasFailed = useCallback(({ src }) => sizes[src] === 'failed', [sizes]);
    const hasPhotos = useCallback(
        stop => scenes.some(other => other.stop === stop && other.src && !hasFailed(other)),
        [scenes, hasFailed]
    );
    const isShown = useCallback(
        other => (other.kind === 'words' ? !hasPhotos(other.stop) : !(other.src && hasFailed(other))),
        [hasPhotos, hasFailed]
    );

    const goTo = useCallback(index => {
        setLeaving(scenes[current].src ? scenes[current] : null);
        setCurrent(index);
        clock.current = { scene: index, left: scenes[index].time };
        onStopChange(scenes[index].stop);
    }, [scenes, current, onStopChange]);
    const goToStop = useCallback(
        stop => goTo(scenes.findIndex(other => other.stop === Math.max(-1, Math.min(stops.length, stop)))),
        [goTo, scenes, stops.length]
    );
    const isEnd = scene.kind === 'end';

    // Moves on once the scene's time is up and the next photo is there; pausing keeps what is left of the time
    useEffect(() => {
        if (isPaused || isEnd) return;
        const next = scenes.findIndex((other, index) => index > current && isShown(other));
        const isReady = !scenes[next].src || sizes[scenes[next].src] !== undefined;
        const startedAt = performance.now();
        const timer = isReady && setTimeout(() => goTo(next), clock.current.left);
        return () => {
            clearTimeout(timer);
            if (clock.current.scene === current) clock.current.left -= performance.now() - startedAt;
        };
    }, [isPaused, isEnd, scenes, current, isShown, sizes, goTo]);

    useEffect(() => {
        const timer = setTimeout(() => setIsIdle(true), CONTROLS_TIME);
        return () => clearTimeout(timer);
    }, [movedAt]);
    const wake = useCallback(() => {
        setIsIdle(false);
        setMovedAt(performance.now());
    }, []);

    useEffect(() => {
        rootRef.current.focus();
    }, []);

    useEffect(() => {
        const handleKeyDown = event => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            wake();
            if (event.key === 'Escape') onExit();
            else if (event.key === 'ArrowRight') goToStop(scene.stop + 1);
            else if (event.key === 'ArrowLeft') goToStop(scene.stop - 1);
            else if (event.code === 'Space' && !event.target.closest?.('button') && !isEnd) onPausedChange(!isPaused);
            else return;
            event.preventDefault();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [wake, onExit, goToStop, scene.stop, isEnd, isPaused, onPausedChange]);

    // Nobody is watching a hidden page
    useEffect(() => {
        const handleVisibility = () => { if (document.hidden) onPausedChange(true); };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [onPausedChange]);

    // Phones would turn off their screen during a long trip. Not offered on every address or browser.
    useEffect(() => {
        if (isPaused || isEnd) return;
        let isOver = false;
        let lock;
        navigator.wakeLock?.request('screen').then(granted => {
            if (isOver) granted.release();
            else lock = granted;
        }).catch(() => {});
        return () => {
            isOver = true;
            lock?.release();
        };
    }, [isPaused, isEnd]);

    // Browsers also report a movement when only the page below the pointer changed
    const handlePointerMove = ({ clientX, clientY }) => {
        const last = pointer.current;
        pointer.current = { x: clientX, y: clientY };
        if (last && (last.x !== clientX || last.y !== clientY)) wake();
    };
    // A click pauses; a tap first brings up the controls, as there is no pointer to move
    const handleScreenClick = event => {
        if (event.nativeEvent.pointerType === 'touch') {
            if (isIdle) wake();
            else setIsIdle(true);
        } else if (!isEnd) {
            wake();
            onPausedChange(!isPaused);
        }
    };

    const layers = [leaving, scene].filter(layer => layer?.src && typeof sizes[layer.src] === 'object');
    const photo = scene.src && sizes[scene.src];
    const place = stops[scene.stop];
    const isWithin = scenes.filter(other => other.stop === scene.stop && isShown(other));
    const count = t(stops.length === 1 ? 'trips.oneStop' : 'trips.stops', { count: stops.length });
    const distance = tripDistance(stops);
    const className = ['film', isPaused && 'is-paused', isIdle && !isPaused && !isEnd && 'is-idle'].filter(Boolean).join(' ');

    return (
        <div
            className={className}
            ref={rootRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            onPointerMove={handlePointerMove}
        >
            <div className="film-screen" onClick={handleScreenClick}>
                <div className="film-shade" />
                {layers.map(layer => (
                    <div
                        key={scenes.indexOf(layer)}
                        className={`film-photo ${layer === scene ? '' : 'is-leaving'} ${fillsScreen(sizes[layer.src], screen) ? 'fills-screen' : ''}`}
                    >
                        <img src={layer.src} alt={layer.caption || stops[layer.stop].name} />
                    </div>
                ))}
                {place ? (
                    <StopCaption
                        key={scene.stop}
                        place={place}
                        scene={scene}
                        hasPhotos={hasPhotos(scene.stop)}
                        isWide={!photo || fillsScreen(photo, screen)}
                    />
                ) : (
                    <div key={scene.kind} className="film-caption film-card">
                        <p className="film-date">{tripDates(stops, language)}</p>
                        <h2>{title}</h2>
                        <p className="film-title">
                            {count}
                            {isEnd && distance > 0 && t('film.distance', { distance: distance.toLocaleString(language) })}
                        </p>
                        {isEnd && (
                            <div className="film-end">
                                <button type="button" onClick={event => { event.stopPropagation(); goTo(0); }}>
                                    <RotateCcw size={16} />
                                    {t('film.again')}
                                </button>
                                <button type="button" onClick={event => { event.stopPropagation(); onExit(); }}>
                                    {t('film.exit')}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Without the focus a click would leave behind, the space bar keeps meaning pause */}
            <div className="film-controls" onPointerDown={wake} onMouseDown={event => event.preventDefault()}>
                <button type="button" className="icon-button film-exit" onClick={onExit} title={t('film.exit')} aria-label={t('film.exit')}>
                    <X size={24} />
                </button>
                <div className="film-bar">
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => goToStop(scene.stop - 1)}
                        disabled={scene.stop < 0}
                        title={t('film.previous')}
                        aria-label={t('film.previous')}
                    >
                        <SkipBack size={20} />
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => onPausedChange(!isPaused)}
                        disabled={isEnd}
                        title={t(isPaused ? 'film.resume' : 'film.pause')}
                        aria-label={t(isPaused ? 'film.resume' : 'film.pause')}
                    >
                        {isPaused ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => goToStop(scene.stop + 1)}
                        disabled={isEnd}
                        title={t('film.next')}
                        aria-label={t('film.next')}
                    >
                        <SkipForward size={20} />
                    </button>
                    <div className={`film-stops ${stops.length > 40 ? 'is-dense' : ''}`}>
                        {stops.map((stop, index) => {
                            const share = (isWithin.indexOf(scene) + 1) / isWithin.length;
                            const done = index < scene.stop ? 1 : index === scene.stop ? share : 0;
                            const { city } = splitName(stop.name);
                            return (
                                <button
                                    key={stop.id}
                                    type="button"
                                    onClick={() => goToStop(index)}
                                    title={city}
                                    aria-label={city}
                                    aria-current={index === scene.stop}
                                >
                                    <span><span style={{ transform: `scaleX(${done})` }} /></span>
                                </button>
                            );
                        })}
                    </div>
                    <MusicButton />
                </div>
            </div>
        </div>
    );
}
