import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Clapperboard, Images, Play, Plus, Route, Square } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { dateValue, formatDate, splitName, tagLabel } from '../utils/locations';
import { groupTrips } from '../utils/trips';
import './Timeline.css';

const MIN_PLACE_WIDTH = 36; // px along the line each place takes, more if its name is wider
const MAX_PLACE_WIDTH = 120;
const YEAR_WIDTH = 120;
const EMPTY_YEAR_WIDTH = 64; // years without a trip only need room for their label
const TRIP_GAP = 12; // px between trip names
const DRAG_START = 4; // px before a press becomes a drag

const nameWidth = name => [...name].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 15 : 8), 0);
const placeWidth = name => Math.max(MIN_PLACE_WIDTH, Math.min(MAX_PLACE_WIDTH, nameWidth(name) + 14));

/**
 * Place lights along the line by date. Each year is wide enough for its places, so the
 * line grows past `available` (and scrolls) instead of squeezing them together.
 */
function layoutTimeline(locations, available) {
    if (!available || !locations.length) return { points: [], years: [], undatedAt: null, width: available };

    // Sorted by date with undated places last, so each section is a run of places
    const places = locations.map(location => {
        const name = splitName(location.name).city;
        return { location, name, value: dateValue(location), width: placeWidth(name) };
    });
    const sum = list => list.reduce((total, { width }) => total + width, 0);
    const dated = places.filter(({ value }) => value !== null);
    const undated = places.slice(dated.length);
    const sections = [];
    if (dated.length) {
        for (let year = Math.floor(dated[0].value); year <= Math.floor(dated[dated.length - 1].value); year++) {
            const own = dated.filter(({ value }) => Math.floor(value) === year);
            sections.push({ year, own, width: own.length ? Math.max(YEAR_WIDTH, sum(own)) : EMPTY_YEAR_WIDTH });
        }
    }
    if (undated.length) sections.push({ year: null, own: undated, width: Math.max(YEAR_WIDTH, sum(undated)) });

    const needed = sum(sections);
    const scale = Math.max(1, available / needed);
    const points = [];
    const years = [];
    let undatedAt = null;
    let start = 0;
    sections.forEach(({ year, own, width }) => {
        const end = start + width * scale;
        if (year === null) undatedAt = start;
        else years.push({ year, x: start });

        const x = own.map(({ value }, i) => start + (year === null ? (i + 0.5) / own.length : value - year) * (end - start));
        let edge = start;
        own.forEach((place, i) => {
            x[i] = Math.max(x[i], edge + place.width / 2);
            edge = x[i] + place.width / 2;
        });
        edge = end;
        for (let i = own.length - 1; i >= 0; i--) {
            x[i] = Math.min(x[i], edge - own[i].width / 2);
            edge = x[i] - own[i].width / 2;
        }
        own.forEach(({ location, name }, i) => points.push({ location, name, x: x[i] }));
        start = end;
    });
    return { points, years, undatedAt, width: needed * scale };
}

/** Names that fit without touching each other, most important first. */
function visibleNames(points, width, importantIds) {
    const taken = [];
    const names = new Map();
    const rank = ({ location }) => {
        const index = importantIds.indexOf(location.id);
        return index === -1 ? importantIds.length : index;
    };
    [...points].sort((a, b) => rank(a) - rank(b)).forEach(point => {
        const half = nameWidth(point.name) / 2;
        // Keep names at either end inside the line
        const center = Math.max(half - 8, Math.min(width - half + 8, point.x));
        const box = [center - half - 6, center + half + 6];
        if (taken.some(([left, right]) => box[0] < right && box[1] > left)) return;
        taken.push(box);
        names.set(point.location.id, center - point.x);
    });
    return names;
}

