import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Route, Share2, Trash2, X } from 'lucide-react';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import { useLanguage } from '../contexts/LanguageContext';
import { useTags } from '../contexts/TagContext';
import { photoCredit } from '../data/travelData';
import { formatDate, splitName, tagLabel } from '../utils/locations';
import { photoIndex, photosInText } from '../utils/story';
import { tripOf } from '../utils/trips';
import PhotoStack from './PhotoStack';
import './LocationDetails.css';

const PHONE = window.matchMedia('(max-width: 768px)');
const watchPhone = onChange => {
    PHONE.addEventListener('change', onChange);
    return () => PHONE.removeEventListener('change', onChange);
};

function Photos({ photos, name }) {
    const { t } = useLanguage();
    const [current, setCurrent] = useState(0);
    const [failed, setFailed] = useState([]);
    const isPhone = useSyncExternalStore(watchPhone, () => PHONE.matches);
    const available = photos.filter(src => !failed.includes(src));
    if (!available.length) return null;

    const index = Math.min(current, available.length - 1);
    const main = available[index];
    const author = photoCredit(main);
    const credit = author && (
        <a className="details-credit" href={author.url} target="_blank" rel="noreferrer">
            {t('locationDetails.photoBy', { author: author.author })}
        </a>
    );
    const onError = src => () => setFailed(previous => [...previous, src]);
    if (isPhone) {
        return <PhotoStack photos={available} current={index} onChange={setCurrent} onError={onError} name={name} credit={credit} />;
    }
    return (
        <div className="details-photos">
            <img className="details-photo" src={main} alt={name} onError={onError(main)} />
            {available.length > 1 && (
                <div className="details-thumbs">
                    {available.map((src, i) => (
                        <button
                            key={src}
                            type="button"
                            className={src === main ? 'is-active' : ''}
                            onClick={() => setCurrent(i)}
                            aria-label={`${name} ${i + 1}`}
                        >
                            <img src={src} alt="" onError={onError(src)} />
                        </button>
                    ))}
                </div>
            )}
            {credit}
        </div>
    );
}

function MoreMenu({ onDelete }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = event => {
            if (!menuRef.current.contains(event.target)) setIsOpen(false);
        };
        // Before the app's own Escape, which closes the whole memory
        const handleKeyDown = event => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            setIsOpen(false);
            menuRef.current.firstElementChild.focus();
        };
        window.addEventListener('pointerdown', handlePointerDown, true);
        window.addEventListener('keydown', handleKeyDown, true);
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown, true);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen]);

    return (
        <div className="details-more" ref={menuRef}>
            <button
                type="button"
                className="icon-button"
                title={t('locationDetails.more')}
                aria-label={t('locationDetails.more')}
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
            >
                <MoreHorizontal size={20} />
            </button>
            {isOpen && (
                <button type="button" className="details-delete" onClick={() => { setIsOpen(false); onDelete(); }}>
                    <Trash2 size={16} />
                    {t('locationDetails.delete')}
                </button>
            )}
        </div>
    );
}

function Story({ text, photos = [] }) {
    const components = {
        img: ({ src, alt }) => {
            const index = photoIndex(src);
            if (index === null) return <img src={src} alt={alt} />;
            if (!photos[index]) return null;
            return (
                <span className="details-inline-photo">
                    <img src={photos[index]} alt={alt || ''} />
                    {alt && <span>{alt}</span>}
                </span>
            );
        }
    };
    return (
        <div className="details-text">
            <ReactMarkdown
                rehypePlugins={[rehypeRaw]}
                components={components}
                urlTransform={url => (photoIndex(url) === null ? defaultUrlTransform(url) : url)}
            >
                {text}
            </ReactMarkdown>
        </div>
    );
}

function Memory({ location, onOpenTrip }) {
    const { t, language } = useLanguage();
    const { tags } = useTags();
    const { city, region } = splitName(location.name);
    // The title says it best; a memory without one goes by its city
    const place = [location.title && city, region].filter(Boolean).join(t('locationDetails.placeSeparator'));
    const trip = tripOf(location);
    const ownTags = (location.tags || []).map(id => tags.find(tag => tag.id === id)).filter(Boolean);

    // Photos inside the text are not repeated on top, unless there would be none at all
    const inText = photosInText(location.description);
    const others = location.photos?.filter((_, index) => !inText.has(index)) ?? [];
    const onTop = others.length ? others : (location.photos ?? []).slice(0, 1);

    return (
        <div className="details-scroll">
            {onTop.length > 0 && <Photos photos={onTop} name={location.name} />}
            <div className="details-meta">
                <span className="details-date">{formatDate(location.date, language)}</span>
                {place && <span>{place}</span>}
                {ownTags.map(tag => <span key={tag.id}>{tag.icon} {tagLabel(tag, t)}</span>)}
                {trip && (
                    <button type="button" className="details-trip" onClick={() => onOpenTrip(trip)} title={t('trips.open')}>
                        <Route size={16} />
                        <span>{trip}</span>
                    </button>
                )}
            </div>
            <h2>{location.title || city}</h2>
            <Story text={location.description} photos={location.photos} />
        </div>
    );
}

export default function LocationDetails({ location, previous, next, onSelect, onOpenTrip, onClose, canEdit, onEdit, onShare, onDelete }) {
    const { t } = useLanguage();
    // Keep the last memory on screen while the panel slides out
    const [shown, setShown] = useState(location);
    if (location && location !== shown) setShown(location);

    return (
        <aside className={`details ${location ? 'is-open' : ''}`} inert={!location}>
            {shown && (
                <>
                    <div className="details-actions">
                        <button
                            type="button"
                            className="icon-button"
                            title={t('share.memory')}
                            aria-label={t('share.memory')}
                            onClick={onShare}
                        >
                            <Share2 size={18} />
                        </button>
                        {canEdit && (
                            <>
                                <button
                                    type="button"
                                    className="icon-button"
                                    title={t('locationDetails.edit')}
                                    aria-label={t('locationDetails.edit')}
                                    onClick={onEdit}
                                >
                                    <Pencil size={18} />
                                </button>
                                <MoreMenu
                                    key={shown.id}
                                    onDelete={() => {
                                        if (window.confirm(t('locationDetails.deleteConfirm', { city: shown.name }))) {
                                            onDelete(shown.id);
                                        }
                                    }}
                                />
                            </>
                        )}
                        <button
                            type="button"
                            className="icon-button"
                            title={t('locationDetails.close')}
                            aria-label={t('locationDetails.close')}
                            onClick={onClose}
                        >
                            <X size={22} />
                        </button>
                    </div>
                    <Memory key={shown.id} location={shown} onOpenTrip={onOpenTrip} />
                    <nav className="details-nav">
                        {previous && (
                            <button type="button" onClick={() => onSelect(previous)} aria-label={`${t('locationDetails.previous')}: ${previous.name}`}>
                                <ChevronLeft size={18} />
                                <span>{splitName(previous.name).city}</span>
                            </button>
                        )}
                        {next && (
                            <button type="button" className="details-next" onClick={() => onSelect(next)} aria-label={`${t('locationDetails.next')}: ${next.name}`}>
                                <span>{splitName(next.name).city}</span>
                                <ChevronRight size={18} />
                            </button>
                        )}
                    </nav>
                </>
            )}
        </aside>
    );
}
