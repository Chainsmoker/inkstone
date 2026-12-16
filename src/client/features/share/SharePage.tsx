import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, Lock, Moon, Sun } from 'lucide-react';
import { LIMITS } from '@shared/constants';
import type { PublicDirectory, PublicNote } from '@shared/types';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Button, Logo } from '../../components/primitives';
import { Input } from '../../components/form';
import { LoadingBlock } from '../../components/feedback';
import { Tooltip } from '../../components/overlay';
import { t, useLocale } from "../../lib/i18n";
import { SharedDirectory } from './SharedDirectory';
import { SharedNoteArticle } from './SharedNoteArticle';

export function SharePage({ slug }: {
    slug: string;
}) {
    useLocale();
    const [note, setNote] = useState<PublicNote | null>(null);
    const [directory, setDirectory] = useState<PublicDirectory | null>(null);
    const [needPassword, setNeedPassword] = useState(false);
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
    const requestRef = useRef<AbortController | null>(null);
    const originalTitleRef = useRef(document.title);
    const appliedTitleRef = useRef<string | null>(null);
    const load = useCallback(async (pwd?: string) => {
        requestRef.current?.abort();
        const controller = new AbortController();
        requestRef.current = controller;
        setLoading(true);
        setError(null);
        try {
            const result = await api.share.read(slug, pwd, controller.signal);
            if (controller.signal.aborted)
                return;
            const listing = 'kind' in result ? result : null;
            setDirectory(listing);
            setNote('kind' in result ? null : result);
            setNeedPassword(false);
            setPassword('');
            const name = 'kind' in result ? result.target.name : result.title || t("common.untitled_note");
            const title = `${name} · ${result.site.name}`;
            document.title = title;
            appliedTitleRef.current = title;
        }
        catch (err) {
            if (controller.signal.aborted || (err as Error)?.name === 'AbortError')
                return;
            if (err instanceof ApiError && err.status === 401) {
                setNote(null);
                setNeedPassword(true);
                if (pwd)
                    setError(t("share.incorrect_passcode"));
            }
            else {
                setNeedPassword(false);
                setError(err instanceof ApiError ? err.message : t("share.content_unavailable"));
            }
        }
        finally {
            if (requestRef.current === controller) {
                requestRef.current = null;
                setLoading(false);
            }
        }
    }, [slug]);
    useEffect(() => {
        setNote(null);
        setDirectory(null);
        setNeedPassword(false);
        setPassword('');
        setError(null);
        void load();
        return () => {
            requestRef.current?.abort();
            requestRef.current = null;
            if (appliedTitleRef.current && document.title === appliedTitleRef.current)
                document.title = originalTitleRef.current;
            appliedTitleRef.current = null;
        };
    }, [load]);
    const toggleTheme = () => {
        const next = !dark;
        setDark(next);
        document.documentElement.dataset.theme = next ? 'dark' : 'light';
    };
    const width = directory ? 'max-w-[1100px]' : 'max-w-[860px]';
    return (<div className="h-full overflow-y-auto overscroll-contain bg-[var(--bg-base)]">
      <header className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className={cn('mx-auto flex h-12 items-center gap-3 px-4 md:px-5', width)}>
          <span className="flex items-center gap-1.5 text-[var(--accent)]">
            <Logo size={15}/>
          </span>
          <span className="text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {(note ?? directory)?.site.name ?? 'Inkstone'}
          </span>
          <span className="flex-1"/>
          <Tooltip label={t("share.switch_theme")} side="left">
            <button type="button" onClick={toggleTheme} aria-label={t("share.switch_theme")} className="inline-flex size-9 items-center justify-center rounded-[var(--r-md)] text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] md:size-7">
              {dark ? <Sun size={14}/> : <Moon size={14}/>}
            </button>
          </Tooltip>
        </div>
      </header>

      <main className={cn('mx-auto px-4 pb-[calc(64px+env(safe-area-inset-bottom))] md:px-5 md:pb-24', width)}>
        {loading && !needPassword ? (<div className="pt-24">
            <LoadingBlock label={t("share.opening")}/>
          </div>) : needPassword ? (<div className="anim-rise mx-auto max-w-[340px] pt-[16vh] text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-[16px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-tertiary)]">
              <Lock size={20}/>
            </div>
            <h1 className="text-[16px] font-semibold text-[var(--text-primary)]">{t("share.this_note_requires_a_password")}</h1>
            <p className="mt-1.5 text-[12.5px] text-[var(--text-tertiary)]">{t("share.ask_the_person_who_shared_this_note_for_its_passcode")}</p>
            <form className="mt-5 space-y-2.5" onSubmit={(event) => {
                event.preventDefault();
                void load(password);
            }}>
              <Input aria-label={t("common.access_passcode")} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("common.access_passcode")} autoComplete="current-password" maxLength={LIMITS.passwordMaxLength} autoFocus leading={<KeyRound size={13}/>} invalid={Boolean(error)}/>
              {error && <p role="alert" className="text-[12px] text-[var(--danger)]">{error}</p>}
              <Button type="submit" variant="primary" block loading={loading}>{t("share.view_content")}</Button>
            </form>
          </div>) : error ? (<div className="mx-auto max-w-[380px] pt-[18vh] text-center">
            <h1 className="text-[16px] font-semibold text-[var(--text-primary)]">{t("share.content_unavailable")}</h1>
            <p role="alert" className="mt-2 text-[13px] leading-relaxed text-[var(--text-tertiary)]">{error}</p>
          </div>) : directory ? (<SharedDirectory directory={directory}/>) : note ? (<div className="pt-7 md:pt-10">
            <SharedNoteArticle note={note} dark={dark}/>
          </div>) : null}
      </main>
    </div>);
}