/** Trip names below the line, each starting at its first stop and never touching the next. */
function layoutTrips(points, width) {
    const xById = new Map(points.map(({ location, x }) => [location.id, x]));
    const trips = groupTrips(points.map(({ location }) => location)).map(({ name, stops }) => {
        const x = stops.map(({ id }) => xById.get(id));
        return { name, start: Math.min(...x), end: Math.max(...x) };
    }).sort((a, b) => a.start - b.start);

    let limit = width;
    for (let i = trips.length - 1; i >= 0; i--) {
        const trip = trips[i];
        const earliest = i > 0 ? trips[i - 1].start + MIN_PLACE_WIDTH : 0;
        trip.left = Math.max(earliest, Math.min(trip.start - 4, limit - nameWidth(trip.name) - 8));
        trip.maxWidth = Math.max(MIN_PLACE_WIDTH - TRIP_GAP, limit - trip.left);
        limit = trip.left - TRIP_GAP;
    }
    return trips;
}

export default function Timeline({
    locations, tags, activeTag, onTagChange, selectedId, onSelect, onPreview, openTrip, onOpenTrip, onNewTrip, onImport, isPlaying, onPlay, onStop, onWatch, onAdd
}) {
    const { t, language } = useLanguage();
    const lineRef = useRef(null);
    const drag = useRef(null);
    const [available, setAvailable] = useState(0);
    const [hidden, setHidden] = useState({ before: false, after: false }); // more to scroll to
    const [hoveredId, setHoveredId] = useState(null);

    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
        observer.observe(lineRef.current);
        return () => observer.disconnect();
    }, []);

    const { points, years, undatedAt, width } = useMemo(
        () => layoutTimeline(locations, available),
        [locations, available]
    );
    const trips = useMemo(() => layoutTrips(points, width), [points, width]);
    const names = visibleNames(points, width, [hoveredId, selectedId]);
    const canScroll = width > available + 1;

    const updateHidden = useCallback(() => {
        const { scrollLeft, clientWidth, scrollWidth } = lineRef.current;
        const before = scrollLeft > 1;
        const after = scrollLeft + clientWidth < scrollWidth - 1;
        setHidden(previous => (previous.before === before && previous.after === after ? previous : { before, after }));
    }, []);
    useLayoutEffect(updateHidden, [updateHidden, width, available]);

    // Start at the latest trips
    const isReady = points.length > 0;
    useLayoutEffect(() => {
        if (isReady) lineRef.current.scrollLeft = lineRef.current.scrollWidth;
    }, [isReady]);

    // Keep the opened place or trip in the middle, also while the line makes room for the details
    const tripX = trips.find(({ name }) => name === openTrip);
    const selectedX = points.find(({ location }) => location.id === selectedId)?.x ?? (tripX && (tripX.start + tripX.end) / 2);
    useEffect(() => {
        if (selectedX === undefined) return;
        lineRef.current.scrollTo({ left: selectedX - available / 2, behavior: 'smooth' });
    }, [selectedX, available]);

    // A mouse wheel moves the line sideways (React's own wheel listener cannot stop the zoom)
    useEffect(() => {
        const line = lineRef.current;
        const handleWheel = event => {
            if (line.scrollWidth <= line.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            event.preventDefault();
            line.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
        };
        line.addEventListener('wheel', handleWheel, { passive: false });
        return () => line.removeEventListener('wheel', handleWheel);
    }, []);

    // Touch scrolls by itself; a mouse can drag the line
    const handlePointerDown = event => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || !canScroll) return;
        drag.current = { x: event.clientX, scrollLeft: lineRef.current.scrollLeft, moved: false };
    };
    const handlePointerMove = event => {
        if (!drag.current) return;
        if (!(event.buttons & 1)) {
            drag.current = null; // released outside the line
            return;
        }
        const distance = event.clientX - drag.current.x;
        if (!drag.current.moved) {
            if (Math.abs(distance) < DRAG_START) return;
            drag.current.moved = true;
            onPreview(null);
            lineRef.current.setPointerCapture(event.pointerId);
        }
        lineRef.current.scrollLeft = drag.current.scrollLeft - distance;
    };
    // The click that ends a drag should not open a place
    const handleClickCapture = event => {
        if (drag.current?.moved) event.stopPropagation();
        drag.current = null;
    };

    const lineClass = [
        'timeline-line',
        canScroll && 'can-scroll',
        hidden.before && 'has-before',
        hidden.after && 'has-after'
    ].filter(Boolean).join(' ');

    return (
        <div className="timeline">
            <div className="timeline-tags">
                {tags.length > 0 && [null, ...tags].map(tag => (
                    <button
                        key={tag?.id ?? 'all'}
                        type="button"
                        className={activeTag === (tag?.id ?? null) ? 'is-active' : ''}
                        aria-pressed={activeTag === (tag?.id ?? null)}
                        onClick={() => onTagChange(tag?.id ?? null)}
                    >
                        {tag ? tagLabel(tag, t) : t('timeline.all')}
                    </button>
                ))}
                {locations.length > 0 && (
                    <button type="button" className="timeline-new-trip" onClick={onWatch}>
                        <Clapperboard size={16} />
                        {t('film.open')}
                    </button>
                )}
                {onNewTrip && locations.length > 0 && (
                    <button type="button" className="timeline-new-trip" onClick={onNewTrip}>
                        <Route size={16} />
                        {t('trips.new')}
                    </button>
                )}
                {onImport && (
                    <button type="button" className="timeline-new-trip" onClick={onImport}>
                        <Images size={16} />
                        {t('photoImport.open')}
                    </button>
                )}
            </div>
            <div className="timeline-row">
                {locations.length > 1 && (
                    <button
                        type="button"
                        className="timeline-play"
                        onClick={isPlaying ? onStop : onPlay}
                        aria-label={t(isPlaying ? 'app.stop' : 'app.playJourney')}
                        title={t(isPlaying ? 'app.stop' : 'app.playJourney')}
                    >
                        {isPlaying ? <Square size={16} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                    </button>
                )}
                <div
                    className={lineClass}
                    ref={lineRef}
                    onScroll={updateHidden}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onClickCapture={handleClickCapture}
                >
                    <div className={`timeline-track ${trips.length ? 'has-trips' : ''}`} style={{ width: canScroll ? width : '100%' }}>
                        {locations.length === 0 && <p className="timeline-empty">{t('timeline.empty')}</p>}
                        {years.map(({ year, x }) => (
                            <span key={year} className="timeline-year" style={{ left: x }}>{year}</span>
                        ))}
                        {undatedAt !== null && (
                            <span className="timeline-year" style={{ left: undatedAt }}>{t('timeline.undated')}</span>
                        )}
                        {trips.map(({ name, start, end, left, maxWidth }) => (
                            <React.Fragment key={name}>
                                <span className={`timeline-trip-line ${name === openTrip ? 'is-active' : ''}`} style={{ left: start, width: end - start }} />
                                <button
                                    type="button"
                                    className={`timeline-trip ${name === openTrip ? 'is-active' : ''}`}
                                    style={{ left, maxWidth }}
                                    aria-pressed={name === openTrip}
                                    title={name}
                                    onClick={() => onOpenTrip(name)}
                                >
                                    {name}
                                </button>
                            </React.Fragment>
                        ))}
                        {points.map(({ location, name, x }) => (
                            <button
                                key={location.id}
                                type="button"
                                className={`timeline-point ${location.id === selectedId ? 'is-active' : ''}`}
                                style={{ left: x }}
                                aria-label={[location.name, formatDate(location.date, language)].filter(Boolean).join(', ')}
                                aria-current={location.id === selectedId}
                                onClick={event => onSelect(location, event.currentTarget)}
                                onPointerEnter={event => {
                                    setHoveredId(location.id);
                                    if (event.pointerType === 'mouse' && !event.buttons) onPreview(location, event.currentTarget);
                                }}
                                onPointerLeave={event => {
                                    setHoveredId(null);
                                    if (event.pointerType === 'mouse') onPreview(null);
                                }}
                            >
                                <span
                                    className={`timeline-name ${names.has(location.id) ? 'is-shown' : ''}`}
                                    style={{ marginLeft: names.get(location.id) }}
                                >
                                    {name}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
                {onAdd && (
                    <button type="button" className="timeline-add" onClick={onAdd} aria-label={t('app.addMemory')}>
                        <Plus size={18} />
                        <span>{t('app.addMemory')}</span>
                    </button>
                )}
            </div>
        </div>
    );
}
