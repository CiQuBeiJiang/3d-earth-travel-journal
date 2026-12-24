import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Images, MapPin, Route, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { storage } from '../storage';
import { isHeic, PHOTO_TYPES, pickFiles, shrinkPhoto } from '../storage/photos';
import { droppedFiles } from '../utils/droppedFiles';
import { nameOfPlace } from '../utils/geocode';
import { formatDate, splitName } from '../utils/locations';
import {
    changeStop, groupPhotos, joinGroups, joinStops, LOOSE, mergeTripWithPrevious, mergeWithPrevious, movePhotos, NEW_STOP,
    settleStop, splitTrip, stopDate, stopPhotos, tidy
} from '../utils/photoGroups';
import { readPhotoInfo, timeFromName } from '../utils/photoInfo';
import { nearestCity } from '../utils/placeNames';
import { suggestTripName, tripDates } from '../utils/trips';
import { DateFields, PlaceField } from './PlaceDateFields';
import SidePanel from './SidePanel';
import './LocationForm.css';
import './PhotoImport.css';

const THUMB_SIDE = 320; // px
const PREPARED_AT_ONCE = 2; // decoded photos are large
const LOOKUP_INTERVAL = 1100; // ms; the map service allows one request a second
const LOOKUP_TIMEOUT = 8000;
const FEW = 12; // photos of a stop shown at first
const NAMES_LISTED = 3;
const NOTHING = { trips: [], loose: [] };

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const isTouch = window.matchMedia('(pointer: coarse)').matches;
// Asked for HEIC, an iPhone would hand over just that instead of a JPEG
const PICKER_TYPES = [...PHOTO_TYPES, ...(isTouch ? [] : ['.heic', '.heif'])].join(',');
// About 1 km: enough for the globe, and the exact spot of a photo may be someone's home
const roughly = degrees => Math.round(degrees * 100) / 100;

/** A name for each trip: the typed one, or a suggestion no other trip has. */
function nameTrips(trips, photos, existing, t, language) {
    const taken = new Set([...existing, ...trips.map(({ name }) => name?.trim()).filter(Boolean)]);
    return trips.map(({ name, stops }) => {
        if (name !== null) return name;
        if (stops.length < 2) return '';
        const dated = stops.map(stop => ({ name: stop.place?.name, date: stopDate(stop, photos).slice(0, 7) }));
        const named = dated.filter(stop => stop.name);
        const month = dated[0].date && t('trips.nameWithDate', { date: formatDate(dated[0].date, language) });
        const base = suggestTripName(named.length ? named : dated, t, language);
        const options = [base, month, ...Array.from({ length: 99 }, (_, i) => `${month || base} ${i + 2}`)];
        const suggestion = base ? options.find(option => option && !taken.has(option)) : '';
        taken.add(suggestion);
        return suggestion;
    });
}

function Photo({ photo, number, isSelected, onToggle }) {
    const { t } = useLanguage();
    return (
        <button
            type="button"
            className="import-photo"
            aria-pressed={isSelected}
            aria-label={t('photoImport.photo', { number })}
            title={photo.name}
            onClick={() => onToggle(photo.id)}
        >
            <img src={photo.thumb} alt="" loading="lazy" draggable={false} />
            {isSelected && <Check size={16} strokeWidth={3} />}
        </button>
    );
}

function PhotoGrid({ photos, selected, onToggle }) {
    const { t } = useLanguage();
    const [showsAll, setShowsAll] = useState(false);
    const shown = showsAll || photos.length <= FEW + 1 ? photos : photos.slice(0, FEW);
    return (
        <div className="import-photos">
            {shown.map((photo, i) => (
                <Photo key={photo.id} photo={photo} number={i + 1} isSelected={selected.has(photo.id)} onToggle={onToggle} />
            ))}
            {shown.length < photos.length && (
                <button type="button" className="import-rest" onClick={() => setShowsAll(true)} aria-label={t('photoImport.showAll', { count: photos.length })}>
                    +{photos.length - shown.length}
                </button>
            )}
        </div>
    );
}

