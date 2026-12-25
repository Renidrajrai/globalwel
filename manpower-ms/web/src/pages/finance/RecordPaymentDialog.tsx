import { NepalDateTime } from '../../components/NepalDateTime';
import { useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { ErrorState, Money, SkeletonRows } from '../../components/ui';
import { api, uploadFile } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';
import { centsOf, PAYMENT_METHODS } from './paymentAmounts';

type AmountDue = { key: string; label: string; remaining: string; installmentId?: number; additionalChargeId?: number };

export function PaymentDialog({ applicationId, applicant, onClose, onSaved }: { applicationId: string | number; applicant?: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const { data, loading, error: loadError, reload } = useApiData<{ currency: string; due: AmountDue[] }>(`/finance/application/${applicationId}`);
  const [amount, setAmount] = useState('');
  const [target, setTarget] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [receivedAt, setReceivedAt] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const currency = data?.currency ?? 'NPR';
  const due = data?.due ?? [];
  const selected = due.find((item) => item.key === target);
  const payable = selected ? [selected] : due;
  const balance = payable.reduce((total, item) => total + centsOf(item.remaining), 0);
  const received = centsOf(amount);
  const tooMuch = received > balance;
  // Preview only: the server fills the same list in the same order.
  let left = received;
  const covers = payable.map((item) => {
    const paid = Math.min(left, centsOf(item.remaining));
    left -= paid;
    return { ...item, paid };
  }).filter((item) => item.paid > 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || received <= 0 || tooMuch) return;
    setBusy(true);
    setError('');
    try {
      const uploaded = receipt ? await uploadFile(receipt) : null;
      const link = selected?.installmentId ? { installmentId: selected.installmentId } : selected?.additionalChargeId ? { additionalChargeId: selected.additionalChargeId } : null;
      await api('/finance/payments', { method: 'POST', body: {
        applicationId: Number(applicationId),
        amountReceived: received / 100,
        currency,
        paymentMethod: method || undefined,
        transactionReference: reference || undefined,
        receivedAt: receivedAt || undefined,
        receiptFileId: uploaded?.id ?? null,
        ...(link ? { allocations: [{ ...link, amount: received / 100 }] } : {}),
      } });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={applicant ? `Record payment · ${applicant}` : 'Record payment'} onClose={onClose}>
      {loading ? <div className="mt-4"><SkeletonRows rows={3} /></div> : loadError ? <ErrorState message={loadError} retry={reload} /> : !due.length ? <p className="mt-4">Nothing is due. Choose the final job first, or add an expense the applicant pays back.</p> : (
        <form onSubmit={(e) => void submit(e)} className="mt-4 flex max-h-[75vh] flex-col gap-4 overflow-y-auto p-1">
          <label className="title-4 flex flex-col gap-1">Amount received ({currency})
            <input autoFocus required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={controlClass} />
          </label>
          <div className="body-6 -mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted">Balance due: <Money amount={balance / 100} currency={currency} /></span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAmount((balance / 100).toFixed(2))}>Pay full balance</Button>
          </div>
          {due.length > 1 && <label className="title-4 flex flex-col gap-1">Payment for
            <select value={target} onChange={(e) => setTarget(e.target.value)} className={controlClass}>
              <option value="">Next amounts due (automatic)</option>
              {due.map((item) => <option key={item.key} value={item.key}>{item.label} ({currency} {Number(item.remaining).toFixed(2)} due)</option>)}
            </select>
          </label>}
          <label className="title-4 flex flex-col gap-1">Payment method
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={controlClass}>
              <option value="">Select…</option>
              {PAYMENT_METHODS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <details>
            <summary className="body-6 cursor-pointer text-primary">Add date, reference or receipt</summary>
            <div className="mt-3 flex flex-col gap-4">
              <label className="title-4 flex flex-col gap-1">Received at (now if left empty)<NepalDateTime value={receivedAt} onChange={setReceivedAt} /></label>
              <label className="title-4 flex flex-col gap-1">Transaction reference<input maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} className={controlClass} /></label>
              <label className="title-4 flex flex-col gap-1">Receipt file<input type="file" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className={controlClass} /></label>
            </div>
          </details>
          <div aria-live="polite">
            {tooMuch ? <p className="text-danger">This is <Money amount={(received - balance) / 100} currency={currency} /> more than the amount due.</p> : received > 0 && (
              <div className="body-6 rounded-lg border border-line bg-surface p-3">
                <p className="title-4">This pays</p>
                {covers.map((item) => <div key={item.key} className="mt-1 flex justify-between gap-3"><span>{item.label}</span><Money amount={item.paid / 100} currency={currency} /></div>)}
                <div className="mt-2 flex justify-between gap-3 border-t border-line pt-2"><span>Still due after this</span><strong><Money amount={(due.reduce((total, item) => total + centsOf(item.remaining), 0) - received) / 100} currency={currency} /></strong></div>
              </div>
            )}
          </div>
          {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || received <= 0 || tooMuch}>{busy ? 'Saving…' : 'Save payment'}</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
