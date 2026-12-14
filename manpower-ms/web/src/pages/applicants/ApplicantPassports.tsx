import { useState, type FormEvent, type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, SkeletonRows, StatusBadge } from '../../components/ui';
import { api, uploadFile } from '../../lib/api';
import { useResource } from '../../lib/useApi';
import { controlClass, Dialog, DataTable } from '../shared/pageLayout';
import { errorText, dateOnly } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';

export function CandidatePassports({ id }: { id: string }): JSX.Element {
  const { isCeo } = useAuth();
  const { data, loading, error, reload } = useApiData<any[]>(`/intake/candidates/${id}/passports`);
  const [adding, setAdding] = useState(false);

  if (loading) return <SkeletonRows rows={3} />;
  if (error) return <ErrorState message={error} retry={reload} />;
  const rows = data ?? [];

  return (
    <div>
      {!rows.length && <EmptyState title="No passports on file." hint="Add a passport to release no-passport holds." />}
      {rows.length > 0 && (
        <DataTable headers={['Status', ...(isCeo ? ['Passport number'] : []), 'Current', 'Issue', 'Expiry']}>
          {rows.map((row: any) => (
            <tr key={row.id} className="border-t border-line">
              <td className="body-6 p-3"><StatusBadge value={row.status} /></td>
              {isCeo && <td className="body-6 p-3">{row.passportNumber}</td>}
              <td className="body-6 p-3">{row.isCurrent ? 'Yes' : 'No'}</td>
              <td className="body-6 p-3">{dateOnly(row.issueDate)}</td>
              <td className="body-6 p-3">{dateOnly(row.expiryDate)}</td>
            </tr>
          ))}
        </DataTable>
      )}
      <div className="mt-3"><Button size="sm" onClick={() => setAdding(true)}>Add passport</Button></div>
      {adding && <PassportUploadDialog candidateId={id} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </div>
  );
}

function PassportUploadDialog({ candidateId, onClose, onSaved }: { candidateId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const { data: countries } = useResource<any>('countries', {}, 1, 200);
  const [passportNumber, setPassportNumber] = useState('');
  const [issuingCountryId, setIssuingCountryId] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Choose a passport scan.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const uploaded = await uploadFile(file);
      await api(`/intake/candidates/${candidateId}/passports`, {
        method: 'POST',
        body: { passportNumber: passportNumber.trim().toUpperCase(), issuingCountryId: Number(issuingCountryId), issueDate, expiryDate, storedFileId: uploaded.id },
      });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Add passport" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        <label className="title-4 flex flex-col gap-1">Passport number<input required minLength={6} value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Issuing country<select required value={issuingCountryId} onChange={(e) => setIssuingCountryId(e.target.value)} className={controlClass}><option value="">Select…</option>{(countries ?? []).map((country: any) => <option key={country.id} value={country.id}>{country.name}</option>)}</select></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="title-4 flex flex-col gap-1">Issue date<input required type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Expiry date<input required type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={controlClass} /></label>
        </div>
        <label className="title-4 flex flex-col gap-1">Passport scan<input required type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={controlClass} /></label>
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Add passport'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
