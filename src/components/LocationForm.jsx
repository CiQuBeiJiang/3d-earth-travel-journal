import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, ImagePlus, Loader2, MapPin, Plus, Route, Tag, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTags } from '../contexts/TagContext';
import { storage } from '../storage';
import { PHOTO_TYPES, pickFiles } from '../storage/photos';
import { findPlace, nameOfPlace } from '../utils/geocode';
import { formatDate, parseDate, splitName, tagLabel } from '../utils/locations';
import { readPhotoInfo } from '../utils/photoInfo';
import { needsSource, remapPhotos } from '../utils/story';
import { tripOf } from '../utils/trips';
import SidePanel from './SidePanel';
import StoryEditor from './StoryEditor';
import TripPicker from './TripPicker';
import './LocationForm.css';

const DRAFT_DELAY = 600; // ms after the last change
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1949 }, (_, i) => THIS_YEAR - i);
const PHONE = window.matchMedia('(max-width: 768px)');

function initialData(location) {
    return {
        date: location?.date || '', // "2023-04-15", "2023-04", "2023", or older free text
        place: location ? { name: location.name, lat: location.lat, lng: location.lng, names: location.names } : null,
        title: location?.title || '',
        description: location?.description || '', // Markdown
        tags: location?.tags || [],
        trip: tripOf(location),
        photos: location?.photos || [], // image URLs
        isFromPhotos: false
    };
}

function usePhone() {
    const [isPhone, setIsPhone] = useState(PHONE.matches);
    useEffect(() => {
        const update = () => setIsPhone(PHONE.matches);
        PHONE.addEventListener('change', update);
        return () => PHONE.removeEventListener('change', update);
    }, []);
    return isPhone;
}

function DateFields({ value, onChange }) {
    const { t, language } = useLanguage();
    const [parts, setParts] = useState(() => {
        const date = parseDate(value);
        return { year: date?.year || '', month: (date?.exact && date.month) || '', day: date?.day || '' };
    });
    const { year, month, day } = parts;
    const years = year && !YEARS.includes(year) ? [...YEARS, year].sort((a, b) => b - a) : YEARS;
    const days = month ? new Date(year || 2000, month, 0).getDate() : 0;

    const change = name => event => {
        const next = { ...parts, [name]: Number(event.target.value) || '' };
        if (!next.month || next.day > new Date(next.year || 2000, next.month, 0).getDate()) next.day = '';
        setParts(next);
        if (next.year) onChange([next.year, next.month, next.day].filter(Boolean).map(part => String(part).padStart(2, '0')).join('-'));
    };
    const zh = language === 'zh';
    return (
        <div className="form-date">
            <select value={year} onChange={change('year')} aria-label={t('locationForm.year')}>
                <option value="" disabled>{t('locationForm.year')}</option>
                {years.map(option => <option key={option} value={option}>{zh ? `${option} 年` : option}</option>)}
            </select>
            <select value={month} onChange={change('month')} aria-label={t('locationForm.month')}>
                <option value="">{zh ? '月份' : t('locationForm.month')}</option>
                {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i + 1}>{zh ? `${i + 1} 月` : new Date(2000, i).toLocaleDateString('en-US', { month: 'long' })}</option>
                ))}
            </select>
            <select value={day} onChange={change('day')} disabled={!month} aria-label={t('locationForm.day')}>
                <option value="">{t('locationForm.wholeMonth')}</option>
                {Array.from({ length: days }, (_, i) => <option key={i} value={i + 1}>{zh ? `${i + 1} 日` : i + 1}</option>)}
            </select>
        </div>
    );
}

function PlaceField({ value, onChange }) {
    const { t } = useLanguage();
    const [name, setName] = useState(value?.name || '');
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState(null);

    const search = async event => {
        event.preventDefault();
        const query = name.trim();
        if (!query || isBusy) return;
        if (query === value?.name) {
            onChange(value);
            return;
        }
        setIsBusy(true);
        setError(null);
        try {
            const found = await findPlace(query);
            if (found) onChange({ name: query, ...found });
            else setError('cityNotFound');
        } catch {
            setError('lookupFailed');
        } finally {
            setIsBusy(false);
        }
    };
    return (
        <form className="form-place" onSubmit={search}>
            <input
                autoFocus
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder={t('locationForm.placePlaceholder')}
                aria-label={t('locationForm.where')}
            />
            <button type="submit" className="form-small-button" disabled={isBusy || !name.trim()}>
                {isBusy ? <Loader2 className="spinner" size={16} /> : t('locationForm.findPlace')}
            </button>
            {error && <p className="error-message" role="alert">{t(`locationForm.${error}`)}</p>}
        </form>
    );
}

