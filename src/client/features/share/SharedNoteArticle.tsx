import { useEffect, useMemo, useRef } from 'react';
import type { PublicNote } from '@shared/types';
import { fullTime } from '../../lib/time';
import { readingMinutes, countText } from '@shared/markdown-utils';
import { renderMarkdown } from '../../lib/markdown/renderer';
import { enhancePreview, renderPendingMermaid, resetMermaidNode, toggleCodeBlockCollapse } from '../../lib/markdown/enhance';
import { Avatar, Logo } from '../../components/primitives';
import { useUi } from '../../store/ui';
import { moveMarkdownTabFocus, selectMarkdownTab } from '../preview/markdown-tabs';
import { t, useLocale } from "../../lib/i18n";

export function SharedNoteArticle({ note, dark }: {
    note: PublicNote;
    dark: boolean;
}) {
    const locale = useLocale();
    const toast = useUi((s) => s.toast);
    const hostRef = useRef<HTMLDivElement>(null);
    const enhancementRevisionRef = useRef(0);
    const copyResetTimersRef = useRef(new Map<HTMLElement, number>());
    const rendered = useMemo(() => {
        const result = renderMarkdown(note.content);
        return {
            ...result,
            html: addShareAccess(result.html, note.share.slug),
        };
    }, [note, locale]);
    const htmlObj = useMemo(() => ({ __html: rendered?.html ?? '' }), [rendered]);
    useEffect(() => {
        if (!hostRef.current)
            return;
        const host = hostRef.current;
        const revision = ++enhancementRevisionRef.current;
        let cancelled = false;
        const isCurrent = () => !cancelled && enhancementRevisionRef.current === revision && hostRef.current === host;
        void (async () => {
            await enhancePreview(host, { math: true, mermaid: true, dark, codeBlockCollapseLines: 24 });
            if (!isCurrent())
                return;
            await renderPendingMermaid(host, dark, { isCurrent });
        })();
        return () => {
            cancelled = true;
        };
    }, [rendered, dark]);
    useEffect(() => () => {
        enhancementRevisionRef.current++;
        for (const timer of copyResetTimersRef.current.values())
            window.clearTimeout(timer);
        copyResetTimersRef.current.clear();
    }, []);
    const onContentClick = (event: React.MouseEvent) => {
        const target = event.target as HTMLElement;
        const mermaidRetry = target.closest<HTMLElement>('[data-mermaid-retry]');
        if (mermaidRetry) {
            const block = mermaidRetry.closest<HTMLElement>('[data-mermaid]');
            const host = hostRef.current;
            if (block && host) {
                resetMermaidNode(block);
                const revision = ++enhancementRevisionRef.current;
                void renderPendingMermaid(host, dark, {
                    isCurrent: () => enhancementRevisionRef.current === revision && hostRef.current === host,
                });
            }
            return;
        }
        const copyButton = target.closest<HTMLElement>('[data-copy]');
        if (copyButton) {
            const code = copyButton.closest('.code-block')?.querySelector('pre')?.textContent ?? '';
            if (!navigator.clipboard?.writeText) {
                toast({ title: t("preview.could_not_copy"), tone: 'danger' });
                return;
            }
            void navigator.clipboard.writeText(code).then(() => {
                if (!hostRef.current?.contains(copyButton))
                    return;
                const existingTimer = copyResetTimersRef.current.get(copyButton);
                if (existingTimer !== undefined)
                    window.clearTimeout(existingTimer);
                copyButton.textContent = t("common.copied");
                copyButton.classList.add('copied');
                const timer = window.setTimeout(() => {
                    if (hostRef.current?.contains(copyButton)) {
                        copyButton.textContent = t("common.copy");
                        copyButton.classList.remove('copied');
                    }
                    copyResetTimersRef.current.delete(copyButton);
                }, 900);
                copyResetTimersRef.current.set(copyButton, timer);
            }).catch(() => toast({ title: t("preview.could_not_copy"), tone: 'danger' }));
            return;
        }
        const collapseButton = target.closest<HTMLButtonElement>('[data-code-collapse]');
        if (collapseButton) {
            toggleCodeBlockCollapse(collapseButton);
            return;
        }
        const tabButton = target.closest<HTMLButtonElement>('[data-tab-button]');
        if (tabButton) {
            event.preventDefault();
            selectMarkdownTab(tabButton);
        }
    };
    const onContentKeyDown = (event: React.KeyboardEvent) => {
        const tab = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tab-button]');
        if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            moveMarkdownTabFocus(tab, event.key);
        }
    };
    const stats = countText(note.content);
    return (<article className="pt-7 md:pt-10">
            <header className="mb-6 md:mb-8">
              <h1 className="text-[26px] leading-[1.25] font-bold tracking-[-0.03em] text-[var(--text-primary)] md:text-[30px]">
                {note.title || t("common.untitled_note")}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[var(--text-quaternary)]">
                <span className="flex items-center gap-1.5">
                  <Avatar src={note.author.avatarUrl} name={note.author.name} size={18}/>
                  {note.author.name}
                </span>
                <span>·</span>
                <span>{fullTime(note.updatedAt)}</span>
                <>
                    <span>·</span>
                    <span>{stats.words}{t("common.words")}</span>
                    <span>·</span>
                    <span>{t("common.about")}{readingMinutes(stats.words)}{t("common.min")}</span>
                  </>
              </div>
            </header>

            <div ref={hostRef} onClick={onContentClick} onKeyDown={onContentKeyDown} className="ink-prose" style={{ maxWidth: 'none' }} dangerouslySetInnerHTML={htmlObj}/>

            <footer className="mt-16 border-t border-[var(--border-subtle)] pt-6 text-center">
              <a href="/" className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--text-quaternary)] transition-colors hover:text-[var(--accent)]">
                <Logo size={12}/>{t("share.shared_via_site", { site: note.site.name })}</a>
            </footer>
          </article>);
}

function addShareAccess(html: string, slug: string): string {
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const embed of template.content.querySelectorAll<HTMLElement>('.note-embed[data-embed-target]')) {
        embed.removeAttribute('data-embed-target');
        embed.classList.remove('loading');
        embed.classList.add('error');
        const body = embed.querySelector<HTMLElement>('.note-embed-body');
        if (body) {
            body.removeAttribute('aria-busy');
            body.textContent = t("share.embedded_private_notes_are_not_included_in_public_shares");
        }
    }
    for (const task of template.content.querySelectorAll<HTMLInputElement>('input.task-list-item-checkbox')) {
        task.disabled = true;
        task.removeAttribute('data-task-line');
        task.setAttribute('aria-label', t("share.tasks_in_public_shares_are_read_only"));
    }
    for (const element of template.content.querySelectorAll<HTMLElement>('img[src], video[src], audio[src], source[src], a[href]')) {
        const attr = element instanceof HTMLAnchorElement ? 'href' : 'src';
        const raw = element.getAttribute(attr);
        if (!raw)
            continue;
        try {
            const url = new URL(raw, window.location.origin);
            if (url.origin !== window.location.origin ||
                !/^\/api\/files\/[0-9a-hjkmnp-tv-z]{26}$/i.test(url.pathname)) {
                continue;
            }
            url.searchParams.set('share', slug);
            element.setAttribute(attr, `${url.pathname}${url.search}`);
        }
        catch {
        }
    }
    return template.innerHTML;
}
