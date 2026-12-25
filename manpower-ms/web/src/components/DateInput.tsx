import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';

/**
 * Date box that always shows and accepts dd/mm/yyyy, whatever the browser's language.
 * The value given to and returned from the parent stays ISO (yyyy-mm-dd), exactly like a
 * native <input type="date">, so API payloads and stored data are unchanged.
 */
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'min' | 'max'> & {
  value: string | undefined | null;
  onChange?: (event: { target: { value: string } }) => void;
  min?: string;
  max?: string;
};

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isoToDisplay(iso: string | undefined | null): string {
  const m = ISO.exec(String(iso ?? '').slice(0, 10));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** Returns yyyy-mm-dd for a complete, real calendar date typed as dd/mm/yyyy, otherwise ''. */
export function displayToIso(text: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return '';
  const [, dd, mm, yyyy] = m;
  const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
  const valid = date.getUTCFullYear() === Number(yyyy) && date.getUTCMonth() === Number(mm) - 1 && date.getUTCDate() === Number(dd);
  return valid ? `${yyyy}-${mm}-${dd}` : '';
}

/** Inserts the slashes while typing: "19122026" -> "19/12/2026". */
function mask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function DateInput({ value, onChange, min, max, className = '', disabled, required, id, ...rest }: Props) {
  const iso = String(value ?? '').slice(0, 10);
  const [text, setText] = useState(() => isoToDisplay(iso));
  const textRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  // Follow changes made by the parent (reset, prefill, calendar pick) without fighting partial typing.
  useEffect(() => {
    if (iso !== displayToIso(text)) setText(isoToDisplay(iso));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso]);

  const parsed = displayToIso(text);
  let problem = '';
  if (text && !parsed) problem = 'Enter the date as dd/mm/yyyy.';
  else if (parsed && min && parsed < min) problem = `Choose a date on or after ${isoToDisplay(min)}.`;
  else if (parsed && max && parsed > max) problem = `Choose a date on or before ${isoToDisplay(max)}.`;
  useEffect(() => { textRef.current?.setCustomValidity(problem); }, [problem]);

  const emit = (next: string) => onChange?.({ target: { value: next } });

  return (
    <span className="relative flex w-full items-center">
      <input
        {...rest}
        id={id}
        ref={textRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        disabled={disabled}
        required={required}
        value={text}
        aria-invalid={problem ? true : rest['aria-invalid']}
        title={problem || rest.title}
        onChange={(event) => {
          const next = mask(event.target.value);
          setText(next);
          emit(displayToIso(next));
        }}
        className={`${className} w-full pr-10`}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label="Open calendar"
        className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-soft-matcha hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
        onClick={() => {
          const picker = pickerRef.current;
          if (!picker) return;
          try { picker.showPicker(); } catch { picker.focus(); picker.click(); }
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" />
        </svg>
      </button>
      {/* Hidden native picker: only used for its calendar popup. */}
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        value={parsed || iso}
        min={min}
        max={max}
        onChange={(event) => {
          setText(isoToDisplay(event.target.value));
          emit(event.target.value);
        }}
      />
    </span>
  );
}
