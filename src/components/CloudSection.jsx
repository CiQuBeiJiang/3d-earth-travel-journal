import React, { useState, useSyncExternalStore } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { getStatus, signIn, signOut, subscribe, syncNow } from '../storage/account';
import './CloudSection.css';

function SignInForm() {
    const { t } = useLanguage();
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async event => {
        event.preventDefault();
        const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
        setIsBusy(true);
        setError('');
        try {
            await signIn(email.trim(), password); // this form goes away
        } catch (reason) {
            console.error('Failed to sign in:', reason);
            setError(t(reason?.code === 'invalid_credentials' ? 'cloud.wrong' : 'cloud.unreachable'));
            setIsBusy(false);
        }
    };
    return (
        <form onSubmit={handleSubmit}>
            <input name="email" type="email" autoComplete="username" required placeholder={t('cloud.email')} aria-label={t('cloud.email')} />
            <input name="password" type="password" autoComplete="current-password" required placeholder={t('cloud.password')} aria-label={t('cloud.password')} />
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={isBusy}>{t(isBusy ? 'cloud.signingIn' : 'cloud.signIn')}</button>
        </form>
    );
}

function SyncStatus({ sync }) {
    const { t } = useLanguage();
    const text = {
        busy: sync?.total ? t('cloud.sending', { done: sync.done, total: sync.total }) : t('cloud.busy'),
        done: t('cloud.done', sync ?? {}),
        failed: t('cloud.failed')
    };
    return (
        <>
            <p role="status">{text[sync?.state ?? 'busy']}</p>
            {sync?.skipped > 0 && <p>{t('cloud.skipped', { count: sync.skipped })}</p>}
            <div className="cloud-actions">
                {sync?.state === 'failed' && <button type="button" onClick={syncNow}>{t('cloud.retry')}</button>}
                <button type="button" onClick={signOut} disabled={sync?.state === 'busy'}>{t('cloud.signOut')}</button>
            </div>
        </>
    );
}

/** Signing in, and how the online copy is doing. */
export default function CloudSection() {
    const { t } = useLanguage();
    const { mode, sync } = useSyncExternalStore(subscribe, getStatus);
    const [isOpen, setIsOpen] = useState(false);
    const hasOwnMemories = mode === 'local';

    let content;
    if (mode === 'owner') {
        content = <SyncStatus sync={sync} />;
    } else if (!hasOwnMemories && !isOpen) {
        content = <button type="button" onClick={() => setIsOpen(true)}>{t('cloud.signInToEdit')}</button>;
    } else if (!window.isSecureContext) {
        // A password typed into an unencrypted page could be read on the way
        content = (
            <>
                <p>{t(hasOwnMemories ? 'cloud.insecure' : 'cloud.insecureEmpty')}</p>
                <a href={window.location.href.replace(/^http:/, 'https:')}>{t('cloud.openSecure')}</a>
            </>
        );
    } else {
        content = (
            <>
                {hasOwnMemories && <p>{t('cloud.moveUp')}</p>}
                <SignInForm />
            </>
        );
    }
    return (
        <section className="cloud-section">
            <h3>{t('cloud.title')}</h3>
            {content}
        </section>
    );
}
