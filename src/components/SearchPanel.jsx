import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDate } from '../utils/locations';
import { buildIndex, markTerms, searchMemories, searchTrips, toTerms } from '../utils/search';
import { tripDates, tripOf } from '../utils/trips';
import SidePanel from './SidePanel';
import './SearchPanel.css';

function Marked({ text, terms }) {
    return markTerms(text, terms).map(({ text: piece, isHit }, index) => (
        isHit ? <mark key={index}>{piece}</mark> : <React.Fragment key={index}>{piece}</React.Fragment>
    ));
}

function MemoryResult({ result, terms, onOpen }) {
    const { language } = useLanguage();
    const [hasFailed, setHasFailed] = useState(false);
    const { location, alias, excerpt } = result;
    const photo = !hasFailed && location.photos?.[0];
    const trip = tripOf(location);

    return (
        <li>
            <button type="button" onClick={onOpen}>
                <span className="search-words">
                    <strong><Marked text={location.title || location.name} terms={terms} /></strong>
                    <span className="search-meta">
                        {location.date && <span>{formatDate(location.date, language)}</span>}
                        {location.title && <span><Marked text={location.name} terms={terms} /></span>}
                        {alias && <span><Marked text={alias} terms={terms} /></span>}
                        {trip && <span><Marked text={trip} terms={terms} /></span>}
                    </span>
                    {excerpt && <span className="search-excerpt"><Marked text={excerpt} terms={terms} /></span>}
                </span>
                {photo && <img src={photo} alt="" loading="lazy" onError={() => setHasFailed(true)} />}
            </button>
        </li>
    );
}

/** Finds memories, trips and places to visit by any of their words. */
export default function SearchPanel({ locations, wishes, trips, cities, query, onQueryChange, onOpenMemory, onOpenTrip, onOpenWish, onClose }) {
    const { t, language } = useLanguage();
    const inputRef = useRef(null);
    // While pinyin is being typed the box holds letters nobody is searching for
    const [composing, setComposing] = useState(null);

    // Back from a result the list matters more than the keyboard
    useEffect(() => {
        if (!inputRef.current.value) inputRef.current.focus({ preventScroll: true });
    }, []);

    const memoryIndex = useMemo(() => buildIndex(locations, cities), [locations, cities]);
    const wishIndex = useMemo(() => buildIndex(wishes, cities), [wishes, cities]);
    const terms = useMemo(() => toTerms(query), [query]);
    const foundTrips = useMemo(() => searchTrips(trips, terms), [trips, terms]);
    const memories = useMemo(() => searchMemories(memoryIndex, terms), [memoryIndex, terms]);
    const foundWishes = useMemo(() => searchMemories(wishIndex, terms), [wishIndex, terms]);
    const count = foundTrips.length + memories.length + foundWishes.length;

    const openFirst = event => {
        event.preventDefault();
        if (foundTrips.length) onOpenTrip(foundTrips[0].name);
        else if (memories.length) onOpenMemory(memories[0].location);
        else if (foundWishes.length) onOpenWish(foundWishes[0].location);
    };

    return (
        <SidePanel title={t('search.title')} className="search-panel" onClose={onClose}>
            <form className="search-box" role="search" onSubmit={openFirst}>
                <Search size={18} aria-hidden="true" />
                <input
                    ref={inputRef}
                    type="text"
                    enterKeyHint="search"
                    autoComplete="off"
                    spellCheck={false}
                    value={composing ?? query}
                    onChange={event => {
                        if (event.nativeEvent.isComposing) setComposing(event.target.value);
                        else onQueryChange(event.target.value);
                    }}
                    onCompositionEnd={event => {
                        setComposing(null);
                        onQueryChange(event.target.value);
                    }}
                    placeholder={t('search.placeholder')}
                    aria-label={t('search.title')}
                />
                {query && (
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => {
                            onQueryChange('');
                            inputRef.current.focus();
                        }}
                        title={t('search.clear')}
                        aria-label={t('search.clear')}
                    >
                        <X size={16} />
                    </button>
                )}
            </form>

            <p className="search-status" role="status">
                {!terms.length ? t('search.hint')
                    : count ? t(count === 1 ? 'search.oneResult' : 'search.results', { count })
                        : t('search.nothing', { query: query.trim() })}
            </p>

            {foundTrips.length > 0 && (
                <section>
                    <h3>{t('search.trips')}</h3>
                    <ul>
                        {foundTrips.map(({ name, stops }) => (
                            <li key={name}>
                                <button type="button" onClick={() => onOpenTrip(name)}>
                                    <span className="search-words">
                                        <strong><Marked text={name} terms={terms} /></strong>
                                        <span className="search-meta">
                                            <span>{tripDates(stops, language)}</span>
                                            <span>{t(stops.length === 1 ? 'trips.oneStop' : 'trips.stops', { count: stops.length })}</span>
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {memories.length > 0 && (
                <section>
                    <h3>{t('search.memories')}</h3>
                    <ul>
                        {memories.map(result => (
                            <MemoryResult key={result.location.id} result={result} terms={terms} onOpen={() => onOpenMemory(result.location)} />
                        ))}
                    </ul>
                </section>
            )}
            {foundWishes.length > 0 && (
                <section>
                    <h3>{t('wishes.title')}</h3>
                    <ul>
                        {foundWishes.map(result => (
                            <MemoryResult key={result.location.id} result={result} terms={terms} onOpen={() => onOpenWish(result.location)} />
                        ))}
                    </ul>
                </section>
            )}
        </SidePanel>
    );
}
