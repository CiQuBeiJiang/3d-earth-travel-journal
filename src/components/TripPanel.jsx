import React, { useEffect, useRef, useState } from 'react';
import { Clapperboard, Pencil, Play } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDate, splitName } from '../utils/locations';
import { plainText } from '../utils/story';
import { tripDates } from '../utils/trips';
import SidePanel from './SidePanel';
import './TripPanel.css';

function Stop({ stop, isLastOpened, onOpen }) {
    const { language } = useLanguage();
    const ref = useRef(null);
    const [hasFailed, setHasFailed] = useState(false);
    const { city } = splitName(stop.name);
    const text = plainText(stop.description);
    const photo = !hasFailed && stop.photos?.[0];

    // Coming back from a stop, carry on where the reader left off
    useEffect(() => {
        // Not scrollIntoView: it also moves the page sideways while the panel slides in
        if (isLastOpened) ref.current.closest('.side-panel-scroll').scrollTop = ref.current.parentElement.offsetTop;
    }, [isLastOpened]);

    return (
        <li>
            <button type="button" ref={ref} onClick={onOpen}>
                <span className="trip-stop-date">{formatDate(stop.date, language)}</span>
                <strong>{city}</strong>
                {photo && <img src={photo} alt="" onError={() => setHasFailed(true)} />}
                {stop.title && stop.title !== stop.name && <span className="trip-stop-title">{stop.title}</span>}
                {text && <span className="trip-stop-text">{text}</span>}
            </button>
        </li>
    );
}

/** A whole trip at a glance: every stop in order, each opening its memory. */
export default function TripPanel({ trip, lastOpenedId, onOpenStop, onPlay, onWatch, onEdit, onClose }) {
    const { t, language } = useLanguage();
    const { name, stops } = trip;

    return (
        <SidePanel
            title={name}
            className="trip-panel"
            onClose={onClose}
            closeOnEscape={false} // the app closes one level at a time
            actions={onEdit && (
                <button type="button" className="icon-button" onClick={onEdit} title={t('trips.edit')} aria-label={t('trips.edit')}>
                    <Pencil size={18} />
                </button>
            )}
        >
            <p className="trip-meta">
                <span className="trip-dates">{tripDates(stops, language)}</span>
                <span>{t(stops.length === 1 ? 'trips.oneStop' : 'trips.stops', { count: stops.length })}</span>
            </p>
            <div className="trip-plays">
                {stops.length > 1 && (
                    <button type="button" className="trip-play" onClick={onPlay}>
                        <Play size={16} fill="currentColor" />
                        {t('trips.play')}
                    </button>
                )}
                <button type="button" className="trip-play" onClick={onWatch}>
                    <Clapperboard size={16} />
                    {t('film.open')}
                </button>
            </div>
            <ol className="trip-stops">
                {stops.map(stop => (
                    <Stop key={stop.id} stop={stop} isLastOpened={stop.id === lastOpenedId} onOpen={() => onOpenStop(stop)} />
                ))}
            </ol>
        </SidePanel>
    );
}
