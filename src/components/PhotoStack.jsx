import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import './PhotoStack.css';

const BEHIND = 2; // photos peeking out from under the top one
const FAR_ENOUGH = 0.2; // of the width; a shorter drag springs back
const FLICK = 0.3; // px per ms; a quick flick turns the photo however short it is

/** Where a photo lies: 0 on top, 1 and up under it, below 0 thrown off to the left. */
function place(offset) {
    if (offset < 0) {
        return { transform: `translateX(${offset * 115}%) rotate(${offset * 8}deg) scale(1)`, opacity: Math.min(1, Math.max(0, (1 + offset) * 2.5)) };
    }
    return {
        transform: `translateX(${offset * 18}px) rotate(${offset * 4}deg) scale(${1 - offset * 0.06})`,
        opacity: Math.min(1, Math.max(0, BEHIND + 1 - offset)),
        filter: `brightness(${1 - offset * 0.18})`
    };
}

/** Whole photos in a pile, turned with a swipe. */
export default function PhotoStack({ photos, current, onChange, onError, name, credit }) {
    const { t } = useLanguage();
    const [ratios, setRatios] = useState({}); // width / height, known once a photo has loaded
    const [dragged, setDragged] = useState(null); // share of the width, null when not dragging
    const press = useRef(null);
    const last = photos.length - 1;

    const handlePointerDown = event => {
        if (!event.isPrimary || event.button !== 0 || !last) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = { x: event.clientX, time: event.timeStamp, width: event.currentTarget.clientWidth };
        setDragged(0);
    };
    const handlePointerMove = event => {
        if (!press.current || !event.isPrimary) return;
        const share = (event.clientX - press.current.x) / press.current.width;
        const isPastEnd = share > 0 ? current === 0 : current === last;
        setDragged(Math.max(-1, Math.min(1, isPastEnd ? share / 4 : share)));
    };
    const handlePointerUp = event => {
        if (!press.current || !event.isPrimary) return;
        const { x, time, width } = press.current;
        const distance = event.clientX - x;
        const isFlick = Math.abs(distance) > 10 && Math.abs(distance) / (event.timeStamp - time) > FLICK;
        if (isFlick || Math.abs(distance) > width * FAR_ENOUGH) {
            onChange(Math.max(0, Math.min(last, current - Math.sign(distance))));
        }
        release();
    };
    // Also when the browser takes the touch over to scroll the text
    const release = () => {
        press.current = null;
        setDragged(null);
    };

    const known = photos.map(src => ratios[src]).filter(Boolean);
    const position = current - (dragged ?? 0);
    return (
        <div className="photo-stack">
            <div
                className={`photo-stack-pile ${last ? 'has-more' : ''} ${dragged === null ? '' : 'is-dragged'}`}
                style={{ '--tallest': known.length ? Math.min(...known) : undefined }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={release}
            >
                {photos.map((src, i) => i >= current - 1 && i <= current + BEHIND + 1 && (
                    <img
                        key={src}
                        src={src}
                        alt={i === current ? name : ''}
                        draggable={false}
                        style={{ ...place(i - position), zIndex: photos.length - i, '--ratio': ratios[src] }}
                        onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                            setRatios(previous => ({ ...previous, [src]: naturalWidth / naturalHeight }));
                        }}
                        onError={onError(src)}
                    />
                ))}
            </div>
            {(credit || last > 0) && (
                <div className="photo-stack-foot">
                    {credit}
                    {last > 0 && (
                        <div className="photo-stack-count">
                            <button type="button" disabled={current === 0} onClick={() => onChange(current - 1)} aria-label={t('locationDetails.previousPhoto')}>
                                <ChevronLeft size={16} />
                            </button>
                            <span aria-live="polite">{current + 1} / {photos.length}</span>
                            <button type="button" disabled={current === last} onClick={() => onChange(current + 1)} aria-label={t('locationDetails.nextPhoto')}>
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
