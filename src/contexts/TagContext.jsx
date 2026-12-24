/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import { storage } from '../storage';

const TagContext = createContext();

export const useTags = () => useContext(TagContext);

export const TagProvider = ({ children }) => {
    const [tags, setTags] = useState([]);

    const loadTags = useCallback(() => storage.getTags()
        .then(setTags)
        .catch(error => console.error('Failed to load tags:', error)), []);

    useEffect(() => { loadTags(); }, [loadTags]);

    const saveTags = (newTags) => {
        setTags(newTags);
        storage.saveTags(newTags);
    };

    const addTag = (newTag) => {
        const updated = [...tags, { ...newTag, id: `tag-${Date.now()}` }];
        saveTags(updated);
    };

    const deleteTag = (id) => {
        saveTags(tags.filter(t => t.id !== id));
    };

    return (
        <TagContext.Provider value={{ tags, addTag, deleteTag, saveTags, loadTags }}>
            {children}
        </TagContext.Provider>
    );
};
