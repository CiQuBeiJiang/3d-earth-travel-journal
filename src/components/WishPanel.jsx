import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useGlobeSettings } from '../contexts/GlobeSettingsContext';
import { splitName } from '../utils/locations';
import { findPlace } from '../utils/geocode';
import SidePanel from './SidePanel';
import './WishPanel.css';

function AddWish({ onAdd }) {
    const { t } = useLanguage();
    const [name, setName] = useState('');
    const [note, setNote] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async event => {
        event.preventDefault();
        setIsSearching(true);
        setError(null);
        try {
            const place = await findPlace(name.trim()).catch(() => { throw new Error(t('wishes.searchFailed')); });
            if (!place) throw new Error(t('locationForm.cityNotFound'));
            await onAdd({ ...place, name: name.trim(), description: note.trim() });
            setName('');
            setNote('');
        } catch (error) {
            setError(error.message);
        } finally {
            setIsSearching(false);
        }
    };

    return (
        <form className="wish-add" onSubmit={handleSubmit}>
            <input
                required
                pattern=".*\S.*"
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder={t('wishes.placePlaceholder')}
                aria-label={t('wishes.place')}
            />
            {name && (
                <input
                    value={note}
                    onChange={event => setNote(event.target.value)}
                    placeholder={t('wishes.notePlaceholder')}
                    aria-label={t('wishes.note')}
                />
            )}
            {error && <p role="alert">{error}</p>}
            {name && (
                <button type="submit" disabled={isSearching}>
                    {isSearching ? <Loader2 className="spinner" size={16} aria-label={t('wishes.searching')} /> : t('wishes.add')}
                </button>
            )}
        </form>
    );
}

function NoteEditor({ note, onSave, onCancel }) {
    const { t } = useLanguage();
    const [text, setText] = useState(note);
    return (
        <form
            className="wish-note-editor"
            onSubmit={event => {
                event.preventDefault();
                onSave(text.trim());
            }}
        >
            <textarea
                autoFocus
                rows={3}
                value={text}
                onChange={event => setText(event.target.value)}
                placeholder={t('wishes.notePlaceholder')}
                aria-label={t('wishes.note')}
            />
            <div>
                <button type="button" onClick={onCancel}>{t('locationForm.cancel')}</button>
                <button type="submit">{t('wishes.saveNote')}</button>
            </div>
        </form>
    );
}

function Wish({ wish, isOpen, onOpen, onVisited, onEditNote, onDelete }) {
    const { t } = useLanguage();
    const { city, region } = splitName(wish.name);
    const [isEditing, setIsEditing] = useState(false);
    const itemRef = useRef(null);

    // Opened from the globe, it may be further down the list
    useEffect(() => {
        if (isOpen) itemRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [isOpen]);

    return (
        <li ref={itemRef} className={isOpen ? 'is-open' : ''}>
            <button type="button" className="wish-place" aria-expanded={isOpen} onClick={onOpen}>
                <strong>{city}</strong>
                {region && <span>{region}</span>}
            </button>
            {isOpen && isEditing ? (
                <NoteEditor
                    note={wish.description || ''}
                    onCancel={() => setIsEditing(false)}
                    onSave={async note => { if (await onEditNote(note)) setIsEditing(false); }}
                />
            ) : wish.description && <p className="wish-note">{wish.description}</p>}
            {isOpen && !isEditing && (
                <div className="wish-actions">
                    <button type="button" className="wish-visited" onClick={onVisited}>{t('wishes.visited')}</button>
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => setIsEditing(true)}
                        title={t('wishes.editNote')}
                        aria-label={t('wishes.editNote')}
                    >
                        <Pencil size={17} />
                    </button>
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => { if (window.confirm(t('wishes.deleteConfirm', { city }))) onDelete(); }}
                        title={t('wishes.delete')}
                        aria-label={t('wishes.delete')}
                    >
                        <Trash2 size={17} />
                    </button>
                </div>
            )}
        </li>
    );
}

/** The places still to visit. The opened one is also in view on the globe. */
export default function WishPanel({ wishes, openId, onOpen, onAdd, onVisited, onEditNote, onDelete, onClose }) {
    const { t } = useLanguage();
    const { globeSettings, updateGlobeSetting } = useGlobeSettings();
    const isShown = globeSettings.wishes === 'show';
    return (
        <SidePanel title={t('wishes.title')} onClose={onClose} className="wish-panel">
            <AddWish onAdd={onAdd} />
            {wishes.length > 0 && (
                <button
                    type="button"
                    role="switch"
                    aria-checked={isShown}
                    className="wish-switch"
                    onClick={() => updateGlobeSetting('wishes', isShown ? 'hide' : 'show')}
                >
                    {t('wishes.showOnGlobe')}
                </button>
            )}
            {wishes.length ? (
                <ul className="wish-list">
                    {wishes.map(wish => (
                        <Wish
                            key={wish.id}
                            wish={wish}
                            isOpen={wish.id === openId}
                            onOpen={() => onOpen(wish)}
                            onVisited={() => onVisited(wish)}
                            onEditNote={note => onEditNote(wish.id, note)}
                            onDelete={() => onDelete(wish.id)}
                        />
                    ))}
                </ul>
            ) : <p className="wish-empty">{t('wishes.empty')}</p>}
        </SidePanel>
    );
}
