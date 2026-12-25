import { dateInputValue } from '../../lib/dates';
import { statusLabel } from '../../lib/labels';

import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonRows,
  StatusBadge,
} from '../../components/ui';
import { ApiError, api, downloadFile, uploadFile } from '../../lib/api';

type Step = 1 | 2 | 3 | 4;

type Candidate = {
  id: number;
  candidateCode?: string;
  firstName?: string;
  lastName?: string;
  status?: string;
};

type Lookup = {
  found: boolean;
  candidate?: Candidate;
  passportId?: number;
  status?: string;
};

type Country = {
  id: number;
  name: string;
  iso2: string;
};

type ReferralPartner = {
  id: number;
  name: string;
};

type IntakeOptions = {
  countries: Country[];
  referralPartners: ReferralPartner[];
};

type AvailablePosting = {
  id: number;
  label: string;
  vacancies: number;
  currency: string;
  standardAmount: string;
};

type Passport = {
  id: number;
  issueDate: string;
  expiryDate: string;
  isCurrent: boolean;
  status: string;
  passportNumber?: string;
};

type UploadedFile = {
  id: number;
  originalFileName: string;
  mimeType: string;
  fileSize: string;
};

type ErrorMap = Record<string, string>;

type OpenPosting = {
  jobPostingId: number;
  label: string;
  applications: { id: number; applicationCode: string; status: string }[];
};

function openPostingsFrom(error: unknown): OpenPosting[] | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const details = error.details as { openPostings?: OpenPosting[] } | undefined;
  return Array.isArray(details?.openPostings) ? details.openPostings : null;
}

function ExistingApplicationLinks({ applications }: { applications: OpenPosting['applications'] }) {
  return (
    <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
      {applications.map((application) => (
        <Link
          key={application.id}
          to={`/applications/${application.id}`}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
        >
          {application.applicationCode}
        </Link>
      ))}
    </span>
  );
}

const stepLabels = [
  'Find applicant',
  'Applicant',
  'Passport',
  'Application',
];

const control =
  'body-3 w-full rounded-lg border bg-bg px-3 py-2.5 text-fg outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';

function controlClass(error?: string) {
  return `${control} ${error ? 'border-danger' : 'border-line'}`;
}

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function lengthError(
  value: string,
  min: number,
  max: number,
  label: string
) {
  const length = value.trim().length;

  return length < min || length > max
    ? `${label} must be ${min} to ${max} characters.`
    : '';
}

function passportNumberError(value: string) {
  return lengthError(value, 6, 30, 'Passport number');
}

function emailError(value: string) {
  const email = value.trim();

  return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? 'Enter a valid email address.'
    : '';
}

function passportDateErrors(
  issueDate: string,
  expiryDate: string
) {
  const errors: ErrorMap = {};

  if (!isRealDate(issueDate)) {
    errors.issueDate = 'Enter a valid issue date.';
  }

  if (!isRealDate(expiryDate)) {
    errors.expiryDate = 'Enter a valid expiry date.';
  } else if (
    isRealDate(issueDate) &&
    expiryDate <= issueDate
  ) {
    errors.expiryDate =
      'Expiry date must be later than the issue date.';
  }

  return errors;
}

function prefixErrors(
  errors: ErrorMap | undefined,
  prefix: string
) {
  const result: ErrorMap = {};

  for (const [key, value] of Object.entries(errors ?? {})) {
    result[`${prefix}.${key}`] = value;
  }

  return result;
}

function candidateLabel(candidate: Candidate | null) {
  if (!candidate) return 'Applicant';

  if (candidate.firstName || candidate.lastName) {
    return `${candidate.firstName ?? ''} ${
      candidate.lastName ?? ''
    }`.trim();
  }

  return `Applicant #${candidate.id}`;
}

function FieldError({ value }: { value?: string }) {
  return value ? (
    <p role="alert" className="caption-5 mt-1 text-danger">
      {value}
    </p>
  ) : null;
}

