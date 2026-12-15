import { NepalDateTime } from '../../components/NepalDateTime';
import { useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';

const travelMilestones = [
  { key: 'sentToCompanyAt', label: 'Sent to company' },
  { key: 'departedNepalAt', label: 'Departed Nepal' },
  { key: 'arrivedAt', label: 'Arrived' },
  { key: 'joinedCompanyAt', label: 'Joined company' },
] as const;

export function travelProgress(travel: Record<string, unknown> | null | undefined) {
  return [...travelMilestones].reverse().find(item => travel?.[item.key])?.label ?? 'Not started';
}

export function DeploymentDialog({ applicationId, deployment, onClose, onSaved }: { applicationId: string; deployment: any; onClose: () => void; onSaved: () => void }): JSX.Element {
  const [form, setForm] = useState({
    status: deployment?.status || 'PENDING',
    sentToCompanyAt: deployment?.sentToCompanyAt ?? '',
    sentTo: deployment?.sentTo || '',
    departedNepalAt: deployment?.departedNepalAt ?? '',
    flightReference: deployment?.flightReference || '',
    arrivedAt: deployment?.arrivedAt ?? '',
    joinedCompanyAt: deployment?.joinedCompanyAt ?? '',
    notes: deployment?.notes || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    for (let index = 1; index < travelMilestones.length; index++) {
      const earlier = travelMilestones[index - 1];
      const later = travelMilestones[index];
      if (form[earlier.key] && form[later.key] && Date.parse(form[later.key]) < Date.parse(form[earlier.key])) {
        setError(later.label + ' must be on or after ' + earlier.label.toLowerCase() + '. Check the dates and try again.');
        return;
      }
    }
    setBusy(true);
    setError('');
    try {
      await api(`/intake/applications/${applicationId}/deployment`, { method: 'PUT', body: {
        status: form.status,
        sentToCompanyAt: form.sentToCompanyAt || null,
        sentTo: form.sentTo || null,
        departedNepalAt: form.departedNepalAt || null,
        flightReference: form.flightReference || null,
        arrivedAt: form.arrivedAt || null,
        joinedCompanyAt: form.joinedCompanyAt || null,
        notes: form.notes || null,
      } });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Update travel" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 grid gap-4 sm:grid-cols-2">
        {travelMilestones.map(({key, label}, index) => (
          <div key={key} className="rounded-lg border border-line bg-surface p-3">
            <label className="title-4 flex flex-col gap-1">
              {index + 1}. {label}
              <span className="caption-5 text-muted">{form[key] ? 'Recorded' : 'Not recorded'}</span>
              <NepalDateTime value={form[key]} onChange={value => set(key, value)} />
            </label>
          </div>
        ))}
        <label className="title-4 flex flex-col gap-1">Sent to<input value={form.sentTo} onChange={(e) => set('sentTo', e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Flight reference<input value={form.flightReference} onChange={(e) => set('flightReference', e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Notes<textarea rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} className={controlClass} /></label>
        {error && <p role="alert" className="body-6 text-danger sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save travel details'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
