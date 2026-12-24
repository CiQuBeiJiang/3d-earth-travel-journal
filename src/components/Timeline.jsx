import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Play, Plus, Square } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { dateValue, formatDate, splitName, tagLabel } from '../utils/locations';
import './Timeline.css';

const MIN_GAP = 14; // px between two lights
const MIN_YEAR_GAP = 56; // px between two year labels
const UNDATED_SHARE = 0.16; // end of the line, for places without a date

const nameWidth = name => [...name].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 15 : 8), 0);

/** Place lights along the line by date, nudged apart so each one can be clicked. */
function layoutTimeline(locations, width) {
    if (!width || !locations.length) return { points: [], years: [], undatedAt: null };

    const values = locations.map(dateValue);
    const dated = values.filter(value => value !== null);
    const hasUndated = dated.length < values.length;
    const datedWidth = !dated.length ? 0 : width * (hasUndated ? 1 - UNDATED_SHARE : 1);

    const firstYear = Math.floor(Math.min(...dated));
    const span = Math.floor(Math.max(...dated)) + 1 - firstYear;
    const undatedStep = (width - datedWidth) / (values.length - dated.length + 1);
    let undatedCount = 0;
    const x = values.map(value => (value === null
        ? datedWidth + undatedStep * ++undatedCount
        : ((value - firstYear) / span) * datedWidth));

    const gap = Math.min(MIN_GAP, width / locations.length);
    for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + gap);
    let limit = width - gap / 2;
    for (let i = x.length - 1; i >= 0; i--, limit -= gap) x[i] = Math.min(x[i], limit);

    const years = [];
    if (dated.length) {
        const every = Math.max(1, Math.ceil(MIN_YEAR_GAP / (datedWidth / span)));
        for (let i = 0; i < span; i += every) {
            years.push({ year: firstYear + i, x: (i / span) * datedWidth });
        }
    }
    return {
        points: locations.map((location, i) => ({ location, name: splitName(location.name).city, x: x[i] })),
        years,
        undatedAt: hasUndated ? datedWidth : null
    };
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

export default function Timeline({
    locations, tags, activeTag, onTagChange, selectedId, onSelect, isPlaying, onPlay, onStop, onAdd
}) {
    const { t, language } = useLanguage();
    const lineRef = useRef(null);
    const [width, setWidth] = useState(0);
    const [hoveredId, setHoveredId] = useState(null);

    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(lineRef.current);
        return () => observer.disconnect();
    }, []);

    const { points, years, undatedAt } = useMemo(() => layoutTimeline(locations, width), [locations, width]);
    const names = visibleNames(points, width, [hoveredId, selectedId]);

    return (
        <div className="timeline">
            {tags.length > 0 && (
                <div className="timeline-tags">
                    {[null, ...tags].map(tag => (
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
                </div>
            )}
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
                <div className="timeline-line" ref={lineRef}>
                    {locations.length === 0 && <p className="timeline-empty">{t('timeline.empty')}</p>}
                    {years.map(({ year, x }) => (
                        <span key={year} className="timeline-year" style={{ left: x }}>{year}</span>
                    ))}
                    {undatedAt !== null && (
                        <span className="timeline-year" style={{ left: undatedAt }}>{t('timeline.undated')}</span>
                    )}
                    {points.map(({ location, name, x }) => (
                        <button
                            key={location.id}
                            type="button"
                            className={`timeline-point ${location.id === selectedId ? 'is-active' : ''}`}
                            style={{ left: x }}
                            aria-label={[location.name, formatDate(location.date, language)].filter(Boolean).join(', ')}
                            aria-current={location.id === selectedId}
                            onClick={() => onSelect(location)}
                            onPointerEnter={() => setHoveredId(location.id)}
                            onPointerLeave={() => setHoveredId(null)}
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
                <button type="button" className="timeline-add" onClick={onAdd} aria-label={t('app.addMemory')}>
                    <Plus size={18} />
                    <span>{t('app.addMemory')}</span>
                </button>
            </div>
        </div>
    );
}
