import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';
import { ApiError, api, downloadFile, uploadFile } from '../lib/api';

type Step = 1 | 2 | 3 | 4;
type Candidate = { id: number; candidateCode?: string; firstName?: string; lastName?: string; status?: string };
type Lookup = { found: boolean; candidate?: Candidate; passportId?: number; status?: string };
type Country = { id: number; name: string; iso2: string };
type ReferralPartner = { id: number; name: string };
type IntakeOptions = { countries: Country[]; referralPartners: ReferralPartner[] };
type AvailablePosting = { id: number; label: string; vacancies: number; currency: string; standardAmount: string };
type Passport = { id: number; issueDate: string; expiryDate: string; isCurrent: boolean; status: string; passportNumber?: string };
type UploadedFile = { id: number; originalFileName: string; mimeType: string; fileSize: string };
type ErrorMap = Record<string, string>;

const control = 'body-3 w-full rounded-lg border bg-bg px-3 py-2';
const steps = ['Passport lookup', 'Applicant', 'Passport on file', 'Application'];

function controlClass(error?: string) {
  return `${control} ${error ? 'border-danger' : 'border-line'}`;
}

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function lengthError(value: string, min: number, max: number, label: string) {
  const length = value.trim().length;
  return length < min || length > max ? `${label} must be ${min} to ${max} characters.` : '';
}

function passportNumberError(value: string) {
  return lengthError(value, 6, 30, 'Passport number');
}

function emailError(value: string) {
  const email = value.trim();
  return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : '';
}

function passportDateErrors(issueDate: string, expiryDate: string) {
  const errors: ErrorMap = {};
  if (!isRealDate(issueDate)) errors.issueDate = 'Enter a valid issue date.';
  if (!isRealDate(expiryDate)) errors.expiryDate = 'Enter a valid expiry date.';
  else if (isRealDate(issueDate) && expiryDate <= issueDate) errors.expiryDate = 'Expiry date must be later than the issue date.';
  return errors;
}

function prefixErrors(errors: ErrorMap | undefined, prefix: string) {
  const result: ErrorMap = {};
  for (const [key, value] of Object.entries(errors ?? {})) result[`${prefix}.${key}`] = value;
  return result;
}

function candidateLabel(candidate: Candidate | null) {
  if (!candidate) return 'Applicant';
  if (candidate.firstName || candidate.lastName) return `${candidate.firstName ?? ''} ${candidate.lastName ?? ''}`.trim();
  return `Applicant #${candidate.id}`;
}

function FieldError({ value }: { value?: string }) {
  return value ? <p role="alert" className="caption-5 mt-1 text-danger">{value}</p> : null;
}

