import React, { useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { getIsPlaying, subscribe, toggleMusic } from '../utils/music';

export default function MusicButton() {
    const { t } = useLanguage();
    const isPlaying = useSyncExternalStore(subscribe, getIsPlaying);
    const label = t(isPlaying ? 'app.musicOff' : 'app.musicOn');
    return (
        <button type="button" className="icon-button music-button" onClick={toggleMusic} title={label} aria-label={label}>
            {isPlaying ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
    );
}
