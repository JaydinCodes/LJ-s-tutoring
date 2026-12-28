import type { FormEvent, KeyboardEvent } from 'react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Send, Square, X } from 'lucide-react';
import { TextArea } from '../../components/ui/FormField';
import { useModalDialog } from '../../hooks/useModalDialog';

const OdieMarkdown = lazy(() => import('./OdieMarkdown'));

export type OdieChatMessage = {
  role: 'user' | 'assistant';
  text: string;
};

type OdieCareerDialogProps = {
  open: boolean;
  chat: OdieChatMessage[];
  message: string;
  messageLimit: number;
  busy: boolean;
  online: boolean;
  onClose: () => void;
  onMessageChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
};

function AssistantMessage({ children }: { children: string }) {
  return (
    <article className="min-w-0" data-message-role="assistant">
      <p className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-academy-aegean dark:text-academy-gold">Odie</p>
      <div className="max-w-none break-words text-[0.9375rem] leading-7 text-slate-700 dark:text-slate-200">
        <Suspense fallback={<p>Formatting Odie’s answer…</p>}>
          <OdieMarkdown>{children}</OdieMarkdown>
        </Suspense>
      </div>
    </article>
  );
}

function UserMessage({ children }: { children: string }) {
  return (
    <article className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-academy-navy px-4 py-3 text-sm leading-6 text-white" data-message-role="user">
      {children}
    </article>
  );
}

export function OdieCareerDialog({ open, chat, message, messageLimit, busy, online, onClose, onMessageChange, onSubmit, onStop }: OdieCareerDialogProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const followLatestMessageRef = useRef(true);
  const previousMessageCountRef = useRef(chat.length);
  const canSend = !busy && online && Boolean(message.trim()) && message.trim().length <= messageLimit;
  useModalDialog({ dialogRef, onClose, open });

  useEffect(() => {
    if (!open) return;
    const transcript = transcriptRef.current;
    if (!transcript) return;
    if (chat.length > previousMessageCountRef.current) followLatestMessageRef.current = true;
    previousMessageCountRef.current = chat.length;
    if (!followLatestMessageRef.current) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transcript.scrollTo({ top: transcript.scrollHeight, behavior: reducedMotion || busy ? 'auto' : 'smooth' });
  }, [busy, chat, open]);

  useEffect(() => {
    if (!open) return;
    const transcript = transcriptRef.current;
    if (!transcript) return;
    // Only add a keyboard tab stop when the conversation actually overflows.
    const updateFocusable = () => {
      if (transcript.scrollHeight > transcript.clientHeight) {
        transcript.tabIndex = 0;
      } else {
        transcript.removeAttribute('tabindex');
      }
    };
    updateFocusable();
    const observer = new ResizeObserver(updateFocusable);
    observer.observe(transcript);
    return () => observer.disconnect();
  }, [chat, open]);

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (canSend) event.currentTarget.form?.requestSubmit();
  }

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <aside
        aria-label="Odie career assistant"
        aria-modal="true"
        className="studio-odie flex h-[100dvh] w-full flex-col overflow-y-auto overscroll-contain sm:max-w-[40rem]"
        id="odie-career-assistant"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="flex shrink-0 items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-academy-navy ring-1 ring-academy-gold/50">
            <img alt="" aria-hidden="true" className="h-10 w-10 object-contain" width="40" height="40" src="/assets/learning-studio/odie.webp" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold leading-tight">Ask Odie</h2>
            <p className="mt-0.5 text-sm">Nothing is sent automatically.</p>
          </div>
          <button aria-label="Close Odie" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-gold dark:text-slate-300 dark:hover:bg-white/10" type="button" onClick={onClose}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div
          aria-live="polite"
          aria-relevant="additions text"
          className="min-h-32 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-7"
          aria-label="Conversation with Odie"
          role="log"
          data-testid="odie-career-transcript"
          onScroll={(event) => {
            const transcript = event.currentTarget;
            followLatestMessageRef.current = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 96;
          }}
          ref={transcriptRef}
        >
          <div className="mx-auto max-w-2xl space-y-6">
            {chat.map((item, index) => item.role === 'assistant'
              ? <AssistantMessage key={`${item.role}-${index}`}>{item.text || (busy && index === chat.length - 1 ? 'Odie is thinking…' : '')}</AssistantMessage>
              : <UserMessage key={`${item.role}-${index}`}>{item.text}</UserMessage>)}
          </div>
        </div>

        <form className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-5" onSubmit={onSubmit}>
          <div className="mx-auto max-w-2xl">
            {!online ? <p className="mb-2 text-sm font-semibold text-amber-800 dark:text-amber-200" role="status">Odie is unavailable while you are offline. Your draft remains editable.</p> : null}
            <label className="sr-only" htmlFor="odie-career-message">Message</label>
            <div className="studio-composer rounded-xl p-2">
              <TextArea
                aria-describedby="odie-career-message-limit"
                className="max-h-40 min-h-20 w-full resize-none border-0 bg-transparent px-2 py-2 text-base leading-6 text-academy-navy outline-none focus:ring-0 dark:text-white"
                data-modal-initial-focus
                id="odie-career-message"
                maxLength={messageLimit}
                onChange={(event) => onMessageChange(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Ask about this career, your subjects, or a study route…"
                value={message}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1">
                <p className="hidden text-sm sm:block">Enter to send · Shift+Enter for a new line</p>
                <p id="odie-career-message-limit" className="text-xs">{message.trim().length} / {messageLimit}</p>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                  {busy ? (
                    <button className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-300 px-4 text-sm font-semibold text-academy-navy hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-gold dark:border-white/15 dark:text-white dark:hover:bg-white/10" type="button" onClick={onStop}>
                      <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />Stop
                    </button>
                  ) : null}
                  <button aria-label={busy ? 'Odie is responding' : 'Send to Odie'} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-academy-gold px-4 text-sm font-bold text-academy-navy transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45" type="submit" disabled={!canSend}>
                    <Send className="h-4 w-4" aria-hidden="true" /><span className="hidden xs:inline">Send</span>
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm leading-5">Confirm entry requirements on the institution’s website.</p>
          </div>
        </form>
      </aside>
    </div>,
    document.body,
  );
}
