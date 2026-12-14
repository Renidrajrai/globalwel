import { statusLabel } from '../lib/labels';
import { CurrencySelect } from '../components/CurrencySelect';
import { NepalDateTime } from '../components/NepalDateTime';
import { FormBackdrop } from '../components/FormBackdrop';
import { useCallback, useEffect, useState, type FormEvent, type JSX, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ListPage } from '../components/engines';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, Money, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';
import { ApiError, api, downloadFile, previewFile, uploadFile } from '../lib/api';
import { useOne, useResource } from '../lib/useApi';

const controlClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg';
const ROLES = ['CEO', 'STAFF'];
const USER_STATUSES = ['ACTIVE', 'INACTIVE'];
const CANDIDATE_STATUSES = ['ACTIVE', 'INACTIVE'];
const APPLICATION_STATUSES = ['ACTIVE', 'ON_HOLD', 'STOPPED_PENDING_SETTLEMENT', 'CLOSED_SUCCESSFULLY', 'CLOSED_UNSUCCESSFULLY'];
const SOURCE_TYPES = ['DIRECT', 'REFERRED'];
const VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'];

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
}

function candidateName(row: any): string {
  return `${row?.firstName ?? ''} ${row?.lastName ?? ''}`.trim() || row?.candidateCode || 'Candidate';
}

function dateOnly(value: any): string {
  return value ? String(value).slice(0, 10) : '—';
}

function dateTime(value: any): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '—';
}

function AccessDenied(): JSX.Element {
  return <EmptyState title="You do not have access to this page." hint="Ask an administrator if you need access." />;
}

function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (key: string) => void }): JSX.Element {
  return (
    <div className="overflow-x-auto">
    <div role="tablist" aria-label="Sections" className="flex w-max min-w-full flex-nowrap gap-2 border-b border-line pb-2">
      {tabs.map((tab) => (
        <Button
          key={tab.key}
          type="button"
          role="tab"
          size="sm"
          variant={value === tab.key ? 'primary' : 'ghost'}
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </Button>
      ))}
    </div></div>
  );
}

