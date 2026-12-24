import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { findPlace } from '../utils/geocode';
import { parseDate } from '../utils/locations';
import './LocationForm.css';

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1949 }, (_, i) => THIS_YEAR - i);

/** Year, and month and day if known, as "2023", "2023-04" or "2023-04-15". */
export function DateFields({ value, onChange }) {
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

/** Finds a typed place on the map: { name, lat, lng, names }. */
export function PlaceField({ value, onChange }) {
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
