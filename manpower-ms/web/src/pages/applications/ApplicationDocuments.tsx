import { DateInput } from '../../components/DateInput';
import { dateInputValue } from '../../lib/dates';
import { statusLabel } from '../../lib/labels';
import { useEffect, useState, type FormEvent, type JSX } from 'react';
import { Button } from '../../components/Button';
import { api, downloadFile, previewFile, uploadFile } from '../../lib/api';
import { controlClass, Dialog } from '../shared/pageLayout';
import { errorText } from '../shared/displayValues';

export function validityLabel(expiry:string){
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kathmandu'}).format(new Date());
  const days=(Date.parse(expiry.slice(0,10))-Date.parse(today))/86400000;
  return days<0?'Expired':days<=30?'Ends soon':'Valid';
}

export function DocumentPreview({ fileId, title, onClose }: { fileId: number; title: string; onClose: () => void }): JSX.Element {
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

export function DocumentThumbnail({ fileId, mimeType, title, onClick }: { fileId: number; mimeType?: string; title: string; onClick: () => void }): JSX.Element {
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
    if (doc) documents.push({ id: `candidate-${doc.id}`, documentType: use.purpose || doc.documentType, documentNumber: null, issueDate: null, expiryDate: null, verificationStatus: null, versionNumber: doc.versionNumber, isCurrent: doc.isCurrent, storedFileId: doc.storedFileId, storedFile: doc.storedFile, uploadedAt: doc.uploadedAt, source: 'Candidate' });
  }
  const passport = data.usedPassport;
  if (passport?.storedFile && !documents.some((doc: any) => doc.storedFileId === passport.storedFile.id)) documents.push({ id: `passport-${passport.id}`, documentType: 'Passport', documentNumber: null, issueDate: passport.issueDate, expiryDate: passport.expiryDate, verificationStatus: null, versionNumber: 1, isCurrent: passport.isCurrent, storedFileId: passport.storedFile.id, storedFile: passport.storedFile, source: 'Candidate passport' });
  return documents;
}

const requiredDocumentStages: { type: string; label: string; stage: (data: any) => boolean }[] = [
  { type: 'PASSPORT', label: 'Passport', stage: () => true },
  { type: 'PCC', label: 'Police clearance', stage: (data) => Boolean(data.selectedJobPostingId) },
  { type: 'MEDICAL', label: 'Medical certificate', stage: (data) => Boolean(data.selectedJobPostingId) },
  { type: 'OFFER', label: 'Offer letter', stage: (data) => (data.interviews ?? []).some((item: any) => !/^(not[ _-]|un|reject|fail|declin)/i.test((item.result ?? '').trim()) && /pass|select|success|accept/i.test(item.result ?? '')) },
  { type: 'WORK PERMIT', label: 'Work permit', stage: (data) => (data.documents ?? []).some((doc: any) => /offer/i.test(doc.documentType) && doc.verificationStatus === 'VERIFIED') },
];

function matchesDocumentType(documentType: string, required: string) {
  const type = documentType.trim().toUpperCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (required === 'PCC') return /\bPCC\b|POLICE (REPORT|CLEARANCE)/.test(type);
  return type.includes(required);
}

export function documentProgress(data: any, today = dateInputValue(new Date())) {
  const documents = applicationDocuments(data);
  const required = requiredDocumentStages.filter(item => item.stage(data));
  const needsAttention = required.flatMap(item => {
    let reason: string;
    if (item.type === 'PASSPORT') {
      const passport = data.usedPassport;
      if (!passport?.storedFile?.id) reason = 'Select a passport with a file';
      else if (!passport.expiryDate) reason = 'Expiry date missing';
      else if (String(passport.expiryDate).slice(0, 10) < today) reason = 'Expired';
      else if (passport.issueDate && String(passport.issueDate).slice(0, 10) > today) reason = 'Not valid yet';
      else return [];
    } else {
      const current = documents.filter(doc => doc.isCurrent && matchesDocumentType(doc.documentType, item.type));
      const unexpired = current.filter(doc => !doc.expiryDate || String(doc.expiryDate).slice(0, 10) >= today);
      const checked = unexpired.filter(doc => doc.verificationStatus === 'VERIFIED');
      const expiryRequired = item.type === 'PCC' || item.type === 'MEDICAL';
      if (checked.some(doc => !expiryRequired || doc.expiryDate)) return [];
      if (!current.length) reason = 'Missing';
      else if (!unexpired.length) reason = 'Expired';
      else if (checked.length && expiryRequired) reason = 'Expiry date missing';
      else if (unexpired.every(doc => doc.verificationStatus === 'REJECTED')) reason = 'Not accepted';
      else reason = 'Awaiting verification';
    }
    return [{ label: item.label, reason }];
  });
  return { documents, required, complete: required.length - needsAttention.length, outstanding: needsAttention.length, needsAttention };
}

const VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'];

export function DocumentUploadDialog({ applicationId, onClose, onSaved }: { applicationId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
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
        {dated && <><label className="title-4 flex flex-col gap-1">Issue date<DateInput value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">Expiry date<DateInput value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={controlClass} /></label></>}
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
