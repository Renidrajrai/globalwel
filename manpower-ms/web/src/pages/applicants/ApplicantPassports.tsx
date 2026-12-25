import { DateInput } from '../../components/DateInput';
import { useState, type FormEvent, type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui';
import { api, downloadFile, uploadFile } from '../../lib/api';
import { controlClass, Dialog, DataTable } from '../shared/pageLayout';
import { errorText, dateOnly } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';

type Passport = { id: number; passportNumber?: string | null; issueDate: string; expiryDate: string; storedFileId: number };

export function CandidatePassports({ id }: { id: string }): JSX.Element {
  const { isCeo } = useAuth();
  const { data, loading, error, reload } = useApiData<Passport[]>(`/intake/candidates/${id}/passports`);
  const [editing, setEditing] = useState<Passport | null | undefined>();
  const [scanError, setScanError] = useState('');

  if (loading) return <SkeletonRows rows={3} />;
  if (error) return <ErrorState message={error} retry={reload} />;
  const rows = data ?? [];

  return (
    <div>
      {!rows.length && <EmptyState title="No passports on file." hint="Add a passport to release no-passport holds." />}
      {rows.length > 0 && (
        <DataTable headers={[...(isCeo ? ['Passport Number'] : []), 'Issue Date', 'Expiry Date', 'Passport Scan']}>
          {rows.map((row: Passport) => (
            <tr key={row.id} className="border-t border-line">
              {isCeo && <td className="body-6 p-3">{row.passportNumber}</td>}
              <td className="body-6 p-3">{dateOnly(row.issueDate)}</td>
              <td className="body-6 p-3">{dateOnly(row.expiryDate)}</td>
              <td className="body-6 p-3">
                <Button size="sm" variant="ghost" onClick={() => { setScanError(''); void downloadFile(row.storedFileId, 'passport').catch(err => setScanError(errorText(err))); }}>Download</Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Edit passport</Button>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
      {scanError && <p role="alert" className="text-danger">{scanError}</p>}
      <div className="mt-3"><Button size="sm" onClick={() => setEditing(null)}>Add passport</Button></div>
      {editing !== undefined && <PassportUploadDialog passport={editing} candidateId={id} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); reload(); }} />}
    </div>
  );
}

function PassportUploadDialog({ passport, candidateId, onClose, onSaved }: { passport: Passport | null; candidateId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const { isCeo } = useAuth();
  const [passportNumber, setPassportNumber] = useState(passport?.passportNumber ?? '');
  const [issueDate, setIssueDate] = useState(passport?.issueDate.slice(0, 10) ?? '');
  const [expiryDate, setExpiryDate] = useState(passport?.expiryDate.slice(0, 10) ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!passport && !file) {
      setError('Choose a passport scan.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const uploaded = file ? await uploadFile(file) : null;
      const path = '/intake/candidates/' + candidateId + '/passports';
      await api(passport ? path + '/' + passport.id : path, {
        method: passport ? 'PATCH' : 'POST',
        body: {
          issueDate, expiryDate,
          ...(!passport || passportNumber !== (passport.passportNumber ?? '') ? { passportNumber: passportNumber.trim().toUpperCase() } : {}),
          ...(uploaded ? { storedFileId: uploaded.id } : {}),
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
    <Dialog title={passport ? "Edit passport" : "Add passport"} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        {(!passport || isCeo) && <label className="title-4 flex flex-col gap-1">Passport number<input required minLength={6} value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} className={controlClass} /></label>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="title-4 flex flex-col gap-1">Issue date<DateInput required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={controlClass} /></label>
          <label className="title-4 flex flex-col gap-1">Expiry date<DateInput required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={controlClass} /></label>
        </div>
        <label className="title-4 flex flex-col gap-1">Passport scan{passport && " (leave blank to keep current scan)"}<input required={!passport} type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={controlClass} /></label>
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : passport ? 'Save passport' : 'Add passport'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