function TabPanel({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return <div role="tabpanel" aria-label={label} className="mt-4">{children}</div>;
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): JSX.Element {
  return (
    <FormBackdrop
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      onClose={onClose}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="rise w-full max-w-lg rounded-2xl border border-line bg-bg p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="heading-6">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-muted transition-colors duration-300 ease-weighted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg">×</button>
        </div>
        {children}
      </div>
    </FormBackdrop>
  );
}

function validityLabel(expiry:string){
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kathmandu'}).format(new Date());
  const days=(Date.parse(expiry.slice(0,10))-Date.parse(today))/86400000;
  return days<0?'Expired':days<=30?'Ends soon':'Valid';
}

function applicationLabel(app: any): string {
  return [app?.applicationCode, [app?.candidate?.firstName, app?.candidate?.lastName].filter(Boolean).join(' ')].filter(Boolean).join(' / ') || '-';
}

function DataTable({ headers, minWidth, children }: { headers: string[]; minWidth?: string; children: ReactNode }): JSX.Element {
  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-line">
    <table className={`data-table ${minWidth ?? 'min-w-[36rem]'}`}>
      <thead>
        <tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
      </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function DocumentPreview({ fileId, title, onClose }: { fileId: number; title: string; onClose: () => void }): JSX.Element {
  const [file, setFile] = useState<{ url: string; mimeType: string; fileName: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    previewFile(fileId).then((result) => { if (active) { objectUrl = result.url; setFile(result); } else URL.revokeObjectURL(result.url); })
      .catch((err) => { if (active) setError(errorText(err)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [fileId]);
  return <Dialog title={title} onClose={onClose}>
    <div className="mt-4 grid min-h-64 place-items-center rounded-xl border border-line bg-surface p-3">
      {busy ? <p className="body-6 text-muted">Loading secure preview…</p> : error ? <p role="alert" className="body-6 text-danger">{error}</p> : file?.mimeType.startsWith('image/') ? <img src={file.url} alt={title} className="max-h-[70vh] max-w-full rounded-lg object-contain" /> : file?.mimeType === 'application/pdf' ? <iframe title={title} src={file.url} className="h-[70vh] w-full rounded-lg bg-white" /> : <div className="text-center"><p className="text-sm font-medium text-muted">File</p><p className="title-4 mt-2">{file?.fileName || title}</p><p className="body-6 mt-1 text-muted">Preview is not available for this file type.</p></div>}
    </div>
    <div className="mt-3 flex justify-end gap-2"><Button variant="secondary" onClick={() => void downloadFile(fileId, file?.fileName || title).catch((err) => setError(errorText(err)))}>Download original</Button><Button variant="ghost" onClick={onClose}>Close</Button></div>
  </Dialog>;
}

function DocumentThumbnail({ fileId, mimeType, title, onClick }: { fileId: number; mimeType?: string; title: string; onClick: () => void }): JSX.Element {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    if (mimeType?.startsWith('image/')) previewFile(fileId).then((file) => { objectUrl = file.url; if (active) setUrl(file.url); else URL.revokeObjectURL(file.url); }).catch(() => undefined);
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [fileId, mimeType]);
  return <button type="button" className="grid h-14 w-14 place-items-center overflow-hidden rounded-lg border border-line bg-surface text-xs text-muted" aria-label={`Preview ${title}`} onClick={onClick}>{url ? <img src={url} alt="" className="h-full w-full object-cover" /> : mimeType === 'application/pdf' ? 'PDF' : mimeType?.startsWith('image/') ? '…' : 'File'}</button>;
}

function applicationDocuments(data: any): any[] {
  const documents = (data.documents ?? []).map((doc: any) => ({ ...doc, source: 'Application' }));
  for (const use of data.documentUses ?? []) {
    const doc = use.candidateDocument;
    if (doc) documents.push({ id: `candidate-${doc.id}`, documentType: use.purpose || doc.documentType, documentNumber: null, issueDate: null, expiryDate: null, verificationStatus: 'UPLOADED', versionNumber: doc.versionNumber, isCurrent: doc.isCurrent, storedFileId: doc.storedFileId, storedFile: doc.storedFile, uploadedAt: doc.uploadedAt, source: 'Candidate' });
  }
  const passport = data.usedPassport;
  if (passport?.storedFile && !documents.some((doc: any) => doc.storedFileId === passport.storedFile.id)) documents.push({ id: `passport-${passport.id}`, documentType: 'Passport', documentNumber: null, issueDate: passport.issueDate, expiryDate: passport.expiryDate, verificationStatus: 'UPLOADED', versionNumber: 1, isCurrent: passport.isCurrent, storedFileId: passport.storedFile.id, storedFile: passport.storedFile, source: 'Candidate passport' });
  return documents;
}

const requiredDocumentStages: { type: string; label: string; stage: (data: any) => boolean }[] = [
  { type: 'PASSPORT', label: 'Passport', stage: () => true },
  { type: 'PCC', label: 'Police clearance', stage: (data) => Boolean(data.selectedJobPostingId) },
  { type: 'MEDICAL', label: 'Medical certificate', stage: (data) => Boolean(data.selectedJobPostingId) },
  { type: 'OFFER', label: 'Offer letter', stage: (data) => (data.interviews ?? []).some((item: any) => !/^(not[ _-]|un|reject|fail|declin)/i.test((item.result ?? '').trim()) && /pass|select|success|accept/i.test(item.result ?? '')) },
  { type: 'WORK PERMIT', label: 'Work permit', stage: (data) => (data.documents ?? []).some((doc: any) => /offer/i.test(doc.documentType) && doc.verificationStatus === 'VERIFIED') },
];

function documentProgress(data: any) {
  const documents = applicationDocuments(data);
  const required = requiredDocumentStages.filter((item) => item.stage(data));
  const complete = required.filter((item) => documents.some((doc) => doc.isCurrent && (doc.documentType.toUpperCase().includes(item.type) || (item.type === 'PCC' && /^police (report|clearance)/i.test(doc.documentType))) && ['VERIFIED', 'UPLOADED'].includes(doc.verificationStatus) && (!doc.expiryDate || String(doc.expiryDate).slice(0, 10) >= new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' }))));
  return { documents, required, complete: complete.length, outstanding: required.length - complete.length };
}

function useApiData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }
    let ignore = false;
    setLoading(true);
    setError(null);
    api<{ data: T }>(path)
      .then((result) => {
        if (!ignore) setData(result.data);
      })
      .catch((err) => {
        if (ignore) return;
        setData(null);
        setError(errorText(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [path, tick]);

  return { data, loading, error, reload };
}

type FormFieldDef = {
  name: string;
  label: string;
  type?: 'datetime' | 'text' | 'number' | 'date' | 'select' | 'textarea' | 'hidden' | 'boolean' | 'password';
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  optionsResource?: { resource: string; label: (row: any) => string; value?: (row: any) => string; params?: Record<string, string | number | boolean | undefined> };
};

type FormDef = {
  title: string;
  path: string;
  method?: 'POST' | 'PATCH' | 'PUT';
  submitLabel?: string;
  fields: FormFieldDef[];
  reason?: boolean;
  transform?: (body: Record<string, unknown>) => Record<string, unknown>;
};

function FormField({ field, value, onChange }: { field: FormFieldDef; value: string | boolean; onChange: (value: string | boolean) => void }): JSX.Element {
  const { data: optionsRows } = useResource<any>(field.optionsResource?.resource ?? '', field.optionsResource?.params, 1, 200);

  if (field.type === 'datetime') return <label>{field.label}<NepalDateTime value={String(value)} onChange={onChange} required={field.required} /></label>;
  if (field.name === 'currency') return <label>Currency <CurrencySelect value={String(value)} onChange={e=>onChange(e.target.value)} /></label>;
  if (field.type === 'hidden') return <input type="hidden" value={String(value)} readOnly />;

  if (field.type === 'boolean') {
    return (
      <label className="body-5 flex items-center gap-2">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg" />
        {field.label}
      </label>
    );
  }

  if (field.type === 'textarea') {
    return (
      <div className="flex flex-col gap-2">
        <label className="title-4" htmlFor={'af-' + field.name}>{field.label}</label>
        <textarea id={'af-' + field.name} rows={3} required={field.required} placeholder={field.placeholder} value={String(value)} onChange={(e) => onChange(e.target.value)} className={controlClass} />
      </div>
    );
  }

  if (field.type === 'select') {
    const options = field.options ?? optionsRows.map((row) => ({ value: field.optionsResource?.value?.(row) ?? String(row.id), label: field.optionsResource?.label?.(row) ?? String(row.id) }));
    return (
      <div className="flex flex-col gap-2">
        <label className="title-4" htmlFor={'af-' + field.name}>{field.label}</label>
        <select id={'af-' + field.name} required={field.required} value={String(value)} onChange={(e) => onChange(e.target.value)} className={controlClass}>
          <option value="">Select…</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
    );
  }

  return (
    <label className="title-4 flex flex-col gap-1" htmlFor={'af-' + field.name}>
      {field.label}
      <input
        id={'af-' + field.name}
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'password' ? 'password' : 'text'}
        required={field.required}
        placeholder={field.placeholder}
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
        className={controlClass}
      />
    </label>
  );
}

function ApiFormDialog({ open, form, initial, onClose, onSaved }: { open: boolean; form: FormDef | null; initial?: Record<string, any> | null; onClose: () => void; onSaved?: () => void }): JSX.Element | null {
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formKey = form ? [form.path, form.method ?? 'POST', form.title, form.fields.map((field) => field.name).join(',')].join('|') : '';
  const seedKey = JSON.stringify(initial ?? null);

  useEffect(() => {
    const next: Record<string, string | boolean> = {};
    for (const field of form?.fields ?? []) {
      const raw = initial?.[field.name] ?? (field.name === 'currency' ? 'NPR' : undefined);
      next[field.name] = field.type === 'boolean' ? Boolean(raw) : raw === undefined || raw === null ? '' : String(raw);
    }
    setValues(next);
    setReason('');
    setError('');
  }, [formKey, seedKey]);

  if (!open || !form) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError('');
    const body: Record<string, unknown> = {};
    for (const field of form.fields) {
      const value = values[field.name];
      if (field.type === 'boolean') {
        body[field.name] = Boolean(value);
        continue;
      }
      if (value === '' || value === undefined) {
        if (field.required) {
          setError(`${field.label} is required.`);
          setBusy(false);
          return;
        }
        continue;
      }
      body[field.name] = field.type === 'number' ? Number(value) : value;
    }
    if (form.reason) {
      if (!reason.trim()) {
        setError('Reason is required.');
        setBusy(false);
        return;
      }
      body.reason = reason.trim();
    }
    try {
      await api(form.path, { method: form.method ?? 'POST', body: form.transform ? form.transform(body) : body });
      onClose();
      onSaved?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={form.title} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {form.fields.map((field) => (
            <div key={field.name} className="flex flex-col gap-1">
              <FormField field={field} value={values[field.name] ?? ''} onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />
              {field.help && <p className="caption-5 text-muted">{field.help}</p>}
            </div>
          ))}
        </div>
        {form.reason && (
          <div className="flex flex-col gap-2">
            <label className="title-4" htmlFor="af-reason">Reason</label>
            <textarea id="af-reason" rows={3} required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} className={controlClass} />
          </div>
        )}
        {error && <p role="alert" className="body-6 text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving' : form.submitLabel ?? 'Save'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function CandidatesPage(): JSX.Element {
  const { can } = useAuth();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return (
    <ListPage<any>
      cfg={{
        title: 'Applicants',
        hint: 'Search and manage reusable applicant profiles by code, name, phone and status.',
        resource: 'candidates',
        responsive: true,
        wideSearch: true,
        preserveQuery: true,
        searchPlaceholder: 'Search code, name or phone',
        filters: [{ key: 'status', label: 'Status', type: 'select', options: CANDIDATE_STATUSES.map((value) => ({ value, label: statusLabel(value) })) }],
        columns: [
          { header: 'Applicant', cell: (row: any) => <div><span className="title-4">{candidateName(row)}</span><span className="caption-5 mt-1 block text-muted">{row.candidateCode}</span></div> },
          { header: 'Phone', cell: (row: any) => row.phone || '—' },
          { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
        ],
        rowTo: (row: any) => `/applicants/${row.id}`,
        primary: { label: 'New register applicant', to: '/intake' },
        empty: { title: 'No applicants yet.' },
      }}
    />
  );
}

export function CandidateDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  const { data, loading, error, reload } = useOne<any>('candidates', id);
  const [candidateParams] = useSearchParams();
  const [tab, setTab] = useState(() => candidateParams.get('tab') === 'passports' ? 'passports' : 'applications');
  const [editOpen, setEditOpen] = useState(false);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  if (loading) return <SkeletonRows />;
  if (error || !data) return <ErrorState message={error || 'Candidate not found.'} retry={reload} />;

  const tabs = [{ key: 'applications', label: 'Applications' }, { key: 'passports', label: 'Passports' }];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];

  return (
    <div className="min-w-0">
      <PageHeader title={candidateName(data)} hint={data.candidateCode} actions={<><Link className="text-primary underline" to={"/intake?candidateId="+data.id}>New application for this person</Link><Button onClick={() => setEditOpen(true)}>Edit applicant</Button></>} />
      <dl className="mt-2 grid gap-4 sm:grid-cols-2">
        {[
          ['Code', data.candidateCode],
          ['First name', data.firstName],
          ['Last name', data.lastName],
          ['Date of birth', dateOnly(data.dateOfBirth)],
          ['Phone', data.phone || '—'],
          ['Email', data.email || '—'],
          ['Address', data.address || '—'],
          ['Status', <StatusBadge value={data.status} />],
        ].map(([label, value]) => (
          <div key={String(label)} className="border-b border-line pb-3">
            <dt className="caption-5 text-muted">{label}</dt>
            <dd className="body-5 mt-1">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-8" aria-label={active.label}>
        <Tabs tabs={tabs} value={active.key} onChange={setTab} />
        <TabPanel label={active.label}>
          {active.key === 'applications' ? (
            <ListPage<any>
              cfg={{
                title: 'Applications',
                resource: 'applications',
                fixed: { candidateId: id ?? '' },
                embedded: true,
                columns: [
                  { header: 'Application', cell: (row: any) => <span className="title-4">{row.applicationCode}</span> },
                  { header: 'Source', cell: (row: any) => row.sourceType },
                  { header: 'Job', cell: (row: any) => row.selectedJobPosting?.jobTitle?.name || 'Not selected' },
                  { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
                  { header: 'Agreed', cell: (row: any) => <Money amount={row.agreedTotalSnapshot} currency={row.currency} /> },
                ],
                rowTo: (row: any) => `/applications/${row.id}`,
                empty: { title: 'No applications for this applicant.' },
              }}
            />
          ) : (
            <CandidatePassports id={id ?? ''} />
          )}
        </TabPanel>
      </section>
      <ApiFormDialog
        open={editOpen}
        form={{
          title: 'Edit applicant',
          path: `/resource/candidates/${id}`,
          method: 'PATCH',
          fields: [
            { name: 'firstName', label: 'First name', required: true },
            { name: 'lastName', label: 'Last name', required: true },
            { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
            { name: 'phone', label: 'Phone', required: true },
            { name: 'email', label: 'Email' },
            { name: 'address', label: 'Address', type: 'textarea' },
            { name: 'status', label: 'Status', type: 'select', options: CANDIDATE_STATUSES.map((value) => ({ value, label: statusLabel(value) })) },
          ],
        }}
        initial={data}
        onClose={() => setEditOpen(false)}
        onSaved={reload}
      />
    </div>
  );
}

function CandidatePassports({ id }: { id: string }): JSX.Element {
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

export function ApplicationsPage(): JSX.Element {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const pageSize = 20;
  const { data: rows, total, loading, error, reload } = useResource<any>('applications', { q: q.trim() || undefined, status: status || undefined, sourceType: sourceType || undefined }, page, pageSize);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0">
      <PageHeader
        title="Applications"
        hint="Find applications by code, status or source and follow recruitment progress."
        actions={<Button onClick={() => navigate('/intake')}>New register applicant</Button>}
      />
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="title-4 flex w-full flex-col gap-1 sm:min-w-[24rem] sm:flex-1">
          Search
          <input value={q} placeholder="Search by name, phone or code" onChange={(e) => { setQ(e.target.value); setPage(1); }} className={controlClass} />
        </label>
        <label className="title-4 flex w-full flex-col gap-1 sm:w-48">
          Status
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={controlClass}>
            <option value="">All</option>
            {APPLICATION_STATUSES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </label>
        <label className="title-4 flex w-full flex-col gap-1 sm:w-48">
          Source
          <select value={sourceType} onChange={(e) => { setSourceType(e.target.value); setPage(1); }} className={controlClass}>
            <option value="">All</option>
            {SOURCE_TYPES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </label>
        {(q || status || sourceType) && <Button variant="ghost" size="sm" onClick={() => { setQ(''); setStatus(''); setSourceType(''); setPage(1); }}>Clear filters</Button>}
      </div>
      <div className="mt-4">
        {loading ? <SkeletonRows rows={10} /> : error && !rows.length ? <ErrorState message={error} retry={reload} /> : !rows.length ? <EmptyState title="No applications yet." /> : (
          <DataTable headers={['Application', 'Source', 'Selected posting', 'Status', 'Agreed', 'Closed']}>
            {rows.map((row: any) => (
              <tr key={row.id} className="border-t border-line">
                <td className="body-6 p-3"><div><Link className="title-4 underline" to={`/applications/${row.id}`}>{candidateName(row.candidate)}</Link><span className="caption-5 mt-1 block text-muted">{row.applicationCode}</span></div></td>
                <td className="body-6 p-3">{statusLabel(row.sourceType)}</td>
                <td className="body-6 p-3">{row.selectedJobPosting?.jobTitle?.name || <span className="text-muted">Not selected</span>}</td>
                <td className="body-6 p-3"><StatusBadge value={row.status} /></td>
                <td className="body-6 p-3"><Money amount={row.agreedTotalSnapshot} currency={row.currency} /></td>
                <td className="body-6 p-3">{dateOnly(row.closedAt)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>
      {rows.length > 0 && (
        <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
          <span className="caption-5 text-muted">Page {page} of {pageCount} · {total} total</span>
          <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}

export function ApplicationDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return <ApplicationDetail id={id ?? ''} />;
}

export function ApplicationWorkspacePage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return <ApplicationDetail id={id ?? ''} workspace />;
}

function ApplicationDetail({ id, workspace = false }: { id: string; workspace?: boolean }): JSX.Element {
  const { isCeo } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, loading, error, reload } = useApiData<any>(`/intake/applications/${id}`);
  const { data: summary, reload: reloadSummary } = useApiData<any>(`/finance/application/${id}`);
  const { data: referralPartner } = useOne<any>('referral-partners', data?.referralPartnerId ? String(data.referralPartnerId) : undefined);

  const [tab, setTab] = useState(() => {
    const requested = searchParams.get('tab');
    if (requested === 'documents') return 'documents';
    if (['interviews', 'deployment', 'recruitment'].includes(requested ?? '')) return 'recruitment';
    if (['finance', 'settlement', 'commission'].includes(requested ?? '')) return 'finance';
    return 'overview';
  });

  const [statusOpen, setStatusOpen] = useState(false);
  const [postingOpen, setPostingOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);
  const [candidateDocumentOpen, setCandidateDocumentOpen] = useState(false);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [deploymentOpen, setDeploymentOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [commissionPaymentOpen, setCommissionPaymentOpen] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<any>(null);
  const [actionError, setActionError] = useState('');

  if (loading) return <SkeletonRows />;
  if (error || !data) return <ErrorState message={error || 'Application not found.'} retry={reload} />;

  const preferences: any[] = data.preferences ?? [];
  const installments: any[] = data.paymentPlan?.installments ?? [];
  const payments: any[] = data.payments ?? [];
  const charges: any[] = data.additionalCharges ?? [];
  const documentSummary = documentProgress(data);
  const documents: any[] = documentSummary.documents;
  const interviews: any[] = data.interviews ?? [];

  const nextInterview = interviews
    .filter((item) => item.scheduledAt && !item.completedAt && new Date(item.scheduledAt).getTime() >= Date.now())
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
  const latestCompletedInterview = interviews
    .filter((item) => item.completedAt)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())[0];
  const refundsPaid = (data.settlement?.refunds ?? []).reduce((total: number, item: any) => total + centsOf(item.amountRefunded), 0);
  const refundRemaining = Math.max(centsOf(data.settlement?.refundDue) - refundsPaid, 0);
  const postingLabel = (postingId: any) => preferences.find((item) => item.jobPostingId === postingId)?.jobPosting?.jobTitle?.name || '—';

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'documents', label: 'Documents' },
    { key: 'recruitment', label: 'Recruitment' },
    { key: 'finance', label: 'Finance' },
  ];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];

  const steps = [
    { label: 'Add the passport', done: Boolean(data.usedPassportId), action: () => setPassportOpen(true) },
    { label: 'Choose the final job', done: Boolean(data.selectedJobPostingId), action: () => workspace && preferences.length ? setPostingOpen(true) : navigate('/applications/' + id + '/stats?tab=recruitment') },
    { label: 'Create the payment plan', done: Boolean(data.paymentPlan), action: () => workspace ? setTab('finance') : navigate('/applications/' + id + '/stats?tab=finance') },
    { label: 'Add or renew documents', done: documentSummary.outstanding === 0, action: () => workspace ? setTab('documents') : navigate('/applications/' + id + '/stats?tab=documents') },
    { label: nextInterview ? 'Open the interview' : 'Schedule the interview', done: Boolean(latestCompletedInterview), action: () => {
      if (workspace && !nextInterview && preferences.length) setInterviewOpen(true);
      else if (workspace) setTab('recruitment');
      else navigate('/applications/' + id + '/stats?tab=interviews');
    } },
    { label: 'Mark as sent to company', done: Boolean(data.deployment?.sentToCompanyAt), action: () => setDeploymentOpen(true) },
    { label: 'Add travel details', done: Boolean(data.deployment?.departedNepalAt), action: () => setDeploymentOpen(true) },
  ];
  const next = steps.find(step => !step.done);

  async function createPaymentPlan() {
    setActionError('');
    try {
      await api(`/finance/applications/${id}/payment-plan`, { method: 'POST' });
      reload();
      reloadSummary();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  async function approveSettlement(settlementId: any) {
    setActionError('');
    try {
      await api(`/finance/settlements/${settlementId}/approve`, { method: 'POST' });
      reload();
      reloadSummary();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  return (
    <div className="min-w-0">
      {workspace && (
        <Link className="caption-4 mb-3 inline-flex text-muted hover:text-fg" to={`/applications/${id}`}>
          Back to application overview
        </Link>
      )}

      <PageHeader
        title={data.applicationCode}
        hint={`${candidateName(data.candidate)} · ${statusLabel(data.status)}`}
        actions={(
          <div className="flex flex-wrap gap-2">
            {!workspace && <Button variant="secondary" onClick={() => navigate(`/applications/${id}/stats`)}>Application stats</Button>}
            <details className="rounded-lg border border-line p-2"><summary className="cursor-pointer text-sm">More actions</summary>{!data.closedAt && !data.status.startsWith("CLOSED_") && <Button type="button" variant="ghost" size="sm" onClick={() => setPassportOpen(true)}>Choose passport</Button>}<Button type="button" size="sm" variant="ghost" onClick={() => setStatusOpen(true)}>Change status</Button></details>
          </div>
        )}
      />

      {actionError && <p role="alert" className="body-6 mb-4 text-danger">{actionError}</p>}
      <section className="my-4 rounded-xl border border-line bg-surface p-4">
        <h2 className="title-3">Next step</h2>
        {next ? <Button type="button" className="mt-2" onClick={next.action}>{next.label}</Button> : <p>Everything is done</p>}
        <ul className="mt-3 space-y-1">{steps.map(step => <li key={step.label}><span aria-hidden="true">{step.done ? "✓ " : "○ "}</span><span className="sr-only">{step.done ? "Done. " : "Pending. "}</span>{step.label}</li>)}</ul>
      </section>

      {!workspace && (
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="title-3">Applicant</h2>
            <dl className="mt-3 grid gap-x-5 sm:grid-cols-2">
              {[
                ['Candidate', <Link className="text-primary underline-offset-2 hover:underline" to={`/candidates/${data.candidateId}`}>{candidateName(data.candidate)}</Link>],
                ['Application code', data.applicationCode],
                ['Status', <StatusBadge value={data.status} />],
                ['Applied', dateTime(data.appliedAt)],
                ['Passport expiry', data.usedPassport ? dateOnly(data.usedPassport.expiryDate) : 'No passport selected'],
                ['Source', statusLabel(data.sourceType)],
                ...(data.sourceType === 'REFERRED' ? [['Referred by', referralPartner?.name || '—']] : []),
              ].map(([label, value]) => (
                <div key={String(label)} className="border-b border-line py-2">
                  <dt className="caption-5 text-muted">{label}</dt>
                  <dd className="body-5 mt-1">{value}</dd>
                </div>
              ))}
            </dl>
            {data.holdReason && <p className="body-6 mt-3 text-muted">Hold reason: {data.holdReason}</p>}
          </section>

          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="title-3">Recruitment progress</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><dt className="caption-5 text-muted">Current stage</dt><dd className="body-5 mt-1">{statusLabel(data.deployment?.status || data.status)}</dd></div>
              <div><dt className="caption-5 text-muted">Documents</dt><dd className="body-5 mt-1">{documentSummary.complete} completed · {documentSummary.outstanding} outstanding</dd></div>
              <div><dt className="caption-5 text-muted">Interview</dt><dd className="body-5 mt-1">{nextInterview ? `Next: ${nextInterview.roundType} · ${dateTime(nextInterview.scheduledAt)}` : latestCompletedInterview ? `Last result: ${latestCompletedInterview.result || 'Completed'}` : 'No interview scheduled'}</dd></div>
              <div><dt className="caption-5 text-muted">Travel</dt><dd className="body-5 mt-1">{data.deployment?.status || 'Not started'}</dd></div>
            </dl>
            <Link className="body-6 mt-4 inline-flex text-primary underline-offset-2 hover:underline" to={`/applications/${id}/stats`}>Open application workspace</Link>
          </section>

          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="title-3">Job and agreed price</h2>
            <p className="body-5 mt-3">{data.selectedJobPosting?.jobTitle?.name || 'Job not selected'}</p>
            {data.selectedJobPosting?.demand?.link && <p className="caption-5 mt-1 text-muted">{data.selectedJobPosting.demand.link.company?.name} · {data.selectedJobPosting.demand.link.agency?.name}</p>}
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><dt className="caption-5 text-muted">Base job price</dt><dd className="title-3 mt-1">{data.selectedJobPosting?.jobTitle?.name && data.agreedBaseAmount != null ? <>{data.selectedJobPosting.jobTitle.name} · <Money amount={data.agreedBaseAmount} currency={data.currency} /></> : "-"}</dd></div>
              <div><dt className="caption-5 text-muted">Total payable</dt><dd className="title-3 mt-1"><Money amount={summary?.totalPayable ?? data.agreedTotalSnapshot} currency={data.currency} /></dd></div>
            </dl>
            {(data.priceComponents ?? []).length > 0 && (
              <div className="mt-3 divide-y divide-line border-t border-line pt-2">
                {data.priceComponents.map((item: any) => (
                  <div key={item.id} className="body-6 flex justify-between gap-3 py-2">
                    <span>{item.componentName}</span>
                    <Money amount={item.amount} currency={item.currency} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="title-3">Additional charges</h2>
            {charges.length ? (
              <div className="mt-3 divide-y divide-line">
                {charges.map((charge: any) => (
                  <div key={charge.id} className="flex justify-between gap-3 py-2">
                    <span className="body-6">{charge.description} <span className="caption-5 text-muted">· {charge.status.toLowerCase()}</span></span>
                    <Money amount={charge.amount} currency={charge.currency} />
                  </div>
                ))}
              </div>
            ) : <p className="body-6 mt-3 text-muted">No additional charges.</p>}
            <div className="mt-3 border-t border-line pt-3">
              <div className="flex justify-between gap-3">
                <span className="body-6">Approved charge total</span>
                <Money amount={summary?.additionalCharges ?? 0} currency={data.currency} />
              </div>
            </div>
            <Link className="body-6 mt-3 inline-flex text-primary underline-offset-2 hover:underline" to={`/applications/${id}/stats?tab=finance`}>View Finance</Link>
          </section>
        </div>
      )}

      {workspace && (
        <section className="mt-5" aria-label="Application workspace">
          <Tabs
            tabs={tabs}
            value={active.key}
            onChange={(next) => {
              setTab(next);
              navigate(`/applications/${id}/stats?tab=${encodeURIComponent(next)}`, { replace: true });
            }}
          />

          <TabPanel label={active.label}>
            {active.key === 'overview' && (
              <div className="space-y-4">
                {data.holdReason && (
                  <div className="rounded-lg border border-line bg-soft-matcha px-4 py-3">
                    <p className="text-sm font-semibold text-fg">Application on hold</p>
                    <p className="mt-1 text-sm text-muted">{data.holdReason}</p>
                  </div>
                )}

                <section className="rounded-xl border border-line bg-surface p-5">
                  <h2 className="text-base font-semibold text-fg">Applicant</h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div><p className="text-xs text-muted">Name</p><Link to={`/candidates/${data.candidateId}`} className="mt-1 inline-block text-sm font-semibold text-primary hover:underline">{candidateName(data.candidate)}</Link></div>
                    <div><p className="text-xs text-muted">Applicant code</p><p className="mt-1 text-sm font-medium text-fg">{data.candidate?.candidateCode || '-'}</p></div>
                    <div><p className="text-xs text-muted">Applied on</p><p className="mt-1 text-sm font-medium text-fg">{dateTime(data.appliedAt)}</p></div>
                    <div><p className="text-xs text-muted">Source</p><p className="mt-1 text-sm font-medium text-fg">{data.sourceType === 'REFERRED' ? `Referred by ${referralPartner?.name || '—'}` : 'Direct'}</p></div>
                    <div><p className="text-xs text-muted">Passport</p><p className="mt-1 text-sm font-medium text-fg">{data.usedPassport ? `Expires ${dateOnly(data.usedPassport.expiryDate)}` : 'No passport selected'}</p></div>
                    <div><p className="text-xs text-muted">Application status</p><div className="mt-1"><StatusBadge value={data.status} /></div></div>
                  </div>
                </section>

                <section className="rounded-xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-fg">Job information</h2>
                      <p className="mt-1 text-sm text-muted">The job selected for this application.</p>
                    </div>
                    {!data.selectedJobPostingId && preferences.length > 0 && <Button size="sm" onClick={() => setPostingOpen(true)}>Select job</Button>}
                  </div>
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-fg">{data.selectedJobPosting?.jobTitle?.name || 'No job selected yet'}</p>
                    <p className="mt-1 text-sm text-muted">{data.selectedJobPosting?.demand?.link ? `${data.selectedJobPosting.demand.link.company?.name || '—'} · ${data.selectedJobPosting.demand.link.agency?.name || '—'}` : 'Company and agency not yet assigned'}</p>
                  </div>
                  {data.selectedJobPostingId && (
                    <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                      <div><p className="text-xs text-muted">Agreed base price</p><p className="mt-1 text-sm font-semibold text-fg"><Money amount={data.agreedBaseAmount} currency={data.currency} /></p></div>
                      <div><p className="text-xs text-muted">Total agreed amount</p><p className="mt-1 text-sm font-semibold text-fg"><Money amount={summary?.totalPayable ?? data.agreedTotalSnapshot} currency={data.currency} /></p></div>
                    </div>
                  )}
                </section>

                {preferences.length > 0 && (
                  <details className="rounded-xl border border-line bg-surface">
                    <summary className="list-none cursor-pointer px-5 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">Job preferences ({preferences.length})</summary>
                    <div className="divide-y divide-line border-t border-line px-5">
                      {preferences.slice().sort((a, b) => a.preferenceOrder - b.preferenceOrder).map((item: any) => (
                        <div key={item.jobPostingId} className="flex flex-wrap items-center gap-3 py-3">
                          <span className="shrink-0 text-xs font-medium text-muted">Job choice {item.preferenceOrder}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-fg">{item.jobPosting?.jobTitle?.name || 'Job posting'}</p>
                            <p className="mt-1 text-xs text-muted">{item.jobPosting?.demand?.link?.company?.name || '—'} · {item.jobPosting?.demand?.link?.agency?.name || '—'}</p>
                          </div>
                          <span className="text-xs text-muted">{item.outcome || 'No outcome recorded'}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}

            {active.key === 'documents' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-fg">Documents</h2>
                    <p className="mt-1 text-sm text-muted">Manage this application's documents and uploaded files.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setCandidateDocumentOpen(true)}>Link existing</Button>
                    <Button size="sm" onClick={() => setDocumentOpen(true)}>Upload document</Button>
                  </div>
                </div>

                {documents.length ? (
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                    {documents.map((doc: any) => {
                      const expired = Boolean(doc.expiryDate && String(doc.expiryDate).slice(0, 10) < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' }));
                      return (
                        <article key={doc.id} className="flex flex-wrap items-start gap-3 p-4">
                          {doc.storedFileId && <DocumentThumbnail fileId={doc.storedFileId} mimeType={doc.storedFile?.mimeType} title={doc.documentType} onClick={() => setPreviewDocument(doc)} />}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-fg">{doc.documentType}</h3>{doc.expiryDate && <span className="rounded-md bg-surface px-2">{validityLabel(doc.expiryDate)}</span>}
                              {doc.isCurrent && <span className="rounded-full bg-soft-matcha px-2 py-0.5 text-xs font-medium text-primary">Current</span>}
                              {expired ? <StatusBadge value="EXPIRED" /> : <StatusBadge value={doc.verificationStatus} />}
                            </div>
                            <p className="mt-1 text-xs leading-5 text-muted">{[doc.documentNumber ? `Number: ${doc.documentNumber}` : null, `Version ${doc.versionNumber}`, `Source: ${doc.source}`].filter(Boolean).join(' · ')}</p>
                            <p className="mt-1 text-xs text-muted">Issued: {dateOnly(doc.issueDate)} · Expires: {dateOnly(doc.expiryDate)}</p>
                          </div>
                          {doc.storedFileId && (
                            <div className="flex shrink-0 flex-wrap gap-1">
                              <Button size="sm" variant="ghost" onClick={() => setPreviewDocument(doc)}>Preview</Button>
                              <Button size="sm" variant="ghost" onClick={() => void downloadFile(doc.storedFileId, doc.storedFile?.originalFileName || doc.documentType).catch((err) => setActionError(errorText(err)))}>Download</Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : <EmptyState title="No documents yet." hint="Upload a document or link one from the applicant's existing records." />}
              </div>
            )}

            {active.key === 'recruitment' && (
              <div className="space-y-6">
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-fg">Interviews</h2>
                      <p className="mt-1 text-sm text-muted">Schedule interviews and record their results.</p>
                    </div>
                    <Button size="sm" onClick={() => setInterviewOpen(true)}>Schedule interview</Button>
                  </div>
                  {interviews.length ? (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                      <DataTable headers={['Interview', 'Date', 'Result', 'Action']} minWidth="min-w-[36rem]">
                        {interviews.map((interview: any) => (
                          <tr key={interview.id} className="border-t border-line">
                            <td className="body-6 p-3">
                              <p className="font-semibold text-fg">{interview.roundType}</p>
                              <p className="mt-1 text-xs text-muted">{postingLabel(interview.jobPostingId)}</p>
                            </td>
                            <td className="body-6 p-3">
                              <p>{dateTime(interview.scheduledAt)}</p>
                              {interview.completedAt && <p className="mt-1 text-xs text-muted">Completed: {dateTime(interview.completedAt)}</p>}
                            </td>
                            <td className="body-6 p-3">
                              {interview.result || 'Pending'}
                              {interview.notes && <p className="mt-1 text-xs text-muted">{interview.notes}</p>}
                            </td>
                            <td className="body-6 p-3"><InterviewUpdateDialog interview={interview} onSaved={reload} /></td>
                          </tr>
                        ))}
                      </DataTable>
                    </div>
                  ) : <div className="mt-4"><EmptyState title="No interviews recorded." hint="Schedule an interview when the applicant is ready." /></div>}
                </section>

                <section className="border-t border-line pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-fg">Travel</h2>
                      <p className="mt-1 text-sm text-muted">Track the applicant's journey from Nepal to joining the company.</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge value={data.deployment?.status || 'PENDING'} />
                      <Button size="sm" variant="secondary" onClick={() => setDeploymentOpen(true)}>Update</Button>
                    </div>
                  </div>

                  <div className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface px-4">
                    {[
                      { label: 'Job selected', done: Boolean(data.selectedJobPostingId), detail: data.selectedJobPosting?.jobTitle?.name || 'No job selected' },
                      { label: 'Documents completed', done: documentSummary.outstanding === 0, detail: `${documentSummary.complete} completed · ${documentSummary.outstanding} outstanding` },
                      { label: 'Sent to company', done: Boolean(data.deployment?.sentToCompanyAt), detail: data.deployment?.sentToCompanyAt ? `${dateTime(data.deployment.sentToCompanyAt)} · ${data.deployment.sentTo || 'Recipient not recorded'}` : 'Not recorded yet' },
                      { label: 'Departed Nepal', done: Boolean(data.deployment?.departedNepalAt), detail: data.deployment?.departedNepalAt ? `${dateTime(data.deployment.departedNepalAt)} · ${data.deployment.flightReference || 'No flight reference'}` : 'Not recorded yet' },
                      { label: 'Arrived', done: Boolean(data.deployment?.arrivedAt), detail: data.deployment?.arrivedAt ? dateTime(data.deployment.arrivedAt) : 'Not recorded yet' },
                      { label: 'Joined company', done: Boolean(data.deployment?.joinedCompanyAt), detail: data.deployment?.joinedCompanyAt ? dateTime(data.deployment.joinedCompanyAt) : 'Not recorded yet' },
                    ].map((item) => (
                      <div key={item.label} className="flex flex-wrap items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-fg">{item.label}</p>
                          <p className="mt-1 text-xs text-muted">{item.detail}</p>
                        </div>
                        <span className={`shrink-0 text-xs font-medium ${item.done ? 'text-primary' : 'text-muted'}`}>{item.done ? 'Completed' : 'Pending'}</span>
                      </div>
                    ))}
                  </div>

                  {data.deployment?.notes && (
                    <details className="mt-3 rounded-lg border border-line bg-surface">
                      <summary className="list-none cursor-pointer px-4 py-3 text-sm font-medium text-fg [&::-webkit-details-marker]:hidden">Travel notes</summary>
                      <p className="whitespace-pre-wrap border-t border-line px-4 py-3 text-sm text-muted">{data.deployment.notes}</p>
                    </details>
                  )}
                </section>
              </div>
            )}

            {active.key === 'finance' && (
              <div className="space-y-5">
                <section>
                  <h2 className="text-base font-semibold text-fg">Payment summary</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {[
                      { label: 'Total payable', value: summary?.totalPayable ?? data.agreedTotalSnapshot },
                      { label: 'Amount received', value: summary?.received ?? '0' },
                      { label: 'Remaining balance', value: summary?.outstanding ?? '0' },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
                        <p className="text-xs text-muted">{item.label}</p>
                        <p className="mt-2 text-lg font-semibold tabular-nums text-fg"><Money amount={item.value} currency={data.currency} /></p>
                      </div>
                    ))}
                  </div>
                </section>

                <div className="flex flex-wrap gap-2">
                  {!data.selectedJobPostingId && <p>This application has no price yet. <Button onClick={()=>preferences.length ? setPostingOpen(true) : setTab("recruitment")}>Choose the final job first</Button></p>}
                {!data.paymentPlan && data.selectedJobPostingId && <Button size="sm" onClick={() => void createPaymentPlan()}>Create payment plan</Button>}
                  <Button size="sm" variant="secondary" onClick={() => setPaymentOpen(true)}>Record payment</Button>
                  <Button size="sm" variant="secondary" onClick={() => setChargeOpen(true)}>Add charge</Button>
                </div>

                <details className="rounded-xl border border-line bg-surface">
                  <summary className="list-none cursor-pointer px-4 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">Installments ({installments.length})</summary>
                  <div className="border-t border-line p-3">
                    {installments.length ? (
                      <DataTable headers={['Milestone', 'Amount', 'Due date', 'Status', 'Action']} minWidth="min-w-[40rem]">
                        {installments.map((item: any) => (
                          <tr key={item.id} className="border-t border-line">
                            <td className="body-6 p-3"><p className="font-medium text-fg">{item.milestoneNameSnapshot}</p><p className="mt-1 text-xs text-muted">{item.triggerEventSnapshot || 'No trigger specified'} · {item.percentageSnapshot}%</p></td>
                            <td className="body-6 p-3"><Money amount={item.amountDue} currency={data.currency} /></td>
                            <td className="body-6 p-3">{dateOnly(item.dueDate)}</td>
                            <td className="body-6 p-3"><StatusBadge value={item.status} /></td>
                            <td className="body-6 p-3">{item.triggeredAt ? <span className="text-xs text-muted">Triggered</span> : <InstallmentTriggerDialog installment={item} onSaved={reload} />}</td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : <EmptyState title="No payment parts yet." hint="Create a payment plan to generate payment parts." />}
                  </div>
                </details>

                <details className="rounded-xl border border-line bg-surface">
                  <summary className="list-none cursor-pointer px-4 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">Payments ({payments.length})</summary>
                  <div className="border-t border-line p-3">
                    {payments.length ? (
                      <DataTable headers={['Received', 'Amount', 'Payment details', 'Receipt']} minWidth="min-w-[36rem]">
                        {payments.map((payment: any) => (
                          <tr key={payment.id} className="border-t border-line">
                            <td className="body-6 p-3">{dateTime(payment.receivedAt)}</td>
                            <td className="body-6 p-3 font-semibold"><Money amount={payment.amountReceived} currency={payment.currency} /></td>
                            <td className="body-6 p-3">
                              <p>{payment.paymentMethod || '—'}</p>
                              <p className="mt-1 text-xs text-muted">{payment.transactionReference || 'No reference'}</p>
                              {(payment.allocations ?? []).map((allocation: any, index: number) => {
                                const label = allocation.installmentId
                                  ? installments.find((item: any) => item.id === allocation.installmentId)?.milestoneNameSnapshot
                                  : charges.find((item: any) => item.id === allocation.additionalChargeId)?.description;
                                return <p key={index} className="mt-1 text-xs text-muted">{label || 'Obligation'}: {data.currency} {allocation.amount}</p>;
                              })}
                            </td>
                            <td className="body-6 p-3">{payment.receiptFileId ? <Button size="sm" variant="ghost" onClick={() => void downloadFile(payment.receiptFileId, 'receipt')}>Download</Button> : '—'}</td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : <EmptyState title="No payments recorded." />}
                  </div>
                </details>

                <details className="rounded-xl border border-line bg-surface">
                  <summary className="list-none cursor-pointer px-4 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">Additional charges ({charges.length})</summary>
                  <div className="border-t border-line p-3">
                    {charges.length ? (
                      <DataTable headers={['Description', 'Amount', 'Status', 'Charged', 'Action']} minWidth="min-w-[36rem]">
                        {charges.map((charge: any) => (
                          <tr key={charge.id} className="border-t border-line">
                            <td className="body-6 p-3">{charge.description}</td>
                            <td className="body-6 p-3"><Money amount={charge.amount} currency={charge.currency} /></td>
                            <td className="body-6 p-3"><StatusBadge value={charge.status} /></td>
                            <td className="body-6 p-3">{dateTime(charge.chargedAt)}</td>
                            <td className="body-6 p-3"><ChargeStatusDialog charge={charge} onSaved={() => { reload(); reloadSummary(); }} /></td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : <EmptyState title="No additional charges." />}
                  </div>
                </details>

                {isCeo && (
                  <>
                    <details className="rounded-xl border border-line bg-surface">
                      <summary className="list-none cursor-pointer px-4 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
                        Settlement and refunds{data.settlement?.status ? ` · ${statusLabel(data.settlement.status)}` : ''}
                      </summary>
                      <div className="space-y-4 border-t border-line p-4">
                        {data.settlement ? (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {[
                                { label: 'Total received', value: data.settlement.totalReceivedSnapshot },
                                { label: 'Deductions', value: data.settlement.totalDeductions },
                                { label: 'Refund due', value: data.settlement.refundDue },
                                { label: 'Refunds paid', value: (refundsPaid / 100).toFixed(2) },
                                { label: 'Remaining refund', value: (refundRemaining / 100).toFixed(2) },
                              ].map((item) => (
                                <div key={item.label}><p className="text-xs text-muted">{item.label}</p><p className="mt-1 text-sm font-semibold text-fg"><Money amount={item.value} currency={data.settlement.currency} /></p></div>
                              ))}
                            </div>
                            <p className="text-sm text-muted">Reason: {data.settlement.reason}</p>
                            {(data.settlement.lines ?? []).length > 0 && (
                              <DataTable headers={['Deduction', 'Description', 'Amount']}>
                                {data.settlement.lines.map((line: any) => (
                                  <tr key={line.id} className="border-t border-line">
                                    <td className="body-6 p-3">{line.deductionType}</td>
                                    <td className="body-6 p-3">{line.description}</td>
                                    <td className="body-6 p-3"><Money amount={line.retainedAmount} currency={line.currency} /></td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                            {(data.settlement.refunds ?? []).length > 0 && (
                              <DataTable headers={['Refunded', 'Amount', 'Method', 'Reference']}>
                                {data.settlement.refunds.map((refund: any) => (
                                  <tr key={refund.id} className="border-t border-line">
                                    <td className="body-6 p-3">{dateTime(refund.refundedAt)}</td>
                                    <td className="body-6 p-3"><Money amount={refund.amountRefunded} currency={refund.currency} /></td>
                                    <td className="body-6 p-3">{refund.paymentMethod || '—'}</td>
                                    <td className="body-6 p-3">{refund.transactionReference || '—'}</td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                            <div className="flex flex-wrap gap-2">
                              {data.settlement.status === 'DRAFT' && <Button size="sm" variant="secondary" onClick={() => setSettlementOpen(true)}>Edit draft</Button>}
                              {data.settlement.status === 'DRAFT' && <Button size="sm" onClick={() => void approveSettlement(data.settlement.id)}>Approve refund calculation</Button>}
                              {data.settlement.status === 'APPROVED' && <Button size="sm" onClick={() => setRefundOpen(true)}>Record refund</Button>}
                            </div>
                          </>
                        ) : (
                          <div>
                            <EmptyState title="No refund calculation recorded." hint="Prepare a refund calculation after receipts are reviewed." />
                            <div className="mt-3"><Button size="sm" onClick={() => setSettlementOpen(true)}>Prepare refund calculation</Button></div>
                          </div>
                        )}
                      </div>
                    </details>

                    <details className="rounded-xl border border-line bg-surface">
                      <summary className="list-none cursor-pointer px-4 py-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">Referral agent payment</summary>
                      <div className="space-y-4 border-t border-line p-4">
                        {data.commission ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div><p className="text-xs text-muted">Agreed agent payment</p><p className="mt-1 text-lg font-semibold text-fg"><Money amount={data.commission.agreedAmount} currency={data.commission.currency} /></p></div>
                              <StatusBadge value={data.commission.status} />
                            </div>
                            <Button size="sm" onClick={() => setCommissionPaymentOpen(true)}>Record agent payment payment</Button>
                            {(data.commission.payments ?? []).length > 0 && (
                              <DataTable headers={['Paid', 'Amount', 'Method', 'Reference']}>
                                {data.commission.payments.map((payment: any) => (
                                  <tr key={payment.id} className="border-t border-line">
                                    <td className="body-6 p-3">{dateTime(payment.paidAt)}</td>
                                    <td className="body-6 p-3"><Money amount={payment.amountPaid} currency={payment.currency} /></td>
                                    <td className="body-6 p-3">{payment.paymentMethod || '—'}</td>
                                    <td className="body-6 p-3">{payment.transactionReference || '—'}</td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                          </>
                        ) : (
                          <div>
                            <EmptyState title="No agent payment recorded." hint="Referral agent payments are visible to CEO users only." />
                            {data.referralPartnerId && <div className="mt-3"><Button size="sm" onClick={() => setCommissionOpen(true)}>Set agent payment</Button></div>}
                          </div>
                        )}
                      </div>
                    </details>
                  </>
                )}
              </div>
            )}
          </TabPanel>
        </section>
      )}

      {previewDocument?.storedFileId && <DocumentPreview fileId={previewDocument.storedFileId} title={previewDocument.documentType} onClose={() => setPreviewDocument(null)} />}

      <ApiFormDialog
        open={statusOpen}
        form={{
          title: 'Change status',
          path: `/intake/applications/${id}/status`,
          method: 'PATCH',
          reason: true,
          fields: [
            { name: 'status', label: 'Status', type: 'select', required: true, options: APPLICATION_STATUSES.filter(value => isCeo || !value.startsWith('CLOSED_')).map(value => ({ value, label: statusLabel(value) })) },
            { name: 'holdReason', label: 'Hold reason' },
            ...(isCeo ? [{ name: 'unpaidApproval', label: 'Why close with unpaid parts? (Completed only)' }, { name: 'noRefundReason', label: 'Why is no refund due? (Not successful only)' }] : []),
          ],
        }}
        initial={{ status: data.status, holdReason: data.holdReason }}
        onClose={() => setStatusOpen(false)}
        onSaved={reload}
      />

      <ApiFormDialog
        open={postingOpen}
        form={{
          title: 'Select job',
          path: `/intake/applications/${id}/select-posting`,
          fields: [{ name: 'jobPostingId', label: 'Preferred job', type: 'select', required: true, options: preferences.map((item: any) => ({ value: String(item.jobPostingId), label: item.jobPosting?.jobTitle?.name || '-' })) }],
        }}
        onClose={() => setPostingOpen(false)}
        onSaved={reload}
      />

      {passportOpen && <ApplicationPassportDialog applicationId={id} candidateId={data.candidateId} selectedId={data.usedPassportId} onClose={() => setPassportOpen(false)} onSaved={() => { setPassportOpen(false); reload(); }} />}
      {documentOpen && <DocumentUploadDialog applicationId={id} onClose={() => setDocumentOpen(false)} onSaved={() => { setDocumentOpen(false); reload(); }} />}

      <ApiFormDialog
        open={candidateDocumentOpen}
        form={{
          title: 'Link applicant document',
          path: `/intake/applications/${id}/candidate-documents`,
          fields: [
            { name: 'candidateDocumentId', label: 'Applicant document', type: 'select', required: true, optionsResource: { resource: 'candidate-documents', label: (row: any) => `${row.documentType} · version ${row.versionNumber}`, params: { candidateId: data.candidateId } } },
            { name: 'purpose', label: 'Purpose' },
          ],
        }}
        onClose={() => setCandidateDocumentOpen(false)}
        onSaved={reload}
      />

      <ApiFormDialog
        open={interviewOpen}
        form={{
          title: 'Schedule interview',
          path: `/intake/applications/${id}/interviews`,
          fields: [
            { name: 'jobPostingId', label: 'Job', type: 'select', required: true, options: preferences.map((item: any) => ({ value: String(item.jobPostingId), label: item.jobPosting?.jobTitle?.name || '-' })) },
            { name: 'roundType', label: 'Round', required: true },
            { name: 'scheduledAt', label: 'Scheduled at', required: true, type: 'datetime' },
            { name: 'result', label: 'Result' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ],
        }}
        onClose={() => setInterviewOpen(false)}
        onSaved={reload}
      />

      {deploymentOpen && <DeploymentDialog applicationId={id} deployment={data.deployment} onClose={() => setDeploymentOpen(false)} onSaved={() => { setDeploymentOpen(false); reload(); }} />}

      {paymentOpen && (
        <PaymentDialog
          applicationId={id}
          currency={data.currency}
          installments={installments}
          charges={charges}
          onClose={() => setPaymentOpen(false)}
          onSaved={() => { setPaymentOpen(false); reload(); reloadSummary(); }}
        />
      )}

      <ApiFormDialog
        open={chargeOpen}
        form={{
          title: 'Add charge',
          path: '/finance/additional-charges',
          fields: [
            { name: 'applicationId', label: 'Application', type: 'hidden' },
            { name: 'description', label: 'Description', required: true },
            { name: 'amount', label: 'Amount', type: 'number', required: true },
            { name: 'currency', label: 'Currency', required: true },
            { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }] },
          ],
        }}
        initial={{ applicationId: id, currency: data.currency, status: 'PENDING' }}
        onClose={() => setChargeOpen(false)}
        onSaved={() => { reload(); reloadSummary(); }}
      />

      {isCeo && (
        <>
          {settlementOpen && <SettlementDraftDialog applicationId={id} currency={data.currency} received={summary?.received ?? '0'} settlement={data.settlement} onClose={(saved) => { setSettlementOpen(false); if (saved) { reload(); reloadSummary(); } }} />}
          <ApiFormDialog
            open={refundOpen}
            form={{
              title: 'Record refund',
              path: '/finance/refund-payments',
              fields: [
                { name: 'settlementId', label: 'Refund calculation', type: 'hidden' },
                { name: 'amountRefunded', label: 'Amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'paymentMethod', label: 'Payment method' },
                { name: 'transactionReference', label: 'Transaction reference' },
                { name: 'refundedAt', label: 'Refunded at', type: 'datetime' },
              ],
            }}
            initial={{ settlementId: data.settlement?.id, currency: data.settlement?.currency }}
            onClose={() => setRefundOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
          <ApiFormDialog
            open={commissionOpen}
            form={{
              title: 'Set agent payment',
              path: '/finance/commissions',
              fields: [
                { name: 'applicationId', label: 'Application', type: 'hidden' },
                { name: 'referralPartnerId', label: 'Partner', type: 'hidden' },
                { name: 'agreedAmount', label: 'Agreed amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'notes', label: 'Notes', type: 'textarea' },
              ],
            }}
            initial={{ applicationId: id, referralPartnerId: data.referralPartnerId, currency: data.currency }}
            onClose={() => setCommissionOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
          <ApiFormDialog
            open={commissionPaymentOpen}
            form={{
              title: 'Record agent payment payment',
              path: `/finance/commissions/${data.commission?.id}/payments`,
              fields: [
                { name: 'amountPaid', label: 'Amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'paymentMethod', label: 'Payment method' },
                { name: 'transactionReference', label: 'Transaction reference' },
                { name: 'paidAt', label: 'Paid at', type: 'datetime' },
              ],
            }}
            initial={{ currency: data.commission?.currency }}
            onClose={() => setCommissionPaymentOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
        </>
      )}
    </div>
  );
}

function InterviewUpdateDialog({ interview, onSaved }: { interview: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Update</Button>
      <ApiFormDialog
        open={open}
        form={{
          title: `Update interview · ${interview.roundType}`,
          path: `/intake/interviews/${interview.id}`,
          method: 'PATCH',
          fields: [
            { name: 'completedAt', label: 'Completed at', type: 'datetime' },
            { name: 'result', label: 'Result' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ],
        }}
        initial={{ completedAt: interview.completedAt ?? '', result: interview.result, notes: interview.notes }}
        onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); onSaved(); }}
      />
    </>
  );
}

function ChargeStatusDialog({ charge, onSaved }: { charge: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return <><Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Update</Button><ApiFormDialog open={open} form={{ title: `Update charge · ${charge.description}`, path: `/finance/additional-charges/${charge.id}`, method: 'PATCH', fields: [{ name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }] }] }} initial={{ status: charge.status }} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); onSaved(); }} /></>;
}

function InstallmentTriggerDialog({ installment, onSaved }: { installment: any; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Trigger</Button>
      <ApiFormDialog
        open={open}
        form={{
          title: `Trigger installment · ${installment.milestoneNameSnapshot}`,
          path: `/finance/installments/${installment.id}/trigger`,
          fields: [
            { name: 'dueDate', label: 'Due date', type: 'date' },
            { name: 'note', label: 'Note' },
          ],
        }}
        onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); onSaved(); }}
      />
    </>
  );
}

function ApplicationPassportDialog({ applicationId, candidateId, selectedId, onClose, onSaved }: {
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
            {passports.data.map(passport => <option key={passport.id} value={passport.id}>
              {passport.isCurrent ? 'Current. ' : ''}Issued {dateOnly(passport.issueDate)}. Ends {dateOnly(passport.expiryDate)}. {statusLabel(passport.status)}
            </option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <Button type="submit" disabled={busy || !selected}>Save passport</Button>
      </form>
    )}
  </Dialog>;
}

function DocumentUploadDialog({ applicationId, onClose, onSaved }: { applicationId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const [documentType, setDocumentType] = useState('');
  const [otherType,setOtherType] = useState('');
  const dated = ['Passport','Police report','Medical report','Visa','Work permit'].includes(documentType);
  const [documentNumber, setDocumentNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('PENDING');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Choose a document to upload.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const uploaded = await uploadFile(file);
      await api(`/intake/applications/${applicationId}/documents`, {
        method: 'POST',
        body: {
          storedFileId: uploaded.id,
          documentType: documentType === "Other" ? otherType.trim() : documentType,
          documentNumber: documentNumber.trim() || undefined,
          issueDate: dated && issueDate || undefined,
          expiryDate: dated && expiryDate || undefined,
          verificationStatus,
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
    <Dialog title="Upload document" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="title-4 flex flex-col gap-1">Document type<select required value={documentType} onChange={e=>setDocumentType(e.target.value)} className={controlClass}><option value="">Choose a type</option>{["Passport","Police report","Medical report","Photo","Education certificate","Experience letter","Employment contract","Visa","Work permit","Other"].map(t=><option key={t}>{t}</option>)}</select></label>
        {documentType==="Other" && <label>Document name<input required value={otherType} onChange={e=>setOtherType(e.target.value)} className={controlClass}/></label>}
        <label className="title-4 flex flex-col gap-1">Document number<input value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} className={controlClass} /></label>
        {dated && <><label className="title-4 flex flex-col gap-1">Issue date<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Expiry date<input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={controlClass} /></label></>}
        <label className="title-4 flex flex-col gap-1">Verification<select value={verificationStatus} onChange={(e) => setVerificationStatus(e.target.value)} className={controlClass}>{VERIFICATION_STATUSES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}</select></label>
        <label className="title-4 flex flex-col gap-1 sm:col-span-2">File<input required type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={controlClass} /></label>
        {error && <p role="alert" className="body-6 text-danger sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Upload'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeploymentDialog({ applicationId, deployment, onClose, onSaved }: { applicationId: string; deployment: any; onClose: () => void; onSaved: () => void }): JSX.Element {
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

type Allocation = { label: string; installmentId?: number; additionalChargeId?: number; amount: number };

function PaymentDialog({ applicationId, currency, installments, charges, onClose, onSaved }: { applicationId: string; currency: string; installments: any[]; charges: any[]; onClose: () => void; onSaved: () => void }): JSX.Element {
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

type SettlementDraftLine = { deductionType: string; description: string; retainedAmount: string };
const centsOf = (value: string | number | null | undefined) => Math.round(Number(value || 0) * 100);

function SettlementDraftDialog({ applicationId, currency, received, settlement, onClose }: { applicationId: string; currency: string; received: string; settlement?: any; onClose: (saved?: boolean) => void }): JSX.Element {
  const [reason, setReason] = useState(settlement?.reason ?? '');
  const [lines, setLines] = useState<SettlementDraftLine[]>((settlement?.lines ?? []).map((line: any) => ({ deductionType: line.deductionType, description: line.description, retainedAmount: String(line.retainedAmount) })));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const deductions = lines.reduce((total, line) => total + centsOf(line.retainedAmount), 0);
  const refund = centsOf(received) - deductions;
  const updateLine = (index: number, patch: Partial<SettlementDraftLine>) => setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  const valid = reason.trim().length >= 3 && lines.every((line) => line.deductionType.trim().length >= 2 && line.description.trim().length >= 3 && line.retainedAmount !== '' && Number(line.retainedAmount) >= 0) && refund >= 0;
  async function save() {
    setBusy(true); setError('');
    try {
      const body = { ...(settlement ? {} : { applicationId: Number(applicationId), currency }), reason: reason.trim(), lines: lines.map((line) => ({ deductionType: line.deductionType.trim(), description: line.description.trim(), retainedAmount: Number(line.retainedAmount) })) };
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

export function FinancePage(): JSX.Element {
  const { can, isCeo } = useAuth();
  const [tab, setTab] = useState('payments');
  const overviewPath = isCeo ? '/finance/overview' : '';
  const { data: overview, loading: overviewLoading, error: overviewError, reload: reloadOverview } = useApiData<any>(overviewPath);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;

  const tabs = [
    { key: 'plans', label: 'Payment plans' },
    { key: 'stages', label: 'Plan stages' },
    { key: 'application-plans', label: 'Application plans' },
    { key: 'installments', label: 'Payment parts' },
    { key: 'payments', label: 'Payments' },
    { key: 'charges', label: 'Additional charges' },
    { key: 'expense-categories', label: 'Expense categories' },
    ...(isCeo ? [{ key: 'company-expenses', label: 'Company expenses' }, { key: 'settlements', label: 'Refund calculations' }, { key: 'refunds', label: 'Refunds' }, { key: 'commissions', label: 'Agent payments' }, { key: 'overview', label: 'Overview' }] : []),
  ];
  const groups = [{key:'payments',label:'Money received',items:['payments','application-plans','installments','charges']},{key:isCeo?'company-expenses':'expense-categories',label:'Company costs',items:['company-expenses','expense-categories','overview']},...(isCeo?[{key:'refunds',label:'Refunds',items:['refunds','settlements']},{key:'commissions',label:'Agent payments',items:['commissions']},{key:'plans',label:'Settings',items:['plans','stages']}]:[])];
  const group=groups.find(g=>g.items.includes(tab)) || groups[0];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];

  const overviewCurrencies = Array.from(new Set(['received', 'expenses', 'commissions', 'refunds'].flatMap((key) => Object.keys((overview as any)?.[key] ?? {})))).sort();

  return (
    <div>
      <PageHeader title="Finance" hint="Payment plans, receipts, charges and, for CEO users, company costs and refund calculations." />
      <Tabs tabs={groups} value={group.key} onChange={setTab} />
      {group.items.length>1 && <label>Show <select value={active.key} onChange={e=>setTab(e.target.value)}>{tabs.filter(t=>group.items.includes(t.key)).map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select></label>}
      <TabPanel label={active.label}>
        {active.key === 'plans' && (
          <ListPage<any>
            cfg={{
              title: 'Payment plan templates',
              resource: 'payment-plan-templates',
              embedded: true,
              columns: [
                { header: 'Name', cell: (row: any) => row.name },
                { header: 'Currency', cell: (row: any) => row.currency },
                { header: 'Min', cell: (row: any) => <Money amount={row.minTotalAmount} currency={row.currency} /> },
                { header: 'Max', cell: (row: any) => <Money amount={row.maxTotalAmount} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              primary: {
                label: 'New template',
                form: {
                  title: 'New payment plan template',
                  path: '/resource/payment-plan-templates',
                  fields: [
                    { name: 'name', label: 'Name', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'minTotalAmount', label: 'Minimum total', type: 'number' },
                    { name: 'maxTotalAmount', label: 'Maximum total', type: 'number' },
                    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'DRAFT', label: 'DRAFT' }, { value: 'ACTIVE', label: statusLabel('ACTIVE') }] },
                  ],
                },
              },
              rowActions: [{ label: 'Activate', kind: 'post', path: (row: any) => `/finance/payment-plan-templates/${row.id}/activate`, when: (row: any) => row.status !== 'ACTIVE', confirmTitle: 'Activate this template?' }],
              empty: { title: 'No payment plan templates yet.' },
            }}
          />
        )}
        {active.key === 'stages' && (
          <ListPage<any>
            cfg={{
              title: 'Payment plan stages',
              resource: 'payment-plan-stages',
              embedded: true,
              columns: [
                { header: 'Template', cell: (row: any) => row.template?.name || '-' },
                { header: 'Sequence', cell: (row: any) => row.sequenceNumber },
                { header: 'Milestone', cell: (row: any) => row.milestoneName },
                { header: 'Trigger', cell: (row: any) => row.triggerEvent || '—' },
                { header: 'Percentage', cell: (row: any) => `${row.percentage}%` },
              ],
              primary: {
                label: 'Add stage',
                form: {
                  title: 'Add payment plan stage',
                  path: '/resource/payment-plan-stages',
                  fields: [
                    { name: 'paymentPlanTemplateId', label: 'Template', type: 'select', required: true, optionsResource: { resource: 'payment-plan-templates', label: (row: any) => row.name } },
                    { name: 'sequenceNumber', label: 'Sequence', type: 'number', required: true },
                    { name: 'milestoneName', label: 'Milestone', required: true },
                    { name: 'triggerEvent', label: 'Trigger event' },
                    { name: 'percentage', label: 'Percentage', type: 'number', required: true },
                  ],
                },
              },
              empty: { title: 'No plan stages yet.' },
            }}
          />
        )}
        {active.key === 'application-plans' && (
          <ListPage<any>
            cfg={{
              title: 'Application payment plans',
              resource: 'application-payment-plans',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Template', cell: (row: any) => row.template?.name || '-' },
                { header: 'Agreed', cell: (row: any) => <Money amount={row.agreedAmountSnapshot} currency={row.currency} /> },
                { header: 'Created', cell: (row: any) => dateTime(row.createdAt) },
              ],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No application payment plans yet.' },
            }}
          />
        )}
        {active.key === 'installments' && (
          <ListPage<any>
            cfg={{
              title: 'Payment parts',
              resource: 'installments',
              embedded: true,
              columns: [
                { header: 'Plan', cell: (row: any) => applicationLabel(row.paymentPlan?.application) },
                { header: 'Seq', cell: (row: any) => row.sequenceNumber },
                { header: 'Milestone', cell: (row: any) => row.milestoneNameSnapshot },
                { header: 'Trigger', cell: (row: any) => row.triggerEventSnapshot || '—' },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountDue} currency={row.currency ?? 'NPR'} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              rowActions: [{ label: 'Trigger', kind: 'post', path: (row: any) => `/finance/payment parts/${row.id}/trigger`, when: (row: any) => !row.triggeredAt, form: (row: any) => ({ title: `Trigger · ${row.milestoneNameSnapshot}`, path: `/finance/installments/${row.id}/trigger`, fields: [{ name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'note', label: 'Note' }] }) }],
              empty: { title: 'No payment parts yet.' },
            }}
          />
        )}
        {active.key === 'payments' && (
          <ListPage<any>
            cfg={{
              title: 'Payments',
              resource: 'candidate-payments',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Received', cell: (row: any) => dateTime(row.receivedAt) },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountReceived} currency={row.currency} /> },
                { header: 'Method', cell: (row: any) => row.paymentMethod || '—' },
                { header: 'Reference', cell: (row: any) => row.transactionReference || '—' },
              ],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No payments yet.' },
            }}
          />
        )}
        {active.key === 'charges' && (
          <ListPage<any>
            cfg={{
              title: 'Additional charges',
              resource: 'additional-charges',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Description', cell: (row: any) => row.description },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amount} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              primary: {
                label: 'Add charge',
                form: {
                  title: 'Add additional charge',
                  path: '/finance/additional-charges',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', required: true, optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'description', label: 'Description', required: true },
                    { name: 'amount', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }] },
                  ],
                },
              },
              rowActions: [{ label: 'Update status', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: `Update charge · ${row.description}`, path: `/finance/additional-charges/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }] }] }), initial: (row: any) => ({ status: row.status }) }],
              empty: { title: 'No additional charges yet.' },
            }}
          />
        )}
        {active.key === 'expense-categories' && (
          <ListPage<any>
            cfg={{
              title: 'Expense categories',
              resource: 'expense-categories',
              embedded: true,
              columns: [
                { header: 'Name', cell: (row: any) => row.name },
                { header: 'Scope', cell: (row: any) => <StatusBadge value={row.scope} /> },
                { header: 'Parent', cell: (row: any) => row.parentCategoryId ? `#${row.parentCategoryId}` : '—' },
                { header: 'Active', cell: (row: any) => row.active ? 'Yes' : 'No' },
              ],
              primary: isCeo ? {
                label: 'New category',
                form: {
                  title: 'New expense category',
                  path: '/resource/expense-categories',
                  fields: [
                    { name: 'name', label: 'Name', required: true },
                    { name: 'scope', label: 'Scope', type: 'select', required: true, options: [{ value: 'COMPANY', label: 'COMPANY' }, { value: 'APPLICATION', label: 'APPLICATION' }, { value: 'BOTH', label: 'BOTH' }] },
                    { name: 'parentCategoryId', label: 'Parent category', type: 'select', optionsResource: { resource: 'expense-categories', label: (row: any) => row.name } },
                    { name: 'description', label: 'Description', type: 'textarea' },
                    { name: 'active', label: 'Active', type: 'boolean' },
                  ],
                },
              } : undefined,
              empty: { title: 'No expense categories yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'company-expenses' && (
          <ListPage<any>
            cfg={{
              title: 'Company expenses',
              resource: 'company-expenses',
              embedded: true,
              columns: [
                { header: 'Date', cell: (row: any) => dateOnly(row.expenseDate) },
                { header: 'Application', cell: (row: any) => row.applicationId ? applicationLabel(row.application) : '—' },
                { header: 'Description', cell: (row: any) => row.description },
                { header: 'Payee', cell: (row: any) => row.payee || '—' },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amount} currency={row.currency} /> },
                { header: 'Payment', cell: (row: any) => <StatusBadge value={row.paymentStatus} /> },
              ],
              primary: {
                label: 'Record expense',
                form: {
                  title: 'Record company expense',
                  path: '/finance/company-expenses',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'expenseCategoryId', label: 'Category', type: 'select', required: true, optionsResource: { resource: 'expense-categories', label: (row: any) => row.name } },
                    { name: 'description', label: 'Description', required: true },
                    { name: 'payee', label: 'Payee' },
                    { name: 'amount', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'expenseDate', label: 'Expense date', type: 'date', required: true },
                    { name: 'expenseFrequency', label: 'Frequency' },
                    { name: 'paymentStatus', label: 'Payment status', required: true },
                    { name: 'paidAt', label: 'Paid on', type: 'date' },
                    { name: 'paymentMethod', label: 'Payment method' },
                    { name: 'reference', label: 'Reference' },
                  ],
                },
              },
              rowActions: [{ label: 'Open application', kind: 'navigate', to: (row: any) => `/applications/${row.applicationId}`, when: (row: any) => Boolean(row.applicationId) }],
              empty: { title: 'No company expenses yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'settlements' && (
          <ListPage<any>
            cfg={{
              title: 'Refund calculations',
              resource: 'settlements',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Reason', cell: (row: any) => row.reason },
                { header: 'Deductions', cell: (row: any) => <Money amount={row.totalDeductions} currency={row.currency} /> },
                { header: 'Refund due', cell: (row: any) => <Money amount={row.refundDue} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              rowActions: [{ label: 'Approve', kind: 'post', path: (row: any) => `/finance/refund calculations/${row.id}/approve`, when: (row: any) => row.status !== 'APPROVED', confirmTitle: 'Approve this settlement?' }],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No refund calculations yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'refunds' && (
          <ListPage<any>
            cfg={{
              title: 'Refunds',
              resource: 'refund-payments',
              embedded: true,
              columns: [
                { header: 'Refund calculation', cell: (row: any) => row.settlement?.reason || '-' },
                { header: 'Refunded', cell: (row: any) => dateTime(row.refundedAt) },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountRefunded} currency={row.currency} /> },
                { header: 'Method', cell: (row: any) => row.paymentMethod || '—' },
                { header: 'Reference', cell: (row: any) => row.transactionReference || '—' },
              ],
              primary: {
                label: 'Record refund',
                form: {
                  title: 'Record refund',
                  path: '/finance/refund-payments',
                  fields: [
                    { name: 'settlementId', label: 'Refund calculation', type: 'select', required: true, optionsResource: { resource: 'settlements', label: (row: any) => row.reason || '-' } },
                    { name: 'amountRefunded', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'paymentMethod', label: 'Payment method' },
                    { name: 'transactionReference', label: 'Transaction reference' },
                    { name: 'refundedAt', label: 'Refunded at', type: 'datetime' },
                  ],
                },
              },
              empty: { title: 'No refunds yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'commissions' && (
          <ListPage<any>
            cfg={{
              title: 'Partner agent payments',
              resource: 'partner-commissions',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Partner', cell: (row: any) => row.partner?.name || '-' },
                { header: 'Agreed', cell: (row: any) => <Money amount={row.agreedAmount} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              primary: {
                label: 'Set agent payment',
                form: {
                  title: 'Set agent payment',
                  path: '/finance/commissions',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', required: true, optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'referralPartnerId', label: 'Partner', type: 'select', required: true, optionsResource: { resource: 'referral-partners', label: (row: any) => row.name } },
                    { name: 'agreedAmount', label: 'Agreed amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'notes', label: 'Notes', type: 'textarea' },
                  ],
                },
              },
              rowActions: [{ label: 'Record payment', kind: 'post', path: (row: any) => `/finance/agent payments/${row.id}/payments`, form: (row: any) => ({ title: 'Record agent payment payment', path: `/finance/commissions/${row.id}/payments`, fields: [{ name: 'amountPaid', label: 'Amount', type: 'number', required: true }, { name: 'currency', label: 'Currency', required: true }, { name: 'paymentMethod', label: 'Payment method' }, { name: 'transactionReference', label: 'Transaction reference' }, { name: 'paidAt', label: 'Paid at', type: 'datetime' }], submitLabel: 'Record' }) }],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No agent payments yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'overview' && (
          overviewLoading ? <SkeletonRows rows={4} /> : overviewError ? <ErrorState message={overviewError} retry={reloadOverview} /> : overviewCurrencies.length ? (
            <div className="space-y-4">
              <DataTable headers={['Currency', 'Received', 'Expenses', 'Commissions agreed', 'Refunds']}>
                {overviewCurrencies.map((currency) => (
                  <tr key={currency} className="border-t border-line">
                    <td className="body-6 p-3">{currency}</td>
                    <td className="body-6 p-3"><Money amount={overview?.received?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.expenses?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.commissions?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.refunds?.[currency]} currency={currency} /></td>
                  </tr>
                ))}
              </DataTable>
              <p className="body-6 text-muted">Refund calculations recorded: {overview?.settlements ?? 0}</p>
            </div>
          ) : <EmptyState title="No finance activity yet." />
        )}
      </TabPanel>
    </div>
  );
}

export function UsersPage(): JSX.Element {
  const { isCeo } = useAuth();
  const { data, loading, error, reload } = useApiData<any[]>(isCeo ? '/admin/users' : '');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  if (!isCeo) return <AccessDenied />;
  const roleOptions = ROLES.map((value) => ({ value, label: statusLabel(value) }));
  const statusOptions = USER_STATUSES.map((value) => ({ value, label: statusLabel(value) }));

  return (
    <div>
      <PageHeader title="Users" hint="Manage CEO and STAFF accounts and their status." actions={<Button onClick={() => setCreating(true)}>New user</Button>} />
      {loading ? <SkeletonRows rows={4} /> : error ? <ErrorState message={error} retry={reload} /> : (data ?? []).length === 0 ? <EmptyState title="No user accounts yet." /> : (
        <DataTable headers={['Name', 'Email', 'Role', 'Status', 'Last sign in', 'Actions']}>
          {(data ?? []).map((user: any) => (
            <tr key={user.id} className="border-t border-line">
              <td className="body-6 p-3">{user.fullName}</td>
              <td className="body-6 p-3">{user.email}</td>
              <td className="body-6 p-3"><StatusBadge value={user.role} /></td>
              <td className="body-6 p-3"><StatusBadge value={user.status === 'DISABLED' ? 'INACTIVE' : user.status} /></td>
              <td className="body-6 p-3">{dateTime(user.lastLoginAt)}</td>
              <td className="body-6 p-3"><Button size="sm" variant="secondary" onClick={() => setEditing(user)}>Edit</Button></td>
            </tr>
          ))}
        </DataTable>
      )}
      <ApiFormDialog
        open={creating}
        form={{
          title: 'New user',
          path: '/admin/users',
          fields: [
            { name: 'email', label: 'Email', required: true },
            { name: 'fullName', label: 'Full name', required: true },
            { name: 'password', label: 'Password', type: 'password', required: true, help: 'At least 12 characters.' },
            { name: 'role', label: 'Role', type: 'select', required: true, options: roleOptions },
            { name: 'status', label: 'Status', type: 'select', required: true, options: statusOptions },
          ],
          transform: (body) => ({ ...body, ...(body.status === 'INACTIVE' ? { status: 'DISABLED' } : {}) }),
        }}
        initial={{ role: 'STAFF', status: 'ACTIVE' }}
        onClose={() => setCreating(false)}
        onSaved={reload}
      />
      <ApiFormDialog
        open={!!editing}
        form={{
          title: 'Edit user',
          path: `/admin/users/${editing?.id ?? ''}`,
          method: 'PATCH',
          fields: [
            { name: 'fullName', label: 'Full name', required: true },
            { name: 'role', label: 'Role', type: 'select', required: true, options: roleOptions },
            { name: 'status', label: 'Status', type: 'select', required: true, options: statusOptions },
            { name: 'password', label: 'New password', type: 'password', help: 'Leave blank to keep the current password.' },
          ],
          transform: (body) => ({ ...body, ...(body.status === 'INACTIVE' ? { status: 'DISABLED' } : {}) }),
        }}
        initial={editing ? { ...editing, status: editing.status === 'DISABLED' ? 'INACTIVE' : editing.status } : null}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); reload(); }}
      />
    </div>
  );
}

export function AuditPage(): JSX.Element {
  const { isCeo } = useAuth();
  if (!isCeo) return <AccessDenied />;
  return (
    <ListPage<any>
      cfg={{
        title: 'Activity record',
        hint: 'Recorded system activity.',
        resource: 'audit-logs',
        columns: [
          { header: 'When', cell: (row: any) => dateTime(row.occurredAt) },
          { header: 'Actor', cell: (row: any) => row.userId ? `#${row.userId}` : '—' },
          { header: 'Action', cell: (row: any) => row.action },
          { header: 'Entity', cell: (row: any) => row.entityType ? `${row.entityType}${row.entityId ? ` #${row.entityId}` : ''}` : '—' },
        ],
        empty: { title: 'No audit events yet.' },
      }}
    />
  );
}
