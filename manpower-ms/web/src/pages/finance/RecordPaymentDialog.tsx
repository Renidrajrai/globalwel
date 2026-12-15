import { NepalDateTime } from '../../components/NepalDateTime';
import { useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { Money } from '../../components/ui';
import { api, uploadFile } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';
import { centsOf } from './paymentAmounts';

type PaymentPart = {
  id: number;
  amountDue: string | number;
  milestoneNameSnapshot?: string | null;
  currency?: string;
  allocations?: { amount: string | number }[];
};

type AdditionalCharge = Omit<PaymentPart, 'amountDue' | 'milestoneNameSnapshot'> & {
  amount: string | number;
  status: string;
  description?: string | null;
};

export function paymentTargets(installments: PaymentPart[], charges: AdditionalCharge[], currency: string) {
  const remaining = (amount: string | number, allocations: PaymentPart['allocations']) =>
    centsOf(amount) - (allocations ?? []).reduce((total, item) => total + centsOf(item.amount), 0);
  return [
    ...installments.filter(item => !item.currency || item.currency === currency).map(item => ({
      key: 'part:' + item.id, label: item.milestoneNameSnapshot || 'Payment part',
      remaining: remaining(item.amountDue, item.allocations), installmentId: item.id,
    })),
    ...charges.filter(item => ['APPROVED', 'PAID'].includes(item.status) && (!item.currency || item.currency === currency)).map(item => ({
      key: 'charge:' + item.id, label: item.description || 'Additional charge',
      remaining: remaining(item.amount, item.allocations), additionalChargeId: item.id,
    })),
  ].filter(item => item.remaining > 0);
}

type PaymentTarget = ReturnType<typeof paymentTargets>[number];

export function PaymentDialog({ applicationId, currency, targets, onClose, onSaved }: { applicationId: string; currency: string; targets: PaymentTarget[]; onClose: () => void; onSaved: () => void }): JSX.Element {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [receivedAt, setReceivedAt] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [target, setTarget] = useState('');
  const [allocationAmount, setAllocationAmount] = useState('');
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const received = centsOf(amount);
  const single = targets.length === 1 ? targets[0] : null;
  const amounts = single ? { [single.key]: received } : allocations;
  const allocated = Object.values(amounts).reduce((total, item) => total + item, 0);
  const balance = received - allocated;
  const selected = targets.find(item => item.key === target);
  const added = centsOf(allocationAmount);
  const available = selected ? selected.remaining - (allocations[selected.key] ?? 0) : 0;
  const exceedsTarget = Object.entries(amounts).some(([key, cents]) => {
    const item = targets.find(candidate => candidate.key === key);
    return !item || cents > item.remaining;
  });
  const canSave = targets.length > 0 && received > 0 && balance === 0 && !exceedsTarget;

  function addAllocation() {
    if (!selected || added <= 0 || added > available || added > balance) return;
    setAllocations(current => ({ ...current, [selected.key]: (current[selected.key] ?? 0) + added }));
    setAllocationAmount('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSave || busy) return;
    setBusy(true);
    setError('');
    try {
      const uploaded = receipt ? await uploadFile(receipt) : null;
      await api('/finance/payments', {
        method: 'POST',
        body: {
          applicationId: Number(applicationId),
          amountReceived: received / 100,
          currency,
          paymentMethod: method || undefined,
          transactionReference: reference || undefined,
          receivedAt: receivedAt || undefined,
          receiptFileId: uploaded?.id ?? null,
          allocations: targets.filter(item => amounts[item.key] > 0).map(item => {
            const link = 'installmentId' in item ? { installmentId: item.installmentId } : { additionalChargeId: item.additionalChargeId };
            return { ...link, amount: amounts[item.key] / 100 };
          }),
        },
      });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Record payment" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="title-4 flex flex-col gap-1">Amount received<input required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Currency<input required value={currency} readOnly className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Payment method<input value={method} onChange={(e) => setMethod(e.target.value)} className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Transaction reference<input value={reference} onChange={(e) => setReference(e.target.value)} className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Received at<NepalDateTime value={receivedAt} onChange={setReceivedAt} /></label>
          <label className="title-4 flex flex-col gap-1">Receipt file<input type="file" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className={controlClass} /></label>
        </div>
        {single ? (
          <p className="rounded-lg border border-line bg-surface p-3">Apply to {single.label}. Amount due <Money amount={single.remaining / 100} currency={currency} />.</p>
        ) : targets.length > 0 ? (
          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="title-4">Split this payment</p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="body-6 flex min-w-48 flex-1 flex-col gap-1">Pay toward
                <select value={target} onChange={e => setTarget(e.target.value)} className={controlClass}>
                  <option value="">Choose a payment part or charge</option>
                  {targets.map(item => {
                    const due = item.remaining - (allocations[item.key] ?? 0);
                    return <option key={item.key} value={item.key} disabled={due <= 0}>{item.label} ({currency} {(due / 100).toFixed(2)} remaining)</option>;
                  })}
                </select>
              </label>
              <label className="body-6 flex w-32 flex-col gap-1">Amount
                <input type="number" min="0.01" step="0.01" max={Math.max(0, Math.min(available, balance)) / 100}
                  value={allocationAmount} onChange={e => setAllocationAmount(e.target.value)} className={controlClass} />
              </label>
              <Button type="button" variant="secondary" disabled={busy || !selected || added <= 0 || added > available || added > balance} onClick={addAllocation}>Add</Button>
            </div>
            {targets.filter(item => allocations[item.key]).map(item => (
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2" key={item.key}>
                <span>{item.label} — <Money amount={allocations[item.key] / 100} currency={currency} /></span>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setAllocations(current => {
                  const next = { ...current };
                  delete next[item.key];
                  return next;
                })}>Remove</Button>
              </div>
            ))}
            <p className="mt-2 body-6" aria-live="polite">
              Allocated <Money amount={allocated / 100} currency={currency} /> of <Money amount={received / 100} currency={currency} />.
              {balance !== 0 && <> {balance > 0 ? 'Left to allocate' : 'Overallocated'} <Money amount={Math.abs(balance) / 100} currency={currency} />.</>}
            </p>
          </div>
        ) : <p>No payment parts or approved charges are due.</p>}
        {exceedsTarget && <p role="alert" className="text-danger">The payment exceeds the amount due. Reduce the amount and try again.</p>}
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy || !canSave}>{busy ? 'Saving…' : 'Record payment'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
