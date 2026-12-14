import { NepalDateTime } from '../../components/NepalDateTime';
import { useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { Money } from '../../components/ui';
import { api, uploadFile } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';
import { centsOf } from './paymentAmounts';

type Allocation = { label: string; installmentId?: number; additionalChargeId?: number; amount: number };

export function PaymentDialog({ applicationId, currency, installments, charges, onClose, onSaved }: { applicationId: string; currency: string; installments: any[]; charges: any[]; onClose: () => void; onSaved: () => void }): JSX.Element {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [receivedAt, setReceivedAt] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [target, setTarget] = useState('');
  const [allocationAmount, setAllocationAmount] = useState('');
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const openParts=installments.filter((item: any) => centsOf(item.amountDue) - (item.allocations ?? []).reduce((n: number, allocation: any) => n + centsOf(allocation.amount), 0) > 0);
  const openCharges=charges.filter((item: any) => ['APPROVED', 'PAID'].includes(item.status) && centsOf(item.amount) - (item.allocations ?? []).reduce((n: number, allocation: any) => n + centsOf(allocation.amount), 0) > 0);
  const single=openParts.length+openCharges.length===1;
  const split=single ? [{label:"",installmentId:openParts[0]?.id,additionalChargeId:openCharges[0]?.id,amount:Number(amount)}] : allocations;
  const allocated = split.reduce((total, item) => total + item.amount, 0);

  function addAllocation() {
    if (!target || !allocationAmount || Number(allocationAmount) <= 0) return;
    const [kind, rawId] = target.split(':');
    const installment = installments.find((row) => row.id === Number(rawId));
    const charge = charges.find((row) => row.id === Number(rawId));
    const item: Allocation = kind === 'i'
      ? { label: installment?.milestoneNameSnapshot || 'Installment', installmentId: Number(rawId), amount: Number(allocationAmount) }
      : { label: charge?.description || 'Charge', additionalChargeId: Number(rawId), amount: Number(allocationAmount) };
    setAllocations((current) => [...current, item]);
    setAllocationAmount('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!split.length || Math.abs(allocated - value) > 0.001) {
      setError('The parts do not match the payment. Check each amount.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const uploaded = receipt ? await uploadFile(receipt) : null;
      await api('/finance/payments', {
        method: 'POST',
        body: {
          applicationId: Number(applicationId),
          amountReceived: value,
          currency,
          paymentMethod: method || undefined,
          transactionReference: reference || undefined,
          receivedAt: receivedAt || undefined,
          receiptFileId: uploaded?.id ?? null,
          allocations: split.map((item) => ({ installmentId: item.installmentId, additionalChargeId: item.additionalChargeId, amount: item.amount })),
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
        {!single && <div className="rounded-xl border border-line p-3">
          <p className="title-4">Split this payment</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="body-6 flex min-w-48 flex-1 flex-col gap-1">Target<select value={target} onChange={(e) => setTarget(e.target.value)} className={controlClass}><option value="">Select…</option>{openParts.map((item: any) => <option key={`i-${item.id}`} value={`i:${item.id}`}>Payment part · {item.milestoneNameSnapshot}</option>)}{openCharges.map((item: any) => <option key={`c-${item.id}`} value={`c:${item.id}`}>Charge · {item.description}</option>)}</select></label>
            <label className="body-6 w-32 flex flex-col gap-1">Amount<input type="number" min="0.01" step="0.01" value={allocationAmount} onChange={(e) => setAllocationAmount(e.target.value)} className={controlClass} /></label>
            <Button type="button" variant="secondary" onClick={addAllocation}>Add</Button>
          </div>
          {allocations.length > 0 && (
            <div className="mt-3 divide-y divide-line">
              {allocations.map((item, index) => (
                <div key={`${item.label}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="body-6">{item.label} · <Money amount={item.amount} currency={currency} /></span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAllocations((current) => current.filter((_, position) => position !== index))}>Remove</Button>
                </div>
              ))}
            </div>
          )}
          <p className="caption-5 mt-2 text-muted">Allocated <Money amount={allocated} currency={currency} /> of <Money amount={amount || 0} currency={currency} /></p>
        </div>}
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Record payment'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