function PhotoArea({ photos, isPhone, onAdd, onRemove, onMakeCover }) {
    const { t } = useLanguage();
    if (!photos.length) {
        return (
            <button type="button" className="form-drop" onClick={onAdd}>
                <ImagePlus size={20} />
                <span>{t(isPhone ? 'locationForm.choosePhotos' : 'locationForm.dropPhotos')}</span>
                <small>{t('locationForm.dropHint')}</small>
            </button>
        );
    }
    const remove = photo => (
        <button
            type="button"
            className="form-photo-remove"
            onClick={() => onRemove(photo)}
            title={t('locationForm.removePhoto')}
            aria-label={`${t('locationForm.removePhoto')} ${photos.indexOf(photo) + 1}`}
        >
            <X size={14} />
        </button>
    );
    return (
        <div className="form-photos">
            <div className="form-cover">
                <img src={photos[0]} alt="" />
                {remove(photos[0])}
            </div>
            <div className="form-thumbs">
                {photos.slice(1).map(photo => (
                    <div key={photo} className="form-thumb">
                        <button type="button" onClick={() => onMakeCover(photo)} title={t('locationForm.makeCover')} aria-label={t('locationForm.makeCover')}>
                            <img src={photo} alt="" />
                        </button>
                        {remove(photo)}
                    </div>
                ))}
                <button type="button" className="form-add-photo" onClick={onAdd} title={t('locationForm.addPhoto')} aria-label={t('locationForm.addPhoto')}>
                    <Plus size={20} />
                </button>
            </div>
        </div>
    );
}

