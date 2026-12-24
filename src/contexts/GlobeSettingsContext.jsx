/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useState } from 'react';

const STORAGE_KEY = 'app-globe';

export const GLOBE_OPTIONS = {
    direction: ['right', 'left'],
    speed: ['stop', 'slow', 'medium', 'fast'],
    borders: ['off', 'thin', 'thick'],
    wishes: ['show', 'hide'],
    onThisDay: ['show', 'hide']
};
const DEFAULTS = { direction: 'right', speed: 'medium', borders: 'thin', wishes: 'show', onThisDay: 'show' };

const read = () => {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        // Unreadable settings fall back to the defaults
    }
    return Object.fromEntries(Object.entries(DEFAULTS).map(
        ([key, value]) => [key, GLOBE_OPTIONS[key].includes(saved[key]) ? saved[key] : value]
    ));
};

const GlobeSettingsContext = createContext();

export const useGlobeSettings = () => useContext(GlobeSettingsContext);

export const GlobeSettingsProvider = ({ children }) => {
    const [globeSettings, setGlobeSettings] = useState(read);

    const updateGlobeSetting = useCallback((key, value) => {
        const next = { ...globeSettings, [key]: value };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setGlobeSettings(next);
    }, [globeSettings]);

    return (
        <GlobeSettingsContext.Provider value={{ globeSettings, updateGlobeSetting }}>
            {children}
        </GlobeSettingsContext.Provider>
    );
};
