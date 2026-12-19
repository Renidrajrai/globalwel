import { useState, type JSX } from 'react';
import { Button } from '../../components/Button';
import { Money } from '../../components/ui';
import { api } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';
import { centsOf } from './paymentAmounts';

// companyExpenseId is carried through unchanged so editing a draft keeps a line's link to its expense.
type SettlementDraftLine = { companyExpenseId?: number | null; deductionType: string; description: string; retainedAmount: string };

export function SettlementDraftDialog({ applicationId, currency, received, settlement, onClose }: { applicationId: string; currency: string; received: string; settlement?: any; onClose: (saved?: boolean) => void }): JSX.Element {
  const [reason, setReason] = useState(settlement?.reason ?? '');
  const [lines, setLines] = useState<SettlementDraftLine[]>((settlement?.lines ?? []).map((line: any) => ({ companyExpenseId: line.companyExpenseId ?? null, deductionType: line.deductionType, description: line.description, retainedAmount: String(line.retainedAmount) })));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const deductions = lines.reduce((total, line) => total + centsOf(line.retainedAmount), 0);
  const refund = centsOf(received) - deductions;
  const updateLine = (index: number, patch: Partial<SettlementDraftLine>) => setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  const valid = reason.trim().length >= 3 && lines.every((line) => line.deductionType.trim().length >= 2 && line.description.trim().length >= 3 && line.retainedAmount !== '' && Number(line.retainedAmount) >= 0) && refund >= 0;
  async function save() {
    setBusy(true); setError('');
    try {
      const body = { ...(settlement ? {} : { applicationId: Number(applicationId), currency }), reason: reason.trim(), lines: lines.map((line) => ({ companyExpenseId: line.companyExpenseId ?? null, deductionType: line.deductionType.trim(), description: line.description.trim(), retainedAmount: Number(line.retainedAmount) })) };
      await api(settlement ? `/finance/settlements/${settlement.id}` : '/finance/settlements', { method: settlement ? 'PUT' : 'POST', body });
      onClose(true);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  }
  return <Dialog title={settlement ? 'Edit settlement draft' : 'Prepare settlement'} onClose={() => onClose(false)}>
    <div className="mt-4 space-y-4"><label className="title-4 flex flex-col gap-1">Cancellation reason<textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={controlClass} /></label>
      <div className="flex items-center justify-between gap-2"><h3 className="title-4">Itemised deductions</h3><Button type="button" size="sm" variant="secondary" onClick={() => setLines((current) => [...current, { deductionType: '', description: '', retainedAmount: '' }])}>+ Add deduction</Button></div>
      {lines.map((line, index) => <div key={index} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1.5fr_8rem_auto]"><label className="title-4 flex flex-col gap-1">Type<input value={line.deductionType} onChange={(e) => updateLine(index, { deductionType: e.target.value })} className={controlClass} placeholder="Medical" /></label><label className="title-4 flex flex-col gap-1">Description<input value={line.description} onChange={(e) => updateLine(index, { description: e.target.value })} className={controlClass} placeholder="Work completed" /></label><label className="title-4 flex flex-col gap-1">Retained<input type="number" min="0" step="0.01" value={line.retainedAmount} onChange={(e) => updateLine(index, { retainedAmount: e.target.value })} className={controlClass} /></label><Button type="button" variant="ghost" size="sm" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>Remove</Button></div>)}
      <div className="rounded-xl border border-line bg-surface p-3"><div className="flex justify-between"><span>Total received</span><Money amount={received} currency={currency} /></div><div className="mt-1 flex justify-between"><span>Total deductions</span><Money amount={(deductions / 100).toFixed(2)} currency={currency} /></div><div className="mt-2 flex justify-between border-t border-line pt-2 title-4"><span>Refund due</span><Money amount={(Math.max(refund, 0) / 100).toFixed(2)} currency={currency} /></div>{refund < 0 && <p className="caption-5 mt-2 text-danger">Deductions cannot exceed payments received.</p>}</div>
      {error && <p role="alert" className="body-6 text-danger">{error}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => onClose(false)}>Cancel</Button><Button type="button" disabled={busy || !valid} onClick={() => void save()}>{busy ? 'Saving…' : settlement ? 'Save draft' : 'Create draft'}</Button></div>
    </div>
  </Dialog>;
}