function WritingPanel({ location, trips, suggestedDate, heading, draftKey, initial, isRestored, onClose, onStartOver, onSave, onPlaceChange }) {
    const { t, language } = useLanguage();
    const { tags } = useTags();
    const isPhone = usePhone();
    const [data, setData] = useState(initial);
    const [source, setSource] = useState(() => (needsSource(initial.description) ? initial.description : null));
    const [open, setOpen] = useState(null); // 'date' | 'place' | 'trip' | 'tags' | 'photos'
    const [isWriting, setIsWriting] = useState(Boolean(initial.title || initial.description));
    const [isFinding, setIsFinding] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [draftState, setDraftState] = useState(null); // 'draftSaved' | 'draftFailed'
    const editorRef = useRef(null);
    const panelRef = useRef(null);

    // `change` is for what the person does; anything set this way ends up in the draft
    const [version, setVersion] = useState(0);
    const touch = useCallback(() => setVersion(previous => previous + 1), []);
    const change = useCallback(update => {
        setData(previous => ({ ...previous, ...(typeof update === 'function' ? update(previous) : update) }));
        touch();
    }, [touch]);

    const collect = () => ({
        ...data,
        description: source === null ? editorRef.current.getText(data.photos) : remapPhotos(source, initial.photos, data.photos)
    });

    // Drafts: save shortly after each change, and at once when the panel closes
    const pending = useRef(null);
    const latest = useRef(null);
    useEffect(() => {
        latest.current = { data, source };
    }, [data, source]);
    const writeDraft = useRef(null);
    useEffect(() => {
        writeDraft.current = () => {
            clearTimeout(pending.current);
            pending.current = null;
            storage.saveDraft(draftKey, collect()).then(
                () => setDraftState('draftSaved'),
                saveError => {
                    console.error('Failed to save the draft:', saveError);
                    setDraftState('draftFailed');
                }
            );
        };
    });
    useEffect(() => {
        if (!version) return;
        pending.current = setTimeout(() => writeDraft.current(), DRAFT_DELAY);
        return () => clearTimeout(pending.current);
    }, [version]);
    const close = () => {
        if (pending.current) writeDraft.current();
        onClose();
    };
    useEffect(() => {
        const flush = () => {
            if (document.visibilityState === 'hidden' && pending.current) writeDraft.current();
        };
        document.addEventListener('visibilitychange', flush);
        return () => document.removeEventListener('visibilitychange', flush);
    }, []);

    // The globe flies to the place as soon as it is known
    const { place } = data;
    useEffect(() => {
        const isMoved = place && (place.lat !== location?.lat || place.lng !== location?.lng);
        onPlaceChange?.(isMoved ? { ...place, id: 'draft', tags: [] } : null);
    }, [place, location, onPlaceChange]);
    useEffect(() => () => onPlaceChange?.(null), [onPlaceChange]);

    // Phones: keep the bar above the keyboard, which covers the page instead of shrinking it
    useEffect(() => {
        const viewport = window.visualViewport;
        const panel = panelRef.current;
        if (!isPhone || !viewport) return;
        const fit = () => {
            panel.style.setProperty('--visible-height', `${viewport.height}px`);
            panel.style.setProperty('--visible-top', `${viewport.offsetTop}px`);
        };
        fit();
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        return () => {
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
        };
    }, [isPhone]);

    const addPhotos = useCallback(async files => {
        const urls = [];
        const skipped = [];
        const infos = [];
        for (const file of files) { // one at a time: decoded photos are large
            try {
                if (!PHOTO_TYPES.includes(file.type)) throw new Error('Not a photo');
                const info = await readPhotoInfo(file);
                urls.push(await storage.addPhoto(file));
                infos.push(info);
            } catch {
                skipped.push(file.name);
            }
        }
        setError(skipped.length ? t('locationForm.photosSkipped', { names: skipped.join(', ') }) : null);
        if (!urls.length) return urls;

        const date = infos.map(info => info.date).filter(Boolean).sort()[0];
        change(previous => ({
            photos: [...previous.photos, ...urls],
            ...(date && (!previous.date || previous.date === suggestedDate) && { date, isFromPhotos: true })
        }));

        const position = infos.find(info => info.lat !== undefined);
        if (position && !latest.current.data.place) {
            const { lat, lng } = position;
            setIsFinding(true);
            nameOfPlace(position, language)
                .then(found => {
                    // Whatever was typed in the meantime wins
                    if (found) change(previous => (previous.place ? {} : { place: { ...found, lat, lng }, isFromPhotos: true }));
                })
                .catch(lookupError => console.error('Failed to look up the place:', lookupError))
                .finally(() => setIsFinding(false));
        }
        return urls;
    }, [change, language, suggestedDate, t]);

    const choosePhotos = async () => addPhotos(await pickFiles({ accept: PHOTO_TYPES.join(','), multiple: true }));

    const removePhoto = photo => {
        editorRef.current?.removePhoto(photo);
        change(previous => ({ photos: previous.photos.filter(other => other !== photo) }));
    };

    const insertPhotos = urls => {
        setOpen(null);
        if (urls.length) editorRef.current.insertPhotos(urls);
    };

    const toggle = name => setOpen(previous => (previous === name ? null : name));

    const save = async () => {
        if (!data.place || !data.date) {
            setOpen(data.place ? 'date' : 'place');
            setError(t(data.place ? 'locationForm.needDate' : 'locationForm.needPlace'));
            return;
        }
        clearTimeout(pending.current);
        pending.current = null;
        setIsSubmitting(true);
        setError(null);
        const { isFromPhotos: _, place: savedPlace, ...content } = collect();
        try {
            await onSave({
                ...location,
                ...savedPlace,
                ...content,
                id: location?.id ?? `loc-${Date.now()}`,
                title: content.title.trim(),
                trip: content.trip?.trim() || undefined
            });
        } catch (saveError) {
            setError(saveError.message);
            setIsSubmitting(false);
            return;
        }
        // The memory is safe; a leftover draft is only a nuisance
        await storage.saveDraft(draftKey, null).catch(draftError => console.error('Failed to clear the draft:', draftError));
        onClose();
    };

    // A photo dropped beside the target would otherwise replace the whole page
    useEffect(() => {
        const prevent = event => event.preventDefault();
        window.addEventListener('dragover', prevent);
        window.addEventListener('drop', prevent);
        return () => {
            window.removeEventListener('dragover', prevent);
            window.removeEventListener('drop', prevent);
        };
    }, []);
    const [isDragging, setIsDragging] = useState(false);

    const chosenTags = tags.filter(tag => data.tags.includes(tag.id));
    const title = heading ?? t(location ? 'locationForm.editTitle' : 'locationForm.title');
    const isUntouched = isRestored && !version;

    return (
        <SidePanel
            ref={panelRef}
            title={title}
            onClose={close}
            className={['writing-panel', isWriting && 'is-full', isDragging && 'is-dragging'].filter(Boolean).join(' ')}
            status={draftState && t(`locationForm.${draftState}`)}
            actions={(
                <button type="button" className="submit-btn" onClick={save} disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="spinner" size={18} /> : t('locationForm.save')}
                </button>
            )}
            onDragOver={event => setIsDragging(event.dataTransfer.types.includes('Files'))}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false); }}
            onDrop={event => {
                setIsDragging(false);
                if (!event.nativeEvent.defaultPrevented && event.dataTransfer.files.length) addPhotos([...event.dataTransfer.files]);
            }}
        >
            {(isUntouched || (version > 0 && draftState)) && (
                <p className="form-restored">
                    {isUntouched && <span>{t('locationForm.draftRestored')}</span>}
                    <button type="button" onClick={() => { if (window.confirm(t('locationForm.startOverConfirm'))) { clearTimeout(pending.current); onStartOver(); } }}>
                        {t('locationForm.startOver')}
                    </button>
                </p>
            )}
            {error && <div className="error-message" role="alert">{error}</div>}

            <PhotoArea
                photos={data.photos}
                isPhone={isPhone}
                onAdd={choosePhotos}
                onRemove={removePhoto}
                onMakeCover={photo => change(previous => ({ photos: [photo, ...previous.photos.filter(other => other !== photo)] }))}
            />

            <div className="form-meta">
                <button type="button" className={data.date ? 'is-set' : ''} aria-expanded={open === 'date'} onClick={() => toggle('date')}>
                    <CalendarDays size={15} />
                    {formatDate(data.date, language) || t('locationForm.when')}
                </button>
                <button type="button" className={place ? 'is-set' : ''} aria-expanded={open === 'place'} onClick={() => toggle('place')}>
                    {isFinding && !place ? <Loader2 className="spinner" size={15} /> : <MapPin size={15} />}
                    {place?.name || t(isFinding ? 'locationForm.finding' : 'locationForm.where')}
                </button>
                <button type="button" className={data.trip ? 'is-set' : ''} aria-expanded={open === 'trip'} onClick={() => toggle('trip')}>
                    <Route size={15} />
                    {data.trip || t('trips.trip')}
                </button>
                <button type="button" aria-expanded={open === 'tags'} onClick={() => toggle('tags')}>
                    <Tag size={15} />
                    {chosenTags.map(tag => tagLabel(tag, t)).join('、') || t('locationForm.tags')}
                </button>
                {data.isFromPhotos && <small>{t('locationForm.fromPhotos')}</small>}
            </div>

            {open === 'date' && (
                <div className="form-field">
                    <DateFields value={data.date} onChange={date => { setError(null); change({ date }); }} />
                    <button type="button" className="form-small-button" onClick={() => setOpen(null)}>{t('locationForm.done')}</button>
                </div>
            )}
            {open === 'place' && (
                <div className="form-field">
                    <PlaceField value={place} onChange={next => { setError(null); setOpen(null); if (next !== place) change({ place: next }); }} />
                </div>
            )}
            {open === 'trip' && (
                <div className="form-field">
                    <TripPicker
                        value={data.trip || ''}
                        onChange={trip => change({ trip })}
                        trips={trips}
                        suggestion={[parseDate(data.date)?.year, place?.names?.[language] || splitName(place?.name).city].filter(Boolean).join(' ')}
                    />
                    <button type="button" className="form-small-button" onClick={() => setOpen(null)}>{t('locationForm.done')}</button>
                </div>
            )}
            {open === 'tags' && (
                <div className="form-field form-tags">
                    {tags.map(tag => {
                        const isChosen = data.tags.includes(tag.id);
                        return (
                            <button
                                key={tag.id}
                                type="button"
                                aria-pressed={isChosen}
                                onClick={() => change(previous => ({
                                    tags: isChosen ? previous.tags.filter(id => id !== tag.id) : [...previous.tags, tag.id]
                                }))}
                            >
                                {tag.icon} {tagLabel(tag, t)}
                            </button>
                        );
                    })}
                </div>
            )}

            <input
                className="form-title"
                value={data.title}
                onChange={event => change({ title: event.target.value })}
                onFocus={() => setIsWriting(true)}
                placeholder={t('locationForm.titlePlaceholder')}
                aria-label={t('locationForm.titlePlaceholder')}
            />

            {source === null ? (
                <StoryEditor
                    ref={editorRef}
                    text={initial.description}
                    photos={initial.photos}
                    isPhone={isPhone}
                    onChange={touch}
                    onFocus={() => setIsWriting(true)}
                    onDropPhotos={addPhotos}
                    onInsertPhoto={() => toggle('photos')}
                />
            ) : (
                <>
                    <p className="form-note">{t('locationForm.sourceNote')}</p>
                    <textarea
                        className="form-source"
                        value={source}
                        onChange={event => { setSource(event.target.value); touch(); }}
                        onFocus={() => setIsWriting(true)}
                        aria-label={t('locationForm.textPlaceholder')}
                    />
                </>
            )}

            {open === 'photos' && (
                <div className="form-insert" role="dialog" aria-label={t('locationForm.insertPhoto')}>
                    {data.photos.map((photo, i) => (
                        <button key={photo} type="button" onClick={() => insertPhotos([photo])} aria-label={`${t('locationForm.insertPhoto')} ${i + 1}`}>
                            <img src={photo} alt="" />
                        </button>
                    ))}
                    <button type="button" className="form-insert-new" onClick={async () => insertPhotos(await choosePhotos())}>
                        <Plus size={18} />
                        {t('locationForm.fromComputer')}
                    </button>
                    <button type="button" className="form-insert-close" onClick={() => setOpen(null)} aria-label={t('locationDetails.close')}>
                        <X size={18} />
                    </button>
                </div>
            )}
        </SidePanel>
    );
}

