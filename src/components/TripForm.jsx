import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDate, splitName } from '../utils/locations';
import { suggestTripName, suggestTrips, tripDates, tripOf } from '../utils/trips';
import SidePanel from './SidePanel';
import './LocationForm.css';
import './TripForm.css';

/**
 * Puts several memories in a trip at once, or edits `trip` when given one.
 * `locations` are in date order, `tripNames` are the names already in use.
 */
export default function TripForm({ trip, locations, tripNames, onSave, onDisband, onClose }) {
    const { t, language } = useLanguage();
    const [typedName, setTypedName] = useState(trip?.name ?? null); // null until typed: the name follows the stops
    const [ids, setIds] = useState(() => trip?.stops.map(({ id }) => id) ?? []);
    const [hasChanged, setHasChanged] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState(null);
    const [suggestions] = useState(() => (trip ? [] : suggestTrips(locations).slice(0, 3)));
    // Latest first, with the stops the trip already has on top
    const [ordered] = useState(() => {
        const latest = [...locations].reverse();
        return [...latest.filter(({ id }) => ids.includes(id)), ...latest.filter(({ id }) => !ids.includes(id))];
    });

    const stops = locations.filter(({ id }) => ids.includes(id));
    const name = typedName ?? suggestTripName(stops, t, language);

    const choose = newIds => {
        setIds(newIds);
        setHasChanged(true);
        setError(null);
    };

    const run = async action => {
        setIsSaving(true);
        setError(null);
        try {
            await action();
        } catch (err) {
            setError(err.message);
            setIsSaving(false);
        }
    };

    const handleSubmit = event => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) setError(t('trips.nameMissing'));
        else if (trimmed !== trip?.name && tripNames.includes(trimmed)) setError(t('trips.nameTaken'));
        else run(() => onSave({ name: trimmed, ids }));
    };

    return (
        <SidePanel title={t(trip ? 'trips.edit' : 'trips.new')} onClose={onClose} closeOnEscape={!hasChanged}>
            <form className="trip-form" onSubmit={handleSubmit}>
                {suggestions.length > 0 && (
                    <div className="form-group">
                        <label>{t('trips.suggestions')}</label>
                        {suggestions.map(run => (
                            <button
                                key={run[0].id}
                                type="button"
                                className="trip-suggestion"
                                onClick={() => {
                                    choose(run.map(({ id }) => id));
                                    setTypedName(null);
                                }}
                            >
                                <strong>{run.map(stop => splitName(stop.name).city).join(' · ')}</strong>
                                <span>{tripDates(run, language)}</span>
                            </button>
                        ))}
                    </div>
                )}

                <div className="form-group">
                    <label htmlFor="trip-name">{t('trips.name')}</label>
                    <input
                        id="trip-name"
                        type="text"
                        value={name}
                        placeholder={t('trips.namePlaceholder')}
                        onChange={event => {
                            setTypedName(event.target.value);
                            setHasChanged(true);
                            setError(null);
                        }}
                    />
                </div>

                <fieldset className="trip-choices">
                    <legend>{t('trips.choose')}</legend>
                    {ordered.map(location => {
                        const { id, photos, date } = location;
                        const otherTrip = tripOf(location) !== trip?.name && tripOf(location);
                        return (
                            <label key={id}>
                                <input
                                    type="checkbox"
                                    checked={ids.includes(id)}
                                    onChange={event => choose(event.target.checked ? [...ids, id] : ids.filter(other => other !== id))}
                                />
                                <span className="trip-choice-photo" style={photos?.[0] && { backgroundImage: `url(${JSON.stringify(photos[0])})` }} />
                                <span className="trip-choice-text">
                                    <strong>{splitName(location.name).city}</strong>
                                    <span>{[formatDate(date, language), otherTrip && t('trips.inOther', { name: otherTrip })].filter(Boolean).join(' · ')}</span>
                                </span>
                            </label>
                        );
                    })}
                </fieldset>

                {trip && (
                    <button
                        type="button"
                        className="trip-disband"
                        disabled={isSaving}
                        onClick={() => { if (window.confirm(t('trips.disbandConfirm', { name: trip.name }))) run(onDisband); }}
                    >
                        {t('trips.disband')}
                    </button>
                )}

                <div className="trip-save">
                    {error && <div className="error-message" role="alert">{error}</div>}
                    <button type="submit" className="submit-btn" disabled={isSaving || !stops.length}>
                        {isSaving ? <Loader2 className="spinner" size={16} /> : t(stops.length ? 'trips.save' : 'trips.saveEmpty', { count: stops.length })}
                    </button>
                </div>
            </form>
        </SidePanel>
    );
}
