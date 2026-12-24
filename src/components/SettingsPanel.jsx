import React, { useState, useSyncExternalStore } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useFontSize } from '../contexts/FontSizeContext';
import { GLOBE_OPTIONS, useGlobeSettings } from '../contexts/GlobeSettingsContext';
import { Download, Upload, Keyboard } from 'lucide-react';
import { storage } from '../storage';
import { getStatus, hasCloud, subscribe } from '../storage/account';
import { getBackupStatus, isClearedWhenIdle } from '../storage/backupStatus';
import CloudSection from './CloudSection';
import SidePanel from './SidePanel';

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

    const { mode } = useSyncExternalStore(subscribe, getStatus);
    const [exported, setExported] = useState(null); // { memories, photos } after a backup made here
    const { backedUpAt } = getBackupStatus();
    const lastBackup = backedUpAt
        ? t('backup.last', { date: new Date(backedUpAt).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }) })
        : t('backup.never');

    const handleExport = async () => {
        const { success, canceled, ...counts } = await storage.exportData();
        if (success) setExported(counts);
        // In the browser the download itself is the confirmation
        if (success && window.electronAPI) window.alert(t('settings.exportDone'));
        else if (!success && !canceled) window.alert(t('settings.exportFailed'));
    };

    const handleImport = async () => {
        const { success, canceled, missingPhotos } = await storage.importData({
            confirmReplace: (count, wishes) => window.confirm(t(wishes ? 'settings.importConfirmWishes' : 'settings.importConfirm', { count, wishes }))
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
        <SidePanel title={t('settings.title')} onClose={onClose}>
            <OptionRow
                label={t('settings.language')}
                options={[['en', 'English'], ['zh', '中文']]}
                value={language}
                onChange={setLanguage}
            />
            {Object.entries(GLOBE_OPTIONS).filter(([key]) => key !== 'onThisDay' || mode !== 'visitor').map(([key, values]) => (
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

            {hasCloud && <CloudSection />}

            {/* Data Management */}
            {mode !== 'visitor' && <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--glass-border)' }}>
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
                {!window.electronAPI && (mode === 'local' || exported) && (
                    <p role="status" style={{ marginTop: '12px', fontSize: '0.9em', lineHeight: 1.6, color: exported || backedUpAt ? 'var(--text-primary)' : 'var(--accent-color)' }}>
                        {exported ? t('backup.checked', exported) : lastBackup}
                    </p>
                )}
                {!window.electronAPI && (
                    <p style={{ marginTop: '12px', fontSize: '0.85em', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                        {t(mode === 'owner' ? 'cloud.backupHint' : 'settings.storedInBrowser')}
                        {mode === 'local' && isClearedWhenIdle && ` ${t('backup.clearedWhenIdle')} ${t('backup.restoreHint')}`}
                    </p>
                )}
            </div>}
        </SidePanel>
    );
}
