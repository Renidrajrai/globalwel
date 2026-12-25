import { DateInput } from '../../components/DateInput';
import { CurrencySelect } from '../../components/CurrencySelect';
import { NepalDateTime } from '../../components/NepalDateTime';
import { useEffect, useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { useResource } from '../../lib/useApi';
import { controlClass, Dialog } from './pageLayout';
import { errorText } from './displayValues';

type FormFieldDef = {
  name: string;
  label: string;
  type?: 'datetime' | 'text' | 'number' | 'date' | 'select' | 'textarea' | 'hidden' | 'boolean' | 'password';
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  optionsResource?: { resource: string; label: (row: any) => string; value?: (row: any) => string; params?: Record<string, string | number | boolean | undefined> };
};

type FormDef = {
  title: string;
  path: string;
  method?: 'POST' | 'PATCH' | 'PUT';
  submitLabel?: string;
  fields: FormFieldDef[];
  reason?: boolean;
  transform?: (body: Record<string, unknown>) => Record<string, unknown>;
};

function FormField({ field, value, onChange }: { field: FormFieldDef; value: string | boolean; onChange: (value: string | boolean) => void }): JSX.Element {
  const { data: optionsRows } = useResource<any>(field.optionsResource?.resource ?? '', field.optionsResource?.params, 1, 200);

  if (field.type === 'datetime') return <label>{field.label}<NepalDateTime value={String(value)} onChange={onChange} required={field.required} /></label>;
  if (field.name === 'currency') return <label>Currency <CurrencySelect value={String(value)} onChange={e=>onChange(e.target.value)} /></label>;
  if (field.type === 'hidden') return <input type="hidden" value={String(value)} readOnly />;

  if (field.type === 'boolean') {
    return (
      <label className="body-5 flex items-center gap-2">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg" />
        {field.label}
      </label>
    );
  }

  if (field.type === 'textarea') {
    return (
      <div className="flex flex-col gap-2">
        <label className="title-4" htmlFor={'af-' + field.name}>{field.label}</label>
        <textarea id={'af-' + field.name} rows={3} required={field.required} placeholder={field.placeholder} value={String(value)} onChange={(e) => onChange(e.target.value)} className={controlClass} />
      </div>
    );
  }

  if (field.type === 'select') {
    const options = field.options ?? optionsRows.map((row) => ({ value: field.optionsResource?.value?.(row) ?? String(row.id), label: field.optionsResource?.label?.(row) ?? String(row.id) }));
    return (
      <div className="flex flex-col gap-2">
        <label className="title-4" htmlFor={'af-' + field.name}>{field.label}</label>
        <select id={'af-' + field.name} required={field.required} value={String(value)} onChange={(e) => onChange(e.target.value)} className={controlClass}>
          <option value="">Select…</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
    );
  }

  return (
    <label className="title-4 flex flex-col gap-1" htmlFor={'af-' + field.name}>
      {field.label}
      {field.type === 'date' ? <DateInput id={'af-' + field.name} required={field.required} value={String(value)} onChange={(e) => onChange(e.target.value)} className={controlClass} /> : <input
        id={'af-' + field.name}
        type={field.type === 'number' ? 'number' : field.type === 'password' ? 'password' : 'text'}
        required={field.required}
        placeholder={field.placeholder}
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
        className={controlClass}
      />}
    </label>
  );
}

export function ApiFormDialog({ open, form, initial, onClose, onSaved }: { open: boolean; form: FormDef | null; initial?: Record<string, any> | null; onClose: () => void; onSaved?: () => void }): JSX.Element | null {
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formKey = form ? [form.path, form.method ?? 'POST', form.title, form.fields.map((field) => field.name).join(',')].join('|') : '';
  const seedKey = JSON.stringify(initial ?? null);

  useEffect(() => {
    const next: Record<string, string | boolean> = {};
    for (const field of form?.fields ?? []) {
      const raw = initial?.[field.name] ?? (field.name === 'currency' ? 'NPR' : undefined);
      next[field.name] = field.type === 'boolean' ? Boolean(raw) : raw === undefined || raw === null ? '' : String(raw);
    }
    setValues(next);
    setReason('');
    setError('');
  }, [formKey, seedKey]);

  if (!open || !form) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError('');
    const body: Record<string, unknown> = {};
    for (const field of form.fields) {
      const value = values[field.name];
      if (field.type === 'boolean') {
        body[field.name] = Boolean(value);
        continue;
      }
      if (value === '' || value === undefined) {
        if (field.required) {
          setError(`${field.label} is required.`);
          setBusy(false);
          return;
        }
        continue;
      }
      body[field.name] = field.type === 'number' ? Number(value) : value;
    }
    if (form.reason) {
      if (!reason.trim()) {
        setError('Reason is required.');
        setBusy(false);
        return;
      }
      body.reason = reason.trim();
    }
    try {
      await api(form.path, { method: form.method ?? 'POST', body: form.transform ? form.transform(body) : body });
      onClose();
      onSaved?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={form.title} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {form.fields.map((field) => (
            <div key={field.name} className="flex flex-col gap-1">
              <FormField field={field} value={values[field.name] ?? ''} onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />
              {field.help && <p className="caption-5 text-muted">{field.help}</p>}
            </div>
          ))}
        </div>
        {form.reason && (
          <div className="flex flex-col gap-2">
            <label className="title-4" htmlFor="af-reason">Reason</label>
            <textarea id="af-reason" rows={3} required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} className={controlClass} />
          </div>
        )}
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving' : form.submitLabel ?? 'Save'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