function Stop({ stop, photos, date, isFirst, isMarked, selected, onToggle, onSelect, onChange, onDateDone, onMerge, onSplit, onLeaveOut }) {
    const { t, language } = useLanguage();
    const [open, setOpen] = useState(null); // 'place' | 'date'
    const { place } = stop;
    const toggle = name => {
        if (open === 'date') onDateDone();
        setOpen(open === name ? null : name);
    };
    const missing = isMarked ? 'is-missing' : '';

    return (
        <section id={stop.id} className="import-stop">
            <div className="form-meta">
                <button type="button" className={place ? 'is-set' : missing} aria-expanded={open === 'place'} onClick={() => toggle('place')}>
                    <MapPin size={15} />
                    {place?.name || t('photoImport.needPlace')}
                </button>
                <button type="button" className={date ? 'is-set' : missing} aria-expanded={open === 'date'} onClick={() => toggle('date')}>
                    <CalendarDays size={15} />
                    {formatDate(date, language) || t('photoImport.needDate')}
                </button>
                <small>{t('photoImport.photoCount', { count: photos.length })}</small>
            </div>
            {open === 'place' && (
                <div className="form-field">
                    <PlaceField value={place} onChange={next => { setOpen(null); onChange({ place: next }); }} />
                </div>
            )}
            {open === 'date' && (
                <div className="form-field">
                    <DateFields value={date} onChange={typedDate => onChange({ typedDate })} />
                    <button type="button" className="form-small-button" onClick={() => toggle('date')}>{t('locationForm.done')}</button>
                </div>
            )}
            <PhotoGrid photos={photos} selected={selected} onToggle={onToggle} />
            <div className="import-tools">
                <button type="button" onClick={onSelect}>{t('photoImport.selectAll')}</button>
                {!isFirst && <button type="button" onClick={onMerge}>{t('photoImport.merge')}</button>}
                {!isFirst && <button type="button" onClick={onSplit}>{t('photoImport.splitTrip')}</button>}
                <button type="button" onClick={onLeaveOut}>{t('photoImport.leaveOut')}</button>
            </div>
        </section>
    );
}

/**
 * Sorts a pile of photos into the stops of a trip, to be looked over before anything is saved.
 * `files` are photos already dropped. Photos only go to the storage once the person agrees.
 */
