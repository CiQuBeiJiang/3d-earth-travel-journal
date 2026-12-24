import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImageOff, Share } from 'lucide-react';
import SidePanel from '../SidePanel';
import { useLanguage } from '../../contexts/LanguageContext';
import { parseDate, splitName } from '../../utils/locations';
import { drawFootprints, drawMemory } from './shareImage';
import './SharePanel.css';

function Toggle({ label, checked, onChange }) {
    return (
        <label className="share-toggle">
            <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
            <span>{label}</span>
        </label>
    );
}

const canSend = file => {
    // Phones open the system's share sheet; on computers saving is what people expect
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    return isTouch && Boolean(navigator.canShare?.({ files: [file] }));
};

/** Makes a picture of one memory, or of all `locations` of a year when there is none. */
export default function SharePanel({ memory, locations, takeSnapshot, onClose }) {
    const { t, language } = useLanguage();
    const years = useMemo(
        () => [...new Set(locations.map(location => parseDate(location.date)?.year).filter(Boolean))].reverse(),
        [locations]
    );
    const [year, setYear] = useState(years[0] ?? null); // null for all
    const [photo, setPhoto] = useState(memory?.photos?.[0] ?? null);
    const [withPhotos, setWithPhotos] = useState(true);
    const [withText, setWithText] = useState(false); // private until the user decides otherwise
    const [picture, setPicture] = useState(null); // { file, url, skippedPhotos }
    const [status, setStatus] = useState('drawing'); // 'drawing' | 'ready' | 'failed'

    // The page around this panel redraws often; only what is in the picture should redraw it
    const latest = useRef({});
    useEffect(() => { latest.current = { memory, locations, takeSnapshot, t }; });

    useEffect(() => {
        let isCurrent = true;
        const draw = async () => {
            setStatus('drawing');
            const { memory: place, locations: all, takeSnapshot: snapshot, t: translate } = latest.current;
            const shared = { takeSnapshot: snapshot, t: translate, language };
            try {
                const { blob, skippedPhotos } = place
                    ? await drawMemory({ ...shared, memory: place, photo, withText })
                    : await drawFootprints({
                        ...shared,
                        title: year ? translate('share.yearTitle', { year }) : translate('share.allTitle'),
                        locations: year ? all.filter(location => parseDate(location.date)?.year === year) : all,
                        withPhotos,
                        showYears: !year
                    });
                if (!isCurrent) return;
                const name = [translate('app.title'), place ? splitName(place.name).city : year].filter(Boolean).join('-');
                const file = new File([blob], `${name.replace(/[\\/:*?"<>|]/g, '')}.jpg`, { type: blob.type });
                setPicture({ file, url: URL.createObjectURL(blob), skippedPhotos });
                setStatus('ready');
            } catch (error) {
                console.error('Failed to draw the picture:', error);
                if (isCurrent) setStatus('failed');
            }
        };
        draw();
        return () => { isCurrent = false; };
    }, [year, photo, withPhotos, withText, language]);

    const url = picture?.url;
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    const save = () => {
        const link = document.createElement('a');
        link.href = picture.url;
        link.download = picture.file.name;
        link.click();
    };
    const send = () => navigator.share({ files: [picture.file] }).catch(error => {
        if (error.name !== 'AbortError') save(); // closing the share sheet is not a failure
    });

    const photos = memory?.photos || [];
    const hasPhotos = locations.some(location => location.photos?.length);
    const hasText = Boolean(memory?.description || (memory?.title && memory.title !== memory.name));
    const isReady = status === 'ready';

    return (
        <SidePanel title={t('share.title')} onClose={onClose} className="share-panel">
            <div className={`share-preview ${isReady ? '' : 'is-busy'}`} aria-busy={status === 'drawing'}>
                {picture && <img src={picture.url} alt={t('share.preview')} />}
                {!isReady && <p role="status">{t(status === 'failed' ? 'share.failed' : 'share.drawing')}</p>}
            </div>

            <div className="share-options">
                {memory && photos.length > 0 && (
                    <div className="share-photos" role="group" aria-label={t('share.photo')}>
                        {[...photos, null].map((src, i) => (
                            <button
                                key={src ?? 'none'}
                                type="button"
                                aria-pressed={src === photo}
                                aria-label={src ? `${t('share.photo')} ${i + 1}` : t('share.noPhoto')}
                                title={src ? undefined : t('share.noPhoto')}
                                onClick={() => setPhoto(src)}
                            >
                                {src ? <img src={src} alt="" /> : <ImageOff size={18} />}
                            </button>
                        ))}
                    </div>
                )}
                {!memory && years.length > 0 && (
                    <div className="share-years" role="group" aria-label={t('share.range')}>
                        {[...years, null].map(option => (
                            <button
                                key={option ?? 'all'}
                                type="button"
                                aria-pressed={option === year}
                                onClick={() => setYear(option)}
                            >
                                {option ?? t('share.all')}
                            </button>
                        ))}
                    </div>
                )}
                {hasText && <Toggle label={t('share.withText')} checked={withText} onChange={setWithText} />}
                {!memory && hasPhotos && <Toggle label={t('share.withPhotos')} checked={withPhotos} onChange={setWithPhotos} />}
            </div>

            <div className="share-actions">
                {picture && canSend(picture.file) && (
                    <button type="button" className="share-primary" disabled={!isReady} onClick={send}>
                        <Share size={18} />
                        {t('share.send')}
                    </button>
                )}
                <button
                    type="button"
                    className={picture && canSend(picture.file) ? '' : 'share-primary'}
                    disabled={!isReady}
                    onClick={save}
                >
                    <Download size={18} />
                    {t('share.save')}
                </button>
            </div>
            {isReady && picture.skippedPhotos && <p className="share-note" role="alert">{t('share.photoFailed')}</p>}
            <p className="share-note">{t('share.privacy')}</p>
        </SidePanel>
    );
}
