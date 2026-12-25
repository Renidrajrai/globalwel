import { useEffect, useState } from 'react';
import { dateInputValue } from '../lib/dates';
import { DateInput } from './DateInput';

const kathmanduTime = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);

/** Date (dd/mm/yyyy) and time in Kathmandu; emits an ISO instant, as before. */
export function NepalDateTime({ value, onChange, required }: { value: string; onChange: (instant: string) => void; required?: boolean }) {
  const date = value ? new Date(value) : null;
  const valid = Boolean(date && Number.isFinite(date.getTime()));
  const [day, setDay] = useState(valid ? dateInputValue(date!) : '');
  const [time, setTime] = useState(valid ? kathmanduTime(date!) : '');

  // Follow changes made by the parent (prefill, "Now", reset).
  useEffect(() => {
    if (!value) return;
    const next = new Date(value);
    if (!Number.isFinite(next.getTime())) return;
    setDay(dateInputValue(next));
    setTime(kathmanduTime(next));
  }, [value]);

  const emit = (nextDay: string, nextTime: string) =>
    onChange(nextDay && nextTime ? new Date(`${nextDay}T${nextTime}+05:45`).toISOString() : '');

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="w-40">
        <DateInput className="rounded-lg border border-line p-2" required={required} value={day}
          onChange={(e) => { setDay(e.target.value); emit(e.target.value, time); }} />
      </span>
      <input className="rounded-lg border border-line p-2" type="time" required={required} aria-label="Time (Kathmandu)" value={time}
        onChange={(e) => { setTime(e.target.value); emit(day, e.target.value); }} />
      <button type="button" className="text-primary underline" onClick={() => onChange(new Date().toISOString())}>Now</button>
    </span>
  );
}
