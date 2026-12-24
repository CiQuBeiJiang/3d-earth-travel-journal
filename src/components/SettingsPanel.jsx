import React, { useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { X, Download, Upload, Keyboard } from 'lucide-react';
import { storage } from '../storage';

export default function SettingsPanel({ onClose, onShowShortcuts }) {
    const { language, setLanguage, t } = useLanguage();
    const { theme, toggleTheme, fontSize, setFontSize } = useTheme();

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

                {/* Language Settings */}
                <div style={{ marginBottom: '24px' }}>
                    <label style={{ display: 'block', marginBottom: '12px', color: 'var(--text-secondary)' }}>
                        {t('settings.language')}
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            onClick={() => setLanguage('en')}
                            style={{
                                flex: 1,
                                padding: '10px',
                                background: language === 'en' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: language === 'en' ? 'var(--on-accent)' : 'var(--text-primary)',
                                border: '1px solid',
                                borderColor: language === 'en' ? 'var(--accent-color)' : 'var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            English
                        </button>
                        <button
                            onClick={() => setLanguage('zh')}
                            style={{
                                flex: 1,
                                padding: '10px',
                                background: language === 'zh' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: language === 'zh' ? 'var(--on-accent)' : 'var(--text-primary)',
                                border: '1px solid',
                                borderColor: language === 'zh' ? 'var(--accent-color)' : 'var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            中文
                        </button>
                    </div>
                </div>

                {/* Theme Settings */}
                <div style={{ marginBottom: '24px' }}>
                    <label style={{ display: 'block', marginBottom: '12px', color: 'var(--text-secondary)' }}>
                        {t('settings.theme')}
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            onClick={() => { if (theme !== 'sky') toggleTheme(); }}
                            style={{
                                flex: 1,
                                padding: '10px',
                                background: theme === 'sky' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: theme === 'sky' ? 'var(--on-accent)' : 'var(--text-primary)',
                                border: '1px solid',
                                borderColor: theme === 'sky' ? 'var(--accent-color)' : 'var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            {t('settings.themeSky')}
                        </button>
                        <button
                            onClick={() => { if (theme !== 'space') toggleTheme(); }}
                            style={{
                                flex: 1,
                                padding: '10px',
                                background: theme === 'space' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: theme === 'space' ? 'var(--on-accent)' : 'var(--text-primary)',
                                border: '1px solid',
                                borderColor: theme === 'space' ? 'var(--accent-color)' : 'var(--glass-border)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            {t('settings.themeSpace')}
                        </button>
                    </div>
                </div>

                {/* Font Size Settings */}
                <div style={{ marginBottom: '24px' }}>
                    <label style={{ display: 'block', marginBottom: '12px', color: 'var(--text-secondary)' }}>
                        {t('settings.fontSize.title')}
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        {['small', 'medium', 'large'].map(size => (
                            <button
                                key={size}
                                onClick={() => setFontSize(size)}
                                style={{
                                    flex: 1,
                                    padding: '10px',
                                    background: fontSize === size ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                    color: fontSize === size ? 'var(--on-accent)' : 'var(--text-primary)',
                                    border: '1px solid',
                                    borderColor: fontSize === size ? 'var(--accent-color)' : 'var(--glass-border)',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    fontSize: size === 'small' ? '0.8rem' : size === 'medium' ? '1rem' : '1.2rem'
                                }}
                            >
                                {t(`settings.fontSize.${size}`)}
                            </button>
                        ))}
                    </div>
                </div>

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
