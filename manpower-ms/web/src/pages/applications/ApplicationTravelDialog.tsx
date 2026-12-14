import { NepalDateTime } from '../../components/NepalDateTime';
import { useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { api } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';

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
        <label className="title-4 flex flex-col gap-1">Status<input required value={form.status} onChange={(e) => set('status', e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Sent to company<NepalDateTime value={form.sentToCompanyAt} onChange={value => set('sentToCompanyAt', value)} /></label>
        <label className="title-4 flex flex-col gap-1">Sent to<input value={form.sentTo} onChange={(e) => set('sentTo', e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Departed Nepal<NepalDateTime value={form.departedNepalAt} onChange={value => set('departedNepalAt', value)} /></label>
        <label className="title-4 flex flex-col gap-1">Flight reference<input value={form.flightReference} onChange={(e) => set('flightReference', e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Arrived<NepalDateTime value={form.arrivedAt} onChange={value => set('arrivedAt', value)} /></label>
        <label className="title-4 flex flex-col gap-1">Joined company<NepalDateTime value={form.joinedCompanyAt} onChange={value => set('joinedCompanyAt', value)} /></label>
        <label className="title-4 flex flex-col gap-1">Notes<textarea rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} className={controlClass} /></label>
        {error && <p role="alert" className="body-6 text-danger sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save deployment'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
