import React, { useEffect, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { CHOICES, COUNTRY_FLAG, ownLandmark } from './earth/landmarkModels';
import { flagCodeAt } from './earth/flags';
import { landmarkPictures } from './earth/landmarkPictures';
import './LandmarkPicker.css';

/** Chooses the model that stands at `place`. '' is the one it gets by itself. `color` is for the plain flag. */
export default function LandmarkPicker({ value, onChange, place, color }) {
    const { t } = useLanguage();
    const [flag, setFlag] = useState({ place: null, code: null });
    const [pictures, setPictures] = useState(new Map());
    const [isDrawn, setIsDrawn] = useState(false);

    useEffect(() => {
        let isCurrent = true;
        const show = async () => {
            const code = place && await flagCodeAt(place);
            if (!isCurrent) return;
            setFlag({ place, code });
            const landmarks = new Set([ownLandmark(place), ...CHOICES.filter(landmark => landmark !== COUNTRY_FLAG || code)]);
            try {
                const drawn = await landmarkPictures([...landmarks], { color, flagCode: code });
                if (isCurrent) setPictures(drawn);
            } catch (error) {
                console.error('Failed to draw the landmarks:', error); // the names still work
            }
            if (isCurrent) setIsDrawn(true);
        };
        show();
        return () => { isCurrent = false; };
    }, [place, color]);

    const own = ownLandmark(place);
    const options = [
        { id: '', landmark: own },
        ...CHOICES.filter(landmark => landmark !== own && (landmark !== COUNTRY_FLAG || flag.code))
            .map(landmark => ({ id: landmark.id, landmark }))
    ];
    const chosen = options.some(({ id }) => id === value) ? value : '';

    return (
        <div className="landmark-picker" role="group" aria-label={t('landmarks.title')}>
            {options.map(({ id, landmark }) => (
                <button key={id} type="button" aria-pressed={id === chosen} onClick={() => onChange(id)}>
                    <span className="landmark-picture">
                        {pictures.has(landmark.id) && <img src={pictures.get(landmark.id)} alt="" />}
                        {!isDrawn && !pictures.has(landmark.id) && <i />}
                    </span>
                    {t(`landmarks.${landmark.id}`)}
                </button>
            ))}
        </div>
    );
}
