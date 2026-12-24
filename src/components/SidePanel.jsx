import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import './SidePanel.css';

/**
 * Settings and forms, in the same place as the memory details. The globe stays
 * in view and can be moved while the panel is open.
 */
export default function SidePanel({ ref, title, onClose, closeOnEscape = true, status, actions, className = '', children, ...events }) {
    const { t } = useLanguage();
    const panelRef = useRef(null);

    useImperativeHandle(ref, () => panelRef.current);

    useEffect(() => panelRef.current.focus({ preventScroll: true }), []);

    useEffect(() => {
        const handleKeyDown = event => {
            if (closeOnEscape && event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [closeOnEscape, onClose]);

    return (
        <aside className={`side-panel ${className}`} ref={panelRef} tabIndex={-1} aria-label={title} {...events}>
            <header>
                <h2>{title}</h2>
                {status && <p className="side-panel-status" role="status">{status}</p>}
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