export default function IntakePage() {
  const { can, isCeo } = useAuth();
  const allowed = can('CEO', 'STAFF');
  const [step, setStep] = useState<Step>(1);
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookupCountryId, setLookupCountryId] = useState('');
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [existingId, setExistingId] = useState('');
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [newApplicant, setNewApplicant] = useState({
    firstName: '', lastName: '', dateOfBirth: '', phone: '', email: '', address: '',
    passportNumber: '', issueDate: '', expiryDate: '', issuingCountryId: '',
  });
  const [newFile, setNewFile] = useState<File | null>(null);
  const [addPassport, setAddPassport] = useState({ passportNumber: '', issueDate: '', expiryDate: '', issuingCountryId: '' });
  const [addFile, setAddFile] = useState<File | null>(null);
  const [addPassportOpen, setAddPassportOpen] = useState(false);
  const [uploadedPassport, setUploadedPassport] = useState<UploadedFile | null>(null);
  const [passports, setPassports] = useState<Passport[]>([]);
  const [usedPassportId, setUsedPassportId] = useState<number | null>(null);
  const [passportReload, setPassportReload] = useState(0);
  const [passportLoading, setPassportLoading] = useState(false);
  const [passportLoadError, setPassportLoadError] = useState<string | null>(null);
  const [options, setOptions] = useState<IntakeOptions | null>(null);
  const [postings, setPostings] = useState<AvailablePosting[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [catalogueReload, setCatalogueReload] = useState(0);
  const [sourceType, setSourceType] = useState<'DIRECT' | 'REFERRED'>('DIRECT');
  const [referralPartnerId, setReferralPartnerId] = useState('');
  const [currency, setCurrency] = useState('');
  const [postingQuery, setPostingQuery] = useState('');
  const [selectedPostingIds, setSelectedPostingIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [result, setResult] = useState<{ applicationId: number; candidateId: number } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    setCatalogueLoading(true);
    setCatalogueError(null);
    Promise.all([
      api<{ data: IntakeOptions }>('/intake/options'),
      api<{ data: AvailablePosting[] }>('/catalogue/postings/available'),
    ])
      .then(([optionsResponse, postingsResponse]) => {
        if (!active) return;
        setOptions(optionsResponse.data);
        setPostings(postingsResponse.data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCatalogueError(error instanceof ApiError ? error.message : 'Could not load intake options.');
      })
      .finally(() => {
        if (active) setCatalogueLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allowed, catalogueReload]);

  useEffect(() => {
    if (!allowed || !candidate) {
      setPassports([]);
      return;
    }
    let active = true;
    setPassportLoading(true);
    setPassportLoadError(null);
    api<{ data: Passport[] }>(`/intake/candidates/${candidate.id}/passports`)
      .then((response) => {
        if (!active) return;
        setPassports(response.data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setPassportLoadError(error instanceof ApiError ? error.message : 'Could not load passports.');
      })
      .finally(() => {
        if (active) setPassportLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allowed, candidate?.id, passportReload]);

  useEffect(() => {
    if (!currency && postings.length) setCurrency(postings[0].currency);
  }, [currency, postings]);

  function handleFailure(error: unknown, prefix: string, fallback: string) {
    setMessage(error instanceof ApiError ? error.message : fallback);
    setErrors(prefixErrors(error instanceof ApiError ? error.fields : undefined, prefix));
  }

  function updateNew(key: keyof typeof newApplicant, value: string) {
    setMessage(null);
    setNewApplicant((current) => ({ ...current, [key]: value }));
  }

  function updateAdd(key: keyof typeof addPassport, value: string) {
    setMessage(null);
    setAddPassport((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setStep(1);
    setLookupNumber('');
    setLookupCountryId('');
    setLookup(null);
    setExistingId('');
    setCandidate(null);
    setNewApplicant({
      firstName: '', lastName: '', dateOfBirth: '', phone: '', email: '', address: '',
      passportNumber: '', issueDate: '', expiryDate: '', issuingCountryId: '',
    });
    setNewFile(null);
    setAddPassport({ passportNumber: '', issueDate: '', expiryDate: '', issuingCountryId: '' });
    setAddFile(null);
    setAddPassportOpen(false);
    setUploadedPassport(null);
    setPassports([]);
    setUsedPassportId(null);
    setSourceType('DIRECT');
    setReferralPartnerId('');
    setCurrency('');
    setPostingQuery('');
    setSelectedPostingIds([]);
    setBusy(false);
    setMessage(null);
    setErrors({});
    setResult(null);
  }

  async function doLookup(event: FormEvent) {
    event.preventDefault();
    const issues = prefixErrors({ passportNumber: passportNumberError(lookupNumber) }, 'lookup');
    if (issues.passportNumber) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setErrors({});
    setLookup(null);
    try {
      const response = await api<{ data: Lookup }>('/intake/passport-lookup', {
        method: 'POST',
        body: {
          passportNumber: lookupNumber.trim().toUpperCase(),
          issuingCountryId: lookupCountryId ? Number(lookupCountryId) : null,
        },
      });
      setLookup(response.data);
      if (response.data.found && response.data.candidate) {
        setCandidate(response.data.candidate);
        setUsedPassportId(response.data.passportId ?? null);
      } else {
        setCandidate(null);
        setUsedPassportId(null);
      }
      setStep(2);
    } catch (error) {
      handleFailure(error, 'lookup', 'Passport lookup failed.');
    } finally {
      setBusy(false);
    }
  }

  function useExisting(event: FormEvent) {
    event.preventDefault();
    const id = Number(existingId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      setErrors({ 'existing.id': 'Enter a valid applicant ID.' });
      setMessage('Check the highlighted fields.');
      return;
    }
    setMessage(null);
    setErrors({});
    setCandidate({ id });
    setUsedPassportId(null);
    setUploadedPassport(null);
    setStep(3);
  }

  async function createApplicant(event: FormEvent) {
    event.preventDefault();
    const issues: ErrorMap = {};
    const name = lengthError(newApplicant.firstName, 2, 100, 'First name');
    const lastName = lengthError(newApplicant.lastName, 2, 100, 'Last name');
    const phone = lengthError(newApplicant.phone, 5, 30, 'Phone');
    const email = emailError(newApplicant.email);
    const dob = newApplicant.dateOfBirth && !isRealDate(newApplicant.dateOfBirth) ? 'Enter a valid date of birth.' : '';
    const passportNumber = passportNumberError(newApplicant.passportNumber);
    const dates = passportDateErrors(newApplicant.issueDate, newApplicant.expiryDate);
    if (name) issues['new.firstName'] = name;
    if (lastName) issues['new.lastName'] = lastName;
    if (phone) issues['new.phone'] = phone;
    if (email) issues['new.email'] = email;
    if (dob) issues['new.dateOfBirth'] = dob;
    if (passportNumber) issues['new.passport.passportNumber'] = passportNumber;
    for (const [key, value] of Object.entries(prefixErrors(dates, 'new.passport'))) issues[key] = value;
    const file = newFile;
    if (!file || file.size === 0) issues['new.passport.storedFileId'] = 'Choose a passport image.';
    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }
    if (!file) return;
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const uploaded = await uploadFile(file);
      const response = await api<{ data: Candidate }>('/intake/candidates', {
        method: 'POST',
        body: {
          firstName: newApplicant.firstName.trim(),
          lastName: newApplicant.lastName.trim(),
          dateOfBirth: newApplicant.dateOfBirth || null,
          phone: newApplicant.phone.trim(),
          email: newApplicant.email.trim() || null,
          address: newApplicant.address.trim() || null,
          status: 'ACTIVE',
          passport: {
            passportNumber: newApplicant.passportNumber.trim().toUpperCase(),
            issueDate: newApplicant.issueDate,
            expiryDate: newApplicant.expiryDate,
            issuingCountryId: newApplicant.issuingCountryId ? Number(newApplicant.issuingCountryId) : null,
            storedFileId: uploaded.id,
          },
        },
      });
      setUploadedPassport(uploaded);
      setCandidate(response.data);
      setUsedPassportId(null);
      setStep(3);
    } catch (error) {
      handleFailure(error, 'new', 'Could not create the applicant.');
    } finally {
      setBusy(false);
    }
  }

  async function addPassportToCandidate(event: FormEvent) {
    event.preventDefault();
    if (!candidate) return;
    const issues: ErrorMap = {};
    const passportNumber = passportNumberError(addPassport.passportNumber);
    const dates = passportDateErrors(addPassport.issueDate, addPassport.expiryDate);
    if (passportNumber) issues['add.passportNumber'] = passportNumber;
    for (const [key, value] of Object.entries(prefixErrors(dates, 'add'))) issues[key] = value;
    const file = addFile;
    if (!file || file.size === 0) issues['add.storedFileId'] = 'Choose a passport image.';
    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }
    if (!file) return;
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const uploaded = await uploadFile(file);
      const response = await api<{ data: { id: number } }>(`/intake/candidates/${candidate.id}/passports`, {
        method: 'POST',
        body: {
          passportNumber: addPassport.passportNumber.trim().toUpperCase(),
          issueDate: addPassport.issueDate,
          expiryDate: addPassport.expiryDate,
          issuingCountryId: addPassport.issuingCountryId ? Number(addPassport.issuingCountryId) : null,
          storedFileId: uploaded.id,
        },
      });
      setUploadedPassport(uploaded);
      setUsedPassportId(response.data.id);
      setAddPassport({ passportNumber: '', issueDate: '', expiryDate: '', issuingCountryId: '' });
      setAddFile(null);
      setAddPassportOpen(false);
      setPassportReload((value) => value + 1);
    } catch (error) {
      handleFailure(error, 'add', 'Could not add the passport.');
    } finally {
      setBusy(false);
    }
  }

  function togglePosting(posting: AvailablePosting, checked: boolean) {
    setMessage(null);
    setErrors((current) => {
      const next = { ...current };
      delete next['application.preferences'];
      return next;
    });
    setSelectedPostingIds((ids) => {
      if (checked && ids.includes(posting.id)) return ids;
      return checked ? [...ids, posting.id] : ids.filter((id) => id !== posting.id);
    });
    if (checked && selectedPostingIds.length === 0) setCurrency(posting.currency);
  }

  async function createApplication(event: FormEvent) {
    event.preventDefault();
    if (!candidate) return;
    const issues: ErrorMap = {};
    const availableIds = new Set(postings.map((posting) => posting.id));
    if (!selectedPostingIds.length) issues['application.preferences'] = 'Select at least one job posting.';
    else if (new Set(selectedPostingIds).size !== selectedPostingIds.length) issues['application.preferences'] = 'Preferences must be unique.';
    else if (selectedPostingIds.some((id) => !availableIds.has(id))) issues['application.preferences'] = 'Selected job postings are not available.';
    if (sourceType === 'REFERRED' && !referralPartnerId) issues['application.referralPartnerId'] = 'Select a referral partner.';
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) issues['application.currency'] = 'Currency must be exactly 3 letters.';
    if (usedPassportId && !passports.some((passport) => passport.id === usedPassportId)) issues['application.usedPassportId'] = 'Choose a passport on file.';
    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const response = await api<{ data: { id: number } }>('/intake/applications', {
        method: 'POST',
        body: {
          candidateId: candidate.id,
          sourceType,
          referralPartnerId: sourceType === 'REFERRED' ? Number(referralPartnerId) : null,
          usedPassportId,
          currency: currency.trim().toUpperCase(),
          preferences: selectedPostingIds.map((jobPostingId, index) => ({ jobPostingId, preferenceOrder: index + 1 })),
        },
      });
      setResult({ applicationId: response.data.id, candidateId: candidate.id });
    } catch (error) {
      handleFailure(error, 'application', 'Could not create the application.');
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) return <EmptyState title="Intake is available to CEO and STAFF users." hint="Ask an administrator to update your role." />;

  if (result) {
    return (
      <div>
        <PageHeader title="Intake complete" hint="The applicant and application were created successfully." />
        <div className="rounded-2xl border border-line p-6">
          <p className="title-3">Application {result.applicationId} is ready.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={`/applications/${result.applicationId}`} className="button-md inline-flex items-center rounded-lg bg-primary px-3 py-2 text-on-primary hover:bg-primary-hover">Open application</Link>
            <Link to={`/candidates/${result.candidateId}`} className="button-md inline-flex items-center rounded-lg border border-line bg-bg px-3 py-2 hover:border-primary">Open candidate</Link>
          </div>
          <Button variant="secondary" className="mt-4" onClick={reset}>Start another intake</Button>
        </div>
      </div>
    );
  }

  const visiblePostings = postings.filter((posting) => posting.label.toLowerCase().includes(postingQuery.trim().toLowerCase()));

  return (
    <div>
      <PageHeader title="Intake" hint="Look up a passport, choose or create the applicant, then record the application and job preferences." />
      <nav aria-label="Intake steps" className="mb-6 flex flex-wrap gap-2">
        {steps.map((label, index) => {
          const value = (index + 1) as Step;
          return (
            <span
              key={label}
              aria-current={step === value ? 'step' : undefined}
              className={`caption-5 rounded-full border px-3 py-1 ${step === value ? 'border-primary bg-soft-matcha text-fg' : step > value ? 'border-line bg-surface text-fg' : 'border-line text-muted'}`}
            >
              {index + 1}. {label}
            </span>
          );
        })}
      </nav>
      {message && <p role="alert" className="body-6 mb-4 text-danger">{message}</p>}
      {catalogueError && <div className="mb-4"><ErrorState message={catalogueError} retry={() => setCatalogueReload((value) => value + 1)} /></div>}
      {catalogueLoading && <div className="mb-4"><SkeletonRows rows={3} /></div>}

      <section className="rounded-xl border border-line p-4">
        <p className="title-3">1 · Passport lookup</p>
        <form onSubmit={doLookup} className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <div>
            <Field
              id="lookup-passport"
              label="Passport number"
              required
              minLength={6}
              maxLength={30}
              value={lookupNumber}
              invalid={!!errors['lookup.passportNumber']}
              onChange={(event) => {
                setLookupNumber(event.target.value);
                setMessage(null);
              }}
            />
            <FieldError value={errors['lookup.passportNumber']} />
          </div>
          <div>
            <label htmlFor="lookup-country" className="title-4">Issuing country</label>
            <select id="lookup-country" value={lookupCountryId} onChange={(event) => setLookupCountryId(event.target.value)} className={`mt-2 ${controlClass(errors['lookup.issuingCountryId'])}`}>
              <option value="">Default (Nepal)</option>
              {(options?.countries ?? []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
            </select>
            <FieldError value={errors['lookup.issuingCountryId']} />
          </div>
          <Button type="submit" disabled={busy || catalogueLoading || !lookupNumber.trim()}>{busy ? 'Checking…' : 'Lookup'}</Button>
        </form>
        {lookup?.found && lookup.candidate && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
            <div className="min-w-0">
              <p className="title-4">
                <Link to={`/candidates/${lookup.candidate.id}`} className="underline">{candidateLabel(lookup.candidate)}</Link>
              </p>
              <p className="caption-5 mt-1 text-muted">
                {lookup.candidate.candidateCode ?? `ID ${lookup.candidate.id}`} · passport <StatusBadge value={lookup.status ?? 'UNKNOWN'} />
              </p>
            </div>
            {candidate?.id !== lookup.candidate.id && (
              <Button variant="secondary" size="sm" onClick={() => { setCandidate(lookup.candidate ?? null); setUsedPassportId(lookup.passportId ?? null); setStep(2); }}>Use this applicant</Button>
            )}
          </div>
        )}
        {lookup && !lookup.found && <p className="body-6 mt-4 text-muted">No passport match. Create a new applicant below or continue with an existing applicant.</p>}
      </section>

      {step >= 2 && (
        <section className="mt-4 rounded-xl border border-line p-4">
          <p className="title-3">2 · Applicant</p>
          {candidate ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
              <div className="min-w-0">
                <p className="title-4">{candidateLabel(candidate)}</p>
                <p className="caption-5 mt-1 text-muted">{candidate.candidateCode ?? `ID ${candidate.id}`}{candidate.status ? ` · ${candidate.status}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setStep(3)}>Continue with this applicant</Button>
                <Link to={`/candidates/${candidate.id}`} className="button-sm inline-flex items-center rounded-lg border border-line bg-bg px-3 py-2 hover:border-primary">Candidate detail</Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <form onSubmit={createApplicant} className="flex flex-col gap-4">
                <p className="title-4">New applicant</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Field id="new-first-name" label="First name" required minLength={2} maxLength={100} value={newApplicant.firstName} invalid={!!errors['new.firstName']} onChange={(event) => updateNew('firstName', event.target.value)} />
                    <FieldError value={errors['new.firstName']} />
                  </div>
                  <div>
                    <Field id="new-last-name" label="Last name" required minLength={2} maxLength={100} value={newApplicant.lastName} invalid={!!errors['new.lastName']} onChange={(event) => updateNew('lastName', event.target.value)} />
                    <FieldError value={errors['new.lastName']} />
                  </div>
                  <div>
                    <Field id="new-dob" label="Date of birth" type="date" value={newApplicant.dateOfBirth} invalid={!!errors['new.dateOfBirth']} onChange={(event) => updateNew('dateOfBirth', event.target.value)} />
                    <FieldError value={errors['new.dateOfBirth']} />
                  </div>
                  <div>
                    <Field id="new-phone" label="Phone" required minLength={5} maxLength={30} value={newApplicant.phone} invalid={!!errors['new.phone']} onChange={(event) => updateNew('phone', event.target.value)} />
                    <FieldError value={errors['new.phone']} />
                  </div>
                  <div>
                    <Field id="new-email" label="Email" type="email" value={newApplicant.email} invalid={!!errors['new.email']} onChange={(event) => updateNew('email', event.target.value)} />
                    <FieldError value={errors['new.email']} />
                  </div>
                  <div>
                    <Field id="new-address" label="Address" value={newApplicant.address} maxLength={500} invalid={!!errors['new.address']} onChange={(event) => updateNew('address', event.target.value)} />
                    <FieldError value={errors['new.address']} />
                  </div>
                </div>
                <p className="title-4">Passport</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Field id="new-passport-number" label="Passport number" required minLength={6} maxLength={30} value={newApplicant.passportNumber} invalid={!!errors['new.passport.passportNumber']} onChange={(event) => updateNew('passportNumber', event.target.value)} />
                    <FieldError value={errors['new.passport.passportNumber']} />
                  </div>
                  <div>
                    <label htmlFor="new-passport-country" className="title-4">Issuing country</label>
                    <select id="new-passport-country" value={newApplicant.issuingCountryId} onChange={(event) => updateNew('issuingCountryId', event.target.value)} className={`mt-2 ${controlClass(errors['new.passport.issuingCountryId'])}`}>
                      <option value="">Default (Nepal)</option>
                      {(options?.countries ?? []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
                    </select>
                    <FieldError value={errors['new.passport.issuingCountryId']} />
                  </div>
                  <div>
                    <Field id="new-issue-date" label="Issue date" type="date" required value={newApplicant.issueDate} invalid={!!errors['new.passport.issueDate']} onChange={(event) => updateNew('issueDate', event.target.value)} />
                    <FieldError value={errors['new.passport.issueDate']} />
                  </div>
                  <div>
                    <Field id="new-expiry-date" label="Expiry date" type="date" required value={newApplicant.expiryDate} invalid={!!errors['new.passport.expiryDate']} onChange={(event) => updateNew('expiryDate', event.target.value)} />
                    <FieldError value={errors['new.passport.expiryDate']} />
                  </div>
                  <div className="sm:col-span-2">
                    <Field id="new-passport-file" label="Passport image" type="file" accept="image/*" required invalid={!!errors['new.passport.storedFileId']} onChange={(event) => { setMessage(null); setNewFile(event.target.files?.[0] ?? null); }} />
                    <FieldError value={errors['new.passport.storedFileId']} />
                  </div>
                </div>
                <Button type="submit" disabled={busy || catalogueLoading}>{busy ? 'Saving…' : 'Create applicant'}</Button>
              </form>

              <form onSubmit={useExisting} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4">
                <p className="title-4">Existing applicant</p>
                <p className="body-6 text-muted">Use an applicant ID when the passport lookup did not find a match.</p>
                <div>
                  <Field id="existing-id" label="Applicant ID" inputMode="numeric" required value={existingId} invalid={!!errors['existing.id']} onChange={(event) => { setExistingId(event.target.value); setMessage(null); }} />
                  <FieldError value={errors['existing.id']} />
                </div>
                <Button type="submit" variant="secondary">Use existing applicant</Button>
              </form>
            </div>
          )}
        </section>
      )}

      {step >= 3 && candidate && (
        <section className="mt-4 rounded-xl border border-line p-4">
          <p className="title-3">3 · Passport on file</p>
          <p className="body-6 mt-2 text-muted">Choose the passport this application will use. Applications without a passport are held.</p>
          {uploadedPassport && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3">
              <span className="body-6">Uploaded: {uploadedPassport.originalFileName}</span>
              <Button size="sm" variant="ghost" onClick={() => void downloadFile(uploadedPassport.id, uploadedPassport.originalFileName)}>Download passport image</Button>
            </div>
          )}
          {passportLoading ? <div className="mt-4"><SkeletonRows rows={3} /></div> : passportLoadError ? <div className="mt-4"><ErrorState message={passportLoadError} retry={() => setPassportReload((value) => value + 1)} /></div> : (
            <div className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line">
              <label className="flex items-start gap-3 p-3">
                <input type="radio" name="used-passport" checked={!usedPassportId} onChange={() => setUsedPassportId(null)} className="mt-1" />
                <span className="body-6">No passport (application will be on hold)</span>
              </label>
              {passports.map((passport) => (
                <label key={passport.id} className="flex cursor-pointer items-start gap-3 p-3 hover:bg-surface">
                  <input type="radio" name="used-passport" checked={usedPassportId === passport.id} onChange={() => setUsedPassportId(passport.id)} className="mt-1" />
                  <span className="min-w-0">
                    <span className="title-4 block"><StatusBadge value={passport.status} /> {passport.isCurrent ? 'Current' : 'Historical'}{isCeo && passport.passportNumber ? ` · ${passport.passportNumber}` : ''}</span>
                    <span className="caption-5 mt-1 block text-muted">Issued {String(passport.issueDate).slice(0, 10)} · expires {String(passport.expiryDate).slice(0, 10)}</span>
                  </span>
                </label>
              ))}
              {!passports.length && <p className="body-6 p-3 text-muted">No passports are recorded for this applicant.</p>}
            </div>
          )}
          <FieldError value={errors['application.usedPassportId']} />
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={() => setAddPassportOpen((value) => !value)}>{addPassportOpen ? 'Cancel' : 'Add passport'}</Button>
          </div>
          {addPassportOpen && (
            <form onSubmit={addPassportToCandidate} className="mt-4 grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
              <div>
                <Field id="add-passport-number" label="Passport number" required minLength={6} maxLength={30} value={addPassport.passportNumber} invalid={!!errors['add.passportNumber']} onChange={(event) => updateAdd('passportNumber', event.target.value)} />
                <FieldError value={errors['add.passportNumber']} />
              </div>
              <div>
                <label htmlFor="add-passport-country" className="title-4">Issuing country</label>
                <select id="add-passport-country" value={addPassport.issuingCountryId} onChange={(event) => updateAdd('issuingCountryId', event.target.value)} className={`mt-2 ${controlClass(errors['add.issuingCountryId'])}`}>
                  <option value="">Default (Nepal)</option>
                  {(options?.countries ?? []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
                </select>
                <FieldError value={errors['add.issuingCountryId']} />
              </div>
              <div>
                <Field id="add-issue-date" label="Issue date" type="date" required value={addPassport.issueDate} invalid={!!errors['add.issueDate']} onChange={(event) => updateAdd('issueDate', event.target.value)} />
                <FieldError value={errors['add.issueDate']} />
              </div>
              <div>
                <Field id="add-expiry-date" label="Expiry date" type="date" required value={addPassport.expiryDate} invalid={!!errors['add.expiryDate']} onChange={(event) => updateAdd('expiryDate', event.target.value)} />
                <FieldError value={errors['add.expiryDate']} />
              </div>
              <div className="sm:col-span-2">
                <Field id="add-passport-file" label="Passport image" type="file" accept="image/*" required invalid={!!errors['add.storedFileId']} onChange={(event) => { setMessage(null); setAddFile(event.target.files?.[0] ?? null); }} />
                <FieldError value={errors['add.storedFileId']} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Add passport'}</Button>
              </div>
            </form>
          )}
          <div className="mt-4">
            <Button onClick={() => setStep(4)}>Continue to application</Button>
          </div>
        </section>
      )}

      {step >= 4 && candidate && (
        <section className="mt-4 rounded-xl border border-line p-4">
          <p className="title-3">4 · Application</p>
          <form onSubmit={createApplication} className="mt-4 flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="source-type" className="title-4">Source</label>
                <select id="source-type" value={sourceType} onChange={(event) => setSourceType(event.target.value as 'DIRECT' | 'REFERRED')} className={`mt-2 ${controlClass()}`}>
                  <option value="DIRECT">Direct</option>
                  <option value="REFERRED">Referred</option>
                </select>
              </div>
              {sourceType === 'REFERRED' && (
                <div>
                  <label htmlFor="referral-partner" className="title-4">Referral partner</label>
                  <select id="referral-partner" required value={referralPartnerId} onChange={(event) => setReferralPartnerId(event.target.value)} className={`mt-2 ${controlClass(errors['application.referralPartnerId'])}`}>
                    <option value="">Select partner</option>
                    {(options?.referralPartners ?? []).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
                  </select>
                  <FieldError value={errors['application.referralPartnerId']} />
                </div>
              )}
              <div>
                <Field id="application-currency" label="Currency" required minLength={3} maxLength={3} value={currency} invalid={!!errors['application.currency']} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
                <FieldError value={errors['application.currency']} />
              </div>
            </div>
            <div>
              <Field id="posting-search" label="Find an available job posting" type="search" placeholder="Search job posting" value={postingQuery} onChange={(event) => setPostingQuery(event.target.value)} />
              <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-lg border border-line p-2">
                {visiblePostings.map((posting) => (
                  <label key={posting.id} className="flex cursor-pointer items-start gap-3 rounded-lg p-3 hover:bg-surface">
                    <input type="checkbox" className="mt-1" checked={selectedPostingIds.includes(posting.id)} onChange={(event) => togglePosting(posting, event.target.checked)} />
                    <span className="min-w-0">
                      <span className="title-4 block">{posting.label}</span>
                      <span className="caption-5 mt-1 block text-muted">{posting.vacancies} vacancies · {posting.currency} {posting.standardAmount}</span>
                    </span>
                    {selectedPostingIds.includes(posting.id) && <span className="caption-5 ml-auto rounded-full border border-line px-2 py-0.5">Preference {selectedPostingIds.indexOf(posting.id) + 1}</span>}
                  </label>
                ))}
                {!visiblePostings.length && <p className="body-6 p-3 text-muted">No available job postings match this search.</p>}
              </div>
              <FieldError value={errors['application.preferences']} />
            </div>
            {selectedPostingIds.length > 0 && (
              <div className="flex flex-wrap gap-2" aria-label="Selected job preferences">
                {selectedPostingIds.map((id, index) => {
                  const posting = postings.find((item) => item.id === id);
                  return (
                    <button key={id} type="button" onClick={() => togglePosting({ id, label: posting?.label ?? `Posting ${id}`, vacancies: 0, currency: posting?.currency ?? '', standardAmount: posting?.standardAmount ?? '' }, false)} className="rounded-full border border-line px-3 py-1 caption-5">
                      {index + 1}. {posting?.label ?? `Posting ${id}`} ×
                    </button>
                  );
                })}
              </div>
            )}
            <Button type="submit" disabled={busy || catalogueLoading || !postings.length}>{busy ? 'Creating…' : 'Create application'}</Button>
          </form>
        </section>
      )}
    </div>
  );
}
