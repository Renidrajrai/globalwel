
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonRows,
  StatusBadge,
} from '../components/ui';
import { ApiError, api, downloadFile, uploadFile } from '../lib/api';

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

function StepProgress({ current }: { current: Step }) {
  return (
    <nav aria-label="Intake progress">
      <ol className="grid grid-cols-4 gap-2">
        {stepLabels.map((label, index) => {
          const number = (index + 1) as Step;
          const active = current === number;
          const completed = current > number;

          return (
            <li key={label} className="min-w-0">
              <div
                className={`flex items-center gap-2 border-b-2 pb-3 ${
                  active
                    ? 'border-primary'
                    : completed
                      ? 'border-primary/40'
                      : 'border-line'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    active
                      ? 'bg-primary text-white'
                      : completed
                        ? 'bg-soft-matcha text-primary'
                        : 'bg-surface text-muted'
                  }`}
                >
                  {completed ? '✓' : number}
                </span>

                <span
                  className={`hidden truncate text-xs font-semibold sm:block ${
                    active ? 'text-primary' : 'text-muted'
                  }`}
                >
                  {label}
                </span>

                <span
                  className={`truncate text-xs font-semibold sm:hidden ${
                    active ? 'text-primary' : 'text-muted'
                  }`}
                >
                  {number}/{stepLabels.length}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function IntakePage() {
  const { can, isCeo } = useAuth();
  const allowed = can('CEO', 'STAFF');

  const [step, setStep] = useState<Step>(1);

  // Passport lookup
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookup, setLookup] = useState<Lookup | null>(null);

  // Existing or new applicant
  const [existingId, setExistingId] = useState('');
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
  const [currency, setCurrency] = useState('');
  const [postingQuery, setPostingQuery] = useState('');
  const [selectedPostingIds, setSelectedPostingIds] = useState<number[]>(
    []
  );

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
        if (!passportChoiceMade) {
          setUsedPassportId(response.data.find((passport) => passport.isCurrent)?.id ?? null);
        }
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
  }, [allowed, candidate?.id, passportReload, passportChoiceMade]);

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

    setExistingId('');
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
    setUsedPassportId(null);
    setPassportChoiceMade(false);
    setNoPassportConfirmed(false);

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

      if (
        response.data.found &&
        response.data.candidate
      ) {
        setCandidate(response.data.candidate);
        setUsedPassportId(response.data.passportId ?? null);
        setPassportChoiceMade(true);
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

  function useExisting(event: FormEvent) {
    event.preventDefault();

    const id = Number(existingId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      setErrors({
        'existing.id': 'Enter a valid applicant ID.',
      });

      setMessage('Check the highlighted fields.');
      return;
    }

    setMessage(null);
    setErrors({});
    setCandidate({ id });
    setUsedPassportId(null);
    setPassportChoiceMade(false);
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
      setPassportChoiceMade(true);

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
    setMessage(null);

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
    }

    if (sourceType === 'REFERRED' && !referralPartnerId) {
      issues['application.referralPartnerId'] =
        'Select a referral partner.';
    }

    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      issues['application.currency'] =
        'Currency must be exactly 3 letters.';
    }

    if (
      usedPassportId &&
      !passports.some(
        (passport) => passport.id === usedPassportId
      )
    ) {
      issues['application.usedPassportId'] =
        'Choose a passport on file.';
    }

    if (!usedPassportId && !noPassportConfirmed) {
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
            usedPassportId,
            noPassport: usedPassportId === null,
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
      handleFailure(
        error,
        'application',
        'Could not create the application.'
      );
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
        title="Intake is available to CEO and STAFF users."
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
      title: 'Find an applicant',
      description:
        'Start by checking whether this passport is already registered.',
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
        'Select the passport that will be used for this application.',
    },
    4: {
      title: 'Create the application',
      description:
        'Choose the applicant source and the job preferences.',
    },
  }[step];

  const selectedPassport = passports.find(
    (passport) => passport.id === usedPassportId
  );

  /* ---------------------------------------------------------------------- */
  /*                                MAIN UI                                  */
  /* ---------------------------------------------------------------------- */

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Intake"
        hint="Register an applicant and create their job application."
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
        <header className="border-b border-line px-5 py-5 sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Step {step} of 4
          </p>

          <h2 className="mt-2 text-xl font-semibold text-fg">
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

        <div className="p-5 sm:p-7">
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
              <div>
                <h3 className="text-base font-semibold text-fg">
                  Search by passport number
                </h3>

                <p className="mt-1 text-sm leading-6 text-muted">
                  This helps identify an existing applicant and
                  prevents duplicate records.
                </p>
              </div>

              <form
                onSubmit={doLookup}
                className="space-y-4"
              >
                <div className="max-w-xl">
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

                    <FieldError
                      value={errors['lookup.passportNumber']}
                    />
                  </div>

                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    type="submit"
                    disabled={busy || catalogueLoading || !lookupNumber.trim()}
                  >
                    {busy ? 'Searching...' : 'Search applicant'}
                  </Button>

                  <span className="text-xs text-muted">
                    Search by passport number (Nepal).
                  </span>
                </div>
              </form>

              <div className="border-t border-line pt-4">
                <Button variant="secondary" disabled={busy} onClick={() => {
                  setLookup(null); setCandidate(null); setUsedPassportId(null);
                  setPassportChoiceMade(false); setMessage(null); setErrors({}); setStep(2);
                }}>
                  Continue without lookup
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
                    <span>
                      Applicant ID: {candidate.id}
                    </span>

                    {candidate.candidateCode && (
                      <span>
                        Code: {candidate.candidateCode}
                      </span>
                    )}

                    {candidate.status && (
                      <span>
                        Status: {candidate.status}
                      </span>
                    )}
                  </div>

                  {lookup?.found && (
                    <p className="mt-3 text-sm leading-6 text-fg">
                      An existing applicant was found using this
                      passport. Use this record instead of creating
                      another applicant.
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
                      Continue to passport →
                    </Button>
                  </div>
                </section>
              ) : (
                <>
                  {lookup && !lookup.found && (
                    <div className="rounded-lg border border-line bg-bg px-4 py-3">
                      <p className="text-sm font-semibold text-fg">
                        No existing applicant found
                      </p>

                      <p className="mt-1 text-sm text-muted">
                        You can now register a new applicant or
                        continue with an existing applicant ID.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-fg">
                        {existingMode
                          ? 'Use an existing applicant'
                          : 'Register a new applicant'}
                      </h3>

                      <p className="mt-1 text-sm text-muted">
                        {existingMode
                          ? 'Enter the applicant ID to continue.'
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
                        ? '← Register new applicant'
                        : 'Use existing applicant ID →'}
                    </button>
                  </div>

                  {existingMode ? (
                    <form
                      onSubmit={useExisting}
                      className="max-w-xl space-y-4 rounded-xl border border-line bg-bg p-4 sm:p-5"
                    >
                      <div>
                        <Field
                          id="existing-id"
                          label="Applicant ID"
                          inputMode="numeric"
                          required
                          value={existingId}
                          invalid={!!errors['existing.id']}
                          onChange={(event) => {
                            setExistingId(event.target.value);
                            setMessage(null);
                          }}
                        />

                        <FieldError
                          value={errors['existing.id']}
                        />
                      </div>

                      <p className="text-sm leading-6 text-muted">
                        Use this option when you already know the
                        applicant's registered ID.
                      </p>

                      <Button type="submit">
                        Continue with applicant
                      </Button>
                    </form>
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
                  the application will be placed on hold.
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
                  Choose one passport for this application.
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
                    {/* No passport option */}
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        !usedPassportId
                          ? 'border-primary bg-soft-matcha'
                          : 'border-line bg-bg hover:border-primary/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="used-passport"
                        checked={!usedPassportId}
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
                    </label>

                    {/* Existing passports */}
                    {passports.map((passport) => {
                      const selected =
                        usedPassportId === passport.id;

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
                            onChange={() => { setUsedPassportId(passport.id); setPassportChoiceMade(true); setNoPassportConfirmed(false); }}
                            className="mt-1 accent-primary"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-fg">
                                {passport.isCurrent
                                  ? 'Current passport'
                                  : 'Historical passport'}
                              </span>

                              <StatusBadge value={passport.status} />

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

                    {!passports.length && (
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

              <div className="flex flex-wrap justify-end border-t border-line pt-5">
                <Button
                  onClick={() => {
                    setMessage(null);
                    setErrors({});
                    setStep(4);
                  }}
                >
                  Continue to application →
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
                    {selectedPassport
                      ? selectedPassport.isCurrent
                        ? 'Current passport selected'
                        : 'Historical passport selected'
                      : 'No passport — application will be on hold'}
                  </span>
                </div>
                {!selectedPassport && (
                  <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    <p>No passport selected. This application will be created ON HOLD until a valid passport is available.</p>
                    <label className="mt-3 flex items-start gap-2">
                      <input type="checkbox" checked={noPassportConfirmed} onChange={(event) => setNoPassportConfirmed(event.target.checked)} className="mt-1 accent-primary" />
                      <span>I confirm that this applicant has no passport selected and the application should be placed on hold.</span>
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
                      <option value="DIRECT">Direct</option>
                      <option value="REFERRED">Referred</option>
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
                    <Field
                      id="application-currency"
                      label="Application currency"
                      required
                      minLength={3}
                      maxLength={3}
                      value={currency}
                      invalid={!!errors['application.currency']}
                      onChange={(event) =>
                        setCurrency(event.target.value.toUpperCase())
                      }
                    />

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
                    Select one or more available job postings.
                    The order you select them determines the
                    preference order.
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

                {/* Selected preference count */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-fg">
                    Available job postings
                  </p>

                  <span className="rounded-full bg-soft-matcha px-3 py-1 text-xs font-semibold text-primary">
                    {selectedPostingIds.length} selected
                  </span>
                </div>

                <div className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-line p-2">
                  {visiblePostings.map((posting) => {
                    const selected = selectedPostingIds.includes(
                      posting.id
                    );

                    const preference =
                      selectedPostingIds.indexOf(posting.id) + 1;

                    return (
                      <label
                        key={posting.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                          selected
                            ? 'border-primary bg-soft-matcha'
                            : 'border-transparent bg-bg hover:border-line'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-primary"
                          checked={selected}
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
                        </span>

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
                        ? 'No job postings match your search.'
                        : 'No available job postings have been found.'}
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
                <p className="max-w-sm text-xs leading-5 text-muted">
                  Review the applicant, passport and selected job
                  preferences before creating the application.
                </p>

                <Button
                  type="submit"
                  disabled={
                    busy ||
                    catalogueLoading ||
                    !postings.length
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

          {step > 1 && (
            <div className="mt-6 border-t border-line pt-4">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={goBack}
              >
                ← Back
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
