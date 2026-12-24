import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDate, splitName } from '../utils/locations';
import './PlacePreview.css';

const MARGIN = 12; // px kept free at the edges of the screen
const GAP = 14; // px between the card and what it belongs to

/**
 * A small photo card next to a light on the globe or a place on the timeline.
 * With a mouse it only shows on hover; on touch screens it is tapped to open the place.
 */
export default function PlacePreview({ location, anchor, isTouch, onOpen, onClose }) {
    const { t, language } = useLanguage();
    const cardRef = useRef(null);
    const [hasFailed, setHasFailed] = useState(false);
    const photo = !hasFailed && location.photos?.[0];

    // Lights move with the globe, so follow them every frame
    useLayoutEffect(() => {
        let frame;
        const place = () => {
            const card = cardRef.current;
            if (!anchor.isConnected || anchor.closest('.is-behind')) {
                onClose();
                return;
            }
            const box = anchor.getBoundingClientRect();
            const { offsetWidth: width, offsetHeight: height } = card;
            const x = Math.max(MARGIN, Math.min(window.innerWidth - width - MARGIN, box.left + (box.width - width) / 2));
            const top = Math.min(box.top, anchor.lastElementChild.getBoundingClientRect().top); // clear of its name
            const above = top - height - GAP;
            const y = above >= MARGIN ? above : box.bottom + GAP;
            card.style.transform = `translate(${x}px, ${y}px)`;
            frame = requestAnimationFrame(place);
        };
        place();
        return () => cancelAnimationFrame(frame);
    }, [anchor, onClose]);

    const Card = isTouch ? 'button' : 'div';
    return (
        <Card
            ref={cardRef}
            className={`place-preview ${isTouch ? 'is-touch' : ''}`}
            {...(isTouch ? { type: 'button', onClick: onOpen } : { 'aria-hidden': true })}
        >
            <span className="place-preview-card">
                {photo && <img src={photo} alt="" onError={() => setHasFailed(true)} />}
                <span className="place-preview-text">
                    <strong>{location.title || splitName(location.name).city}</strong>
                    <span>
                        {location.wish
                            ? location.description || t('wishes.marker')
                            : [splitName(location.name).city, formatDate(location.date, language)].filter(Boolean).join(' · ')}
                    </span>
                </span>
            </span>
        </Card>
    );
}