// Named stages without numbers (owner decision, GW-REV-019): a check for done, a filled dot for
// the current stage and an empty ring for what is still to come.
function StepProgress({ current }: { current: Step }) {
  return (
    <nav aria-label="Applicant registration progress" className="w-full">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stepLabels.map((label, index) => {
          const stage = (index + 1) as Step;
          const active = current === stage;
          const completed = current > stage;
          return (
            <li key={label}>
              <div
                aria-current={active ? 'step' : undefined}
                className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors duration-300 ${
                  active ? 'border-primary bg-soft-matcha' : completed ? 'border-primary/40 bg-surface' : 'border-line bg-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                    active ? 'border-primary bg-bg' : completed ? 'border-primary bg-primary text-white' : 'border-line bg-bg'
                  }`}
                >
                  {completed ? (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 8.5 3 3 6-7" /></svg>
                  ) : active ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${active ? 'text-primary' : 'text-fg'}`}>{label}</span>
                  <span className="block text-xs text-muted">{completed ? 'Done' : active ? 'In progress' : 'Up next'}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function RegisterApplicantPage() {
  const { can, isCeo } = useAuth();
  const allowed = can('CEO', 'STAFF');

  const [step, setStep] = useState<Step>(1);

  // Passport lookup
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookup, setLookup] = useState<Lookup | null>(null);

  // Existing or new applicant
  const [search, setSearch] = useState('');
  const [matches,setMatches] = useState<(Candidate & {phone?:string})[]>([]);
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('candidateId');
    if(!id || !/^\d+$/.test(id))return;
    let active=true;
    api<{data:Candidate}>('/resource/candidates/'+id).then(r=>{if(active)choosePerson(r.data)}).catch(()=>{if(active)setMessage('Could not open this person. Search again.');});
    return ()=>{active=false};
  },[]);
  useEffect(()=>{
    let active=true; setMatches([]);
    if(!search.trim())return;
    const timer=setTimeout(()=>api<{data:(Candidate & {phone?:string})[]}>('/resource/candidates?pageSize=8&q='+encodeURIComponent(search)).then(r=>{if(active)setMatches(r.data)}).catch(()=>{if(active)setMessage('Could not find people. Try again.')}),200);
    return ()=>{active=false;clearTimeout(timer)};
  },[search]);
  const [existingMode, setExistingMode] = useState(false);
  const [candidate, setCandidate] = useState<Candidate | null>(null);

  const [newApplicant, setNewApplicant] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    phone: '',
    email: '',
    address: '',
    passportNumber: '',
    issueDate: '',
    expiryDate: '',
  });
  const [hasPassportNow, setHasPassportNow] = useState(false);

  const [newFile, setNewFile] = useState<File | null>(null);

  // Additional passports
  const [addPassport, setAddPassport] = useState({
    passportNumber: '',
    issueDate: '',
    expiryDate: '',
  });

  const [addFile, setAddFile] = useState<File | null>(null);
  const [addPassportOpen, setAddPassportOpen] = useState(false);
  const [uploadedPassport, setUploadedPassport] =
    useState<UploadedFile | null>(null);

  const [passports, setPassports] = useState<Passport[]>([]);
  const [passportListCandidateId, setPassportListCandidateId] = useState<number | null>(null);
  const [usedPassportId, setUsedPassportId] = useState<number | null>(
    null
  );
  const [passportChoiceMade, setPassportChoiceMade] = useState(false);
  const [noPassportConfirmed, setNoPassportConfirmed] = useState(false);

  const [passportReload, setPassportReload] = useState(0);
  const [passportLoading, setPassportLoading] = useState(false);
  const [passportLoadError, setPassportLoadError] =
    useState<string | null>(null);

  // Catalogue information
  const [options, setOptions] = useState<IntakeOptions | null>(null);
  const [postings, setPostings] = useState<AvailablePosting[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(
    null
  );
  const [catalogueReload, setCatalogueReload] = useState(0);

  // Application information
  const [sourceType, setSourceType] = useState<'DIRECT' | 'REFERRED'>(
    'DIRECT'
  );
  const [referralPartnerId, setReferralPartnerId] = useState('');
  const [currency, setCurrency] = useState('NPR');
  const [postingQuery, setPostingQuery] = useState('');
  const [selectedPostingIds, setSelectedPostingIds] = useState<number[]>(
    []
  );
  // Postings this applicant already has open applications for (GW-REV-018).
  const [openPostings, setOpenPostings] = useState<OpenPosting[]>([]);
  const [openPostingsState, setOpenPostingsState] = useState<{ candidateId: number | null; loading: boolean; error: string | null }>({ candidateId: null, loading: false, error: null });
  const [openPostingsReload, setOpenPostingsReload] = useState(0);
  const [duplicateConflict, setDuplicateConflict] = useState<OpenPosting[] | null>(null);
  const blockedPostings = new Map(openPostings.map((item) => [item.jobPostingId, item.applications]));

  // Shared form state
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<ErrorMap>({});

  const [result, setResult] = useState<{
    applicationId: number;
    candidateId: number;
  } | null>(null);

  /* ---------------------------------------------------------------------- */
  /*                         LOAD INTAKE INFORMATION                         */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (!allowed) return;

    let active = true;

    setCatalogueLoading(true);
    setCatalogueError(null);

    Promise.all([
      api<{ data: IntakeOptions }>('/intake/options'),
      api<{ data: AvailablePosting[] }>(
        '/catalogue/postings/available'
      ),
    ])
      .then(([optionsResponse, postingsResponse]) => {
        if (!active) return;

        setOptions(optionsResponse.data);
        setPostings(postingsResponse.data);
      })
      .catch((error: unknown) => {
        if (!active) return;

        setCatalogueError(
          error instanceof ApiError
            ? error.message
            : 'Could not load intake options.'
        );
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
      setPassportListCandidateId(null);
      return;
    }

    let active = true;

    setPassportLoading(true);
    setPassportLoadError(null);

    api<{ data: Passport[] }>(
      `/intake/candidates/${candidate.id}/passports`
    )
      .then((response) => {
        if (!active) return;

        setPassports(response.data);
        setPassportListCandidateId(candidate.id);
      })
      .catch((error: unknown) => {
        if (!active) return;

        setPassportLoadError(
          error instanceof ApiError
            ? error.message
            : 'Could not load passports.'
        );
      })
      .finally(() => {
        if (active) setPassportLoading(false);
      });

    return () => {
      active = false;
    };
  }, [allowed, candidate?.id, passportReload]);

  useEffect(() => {
    if (!allowed || !candidate || step !== 4) return;

    let active = true;
    setOpenPostingsState({ candidateId: null, loading: true, error: null });

    api<{ data: { openPostings: OpenPosting[] } }>(
      `/intake/candidates/${candidate.id}/open-postings`
    )
      .then((response) => {
        if (!active) return;
        setOpenPostings(response.data.openPostings);
        setOpenPostingsState({ candidateId: candidate.id, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setOpenPostings([]);
        setOpenPostingsState({
          candidateId: null,
          loading: false,
          error: error instanceof ApiError ? error.message : 'Could not check this applicant’s open applications.',
        });
      });

    return () => {
      active = false;
    };
  }, [allowed, candidate?.id, step, openPostingsReload]);

  // Never keep a blocked job in the selection, even if it was chosen before the check finished.
  useEffect(() => {
    if (!openPostings.length) return;
    const blocked = new Set(openPostings.map((item) => item.jobPostingId));
    setSelectedPostingIds((ids) => ids.some((id) => blocked.has(id)) ? ids.filter((id) => !blocked.has(id)) : ids);
  }, [openPostings]);

  useEffect(() => {
    if (!currency && postings.length) {
      setCurrency(postings[0].currency);
    }
  }, [currency, postings]);

  /* ---------------------------------------------------------------------- */
  /*                             FORM HELPERS                                */
  /* ---------------------------------------------------------------------- */

  function handleFailure(
    error: unknown,
    prefix: string,
    fallback: string
  ) {
    setMessage(
      error instanceof ApiError ? error.message : fallback
    );

    setErrors(
      prefixErrors(
        error instanceof ApiError ? error.fields : undefined,
        prefix
      )
    );
  }

  function updateNew(
    key: keyof typeof newApplicant,
    value: string
  ) {
    setMessage(null);
    setNewApplicant((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateAdd(
    key: keyof typeof addPassport,
    value: string
  ) {
    setMessage(null);
    setAddPassport((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function reset() {
    setStep(1);

    setLookupNumber('');
    setLookup(null);

    setSearch('');
    setExistingMode(false);
    setCandidate(null);

    setNewApplicant({
      firstName: '',
      lastName: '',
      dateOfBirth: '',
      phone: '',
      email: '',
      address: '',
      passportNumber: '',
      issueDate: '',
      expiryDate: '',
    });
    setHasPassportNow(false);

    setNewFile(null);

    setAddPassport({
      passportNumber: '',
      issueDate: '',
      expiryDate: '',
    });

    setAddFile(null);
    setAddPassportOpen(false);
    setUploadedPassport(null);

    setPassports([]);
    setPassportListCandidateId(null);
    setUsedPassportId(null);
    setPassportChoiceMade(false);
    setOpenPostings([]);
    setOpenPostingsState({ candidateId: null, loading: false, error: null });
    setDuplicateConflict(null);
    setNoPassportConfirmed(false);

    setSourceType('DIRECT');
    setReferralPartnerId('');
    setCurrency('NPR');
    setPostingQuery('');
    setSelectedPostingIds([]);

    setBusy(false);
    setMessage(null);
    setErrors({});
    setResult(null);
  }

  function goBack() {
    setMessage(null);
    setErrors({});

    if (step === 2) setStep(1);
    if (step === 3) setStep(2);
    if (step === 4) setStep(3);
  }

  /* ---------------------------------------------------------------------- */
  /*                            PASSPORT LOOKUP                              */
  /* ---------------------------------------------------------------------- */

  async function doLookup(event: FormEvent) {
    event.preventDefault();

    const issues = prefixErrors(
      {
        passportNumber: passportNumberError(lookupNumber),
      },
      'lookup'
    );

    if (!lookupNumber.trim()) {
      setErrors({ 'lookup.passportNumber': 'Enter a passport number to search.' });
      setMessage('Check the highlighted fields.');
      return;
    }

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
      const response = await api<{ data: Lookup }>(
        '/intake/passport-lookup',
        {
          method: 'POST',
          body: {
            passportNumber: lookupNumber.trim().toUpperCase(),
          },
        }
      );

      setLookup(response.data);
      if (!response.data.found) return;

      if (
        response.data.found &&
        response.data.candidate
      ) {
        setCandidate(response.data.candidate);
        setUsedPassportId(null);
        setPassportChoiceMade(false);
        setNoPassportConfirmed(false);
      } else {
        setCandidate(null);
        setUsedPassportId(null);
        setPassportChoiceMade(false);
      }

      setExistingMode(false);
      setStep(2);
    } catch (error) {
      handleFailure(
        error,
        'lookup',
        'Passport lookup failed.'
      );
    } finally {
      setBusy(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                         SELECT EXISTING APPLICANT                       */
  /* ---------------------------------------------------------------------- */

  function choosePerson(person: Candidate) {
    setMessage(null);
    setErrors({});
    setCandidate(person);
    setUsedPassportId(null);
    setPassportChoiceMade(false);
    setNoPassportConfirmed(false);
    setUploadedPassport(null);
    setExistingMode(false);
    setStep(3);
  }

  /* ---------------------------------------------------------------------- */
  /*                           CREATE APPLICANT                              */
  /* ---------------------------------------------------------------------- */

  async function createApplicant(event: FormEvent) {
    event.preventDefault();

    const issues: ErrorMap = {};

    const name = lengthError(
      newApplicant.firstName,
      2,
      100,
      'First name'
    );

    const lastName = lengthError(
      newApplicant.lastName,
      2,
      100,
      'Last name'
    );

    const phone = lengthError(
      newApplicant.phone,
      5,
      30,
      'Phone'
    );

    const email = emailError(newApplicant.email);

    const dob =
      newApplicant.dateOfBirth &&
      !isRealDate(newApplicant.dateOfBirth)
        ? 'Enter a valid date of birth.'
        : '';

    const passportNumber = hasPassportNow ? passportNumberError(newApplicant.passportNumber) : '';
    const dates = hasPassportNow ? passportDateErrors(newApplicant.issueDate, newApplicant.expiryDate) : {};

    if (name) issues['new.firstName'] = name;
    if (lastName) issues['new.lastName'] = lastName;
    if (phone) issues['new.phone'] = phone;
    if (email) issues['new.email'] = email;
    if (dob) issues['new.dateOfBirth'] = dob;

    if (passportNumber) {
      issues['new.passport.passportNumber'] = passportNumber;
    }

    for (const [key, value] of Object.entries(
      prefixErrors(dates, 'new.passport')
    )) {
      issues[key] = value;
    }

    const file = newFile;

    if (hasPassportNow && (!file || file.size === 0)) {
      issues['new.passport.storedFileId'] =
        'Choose a passport image.';
    }

    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }

    if (hasPassportNow && !file) return;

    setBusy(true);
    setMessage(null);
    setErrors({});

    try {
      const uploaded = hasPassportNow && file ? await uploadFile(file) : null;

      const response = await api<{ data: Candidate }>(
        '/intake/candidates',
        {
          method: 'POST',
          body: {
            firstName: newApplicant.firstName.trim(),
            lastName: newApplicant.lastName.trim(),
            dateOfBirth: newApplicant.dateOfBirth || null,
            phone: newApplicant.phone.trim(),
            email: newApplicant.email.trim() || null,
            address: newApplicant.address.trim() || null,
            status: 'ACTIVE',
            ...(hasPassportNow && uploaded ? { passport: {
              passportNumber: newApplicant.passportNumber
                .trim()
                .toUpperCase(),
              issueDate: newApplicant.issueDate,
              expiryDate: newApplicant.expiryDate,
              storedFileId: uploaded.id,
            } } : {}),
          },
        }
      );

      setUploadedPassport(uploaded);
      setCandidate(response.data);
      setUsedPassportId(null);
      setPassportChoiceMade(false);
      setNoPassportConfirmed(false);
      setStep(3);
    } catch (error) {
      handleFailure(
        error,
        'new',
        'Could not create the applicant.'
      );
    } finally {
      setBusy(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                          ADD ANOTHER PASSPORT                           */
  /* ---------------------------------------------------------------------- */

  async function addPassportToCandidate(event: FormEvent) {
    event.preventDefault();

    if (!candidate) return;

    const issues: ErrorMap = {};

    const passportNumber = passportNumberError(
      addPassport.passportNumber
    );

    const dates = passportDateErrors(
      addPassport.issueDate,
      addPassport.expiryDate
    );

    if (passportNumber) {
      issues['add.passportNumber'] = passportNumber;
    }

    for (const [key, value] of Object.entries(
      prefixErrors(dates, 'add')
    )) {
      issues[key] = value;
    }

    const file = addFile;

    if (!file || file.size === 0) {
      issues['add.storedFileId'] = 'Choose a passport image.';
    }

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

      const response = await api<{ data: { id: number } }>(
        `/intake/candidates/${candidate.id}/passports`,
        {
          method: 'POST',
          body: {
            passportNumber: addPassport.passportNumber
              .trim()
              .toUpperCase(),
            issueDate: addPassport.issueDate,
            expiryDate: addPassport.expiryDate,
            storedFileId: uploaded.id,
          },
        }
      );

      setUploadedPassport(uploaded);
      setUsedPassportId(response.data.id);
      setPassportListCandidateId(null);
      setNoPassportConfirmed(false);

      setAddPassport({
        passportNumber: '',
        issueDate: '',
        expiryDate: '',
      });

      setAddFile(null);
      setAddPassportOpen(false);
      setPassportReload((value) => value + 1);
    } catch (error) {
      handleFailure(
        error,
        'add',
        'Could not add the passport.'
      );
    } finally {
      setBusy(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                          JOB PREFERENCE HELPERS                         */
  /* ---------------------------------------------------------------------- */

  function togglePosting(
    posting: AvailablePosting,
    checked: boolean
  ) {
    if (checked && (blockedPostings.has(posting.id) || selectedPostingIds.length >= 3)) return;
    setMessage(null);
    setDuplicateConflict(null);

    setErrors((current) => {
      const next = { ...current };
      delete next['application.preferences'];
      return next;
    });

    setSelectedPostingIds((ids) => {
      if (checked && ids.includes(posting.id)) return ids;

      return checked
        ? [...ids, posting.id]
        : ids.filter((id) => id !== posting.id);
    });

    if (checked && selectedPostingIds.length === 0) {
      setCurrency(posting.currency);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                           CREATE APPLICATION                             */
  /* ---------------------------------------------------------------------- */

  async function createApplication(event: FormEvent) {
    event.preventDefault();

    if (!candidate) return;

    const issues: ErrorMap = {};
    const availableIds = new Set(
      postings.map((posting) => posting.id)
    );

    if (!selectedPostingIds.length) {
      issues['application.preferences'] =
        'Select at least one job posting.';
    } else if (
      new Set(selectedPostingIds).size !==
      selectedPostingIds.length
    ) {
      issues['application.preferences'] =
        'Preferences must be unique.';
    } else if (
      selectedPostingIds.some((id) => !availableIds.has(id))
    ) {
      issues['application.preferences'] =
        'Selected job postings are not available.';
    } else if (selectedPostingIds.some((id) => blockedPostings.has(id))) {
      issues['application.preferences'] =
        'This applicant already has an open application for one of these jobs.';
    }

    if (sourceType === 'REFERRED' && !referralPartnerId) {
      issues['application.referralPartnerId'] =
        'Select a referral partner.';
    }

    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      issues['application.currency'] =
        'Currency must be exactly 3 letters.';
    }

    if (!passportListReady) {
      setMessage('Reload the passport list before creating the application.');
      return;
    }
    if (!openPostingsReady) {
      setMessage('Wait for the open application check to finish, or retry it.');
      return;
    }
    if (!selectedPassport && !noPassportConfirmed) {
      issues['application.noPassportConfirmed'] = 'Confirm that this application should be placed on hold.';
    }

    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage('Check the highlighted fields.');
      return;
    }

    setBusy(true);
    setMessage(null);
    setErrors({});
    setDuplicateConflict(null);

    try {
      const response = await api<{ data: { id: number } }>(
        '/intake/applications',
        {
          method: 'POST',
          body: {
            candidateId: candidate.id,
            sourceType,
            referralPartnerId:
              sourceType === 'REFERRED'
                ? Number(referralPartnerId)
                : null,
            usedPassportId: selectedPassport?.id ?? null,
            noPassport: !selectedPassport && passports.length === 0,
            passportRenewalHold: !selectedPassport && passports.length > 0,
            currency: currency.trim().toUpperCase(),
            preferences: selectedPostingIds.map(
              (jobPostingId, index) => ({
                jobPostingId,
                preferenceOrder: index + 1,
              })
            ),
          },
        }
      );

      setResult({
        applicationId: response.data.id,
        candidateId: candidate.id,
      });
    } catch (error) {
      const conflicts = openPostingsFrom(error);
      if (conflicts) {
        // Another save got there first. Keep the form, show the existing work and refresh the blocked list.
        setDuplicateConflict(conflicts);
        setOpenPostings((current) => [
          ...current.filter((item) => !conflicts.some((conflict) => conflict.jobPostingId === item.jobPostingId)),
          ...conflicts,
        ]);
        setOpenPostingsReload((value) => value + 1);
        setMessage('This applicant already has an open application for a selected job. Review the existing application before creating another.');
        setErrors({});
      } else {
        handleFailure(
          error,
          'application',
          'Could not create the application.'
        );
      }
    } finally {
      setBusy(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                              PAGE ACCESS                                */
  /* ---------------------------------------------------------------------- */

  if (!allowed) {
    return (
      <EmptyState
        title="Register applicant is available to CEO and STAFF users."
        hint="Ask an administrator to update your role."
      />
    );
  }

  /* ---------------------------------------------------------------------- */
  /*                            SUCCESS SCREEN                               */
  /* ---------------------------------------------------------------------- */

  if (result) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <PageHeader
          title="Application created"
          hint="The applicant and application have been recorded successfully."
        />

        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-soft-matcha text-xl font-semibold text-primary">
            ✓
          </div>

          <h2 className="mt-4 text-xl font-semibold text-fg">
            Your application is ready
          </h2>

          <p className="mt-2 text-sm text-muted">
            Application #{result.applicationId} has been created.
            You can now open its details or view the applicant record.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/applications/${result.applicationId}`}
              className="button-md inline-flex items-center rounded-lg bg-primary px-4 py-2 font-medium text-on-primary hover:bg-primary-hover"
            >
              Open application
            </Link>

            <Link
              to={`/candidates/${result.candidateId}`}
              className="button-md inline-flex items-center rounded-lg border border-line bg-bg px-4 py-2 font-medium text-fg hover:border-primary"
            >
              Open applicant
            </Link>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <Button variant="secondary" onClick={reset}>
              + Start another intake
            </Button>
          </div>
        </section>
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /*                         CURRENT STEP INFORMATION                         */
  /* ---------------------------------------------------------------------- */

  const visiblePostings = postings.filter((posting) =>
    posting.label
      .toLowerCase()
      .includes(postingQuery.trim().toLowerCase())
  );

  const stepInfo = {
    1: {
      title: 'Search by passport number',
      description:
        'Check whether the applicant already has a record. You can continue if you do not have their passport.',
    },
    2: {
      title: candidate ? 'Confirm applicant' : 'Applicant details',
      description: candidate
        ? 'Check that this is the correct applicant before continuing.'
        : 'Enter the applicant details or select an existing record.',
    },
    3: {
      title: 'Choose a passport',
      description:
        candidate && lookup?.found ? 'The passport search found a match. Review their current passport and history.' : 'Use a saved passport, add one, or continue without one.',
    },
    4: {
      title: 'Create the application',
      description:
        'Tell us how the person applied and choose the jobs they want.',
    },
  }[step];

  const passportListReady = Boolean(candidate && passportListCandidateId === candidate.id && !passportLoading && !passportLoadError);
  const today = dateInputValue(new Date());
  const usablePassports = passportListReady ? passports.filter(passport =>
    passport.isCurrent && passport.status === 'CURRENT' && passport.expiryDate.slice(0, 10) >= today,
  ) : [];
  const selectedPassport = usablePassports.find(passport => passport.id === usedPassportId) ?? usablePassports[0];
  const passportNeedsRenewal = passportListReady && passports.length > 0 && !selectedPassport;
  const openPostingsReady = Boolean(candidate && openPostingsState.candidateId === candidate.id && !openPostingsState.loading);
  const selectablePostings = postings.filter((posting) => !blockedPostings.has(posting.id));

  /* ---------------------------------------------------------------------- */
  /*                                MAIN UI                                  */
  /* ---------------------------------------------------------------------- */

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Register applicant"
        hint="Find or add the applicant, confirm their passport, then create the application."
      />

      <StepProgress current={step} />

      {catalogueError && (
        <div>
          <ErrorState
            message={catalogueError}
            retry={() =>
              setCatalogueReload((value) => value + 1)
            }
          />
        </div>
      )}

      {catalogueLoading && (
        <p className="text-sm text-muted">
          Loading countries, referral partners and available jobs...
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        {/* Current step heading */}
        <header className="border-b border-line bg-soft-matcha/50 px-4 py-5 sm:px-7">
          <h2 className="text-xl font-semibold text-fg">
            {stepInfo.title}
          </h2>

          <p className="mt-1 text-sm leading-6 text-muted">
            {stepInfo.description}
          </p>

          {candidate && step >= 3 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-bg px-3 py-2">
              <span className="text-xs text-muted">
                Applicant
              </span>

              <span className="text-sm font-semibold text-fg">
                {candidateLabel(candidate)}
              </span>

              <span className="text-xs text-muted">
                {candidate.candidateCode ??
                  `ID ${candidate.id}`}
              </span>
            </div>
          )}
        </header>

        <div className="p-4 sm:p-7">
          {message && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-danger/30 bg-danger/5 px-3 py-3 text-sm text-danger"
            >
              {message}
            </p>
          )}

          {/* ============================================================= */}
          {/* STEP 1 — PASSPORT LOOKUP                                      */}
          {/* ============================================================= */}

          {step === 1 && (
            <div className="max-w-2xl space-y-5">
              <form
                onSubmit={doLookup}
                className="space-y-4"
              >
                <div className="max-w-xl">
                  <div>
                    <Field
                      id="lookup-passport" className="min-h-12 py-3 text-lg!"
                      label="Passport number"
                      required
                      minLength={6}
                      maxLength={30}
                      value={lookupNumber}
                      invalid={!!errors['lookup.passportNumber']}
                      onChange={(event) => {
                        setLookup(null);
                        setLookupNumber(event.target.value);
                        setMessage(null);
                      }}
                    />

                    <FieldError
                      value={errors['lookup.passportNumber']}
                    />
                  </div>

                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    type="submit"
                    disabled={busy || catalogueLoading}
                  >
                    {busy ? 'Searching...' : 'Search applicant'}
                  </Button>

                </div>
              </form>

              <div className="border-t border-line pt-4">
                {lookup?.found === false && <p role="status" className="mb-3 font-medium">No applicant found for this passport.</p>}
                <Button variant={lookup ? "primary" : "secondary"} disabled={busy} onClick={() => {
                  setExistingMode(false); setLookup(null); setCandidate(null); setUsedPassportId(null);
                  setPassportChoiceMade(false); setMessage(null); setErrors({}); setStep(2);
                }}>
                  {lookup ? 'Register new applicant' : 'Continue without searching'}
                </Button>
              </div>

              {catalogueLoading && (
                <div className="pt-2">
                  <SkeletonRows rows={2} />
                </div>
              )}
            </div>
          )}

          {/* ============================================================= */}
          {/* STEP 2 — APPLICANT                                            */}
          {/* ============================================================= */}

          {step === 2 && (
            <div className="space-y-6">
              {candidate ? (
                <section className="max-w-2xl rounded-xl border border-primary/30 bg-soft-matcha p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    {lookup?.found
                      ? 'Passport match found'
                      : 'Applicant selected'}
                  </p>

                  <h3 className="mt-2 text-lg font-semibold text-fg">
                    {candidateLabel(candidate)}
                  </h3>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {candidate.candidateCode && (
                      <span>
                        Code: {candidate.candidateCode}
                      </span>
                    )}

                    {candidate.status && (
                      <span>
                        Status: {statusLabel(candidate.status)}
                      </span>
                    )}
                  </div>

                  {lookup?.found && (
                    <p className="mt-3 text-sm leading-6 text-fg">
                      Passport status · {lookup.status ? statusLabel(lookup.status) : 'Unknown'}. Review the passport before continuing.
                    </p>
                  )}

                  <div className="mt-5">
                    <Button
                      onClick={() => {
                        setMessage(null);
                        setErrors({});
                        setStep(3);
                      }}
                    >
                      Continue to passport
                    </Button>
                  </div>
                </section>
              ) : (
                <>


                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-fg">
                        {existingMode
                          ? 'Use an existing applicant'
                          : 'Register a new applicant'}
                      </h3>

                      <p className="mt-1 text-sm text-muted">
                        {existingMode
                          ? 'Search by name, phone or applicant code.'
                          : 'Enter the personal information and passport details.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="text-sm font-semibold text-primary hover:underline"
                      onClick={() => {
                        setExistingMode((value) => !value);
                        setMessage(null);
                        setErrors({});
                      }}
                    >
                      {existingMode
                        ? 'Register new applicant'
                        : 'Find existing applicant'}
                    </button>
                  </div>

                  {existingMode ? (
                    <div className="space-y-2"><Field id="person-search" label="Find by name, phone or applicant code" value={search} onChange={e=>setSearch(e.target.value)} />{matches.map(person=><Button type="button" key={person.id} variant="secondary" onClick={()=>choosePerson(person)}>{candidateLabel(person)} · {person.candidateCode} · {person.phone}</Button>)}</div>
                  ) : (
                    <form
                      onSubmit={createApplicant}
                      className="space-y-6"
                    >
                      {/* Personal details */}
                      <section>
                        <div className="mb-4 border-b border-line pb-3">
                          <h4 className="text-sm font-semibold text-fg">
                            Personal information
                          </h4>

                          <p className="mt-1 text-xs text-muted">
                            Basic details used to identify and
                            contact the applicant.
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <Field
                              id="new-first-name"
                              label="First name"
                              required
                              minLength={2}
                              maxLength={100}
                              value={newApplicant.firstName}
                              invalid={!!errors['new.firstName']}
                              onChange={(event) =>
                                updateNew(
                                  'firstName',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.firstName']}
                            />
                          </div>

                          <div>
                            <Field
                              id="new-last-name"
                              label="Last name"
                              required
                              minLength={2}
                              maxLength={100}
                              value={newApplicant.lastName}
                              invalid={!!errors['new.lastName']}
                              onChange={(event) =>
                                updateNew(
                                  'lastName',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.lastName']}
                            />
                          </div>

                          <div>
                            <Field
                              id="new-dob"
                              label="Date of birth"
                              type="date"
                              value={newApplicant.dateOfBirth}
                              invalid={!!errors['new.dateOfBirth']}
                              onChange={(event) =>
                                updateNew(
                                  'dateOfBirth',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.dateOfBirth']}
                            />
                          </div>

                          <div>
                            <Field
                              id="new-phone"
                              label="Phone number"
                              required
                              minLength={5}
                              maxLength={30}
                              value={newApplicant.phone}
                              invalid={!!errors['new.phone']}
                              onChange={(event) =>
                                updateNew(
                                  'phone',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.phone']}
                            />
                          </div>

                          <div>
                            <Field
                              id="new-email"
                              label="Email"
                              type="email"
                              value={newApplicant.email}
                              invalid={!!errors['new.email']}
                              onChange={(event) =>
                                updateNew(
                                  'email',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.email']}
                            />
                          </div>

                          <div>
                            <Field
                              id="new-address"
                              label="Address"
                              value={newApplicant.address}
                              maxLength={500}
                              invalid={!!errors['new.address']}
                              onChange={(event) =>
                                updateNew(
                                  'address',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={errors['new.address']}
                            />
                          </div>
                        </div>
                      </section>

                      {/* Passport information */}
                      <section>
                        <div className="mb-4 border-b border-line pb-3">
                          <h4 className="text-sm font-semibold text-fg">
                            Passport information
                          </h4>

                          <p className="mt-1 text-xs text-muted">
                            You can register the applicant now and add a passport later.
                          </p>
                        </div>

                        <div className="mb-4 flex flex-wrap gap-4">
                          <label className="flex items-center gap-2 text-sm text-fg"><input type="radio" name="new-passport-choice" checked={hasPassportNow} onChange={() => setHasPassportNow(true)} />Has passport now</label>
                          <label className="flex items-center gap-2 text-sm text-fg"><input type="radio" name="new-passport-choice" checked={!hasPassportNow} onChange={() => setHasPassportNow(false)} />No passport yet</label>
                        </div>

                        {hasPassportNow && <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <Field
                              id="new-passport-number"
                              label="Passport number"
                              required
                              minLength={6}
                              maxLength={30}
                              value={newApplicant.passportNumber}
                              invalid={
                                !!errors[
                                  'new.passport.passportNumber'
                                ]
                              }
                              onChange={(event) =>
                                updateNew(
                                  'passportNumber',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={
                                errors[
                                  'new.passport.passportNumber'
                                ]
                              }
                            />
                          </div>

                          <div>
                            <Field
                              id="new-issue-date"
                              label="Issue date"
                              type="date"
                              required
                              value={newApplicant.issueDate}
                              invalid={
                                !!errors['new.passport.issueDate']
                              }
                              onChange={(event) =>
                                updateNew(
                                  'issueDate',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={
                                errors['new.passport.issueDate']
                              }
                            />
                          </div>

                          <div>
                            <Field
                              id="new-expiry-date"
                              label="Expiry date"
                              type="date"
                              required
                              value={newApplicant.expiryDate}
                              invalid={
                                !!errors['new.passport.expiryDate']
                              }
                              onChange={(event) =>
                                updateNew(
                                  'expiryDate',
                                  event.target.value
                                )
                              }
                            />

                            <FieldError
                              value={
                                errors['new.passport.expiryDate']
                              }
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <Field
                              id="new-passport-file"
                              label="Passport image"
                              type="file"
                              accept="image/*"
                              required
                              invalid={
                                !!errors[
                                  'new.passport.storedFileId'
                                ]
                              }
                              onChange={(event) => {
                                setMessage(null);
                                setNewFile(
                                  event.target.files?.[0] ?? null
                                );
                              }}
                            />

                            <FieldError
                              value={
                                errors[
                                  'new.passport.storedFileId'
                                ]
                              }
                            />

                            <p className="mt-1 text-xs text-muted">
                              Upload a clear image of the passport.
                            </p>
                          </div>
                        </div>}
                      </section>

                      <div className="border-t border-line pt-4">
                        <Button
                          type="submit"
                          disabled={busy}
                        >
                          {busy
                            ? 'Creating applicant...'
                            : 'Create applicant and continue'}
                        </Button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          )}

          {/* ============================================================= */}
          {/* STEP 3 — PASSPORT                                             */}
          {/* ============================================================= */}

          {step === 3 && candidate && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h3 className="text-base font-semibold text-fg">
                  Which passport should this application use?
                </h3>

                <p className="mt-1 text-sm leading-6 text-muted">
                  Select an existing passport or add a new one.
                  You can also continue without a passport, but
                  the application will be put on hold.
                </p>
              </div>

              {uploadedPassport && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-bg px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg">
                      Passport image uploaded
                    </p>

                    <p className="mt-1 truncate text-xs text-muted">
                      {uploadedPassport.originalFileName}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void downloadFile(
                        uploadedPassport.id,
                        uploadedPassport.originalFileName
                      )
                    }
                  >
                    View file
                  </Button>
                </div>
              )}

              {/* Passport selection */}
              <section>
                <h4 className="text-sm font-semibold text-fg">
                  Passports on file
                </h4>

                <p className="mt-1 text-xs text-muted">
                  Only a current, unexpired passport can be used for a new application.
                </p>

                {passportLoading ? (
                  <div className="mt-4">
                    <SkeletonRows rows={3} />
                  </div>
                ) : passportLoadError ? (
                  <div className="mt-4">
                    <ErrorState
                      message={passportLoadError}
                      retry={() =>
                        setPassportReload((value) => value + 1)
                      }
                    />
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    {passportListReady && passports.length === 0 && <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        passportChoiceMade && !usedPassportId
                          ? 'border-primary bg-soft-matcha'
                          : 'border-line bg-bg hover:border-primary/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="used-passport"
                        checked={passportChoiceMade && !usedPassportId}
                        onChange={() => { setUsedPassportId(null); setPassportChoiceMade(true); setNoPassportConfirmed(false); }}
                        className="mt-1 accent-primary"
                      />

                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-fg">
                          No passport
                        </span>

                        <span className="mt-1 block text-xs leading-5 text-muted">
                          The application will be created on hold
                          until a passport is available.
                        </span>
                      </span>
                    </label>}
                    {passportNeedsRenewal && <p role="status" className="rounded-lg border border-line bg-bg p-3 body-6">No current valid passport. Use Add another passport to add an updated passport, or continue to review the hold requirements.</p>}

                    {/* Existing passports */}
                    {(passportListReady ? passports : []).map((passport) => {
                      const usable = usablePassports.some(item => item.id === passport.id);
                      const selected = selectedPassport?.id === passport.id;

                      return (
                        <label
                          key={passport.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                            selected
                              ? 'border-primary bg-soft-matcha'
                              : 'border-line bg-bg hover:border-primary/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="used-passport"
                            checked={selected}
                            disabled={busy || !usable}
                            onChange={() => { setUsedPassportId(passport.id); setNoPassportConfirmed(false); }}
                            className="mt-1 accent-primary"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-fg">
                                {passport.isCurrent
                                  ? 'Current passport'
                                  : 'Historical passport'}
                              </span>

                              <StatusBadge value={passport.expiryDate.slice(0, 10) < today ? 'EXPIRED' : passport.status} />

                              {isCeo &&
                                passport.passportNumber && (
                                  <span className="text-xs text-muted">
                                    {passport.passportNumber}
                                  </span>
                                )}
                            </span>

                            <span className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                              <span>
                                Issued:{' '}
                                {String(passport.issueDate).slice(
                                  0,
                                  10
                                )}
                              </span>

                              <span>
                                Expires:{' '}
                                {String(passport.expiryDate).slice(
                                  0,
                                  10
                                )}
                              </span>
                            </span>
                          </span>
                        </label>
                      );
                    })}

                    {passportListReady && !passports.length && (
                      <div className="rounded-lg border border-dashed border-line px-4 py-5 text-center">
                        <p className="text-sm font-medium text-fg">
                          No passports recorded
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          Add a passport below or continue without one.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <FieldError
                  value={errors['application.usedPassportId']}
                />
              </section>

              {/* Add passport */}
              <section className="border-t border-line pt-5">
                <button
                  type="button"
                  onClick={() =>
                    setAddPassportOpen((value) => !value)
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-bg px-4 py-3 text-left transition hover:border-primary"
                >
                  <span>
                    <span className="block text-sm font-semibold text-fg">
                      Add another passport
                    </span>

                    <span className="mt-1 block text-xs text-muted">
                      Record a new passport for this applicant.
                    </span>
                  </span>

                  <span className="text-lg font-medium text-primary">
                    {addPassportOpen ? '−' : '+'}
                  </span>
                </button>

                {addPassportOpen && (
                  <form
                    onSubmit={addPassportToCandidate}
                    className="mt-4 rounded-xl border border-line bg-bg p-4 sm:p-5"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Field
                          id="add-passport-number"
                          label="Passport number"
                          required
                          minLength={6}
                          maxLength={30}
                          value={addPassport.passportNumber}
                          invalid={!!errors['add.passportNumber']}
                          onChange={(event) =>
                            updateAdd(
                              'passportNumber',
                              event.target.value
                            )
                          }
                        />

                        <FieldError
                          value={errors['add.passportNumber']}
                        />
                      </div>

                      <div>
                        <Field
                          id="add-issue-date"
                          label="Issue date"
                          type="date"
                          required
                          value={addPassport.issueDate}
                          invalid={!!errors['add.issueDate']}
                          onChange={(event) =>
                            updateAdd(
                              'issueDate',
                              event.target.value
                            )
                          }
                        />

                        <FieldError
                          value={errors['add.issueDate']}
                        />
                      </div>

                      <div>
                        <Field
                          id="add-expiry-date"
                          label="Expiry date"
                          type="date"
                          required
                          value={addPassport.expiryDate}
                          invalid={!!errors['add.expiryDate']}
                          onChange={(event) =>
                            updateAdd(
                              'expiryDate',
                              event.target.value
                            )
                          }
                        />

                        <FieldError
                          value={errors['add.expiryDate']}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <Field
                          id="add-passport-file"
                          label="Passport image"
                          type="file"
                          accept="image/*"
                          required
                          invalid={!!errors['add.storedFileId']}
                          onChange={(event) => {
                            setMessage(null);
                            setAddFile(
                              event.target.files?.[0] ?? null
                            );
                          }}
                        />

                        <FieldError
                          value={errors['add.storedFileId']}
                        />
                      </div>
                    </div>

                    <div className="mt-5">
                      <Button
                        type="submit"
                        disabled={busy}
                      >
                        {busy ? 'Saving passport...' : 'Save passport'}
                      </Button>
                    </div>
                  </form>
                )}
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <Button type="button" variant="secondary" disabled={busy} onClick={goBack}>
                  Back
                </Button>
                <Button
                  type="button"
                  disabled={busy || !passportListReady}
                  onClick={() => {
                    setMessage(null);
                    setErrors({});
                    setStep(4);
                  }}
                >
                  Continue to application
                </Button>
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* STEP 4 — APPLICATION                                          */}
          {/* ============================================================= */}

          {step === 4 && candidate && (
            <form
              onSubmit={createApplication}
              className="space-y-6"
            >
              {/* Applicant and passport context */}
              <div className="rounded-xl border border-line bg-bg p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Creating application for
                </p>

                <p className="mt-1 text-base font-semibold text-fg">
                  {candidateLabel(candidate)}
                </p>

                <p className="mt-1 text-xs text-muted">
                  Applicant ID: {candidate.id}
                </p>

                <div className="mt-3 border-t border-line pt-3 text-sm">
                  <span className="text-muted">Passport: </span>

                  <span className="font-medium text-fg">
                    {!passportListReady ? 'Passport list unavailable' : selectedPassport ? 'Current valid passport selected' : passportNeedsRenewal ? 'Passport renewal needed' : 'No passport on file'}
                  </span>
                </div>
                {passportListReady && !selectedPassport && (
                  <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    <p>{passportNeedsRenewal ? 'The passports on file are expired or older records, so they cannot be used. The application will be saved as Waiting until the renewed passport is added.' : 'This application will be placed on hold until a current valid passport is available.'}</p>
                    <label className="mt-3 flex items-start gap-2">
                      <input type="checkbox" checked={noPassportConfirmed} onChange={(event) => setNoPassportConfirmed(event.target.checked)} className="mt-1 accent-primary" />
                      <span>{passportNeedsRenewal ? 'I understand that this applicant needs a current valid passport and the application must be placed on hold.' : 'I confirm that no passport is on file and the application should be placed on hold.'}</span>
                    </label>
                    <FieldError value={errors['application.noPassportConfirmed']} />
                  </div>
                )}
              </div>

              {/* Application source */}
              <section>
                <div className="mb-4 border-b border-line pb-3">
                  <h3 className="text-sm font-semibold text-fg">
                    Application information
                  </h3>

                  <p className="mt-1 text-xs text-muted">
                    Record where this applicant came from.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="source-type"
                      className="text-sm font-medium text-fg"
                    >
                      Applicant source
                    </label>

                    <select
                      id="source-type"
                      value={sourceType}
                      onChange={(event) =>
                        setSourceType(
                          event.target.value as
                            | 'DIRECT'
                            | 'REFERRED'
                        )
                      }
                      className={`${controlClass()} mt-2`}
                    >
                      <option value="DIRECT">{statusLabel("DIRECT")}</option>
                      <option value="REFERRED">{statusLabel("REFERRED")}</option>
                    </select>
                  </div>

                  {sourceType === 'REFERRED' && (
                    <div>
                      <label
                        htmlFor="referral-partner"
                        className="text-sm font-medium text-fg"
                      >
                        Referral partner
                      </label>

                      <select
                        id="referral-partner"
                        required
                        value={referralPartnerId}
                        onChange={(event) =>
                          setReferralPartnerId(event.target.value)
                        }
                        className={`${controlClass(
                          errors['application.referralPartnerId']
                        )} mt-2`}
                      >
                        <option value="">
                          Select referral partner
                        </option>

                        {(options?.referralPartners ?? []).map(
                          (partner) => (
                            <option
                              key={partner.id}
                              value={partner.id}
                            >
                              {partner.name}
                            </option>
                          )
                        )}
                      </select>

                      <FieldError
                        value={
                          errors['application.referralPartnerId']
                        }
                      />
                    </div>
                  )}

                  <div>
                    <p>Application currency: {currency}</p>

                    <FieldError
                      value={errors['application.currency']}
                    />
                  </div>
                </div>
              </section>

              {!catalogueLoading && !postings.length && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                  Applicant saved successfully. There are no available job postings, so an application cannot be created until a posting becomes available. The applicant record remains saved.
                </div>
              )}

              {/* Job preference selection */}
              <section>
                <div className="mb-4 border-b border-line pb-3">
                  <h3 className="text-sm font-semibold text-fg">
                    Job preferences
                  </h3>

                  <p className="mt-1 text-xs leading-5 text-muted">
                    Choose one to three jobs in order of preference.
                  </p>
                </div>

                <Field
                  id="posting-search"
                  label="Search available jobs"
                  type="search"
                  placeholder="Search job title, company or agency..."
                  value={postingQuery}
                  onChange={(event) =>
                    setPostingQuery(event.target.value)
                  }
                />

                {openPostingsState.loading && (
                  <p className="mt-4 text-sm text-muted" role="status">Checking this applicant’s open applications…</p>
                )}

                {openPostingsState.error && (
                  <div className="mt-4">
                    <ErrorState
                      message={openPostingsState.error}
                      retry={() => setOpenPostingsReload((value) => value + 1)}
                    />
                  </div>
                )}

                {openPostingsReady && openPostings.length > 0 && (
                  <div className="mt-4 rounded-xl border border-line bg-bg p-4 text-sm leading-6">
                    <p className="font-semibold text-fg">This applicant already has open applications</p>
                    <p className="mt-1 text-xs text-muted">A job with an open application cannot be chosen again until that application is closed. Other jobs can still be chosen.</p>
                    <ul className="mt-2 space-y-1">
                      {openPostings.map((item) => (
                        <li key={item.jobPostingId}>
                          <span className="text-fg">{item.label}</span>
                          <span className="text-muted">: </span>
                          <ExistingApplicationLinks applications={item.applications} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {duplicateConflict && (
                  <div role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                    <p className="font-semibold">Already applied</p>
                    <p>Someone saved an application for this job while you were working. Your other choices are kept. Review the existing application:</p>
                    <ul className="mt-2 space-y-1">
                      {duplicateConflict.map((item) => (
                        <li key={item.jobPostingId}>{item.label}: <ExistingApplicationLinks applications={item.applications} /></li>
                      ))}
                    </ul>
                  </div>
                )}

                {openPostingsReady && postings.length > 0 && !selectablePostings.length && (
                  <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                    This applicant already has an open application for every available job. Open the existing application above, or wait until another job becomes available.
                  </div>
                )}

                {/* Selected preference count */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-fg">
                    Available jobs
                  </p>

                  <span className="rounded-full bg-soft-matcha px-3 py-1 text-sm font-semibold text-primary">
                    {selectedPostingIds.length} of 3 selected {selectedPostingIds.length === 3 && "· Remove a choice to replace it"}
                  </span>
                </div>

                <div className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-line p-2">
                  {visiblePostings.map((posting) => {
                    const selected = selectedPostingIds.includes(
                      posting.id
                    );

                    const preference =
                      selectedPostingIds.indexOf(posting.id) + 1;
                    const existing = blockedPostings.get(posting.id);

                    return (
                      <label
                        key={posting.id}
                        className={`flex items-start gap-3 rounded-lg border p-3 transition ${
                          existing
                            ? 'cursor-not-allowed border-transparent bg-surface opacity-80'
                            : selected
                              ? 'cursor-pointer border-primary bg-soft-matcha'
                              : 'cursor-pointer border-transparent bg-bg hover:border-line'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-primary"
                          disabled={Boolean(existing) || !openPostingsReady || (!selected && selectedPostingIds.length >= 3)}
                          checked={selected && !existing}
                          onChange={(event) =>
                            togglePosting(
                              posting,
                              event.target.checked
                            )
                          }
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-fg">
                            {posting.label}
                          </span>

                          <span className="mt-1 block text-xs text-muted">
                            {posting.vacancies} vacancies
                            {' · '}
                            {posting.currency}{' '}
                            {posting.standardAmount}
                          </span>

                          {existing && (
                            <span className="mt-1 block text-xs text-muted">
                              Open application: <ExistingApplicationLinks applications={existing} />
                            </span>
                          )}
                        </span>

                        {existing && (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                            Already applied
                          </span>
                        )}

                        {selected && (
                          <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-white">
                            Preference {preference}
                          </span>
                        )}
                      </label>
                    );
                  })}

                  {!visiblePostings.length && (
                    <p className="p-5 text-center text-sm text-muted">
                      {postings.length
                        ? 'No jobs match your search.'
                        : 'No jobs are available yet.'}
                    </p>
                  )}
                </div>

                <FieldError
                  value={errors['application.preferences']}
                />

                {/* Selected preference order */}
                {selectedPostingIds.length > 0 && (
                  <div className="mt-4 rounded-xl border border-line bg-bg p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-fg">
                        Selected preferences
                      </h4>

                      <span className="text-xs text-muted">
                        First choice has highest priority
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      {selectedPostingIds.map((id, index) => {
                        const posting = postings.find(
                          (item) => item.id === id
                        );

                        return (
                          <div
                            key={id}
                            className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-soft-matcha text-xs font-semibold text-primary">
                              {index + 1}
                            </span>

                            <span className="min-w-0 flex-1 text-sm font-medium text-fg">
                              {posting?.label ?? `Posting ${id}`}
                            </span>

                            <button
                              type="button"
                              aria-label={`Remove ${
                                posting?.label ?? `posting ${id}`
                              }`}
                              onClick={() =>
                                togglePosting(
                                  {
                                    id,
                                    label:
                                      posting?.label ??
                                      `Posting ${id}`,
                                    vacancies: 0,
                                    currency:
                                      posting?.currency ?? '',
                                    standardAmount:
                                      posting?.standardAmount ?? '',
                                  },
                                  false
                                )
                              }
                              className="rounded-md px-2 py-1 text-xs font-semibold text-muted transition hover:bg-danger/10 hover:text-danger"
                            >
                              Remove
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Final action */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <Button type="button" variant="secondary" disabled={busy} onClick={goBack}>
                  Back
                </Button>
                <p className="max-w-sm flex-1 text-sm leading-5 text-muted">
                  {!openPostingsReady ? 'Checking open applications before you can save.' : !selectablePostings.length ? 'There is no job this applicant can apply for right now.' : selectedPostingIds.length ? (passportNeedsRenewal ? 'The application will be saved as Waiting until the renewed passport is added.' : 'Review the applicant, passport and job choices before creating the application.') : 'Choose at least one job to continue.'}
                </p>

                <Button
                  type="submit"
                  disabled={
                    busy ||
                    catalogueLoading ||
                    !passportListReady ||
                    !openPostingsReady ||
                    (!selectedPassport && !noPassportConfirmed) ||
                    !selectedPostingIds.length ||
                    selectedPostingIds.some((id) => blockedPostings.has(id))
                  }
                >
                  {busy
                    ? 'Creating application...'
                    : 'Create application'}
                </Button>
              </div>
            </form>
          )}

          {/* ============================================================= */}
          {/* BACK NAVIGATION                                               */}
          {/* ============================================================= */}

          {/* Stages 3 and 4 show Back inside their own action bar. */}
          {(step === 2 || (step > 2 && !candidate)) && (
            <div className="mt-6 border-t border-line pt-4">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={goBack}
              >
                Back
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
