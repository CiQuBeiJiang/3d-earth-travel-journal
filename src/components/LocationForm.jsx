import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTags } from '../contexts/TagContext';
import { parseDate, splitName } from '../utils/locations';
import { tripOf } from '../utils/trips';
import { storage } from '../storage';
import SidePanel from './SidePanel';
import TripPicker from './TripPicker';
import './LocationForm.css';

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1949 }, (_, i) => THIS_YEAR - i);

function initialData(location) {
    if (!location) {
        return {
            city: '',
            year: String(THIS_YEAR),
            month: String(new Date().getMonth() + 1),
            title: '',
            description: '', // This will be markdown
            tag: '', // Store selected tag ID
            trip: '',
            photos: [] // Array of image URLs
        };
    }
    const date = parseDate(location.date);
    return {
        city: location.name,
        year: date ? String(date.year) : '',
        month: date?.exact ? String(date.month) : '',
        title: location.title || '',
        description: location.description || '',
        tag: location.tags?.[0] || '',
        trip: tripOf(location),
        photos: location.photos || []
    };
}

/** Adds a memory, or edits `location` when given one. `trips` are the trip names in use. */
export default function LocationForm({ location, trips, onClose, onSave }) {
    const { t, language } = useLanguage();
    const [formData, setFormData] = useState(() => initialData(location));
    const [original] = useState(formData);
    const isSame = field => location && formData[field] === original[field];
    const years = original.year && !YEARS.includes(Number(original.year)) ? [...YEARS, Number(original.year)] : YEARS;

    const tripSuggestion = [formData.year, splitName(formData.city).city].filter(Boolean).join(' ');

    const { tags } = useTags();

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectPhotos = async () => {
        const urls = await storage.selectImages({
            onSkipped: names => window.alert(t('locationForm.photosSkipped', { names: names.join(', ') }))
        });
        if (urls.length > 0) {
            setFormData(prev => ({ ...prev, photos: [...prev.photos, ...urls] }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        try {
            let position = location && { lat: location.lat, lng: location.lng };
            let names = location?.names;
            if (!isSame('city')) {
                // Forward Geocoding using free Nominatim API
                const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(formData.city)}&format=json&limit=1&namedetails=1`);
                const data = await res.json();

                if (!data || data.length === 0) {
                    throw new Error(t('locationForm.cityNotFound'));
                }
                position = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
                // Kept so the place can be shown in either language
                const details = data[0].namedetails || {};
                names = { zh: details['name:zh-Hans'] || details['name:zh'], en: details['name:en'] };
            }

            // Older memories may hold wording such as "2024年春", or several tags; keep what was not edited
            const isSameDate = isSame('year') && isSame('month');
            const otherTags = (location?.tags || []).slice(1).filter(id => id !== formData.tag);

            const saved = {
                ...location,
                ...position,
                id: location?.id ?? `loc-${Date.now()}`,
                name: formData.city,
                names,
                date: isSameDate ? location.date : [formData.year, formData.month && formData.month.padStart(2, '0')].filter(Boolean).join('-'),
                title: formData.title,
                description: formData.description,
                tags: [formData.tag, ...otherTags].filter(Boolean),
                trip: formData.trip.trim() || undefined,
                photos: formData.photos
            };

            await onSave(saved);
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <SidePanel
            title={t(location ? 'locationForm.editTitle' : 'locationForm.title')}
            onClose={onClose}
            closeOnEscape={formData === original} // once something is typed, only the close button discards it
        >
            {error && <div className="error-message">{error}</div>}

            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>{t('locationForm.cityName')}</label>
                    <input required type="text" name="city" value={formData.city} onChange={handleChange} placeholder={t('locationForm.cityNamePlaceholder')} />
                </div>

                <div className="form-group">
                    <label>{t('locationForm.date')}</label>
                    <div className="date-selects">
                        <select name="year" required={!isSame('month')} value={formData.year} onChange={handleChange} aria-label={t('locationForm.year')}>
                            {!original.year && <option value="">{location.date || t('timeline.undated')}</option>}
                            {years.map(year => (
                                <option key={year} value={year}>{language === 'zh' ? `${year} 年` : year}</option>
                            ))}
                        </select>
                        <select name="month" value={formData.month} onChange={handleChange} aria-label={t('locationForm.month')}>
                            {!original.month && <option value="">{original.year && isSame('year') ? location.date : '—'}</option>}
                            {Array.from({ length: 12 }, (_, i) => (
                                <option key={i} value={i + 1}>
                                    {language === 'zh' ? `${i + 1} 月` : new Date(2000, i).toLocaleDateString('en-US', { month: 'long' })}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="form-group">
                    <label>{t('trips.trip')}</label>
                    <TripPicker value={formData.trip} onChange={trip => setFormData(prev => ({ ...prev, trip }))} trips={trips} suggestion={tripSuggestion} />
                </div>

                <div className="form-group">
                    <label>{t('locationForm.travelogue')}</label>
                    <input required type="text" name="title" value={formData.title} onChange={handleChange} placeholder={t('locationForm.traveloguePlaceholder')} />
                </div>

                <div className="form-group">
                    <label>{t('locationForm.description')}</label>
                    <textarea required name="description" value={formData.description} onChange={handleChange} rows="5" placeholder={t('locationForm.descriptionPlaceholder')} />
                </div>

                <div className="form-group">
                    <label>{t('locationForm.tags')}</label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {tags.map(tag => {
                            const tl = t(`tags.${tag.label.toLowerCase()}`);
                            const displayLabel = tl.startsWith('tags.') ? tag.label : tl;
                            return (
                                <button
                                    key={tag.id}
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, tag: prev.tag === tag.id ? '' : tag.id }))}
                                    aria-pressed={formData.tag === tag.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 12px',
                                        borderRadius: '16px',
                                        border: '1px solid',
                                        borderColor: formData.tag === tag.id ? 'var(--accent-color)' : 'var(--glass-border)',
                                        background: formData.tag === tag.id ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                        color: formData.tag === tag.id ? 'var(--on-accent)' : 'var(--text-primary)',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        boxShadow: formData.tag === tag.id ? `0 0 10px ${tag.color}60` : 'none'
                                    }}
                                >
                                    <span>{tag.icon}</span>
                                    <span style={{ fontSize: '0.9rem' }}>{displayLabel}</span>
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div className="form-group">
                    <label>{t('locationForm.selectPhotos')}</label>
                    <button
                        type="button"
                        onClick={handleSelectPhotos}
                        style={{
                            padding: '10px',
                            background: 'rgba(255,255,255,0.1)',
                            border: '1px dashed var(--line)',
                            borderRadius: '8px',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            width: '100%',
                            transition: 'background 0.2s'
                        }}
                        onMouseOver={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
                        onMouseOut={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
                    >
                        {t('locationForm.selectPhotosPlaceholder')}
                    </button>

                    {/* Image Previews */}
                    {formData.photos.length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                            {formData.photos.map((photo, idx) => (
                                <div key={photo} className="photo-preview">
                                    <img src={photo} alt="" />
                                    <button
                                        type="button"
                                        title={t('locationForm.removePhoto')}
                                        aria-label={`${t('locationForm.removePhoto')} ${idx + 1}`}
                                        onClick={() => setFormData(prev => ({ ...prev, photos: prev.photos.filter(other => other !== photo) }))}
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <button type="submit" className="submit-btn" disabled={isSubmitting}>
                    {isSubmitting ? <><Loader2 className="spinner" size={16} /></> : t('locationForm.save')}
                </button>
            </form>
        </SidePanel>
    );
}
