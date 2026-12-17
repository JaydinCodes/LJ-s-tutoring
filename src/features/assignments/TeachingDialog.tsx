import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function TeachingDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function close() {
    ref.current?.close();
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:p-5"
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200 pb-2 dark:border-slate-700">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800" onClick={close} aria-label="Close editor">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
