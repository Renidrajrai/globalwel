import { DateInput } from '../components/DateInput';
import { CurrencySelect } from '../components/CurrencySelect';
import { FormBackdrop } from '../components/FormBackdrop';
import { useState, type JSX, type ReactNode } from 'react';
import { Button } from '../components/Button';
import { SkeletonRows } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useJson } from '../lib/useApi';

export type Meta = Record<string, never>;

const cx = {
  input: 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg',
  btn: 'button-sm inline-flex items-center justify-center rounded-lg border border-line bg-bg px-2 py-1 text-fg hover:border-primary hover:bg-soft-matcha disabled:pointer-events-none disabled:opacity-50',
  primary: 'button-md inline-flex items-center justify-center rounded-lg bg-primary px-3 py-2 text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
};
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): JSX.Element {
  return <FormBackdrop className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClose={onClose}><div role="dialog" aria-modal="true" aria-label={title} className="rise max-h-[90vh] w-full max-w-[38.4rem] overflow-y-auto rounded-2xl border border-line bg-bg p-7 sm:p-8"><div className="flex items-start justify-between gap-4"><h2 className="heading-6">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-muted hover:text-fg">×</button></div>{children}</div></FormBackdrop>;
}

export function PriceVersionModal({ postingId: initialPostingId, onClose }: { postingId?: string; onClose: (saved?: boolean) => void }): JSX.Element {
  const postings = useJson<any[]>(initialPostingId ? '' : '/catalogue/postings/available');
  const [postingId, setPostingId] = useState(initialPostingId ?? '');
  const [standardAmount, setStandardAmount] = useState('');
  const [currency, setCurrency] = useState('NPR');
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const choosePosting = (id: string) => {
    const posting = postings.data?.find((row) => String(row.id) === id);
    setPostingId(id);
    if (posting) { setCurrency(posting.currency); setStandardAmount(String(posting.standardAmount)); }
  };
  const invalid = !postingId || standardAmount === '' || Number(standardAmount) < 0 || !/^[A-Z]{3}$/.test(currency) || !from || (!!to && to < from);

  async function save() {
    setBusy(true);
    setError('');
    setFields({});
    try {
      await api(`/catalogue/postings/${postingId}/price-versions`, { method: 'POST', body: {
        standardAmount: Number(standardAmount),
        currency,
        effectiveFrom: from,
        effectiveTo: to || null,
        notes: notes.trim() || null,
      } });
      onClose(true);
    } catch (e) {
      const failure = e as ApiError;
      setError(failure.message || 'Could not save this price version.');
      setFields(failure.fields ?? {});
    } finally {
      setBusy(false);
    }
  }

  return <Modal title="Add price" onClose={() => onClose(false)}>
    {error && <p role="alert" className="body-6 mt-2 text-danger">{error}</p>}
    <div className="mt-4 flex flex-col gap-4">
      {!initialPostingId && <div className="flex flex-col gap-1"><label htmlFor="pv-posting" className="title-4">Job *</label>{postings.loading ? <SkeletonRows rows={1} /> : <select id="pv-posting" className={cx.input} value={postingId} onChange={(e) => choosePosting(e.target.value)}><option value="">Select an available job</option>{(postings.data ?? []).map((posting) => <option key={posting.id} value={posting.id}>{posting.label} · {posting.vacancies} vacancies</option>)}</select>}{postings.error && <p role="alert" className="caption-5 text-danger">{postings.error}</p>}{fields.postingId && <p className="caption-5 text-danger">{fields.postingId}</p>}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1"><label htmlFor="pv-standard" className="title-4">Total price *</label><input id="pv-standard" type="number" min="0" className={cx.input} value={standardAmount} onChange={(e) => setStandardAmount(e.target.value)} />{fields.standardAmount && <p className="caption-5 text-danger">{fields.standardAmount}</p>}</div>
        <div className="flex flex-col gap-1"><label htmlFor="pv-currency" className="title-4">Currency *</label><CurrencySelect id="pv-currency" className={cx.input} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />{fields.currency && <p className="caption-5 text-danger">{fields.currency}</p>}</div>
        <div className="flex flex-col gap-1"><label htmlFor="pv-from" className="title-4">Effective from *</label><DateInput id="pv-from" className={cx.input} value={from} onChange={(e) => setFrom(e.target.value)} />{fields.effectiveFrom && <p className="caption-5 text-danger">{fields.effectiveFrom}</p>}</div>
        <div className="flex flex-col gap-1"><label htmlFor="pv-to" className="title-4">Effective to</label><DateInput id="pv-to" className={cx.input} value={to} onChange={(e) => setTo(e.target.value)} />{fields.effectiveTo && <p className="caption-5 text-danger">{fields.effectiveTo}</p>}</div>
      </div>
      <div className="flex flex-col gap-1"><label htmlFor="pv-notes" className="title-4">Notes</label><textarea id="pv-notes" rows={3} className={cx.input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes about this price" />{fields.notes && <p className="caption-5 text-danger">{fields.notes}</p>}</div>
    </div>
    <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" size="sm" onClick={() => onClose(false)}>Cancel</Button><button type="button" className={cx.primary} disabled={busy || invalid} onClick={() => void save()}>{busy ? 'Saving…' : 'Save price version'}</button></div>
  </Modal>;
}
