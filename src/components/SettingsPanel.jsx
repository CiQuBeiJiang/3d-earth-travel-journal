import React, { useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useFontSize } from '../contexts/FontSizeContext';
import { GLOBE_OPTIONS, useGlobeSettings } from '../contexts/GlobeSettingsContext';
import { X, Download, Upload, Keyboard } from 'lucide-react';
import { storage } from '../storage';

function OptionRow({ label, options, value, onChange }) {
    return (
        <div role="group" aria-label={label} style={{ marginBottom: '20px' }}>
            <div style={{ marginBottom: '8px', color: 'var(--text-secondary)' }}>{label}</div>
            <div style={{ display: 'flex', gap: '8px' }}>
                {options.map(([option, text]) => {
                    const isActive = option === value;
                    return (
                        <button
                            key={option}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => onChange(option)}
                            style={{
                                flex: 1,
                                padding: '10px 4px',
                                background: isActive ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: isActive ? 'var(--on-accent)' : 'var(--text-primary)',
                                border: '1px solid',
                                borderColor: isActive ? 'var(--accent-color)' : 'var(--glass-border)',
                                borderRadius: '8px',
                                font: 'inherit',
                                fontSize: '0.9em',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            {text}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default function SettingsPanel({ onClose, onShowShortcuts }) {
    const { language, setLanguage, t } = useLanguage();
    const { fontSize, setFontSize } = useFontSize();
    const { globeSettings, updateGlobeSetting } = useGlobeSettings();

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const handleExport = async () => {
        const { success, canceled } = await storage.exportData();
        // In the browser the download itself is the confirmation
        if (success && window.electronAPI) window.alert(t('settings.exportDone'));
        else if (!success && !canceled) window.alert(t('settings.exportFailed'));
    };

    const handleImport = async () => {
        const { success, canceled, missingPhotos } = await storage.importData({
            confirmReplace: count => window.confirm(t('settings.importConfirm', { count }))
        });
        if (canceled) return;
        if (!success) {
            window.alert(t('settings.importFailed'));
            return;
        }
        window.alert(missingPhotos ? t('settings.importDoneMissing', { count: missingPhotos }) : t('settings.importDone'));
        window.location.reload();
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100
        }}>
            <div style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                borderRadius: '16px',
                padding: '32px',
                width: '100%',
                maxWidth: '400px',
                maxHeight: '100%',
                overflowY: 'auto',
                color: 'var(--text-primary)',
                boxShadow: '0 24px 48px rgba(0,0,0,0.3)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>{t('settings.title')}</h2>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'rgba(255,255,255,0.1)',
                            border: 'none',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            borderRadius: '50%',
                            width: '32px',
                            height: '32px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'background 0.2s'
                        }}
                    >
                        <X size={20} />
                    </button>
                </div>

                <OptionRow
                    label={t('settings.language')}
                    options={[['en', 'English'], ['zh', '中文']]}
                    value={language}
                    onChange={setLanguage}
                />
                {Object.entries(GLOBE_OPTIONS).map(([key, values]) => (
                    <OptionRow
                        key={key}
                        label={t(`settings.${key}.title`)}
                        options={values.map(value => [value, t(`settings.${key}.${value}`)])}
                        value={globeSettings[key]}
                        onChange={value => updateGlobeSetting(key, value)}
                    />
                ))}
                <OptionRow
                    label={t('settings.fontSize.title')}
                    options={['small', 'medium', 'large'].map(size => [size, t(`settings.fontSize.${size}`)])}
                    value={fontSize}
                    onChange={setFontSize}
                />

                <button
                    onClick={onShowShortcuts}
                    style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '10px',
                        background: 'rgba(255,255,255,0.05)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--glass-border)',
                        borderRadius: '8px',
                        cursor: 'pointer'
                    }}
                >
                    <Keyboard size={16} />
                    {t('shortcuts.title')}
                </button>

                {/* Data Management */}
                <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--glass-border)' }}>
                    <label style={{ display: 'block', marginBottom: '12px', color: 'var(--text-secondary)' }}>
                        {t('settings.dataManagement')}
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            onClick={handleExport}
                            style={{
                                flex: 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                padding: '10px',
                                background: 'rgba(255,255,255,0.05)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            <Download size={16} />
                            {t('settings.exportBackup')}
                        </button>
                        <button
                            onClick={handleImport}
                            style={{
                                flex: 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                padding: '10px',
                                background: 'rgba(255,255,255,0.05)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            <Upload size={16} />
                            {t('settings.importBackup')}
                        </button>
                    </div>
                    {!window.electronAPI && (
                        <p style={{ marginTop: '12px', fontSize: '0.85em', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                            {t('settings.storedInBrowser')}
                        </p>
                    )}
                </div>

            </div>
        </div>
    );
}
