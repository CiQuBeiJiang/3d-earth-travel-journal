import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { splitName } from '../utils/locations';
import { findMention, noteMention, readRecord, toDay } from '../utils/onThisDay';
import './OnThisDay.css';

/** Now and then, a line about where you were on this day or in this month of an earlier year. */
export default function OnThisDay({ locations, onOpen }) {
    const { t, language } = useLanguage();
    const [day, setDay] = useState(() => toDay(new Date()));
    const [record, setRecord] = useState(readRecord);

    // A page left open overnight
    useEffect(() => {
        const update = () => {
            setDay(toDay(new Date()));
            setRecord(readRecord());
        };
        document.addEventListener('visibilitychange', update);
        return () => document.removeEventListener('visibilitychange', update);
    }, []);

    const mention = useMemo(() => findMention(locations, day, record), [locations, day, record]);
    const id = mention?.location.id;
    useEffect(() => {
        if (id) noteMention(id, day);
    }, [id, day]);

    if (!mention) return null;
    const { location, years, year, month, isSameDay } = mention;
    const kind = isSameDay ? 'day' : 'month';
    const when = { 1: 'One', 2: 'Two' }[years] ?? 'Many';
    const text = t(`onThisDay.${kind}${when}`, {
        years,
        month: language === 'zh' ? month : new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        city: splitName(location.name).city
    });
    const close = () => {
        noteMention(id, day, true);
        setRecord(readRecord());
    };

    return (
        <aside className="on-this-day" aria-label={t('onThisDay.title')}>
            <button type="button" className="on-this-day-open" onClick={() => { close(); onOpen(location); }}>
                {location.photos?.[0] ? <img src={location.photos[0]} alt="" /> : <i />}
                <span>{text}</span>
            </button>
            <button type="button" className="on-this-day-close" onClick={close} title={t('onThisDay.close')} aria-label={t('onThisDay.close')}>
                <X size={16} />
            </button>
        </aside>
    );
}