export default function PhotoImport({ files, tripNames, cities, onSave, onStopsChange, onClose }) {
    const { t, language } = useLanguage();
    const [photos, setPhotos] = useState({}); // by id: what photoGroups.js needs, plus `blob` and `thumb`
    const [groups, setGroups] = useState(NOTHING);
    const [selected, setSelected] = useState(() => new Set());
    const [progress, setProgress] = useState(null); // { step: 'preparing' | 'naming' | 'saving', done, total }
    const [notes, setNotes] = useState([]);
    const [error, setError] = useState(null);
    const [isMarked, setIsMarked] = useState(false); // point out what is missing
    const [isDragging, setIsDragging] = useState(false);
    const isOpen = useRef(false);
    const seen = useRef(new Set()); // to notice the same photo twice
    const thumbs = useRef([]);
    const saved = useRef(new Map()); // photo id -> URL from the storage, kept for another try

    const isReviewing = groups.trips.length > 0 || groups.loose.length > 0;
    const count = Object.keys(photos).length;

    const prepare = async (added, onDone) => {
        const ready = [];
        const failed = [];
        const queue = added.entries();
        const work = async () => {
            for (const [index, file] of queue) {
                if (!isOpen.current) return;
                try {
                    if (!PHOTO_TYPES.includes(file.type) && !isHeic(file)) throw new Error('Not a photo');
                    const info = await readPhotoInfo(file);
                    const blob = await shrinkPhoto(file);
                    const thumb = URL.createObjectURL(await shrinkPhoto(blob, THUMB_SIDE));
                    thumbs.current.push(thumb);
                    ready[index] = {
                        id: `photo-${seen.current.size}-${index}`,
                        name: file.name,
                        ...(info.time === undefined && timeFromName(file.name)),
                        ...info,
                        blob,
                        thumb
                    };
                } catch {
                    failed.push(file);
                }
                onDone();
            }
        };
        await Promise.all(Array.from({ length: PREPARED_AT_ONCE }, work));
        return { ready: ready.filter(Boolean), failed };
    };

    /** Names the stops, falling back on the nearest listed city when the map service does not answer. */
    const nameStops = async trips => {
        const total = trips.flatMap(({ stops }) => stops).filter(stop => stop.position).length;
        let done = 0;
        let isReachable = true;
        const named = [];
        for (const trip of trips) {
            const stops = [];
            for (const stop of trip.stops) {
                if (!isOpen.current) return trips;
                if (!stop.position) {
                    stops.push(stop);
                    continue;
                }
                setProgress({ step: 'naming', done, total });
                let found = null;
                if (isReachable) {
                    const pause = wait(done + 1 < total ? LOOKUP_INTERVAL : 0);
                    try {
                        found = await Promise.race([
                            nameOfPlace(stop.position, language),
                            wait(LOOKUP_TIMEOUT).then(() => { throw new Error('No answer'); })
                        ]);
                    } catch (lookupError) {
                        console.error('Failed to look up the place:', lookupError);
                        isReachable = false;
                    }
                    if (isReachable) await pause;
                }
                found ??= nearestCity(stop.position, language, cities);
                const { lat, lng } = stop.position;
                stops.push(found ? { ...stop, place: { ...found, lat: roughly(lat), lng: roughly(lng) } } : stop);
                done++;
            }
            // A large city may have been found twice
            named.push({ ...trip, stops: joinStops([], stops) });
        }
        return named;
    };

    const addFiles = async picked => {
        if (!picked.length) return;
        setError(null);
        const keys = new Set();
        const added = picked.filter(file => {
            const key = `${file.name}|${file.size}|${file.lastModified}`;
            if (seen.current.has(key) || keys.has(key)) return false;
            keys.add(key);
            return true;
        });

        let done = 0;
        setProgress({ step: 'preparing', done, total: added.length });
        const { ready, failed } = await prepare(added, () => setProgress({ step: 'preparing', done: ++done, total: added.length }));
        if (!isOpen.current) return;
        added.forEach(file => { if (!failed.includes(file)) seen.current.add(`${file.name}|${file.size}|${file.lastModified}`); });

        const all = { ...photos, ...Object.fromEntries(ready.map(photo => [photo.id, photo])) };
        const found = groupPhotos(ready);
        const trips = await nameStops(found.trips);
        if (!isOpen.current) return;

        setPhotos(all);
        setGroups(previous => joinGroups(previous, { ...found, trips }, all));
        const heic = failed.filter(isHeic);
        const others = failed.filter(file => !isHeic(file)).map(({ name }) => name);
        const listed = others.slice(0, NAMES_LISTED).join(', ') + (others.length > NAMES_LISTED ? ` ${t('photoImport.andMore')}` : '');
        setNotes([
            heic.length && t('photoImport.skippedHeic', { count: heic.length }),
            others.length && t('photoImport.skipped', { count: others.length, names: listed }),
            picked.length > added.length && t('photoImport.duplicates', { count: picked.length - added.length })
        ].filter(Boolean));
        if (!ready.length && !count) setError(t('photoImport.nothing'));
        setProgress(null);
    };

    const start = useRef(addFiles);
    useEffect(() => {
        isOpen.current = true;
        const first = start.current;
        start.current = null; // only once, also when React runs effects twice
        first?.(files);
        return () => { isOpen.current = false; };
    }, [files]);
    useEffect(() => () => {
        // Later than the check above, which development builds run right away
        setTimeout(() => { if (!isOpen.current) thumbs.current.forEach(url => URL.revokeObjectURL(url)); });
    }, []);

    // The globe shows the places as they are being sorted
    const placesKey = JSON.stringify(groups.trips.flatMap(({ stops }) => stops).filter(({ place }) => place).map(({ id, place }) => [id, place]));
    useEffect(() => {
        const places = JSON.parse(placesKey).map(([id, place]) => ({ ...place, id, tags: [] }));
        onStopsChange(places.length ? places : null);
    }, [placesKey, onStopsChange]);
    useEffect(() => () => onStopsChange(null), [onStopsChange]);

    // A photo dropped beside the panel would otherwise replace the whole page
    useEffect(() => {
        const prevent = event => event.preventDefault();
        window.addEventListener('dragover', prevent);
        window.addEventListener('drop', prevent);
        return () => {
            window.removeEventListener('dragover', prevent);
            window.removeEventListener('drop', prevent);
        };
    }, []);

    const update = change => {
        setGroups(previous => tidy(change(previous), photos));
        setError(null);
    };
    const move = (ids, target) => {
        update(previous => movePhotos(previous, ids, target));
        setSelected(new Set());
    };
    const toggle = useCallback(id => setSelected(previous => {
        const next = new Set(previous);
        if (!next.delete(id)) next.add(id);
        return next;
    }), []);

    const names = useMemo(() => nameTrips(groups.trips, photos, tripNames, t, language), [groups, photos, tripNames, t, language]);
    const stops = groups.trips.flatMap(trip => trip.stops);
    const missing = stops.filter(stop => !stop.place || !stopDate(stop, photos));
    const selectedStop = selected.size === 1 && stops.find(stop => stop.photoIds.some(id => selected.has(id)));

    const close = useCallback(() => {
        if (!isReviewing || window.confirm(t('photoImport.discard'))) onClose();
    }, [isReviewing, onClose, t]);

    const save = async () => {
        if (missing.length) {
            setIsMarked(true);
            setError(t('photoImport.missing', { count: missing.length }));
            document.getElementById(missing[0].id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return;
        }
        setError(null);
        const included = stops.flatMap(stop => stop.photoIds);
        try {
            for (const [done, id] of included.entries()) {
                if (saved.current.has(id)) continue;
                setProgress({ step: 'saving', done, total: included.length });
                const { blob, name } = photos[id];
                const fileName = blob.type === 'image/jpeg' ? name.replace(/(\.\w+)?$/, '.jpg') : name;
                saved.current.set(id, await storage.addPhoto(new File([blob], fileName, { type: blob.type })));
                if (!isOpen.current) return;
            }
            setProgress({ step: 'saving', done: included.length, total: included.length });
            // Numbered so that places of the same day stay in order
            const now = Date.now();
            let number = 0;
            await onSave(groups.trips.flatMap((trip, i) => tidy({ trips: [trip], loose: [] }, photos).trips[0].stops.map(stop => ({
                ...stop.place,
                id: `loc-${now}-${String(++number).padStart(3, '0')}`,
                title: '',
                date: stopDate(stop, photos),
                description: '',
                tags: [],
                photos: stopPhotos(stop, photos).map(({ id }) => saved.current.get(id)),
                ...(names[i].trim() && { trip: names[i].trim() })
            }))));
        } catch (saveError) {
            console.error('Failed to save the photos:', saveError);
            setError(t('photoImport.saveFailed'));
            setProgress(null);
        }
    };

    const choose = async () => addFiles(await pickFiles({ accept: PICKER_TYPES, multiple: true }));
    const handleDrop = async event => {
        event.preventDefault();
        setIsDragging(false);
        if (progress) return;
        try {
            await addFiles(await droppedFiles(event.dataTransfer));
        } catch (dropError) {
            console.error('Failed to read the dropped files:', dropError);
        }
    };

    return (
        <SidePanel
            title={t('photoImport.title')}
            onClose={close}
            closeOnEscape={!isReviewing}
            className={`import-panel ${isDragging ? 'is-dragging' : ''} ${isReviewing ? 'is-full' : ''}`}
            actions={isReviewing && (
                <button type="button" className="submit-btn" onClick={save} disabled={Boolean(progress) || !stops.length}>
                    {t('photoImport.save', { count: stops.length })}
                </button>
            )}
            onDragOver={event => setIsDragging(event.dataTransfer.types.includes('Files'))}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false); }}
            onDrop={handleDrop}
        >
            {error && <div className="error-message" role="alert">{error}</div>}
            {notes.map(note => <p key={note} className="import-note" role="status">{note}</p>)}

            {progress && (
                <div className="import-progress" role="status">
                    <p>{t(`photoImport.${progress.step}`, progress)}</p>
                    <progress value={progress.done} max={progress.total || 1} />
                </div>
            )}

            {!isReviewing && !progress && (
                <button type="button" className="form-drop import-drop" onClick={choose}>
                    <Images size={30} />
                    <span>{t(isTouch ? 'photoImport.choose' : 'photoImport.drop')}</span>
                    <small>{t(isTouch ? 'photoImport.dropHintPhone' : 'photoImport.dropHint')}</small>
                </button>
            )}

            {isReviewing && (
                <div inert={Boolean(progress)} className="import-review">
                    <p className="import-summary">
                        <span>{t('photoImport.summary', { photos: count - groups.loose.length, stops: stops.length })}</span>
                        <span>{t('photoImport.hint')}</span>
                        <button type="button" onClick={choose}>{t('photoImport.more')}</button>
                    </p>

                    {groups.trips.map((trip, i) => (
                        <section key={trip.id} className="import-trip">
                            <div className="import-trip-head">
                                <Route size={18} />
                                <input
                                    type="text"
                                    value={names[i]}
                                    placeholder={t('photoImport.noTrip')}
                                    aria-label={t('trips.name')}
                                    onChange={event => {
                                        const { value } = event.target;
                                        setGroups(previous => ({
                                            ...previous,
                                            trips: previous.trips.map(other => (other.id === trip.id ? { ...other, name: value } : other))
                                        }));
                                    }}
                                />
                            </div>
                            <p className="import-trip-info">
                                <span>{tripDates(trip.stops.map(stop => ({ date: stopDate(stop, photos) })), language)}</span>
                                {i > 0 && (
                                    <button type="button" onClick={() => update(previous => mergeTripWithPrevious(previous, trip.id))}>
                                        {t('photoImport.mergeTrip')}
                                    </button>
                                )}
                            </p>
                            {tripNames.includes(names[i].trim()) && <p className="import-note" role="status">{t('photoImport.joinsTrip')}</p>}

                            {trip.stops.map((stop, index) => (
                                <Stop
                                    key={stop.id}
                                    stop={stop}
                                    photos={stopPhotos(stop, photos)}
                                    date={stopDate(stop, photos)}
                                    isFirst={index === 0}
                                    isMarked={isMarked}
                                    selected={selected}
                                    onToggle={toggle}
                                    onSelect={() => setSelected(previous => new Set([...previous, ...stop.photoIds]))}
                                    onChange={change => {
                                        // Stays where it is until the date is complete
                                        setGroups(previous => changeStop(previous, stop.id, change));
                                        setError(null);
                                    }}
                                    onDateDone={() => update(previous => settleStop(previous, stop.id, photos))}
                                    onMerge={() => update(previous => mergeWithPrevious(previous, stop.id))}
                                    onSplit={() => update(previous => splitTrip(previous, stop.id))}
                                    onLeaveOut={() => move(stop.photoIds, LOOSE)}
                                />
                            ))}
                        </section>
                    ))}

                    {groups.loose.length > 0 && (
                        <section className="import-loose">
                            <h3>{t('photoImport.loose', { count: groups.loose.length })}</h3>
                            <p>{t('photoImport.looseHint')}</p>
                            <PhotoGrid photos={groups.loose.map(id => photos[id])} selected={selected} onToggle={toggle} />
                            <div className="import-tools">
                                <button type="button" onClick={() => setSelected(previous => new Set([...previous, ...groups.loose]))}>
                                    {t('photoImport.selectAll')}
                                </button>
                            </div>
                        </section>
                    )}

                    {selected.size > 0 && (
                        <div className="import-selection">
                            <span role="status">{t('photoImport.selected', { count: selected.size })}</span>
                            <select value="" aria-label={t('photoImport.moveTo')} onChange={event => move([...selected], event.target.value)}>
                                <option value="" disabled>{t('photoImport.moveTo')}</option>
                                {stops.map(stop => (
                                    <option key={stop.id} value={stop.id}>
                                        {[stop.place ? splitName(stop.place.name).city : t('photoImport.unnamedStop'), formatDate(stopDate(stop, photos), language)].filter(Boolean).join(' · ')}
                                    </option>
                                ))}
                                <option value={NEW_STOP}>{t('photoImport.newStop')}</option>
                            </select>
                            {selectedStop && (
                                <button type="button" onClick={() => { update(previous => changeStop(previous, selectedStop.id, { cover: [...selected][0] })); setSelected(new Set()); }}>
                                    {t('photoImport.makeCover')}
                                </button>
                            )}
                            {[...selected].some(id => !groups.loose.includes(id)) && (
                                <button type="button" onClick={() => move([...selected], LOOSE)}>{t('photoImport.leaveOut')}</button>
                            )}
                            <button type="button" className="import-clear" onClick={() => setSelected(new Set())} title={t('photoImport.clearSelection')} aria-label={t('photoImport.clearSelection')}>
                                <X size={18} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </SidePanel>
    );
}
