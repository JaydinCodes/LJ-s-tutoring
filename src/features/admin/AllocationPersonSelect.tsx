import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { inputClassName } from '../../components/ui/FormField';

export type AllocationPerson = {
  id: string;
  name: string;
  detail: string;
};

export function AllocationPersonSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: AllocationPerson[];
  value: string;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const listId = `${id}-options`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const selected = options.find((option) => option.id === value);
  const terms = (query ?? '').toLocaleLowerCase().trim().split(/\s+/);
  const matches = options.filter((option) => {
    const text = `${option.name} ${option.detail}`.toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  });
  const activeOption = matches[highlight];
  const activeId = activeOption ? `${listId}-${activeOption.id}` : undefined;

  useEffect(() => {
    if (open && activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeId]);

  function close() {
    setOpen(false);
    setQuery(null);
    setHighlight(0);
  }

  function select(option: AllocationPerson) {
    onChange(option.id);
    close();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const last = Math.max(0, matches.length - 1);
      const next = event.key === 'ArrowDown' ? Math.min(highlight + 1, last) : Math.max(highlight - 1, 0);
      setHighlight(open ? next : 0);
      setOpen(true);
    } else if (open && event.key === 'Enter') {
      event.preventDefault();
      if (activeOption) select(activeOption);
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-slate-800 dark:text-brand-parchment">{label}</label>
      <div className="relative">
        <input
          id={id}
          className={`${inputClassName} min-h-11 pr-9 placeholder:text-slate-500 dark:placeholder:text-slate-400`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? activeId : undefined}
          aria-required="true"
          autoComplete="off"
          placeholder={`Search ${label.toLowerCase()}s`}
          value={query ?? selected?.name ?? ''}
          onFocus={(event) => { event.currentTarget.select(); setOpen(true); }}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={(event) => {
            onChange('');
            setQuery(event.target.value);
            setHighlight(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-300" />
      </div>
      <div hidden={!open} className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-600 dark:bg-slate-900">
        {open && !matches.length ? (
          <p role="status" className="px-3 py-2 text-sm text-slate-600 dark:text-slate-300">
            {options.length ? 'No matches.' : `No eligible ${label.toLowerCase()}s.`}
          </p>
        ) : null}
        <ul id={listId} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto rounded-xl">
          {open ? matches.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${option.id}`}
              role="option"
              aria-selected={option.id === value}
              className={`min-h-11 cursor-pointer px-3 py-2 text-sm text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-700 ${index === highlight ? 'bg-slate-100 dark:bg-slate-700' : ''}`}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => select(option)}
            >
              <span className="block font-semibold">{option.name}</span>
              <span className="block break-words text-xs text-slate-600 dark:text-slate-300">{option.detail}</span>
            </li>
          )) : null}
        </ul>
      </div>
    </div>
  );
}
