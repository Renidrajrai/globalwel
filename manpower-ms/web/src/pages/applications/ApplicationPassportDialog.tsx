import { statusLabel } from '../../lib/labels';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorState, SkeletonRows } from '../../components/ui';
import { api } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText, dateOnly } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';

export function ApplicationPassportDialog({ applicationId, candidateId, selectedId, onClose, onSaved }: {
  applicationId: string;
  candidateId: number;
  selectedId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const passports = useApiData<{ id: number; issueDate: string; expiryDate: string; status: string; isCurrent: boolean }[]>(
    '/intake/candidates/' + candidateId + '/passports',
  );
  const [selected, setSelected] = useState(selectedId ? String(selectedId) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/intake/applications/' + applicationId + '/passport', { method: 'PATCH', body: { passportId: Number(selected) } });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return <Dialog title="Choose a passport" onClose={() => { if (!busy) onClose(); }}>
    {passports.loading ? <SkeletonRows rows={2} /> : passports.error ? (
      <ErrorState message="Could not load passports. Try again." retry={passports.reload} />
    ) : !passports.data?.length ? (
      <p className="mt-4">No passports are on file. <Link className="underline" to={'/candidates/' + candidateId + '?tab=passports'}>Add a passport</Link></p>
    ) : (
      <form onSubmit={save} className="mt-4 space-y-3">
        <label className="block">Passport
          <select className={controlClass} required value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}>
            <option value="">Choose a passport</option>
            {passports.data.map(passport => <option key={passport.id} value={passport.id} disabled={passport.status !== 'CURRENT' && passport.id !== selectedId}>
              {passport.isCurrent ? 'Current. ' : ''}Issued {dateOnly(passport.issueDate)}. Ends {dateOnly(passport.expiryDate)}. {statusLabel(passport.status)}
            </option>)}
          </select>
        </label>
        {!passports.data.some(passport => passport.status === 'CURRENT') && (
          <p className="text-sm">None of these passports is current and valid. <Link className="underline" to={'/candidates/' + candidateId + '?tab=passports'}>Add the renewed passport</Link> first.</p>
        )}
        <p className="caption-5 text-muted">Expired and older passports stay in the history but cannot be used.</p>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <Button type="submit" disabled={busy || !selected}>Save passport</Button>
      </form>
    )}
  </Dialog>;
}
