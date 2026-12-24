import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { Maximize, PauseCircle, MonitorX, Search } from 'lucide-react';
import SidePanel from './SidePanel';

export default function ShortcutsPanel({ onClose }) {
    const { t } = useLanguage();

    const shortcutItemStyle = {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px',
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid var(--glass-border)',
        borderRadius: '12px',
        marginBottom: '12px'
    };

    const keyStyle = {
        background: 'var(--accent-color)',
        color: 'var(--on-accent)',
        padding: '6px 12px',
        borderRadius: '6px',
        fontSize: '0.9rem',
        fontWeight: 'bold',
        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
        whiteSpace: 'nowrap',
        flexShrink: 0
    };

    return (
        <SidePanel title={t('shortcuts.title')} onClose={onClose}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={shortcutItemStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <PauseCircle size={20} color="var(--accent-color)" />
                        <span>{t('shortcuts.pauseRotation')}</span>
                    </div>
                    <span style={keyStyle}>{t('shortcuts.spacebar')}</span>
                </div>

                <div style={shortcutItemStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Search size={20} color="var(--accent-color)" />
                        <span>{t('shortcuts.search')}</span>
                    </div>
                    <span style={keyStyle}>/</span>
                </div>

                <div style={shortcutItemStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <MonitorX size={20} color="var(--accent-color)" />
                        <span>{t('shortcuts.closePanel')}</span>
                    </div>
                    <span style={keyStyle}>{t('shortcuts.escape')}</span>
                </div>

                <div style={shortcutItemStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Maximize size={20} color="var(--accent-color)" />
                        <span>{t('shortcuts.toggleImmersive')}</span>
                    </div>
                    <span style={keyStyle}>{t('shortcuts.ctrlH')}</span>
                </div>
            </div>

            <div style={{ marginTop: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {t('shortcuts.tip')}
            </div>
        </SidePanel>
    );
}
