import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import './TripPicker.css';

const NEW = '\n'; // cannot be a trip name

/** Chooses one of the `trips` (names), a new name, or none (''). */
export default function TripPicker({ value, onChange, trips }) {
    const { t } = useLanguage();
    const [isNew, setIsNew] = useState(Boolean(value) && !trips.includes(value));

    return (
        <div className="trip-picker">
            <select
                value={isNew ? NEW : value}
                aria-label={t('trips.trip')}
                onChange={event => {
                    const choice = event.target.value;
                    setIsNew(choice === NEW);
                    onChange(choice === NEW ? '' : choice);
                }}
            >
                <option value="">{t('trips.none')}</option>
                {trips.map(name => <option key={name} value={name}>{name}</option>)}
                <option value={NEW}>{t('trips.newOption')}</option>
            </select>
            {isNew && (
                <input
                    type="text"
                    autoFocus
                    value={value}
                    onChange={event => onChange(event.target.value)}
                    aria-label={t('trips.name')}
                    placeholder={t('trips.namePlaceholder')}
                />
            )}
        </div>
    );
}
