import React, { useEffect, useRef, useState } from 'react';
import { Images } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { droppedFiles } from '../utils/droppedFiles';
import './PhotoDrop.css';

/** Takes photos dropped anywhere on the page. Shows only while they are held over it. */
export default function PhotoDrop({ onDrop }) {
    const { t } = useLanguage();
    const [isOver, setIsOver] = useState(false);
    const latest = useRef(onDrop);
    useEffect(() => {
        latest.current = onDrop;
    }, [onDrop]);

    useEffect(() => {
        let isOwn = false; // a picture of the page itself being dragged
        const isFiles = event => !isOwn && event.dataTransfer.types.includes('Files');
        const listeners = {
            dragstart: () => { isOwn = true; },
            dragend: () => { isOwn = false; },
            dragover: event => {
                if (!isFiles(event)) return;
                event.preventDefault();
                setIsOver(true);
            },
            dragleave: event => { if (!event.relatedTarget) setIsOver(false); },
            drop: async event => {
                if (!isFiles(event)) return;
                event.preventDefault();
                setIsOver(false);
                try {
                    const files = await droppedFiles(event.dataTransfer);
                    if (files.length) latest.current(files);
                } catch (error) {
                    console.error('Failed to read the dropped files:', error);
                }
            }
        };
        Object.entries(listeners).forEach(([name, listener]) => window.addEventListener(name, listener));
        return () => Object.entries(listeners).forEach(([name, listener]) => window.removeEventListener(name, listener));
    }, []);

    if (!isOver) return null;
    return (
        <div className="photo-drop">
            <p><Images size={26} />{t('photoImport.dropOnGlobe')}</p>
        </div>
    );
}
