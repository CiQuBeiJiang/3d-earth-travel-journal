import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import './SidePanel.css';

/**
 * Settings and forms, in the same place as the memory details. The globe stays
 * in view and can be moved while the panel is open.
 */
export default function SidePanel({ title, onClose, closeOnEscape = true, className = '', actions, children }) {
    const { t } = useLanguage();
    const panelRef = useRef(null);

    useEffect(() => panelRef.current.focus({ preventScroll: true }), []);

    useEffect(() => {
        if (!closeOnEscape) return;
        const handleKeyDown = event => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [closeOnEscape, onClose]);

    return (
        <aside className={`side-panel ${className}`} ref={panelRef} tabIndex={-1} aria-label={title}>
            <header>
                <h2>{title}</h2>
                {actions}
                <button
                    type="button"
                    className="icon-button"
                    onClick={onClose}
                    title={t('locationDetails.close')}
                    aria-label={t('locationDetails.close')}
                >
                    <X size={22} />
                </button>
            </header>
            <div className="side-panel-scroll">{children}</div>
        </aside>
    );
}