/**
 * Writes a memory, or edits `location` when given one. An unfinished one is kept as a draft.
 * `trips` are the trip names in use. Photos may replace `suggestedDate`, nobody chose it.
 */
export default function LocationForm({ location, trips = [], suggestedDate, heading, onClose, onSave, onPlaceChange }) {
    const { t } = useLanguage();
    const draftKey = location?.id ?? 'new';
    const [session, setSession] = useState(null); // { initial, isRestored, id }

    useEffect(() => {
        let isCurrent = true;
        storage.getDraft(draftKey)
            .catch(error => {
                console.error('Failed to read the draft:', error);
                return null;
            })
            .then(draft => {
                if (isCurrent) setSession({ id: 0, initial: draft ?? initialData(location), isRestored: Boolean(draft) });
            });
        return () => { isCurrent = false; };
        // Only when the panel opens: later changes to the memory must not reset what is being written
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [draftKey]);

    const startOver = () => {
        storage.saveDraft(draftKey, null).catch(error => console.error('Failed to clear the draft:', error));
        setSession(previous => ({ id: previous.id + 1, initial: initialData(location), isRestored: false }));
    };

    if (!session) return <SidePanel title={heading ?? t('locationForm.title')} onClose={onClose} className="writing-panel" />;
    return (
        <WritingPanel
            key={session.id}
            location={location}
            trips={trips}
            suggestedDate={suggestedDate}
            heading={heading}
            draftKey={draftKey}
            initial={session.initial}
            isRestored={session.isRestored}
            onClose={onClose}
            onStartOver={startOver}
            onSave={onSave}
            onPlaceChange={onPlaceChange}
        />
    );
}
