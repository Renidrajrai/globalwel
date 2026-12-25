import { DateInput } from '../components/DateInput';
import { CurrencySelect } from '../components/CurrencySelect';
import { FormBackdrop } from '../components/FormBackdrop';

import { useState, type JSX, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { ListPage } from '../components/engines';
import {
  EmptyState,
  ErrorState,
  FormDialog,
  type FormDef,
  Money,
  PageHeader,
  SkeletonRows,
  StatusBadge,
} from '../components/ui';
import { api, ApiError } from '../lib/api';
import { dateInputValue, displayDate } from '../lib/dates';
import { useJson } from '../lib/useApi';
import { linkFields, linkInitial } from './BusinessPages';
import { DataTable, Dialog, TabPanel, Tabs } from './shared/pageLayout';
import { PriceVersionModal } from './PriceVersionModal';

type Options = {
  countries: any[];
  agencies: any[];
  companies: any[];
  links: any[];
  jobTitles: any[];
};

type DraftPosting = {
  jobTitleId: string;
  destinationCountryId: string;
  vacancies: string;
  salaryAmount: string;
  salaryCurrency: string;
  requirements: string;
  standardAmount: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string;
  priceNotes: string;
};

type Step = 1 | 2 | 3;

const statusOptions = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CLOSED', label: 'Closed' },
];

const fieldClass =
  'mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-fg outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';

const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

const nameOf = (rows: any[] | undefined, id: any) =>
  rows?.find((row) => String(row.id) === String(id))?.name || '—';

const emptyPosting = (): DraftPosting => ({
  jobTitleId: '',
  destinationCountryId: '',
  vacancies: '1',
  salaryAmount: '',
  salaryCurrency: 'NPR',
  requirements: '',
  standardAmount: '',
  currency: 'NPR',
  effectiveFrom: today(),
  effectiveTo: '',
  priceNotes: '',
});

/* -------------------------------------------------------------------------- */
/*                           CREATE DEMAND WIZARD                             */
/* -------------------------------------------------------------------------- */

function DemandCreate({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (id:number) => void;
}): JSX.Element {
  const options = useJson<Options>('/catalogue/options');

  const [step, setStep] = useState<Step>(1);
  const [linkId, setLinkId] = useState('');
  const [receivedAt, setReceivedAt] = useState(today());
  const [expiresAt, setExpiresAt] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [postings, setPostings] = useState<DraftPosting[]>([emptyPosting()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showValidation, setShowValidation] = useState(false);

  const [newTitle,setNewTitle] = useState<string|null>(null);
  const [addedTitles,setAddedTitles] = useState<{id:number;name:string}[]>([]);
  async function addTitle(){
    if(!newTitle?.trim() || busy)return;
    const name = newTitle.trim().replace(/\s+/g, ' ');
    const existing = [...(options.data?.jobTitles ?? []), ...addedTitles]
      .find(title => title.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) {
      setPosting({ jobTitleId: String(existing.id) });
      setNewTitle(null);
      setError('');
      return;
    }
    setBusy(true);setError('');
    try{const {data}=await api<{data:{id:number;name:string}}>('/resource/job-titles',{method:'POST',body:{name}});setAddedTitles(list=>[...list,data]);setPosting({jobTitleId:String(data.id)});setNewTitle(null);}catch(err){setError(err instanceof Error?err.message:'Could not add this title. Try again.');}finally{setBusy(false)}
  }
  const posting = postings[0] ?? emptyPosting();

  const setPosting = (patch: Partial<DraftPosting>) => {
    setPostings((rows) =>
      rows.map((row, index) =>
        index === 0 ? { ...row, ...patch } : row
      )
    );
    setShowValidation(false);
  };

  const linkLabel = (link: any) =>
    `${nameOf(options.data?.companies, link.companyId)} · ${nameOf(
      options.data?.agencies,
      link.agencyId
    )}`;

  const stepOneValid =
    !!linkId &&
    !!receivedAt &&
    (!expiresAt || expiresAt >= receivedAt);

  const jobValid =
    !!posting.jobTitleId &&
    Number.isInteger(Number(posting.vacancies)) &&
    Number(posting.vacancies) > 0 &&
    posting.salaryAmount !== '' &&
    Number.isFinite(Number(posting.salaryAmount)) &&
    Number(posting.salaryAmount) >= 0 &&
    /^[A-Z]{3}$/.test(posting.salaryCurrency);

  const priceValid =
    posting.standardAmount !== '' &&
    Number.isFinite(Number(posting.standardAmount)) &&
    Number(posting.standardAmount) >= 0 &&
    /^[A-Z]{3}$/.test(posting.currency) &&
    !!posting.effectiveFrom &&
    (!posting.effectiveTo || posting.effectiveTo >= posting.effectiveFrom);

  const selectedLink = options.data?.links?.find(
    (link) => String(link.id) === String(linkId)
  );

  const steps = [
    { number: 1, label: 'Employer relationship' },
    { number: 2, label: 'Job details' },
    { number: 3, label: 'Recruitment price' },
  ] as const;

  function nextStep() {
    setError('');

    if (step === 1) {
      if (!stepOneValid) {
        setShowValidation(true);
        return;
      }
      setStep(2);
      setShowValidation(false);
      return;
    }

    if (step === 2) {
      if (!jobValid) {
        setShowValidation(true);
        return;
      }
      setStep(3);
      setShowValidation(false);
    }
  }

  function validationMessage() {
    if (!stepOneValid) {
      return 'Choose an agency and company, then check the job order dates.';
    }

    if (!jobValid) {
      return 'Complete the job title, vacancies and salary details.';
    }

    if (!priceValid) {
      return 'Enter the total price, currency and the date the price starts.';
    }

    return '';
  }

  async function save() {
    setError('');

    if (!stepOneValid) {
      setStep(1);
      setShowValidation(true);
      return;
    }

    if (!jobValid) {
      setStep(2);
      setShowValidation(true);
      return;
    }

    if (!priceValid) {
      setStep(3);
      setShowValidation(true);
      return;
    }

    setBusy(true);

    try {
      const result=await api<{data:{id:number}}>('/catalogue/demands/with-postings', {
        method: 'POST',
        body: {
          linkId: Number(linkId),
          demandReference: reference.trim() || undefined,
          receivedAt,
          expiresAt: expiresAt || null,
          status: 'ACTIVE',
          notes: notes.trim() || null,
          postings: postings.map((item) => ({
            jobTitleId: Number(item.jobTitleId),
            destinationCountryId: item.destinationCountryId
              ? Number(item.destinationCountryId)
              : null,
            vacancies: Number(item.vacancies),
            salaryAmount: Number(item.salaryAmount),
            salaryCurrency: item.salaryCurrency,
            requirements: item.requirements.trim() || null,
            price: {
              standardAmount: Number(item.standardAmount),
              currency: item.currency,
              effectiveFrom: item.effectiveFrom,
              effectiveTo: item.effectiveTo || null,
              notes: item.priceNotes.trim() || null,
            },
          })),
        },
      });

      onSaved(result.data.id);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Could not save this demand. Check the details and try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormBackdrop
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6"
      onClose={onClose} busy={busy}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create job order"
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 border-b border-line bg-surface px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                New record
              </p>
              <h2 className="mt-1 text-xl font-semibold text-fg">
                Create a job order
              </h2>
              <p className="mt-1 text-sm text-muted">
                Add the company requirement, job details and agreed price.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-bg hover:text-fg disabled:opacity-50"
            >
              Close
            </button>
          </div>

          {/* Progress */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            {steps.map((item) => {
              const active = step === item.number;
              const completed = step > item.number;

              return (
                <button
                  key={item.number}
                  type="button"
                  disabled={item.number > step || busy}
                  onClick={() => {
                    setStep(item.number);
                    setShowValidation(false);
                    setError('');
                  }}
                  aria-current={active ? 'step' : undefined}
                  className={`min-w-0 rounded-lg border px-2 py-3 text-left transition sm:px-4 ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : completed
                        ? 'border-primary/30 bg-primary/10 text-fg'
                        : 'border-line bg-bg text-muted'
                  }`}
                >
                  <span className="text-sm font-semibold">{completed && '✓ '}{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {options.loading ? (
            <SkeletonRows rows={5} />
          ) : options.error ? (
            <ErrorState message={options.error} retry={options.reload} />
          ) : (
            <>
              {/* STEP 1 */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-fg">
                      Employer relationship
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {!options.data?.links.length && <Link className="underline" to="/agencies">Add an agency and company</Link>} A job order must be
                      connected to a company and an overseas agency.
                    </p>
                  </div>

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <label className="block text-sm font-semibold text-fg">
                      Company and agency relationship
                      <select
                        aria-label="Select company and agency"
                        className={fieldClass}
                        value={linkId}
                        onChange={(e) => {
                          setLinkId(e.target.value);
                          setShowValidation(false);
                        }}
                      >
                        <option value="">Select a company and agency</option>
                        {(options.data?.links ?? []).map((link) => (
                          <option key={link.id} value={link.id}>
                            {linkLabel(link)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {!options.data?.links?.length && (
                      <p className="mt-3 rounded-lg bg-bg px-3 py-3 text-sm text-muted">
                        No company and agency relationships are available yet.
                        Add a relationship from the Agencies section first.
                      </p>
                    )}
                  </section>

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <h4 className="text-sm font-semibold text-fg">
                      Demand details
                    </h4>
                    <p className="mt-1 text-sm text-muted">
                      Leave the reference blank to generate it automatically.
                    </p>
                    <label className="mt-3 block text-sm font-medium">Demand reference (optional)
                      <input className={fieldClass} value={reference} minLength={3} maxLength={50} onChange={e => setReference(e.target.value)} />
                    </label>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-fg">
                        Received on
                        <DateInput
                          required
                          className={fieldClass}
                          value={receivedAt}
                          onChange={(e) => {
                            setReceivedAt(e.target.value);
                            setShowValidation(false);
                          }}
                        />
                      </label>

                      <label className="block text-sm font-medium text-fg">
                        Expires on
                        <span className="ml-1 text-xs font-normal text-muted">
                          Optional
                        </span>
                        <DateInput
                          className={fieldClass}
                          value={expiresAt}
                          min={receivedAt || undefined}
                          onChange={(e) => {
                            setExpiresAt(e.target.value);
                            setShowValidation(false);
                          }}
                        />
                      </label>
                    </div>
                    <label className="mt-4 block text-sm font-medium">Demand notes (optional)
                      <textarea rows={3} className={fieldClass} value={notes} onChange={e => setNotes(e.target.value)} />
                    </label>
                  </section>
                </div>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-fg">
                      Job details
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Enter the salary the employer will pay the worker.
                    </p>
                  </div>

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-semibold text-fg">
                        Job title
                        <select
                          className={fieldClass}
                          value={posting.jobTitleId}
                          onChange={(e) =>
                            setPosting({ jobTitleId: e.target.value })
                          }
                        >
                          <option value="">Select a job title</option>
                          {[...(options.data?.jobTitles ?? []), ...addedTitles].map((title) => (
                            <option key={title.id} value={title.id}>
                              {title.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div>{newTitle===null ? <Button type="button" variant="ghost" onClick={()=>setNewTitle("")}>+ Add new job title</Button> : <><label>New job title<input className={fieldClass} value={newTitle} onChange={e=>setNewTitle(e.target.value)} /></label><Button type="button" disabled={busy || !newTitle.trim()} onClick={addTitle}>Save and select title</Button><Button type="button" variant="ghost" onClick={() => setNewTitle(null)}>Cancel</Button></>}</div>

                      <label className="block text-sm font-semibold text-fg">
                        Destination country
                        <span className="ml-1 text-xs font-normal text-muted">
                          Optional
                        </span>
                        <select
                          className={fieldClass}
                          value={posting.destinationCountryId}
                          onChange={(e) =>
                            setPosting({
                              destinationCountryId: e.target.value,
                            })
                          }
                        >
                          <option value="">Not specified</option>
                          {(options.data?.countries ?? []).map((country) => (
                            <option key={country.id} value={country.id}>
                              {country.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-sm font-semibold text-fg">
                        Number of vacancies
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className={fieldClass}
                          value={posting.vacancies}
                          onChange={(e) =>
                            setPosting({ vacancies: e.target.value })
                          }
                        />
                      </label>

                      <div className="grid grid-cols-[1fr_100px] gap-3">
                        <label className="block text-sm font-semibold text-fg">
                          Salary offered to the worker
                          <input
                            type="number"
                            min="0"
                            className={fieldClass}
                            value={posting.salaryAmount}
                            onChange={(e) =>
                              setPosting({ salaryAmount: e.target.value })
                            }
                            placeholder="Amount"
                          />
                        </label>

                        <label className="block text-sm font-semibold text-fg">
                          Salary currency
                          <CurrencySelect
                            className={fieldClass}
                            value={posting.salaryCurrency}
                            onChange={(e) =>
                              setPosting({
                                salaryCurrency: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </label>
                      </div>

                      <label className="block text-sm font-semibold text-fg sm:col-span-2">
                        Job requirements
                        <span className="ml-1 text-xs font-normal text-muted">
                          Optional
                        </span>
                        <textarea
                          rows={4}
                          className={fieldClass}
                          value={posting.requirements}
                          onChange={(e) =>
                            setPosting({ requirements: e.target.value })
                          }
                          placeholder="Describe experience, skills, qualifications or other requirements..."
                        />
                      </label>
                    </div>
                  </section>

                  <div className="rounded-lg bg-primary/10 px-4 py-3 text-sm text-fg">
                    <span className="font-semibold">Remember:</span> Vacancies
                    means the number of workers requested by the agency, not
                    the number of applicants already selected.
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-fg">
                      Recruitment price
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Finance records this fee when the applicant selects the job.
                    </p>
                  </div>

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <h4 className="text-sm font-semibold text-fg">
                      Initial price version
                    </h4>
                    <p className="mt-1 text-sm text-muted">
                      You can add another price version later when the price
                      changes.
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-semibold text-fg">
                        Recruitment fee
                        <input
                          type="number"
                          min="0"
                          className={fieldClass}
                          value={posting.standardAmount}
                          onChange={(e) =>
                            setPosting({ standardAmount: e.target.value })
                          }
                          placeholder="Enter amount"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-fg">
                        Recruitment price currency
                        <CurrencySelect
                          className={fieldClass}
                          value={posting.currency}
                          onChange={(e) =>
                            setPosting({
                              currency: e.target.value.toUpperCase(),
                            })
                          }
                        />
                      </label>

                      <label className="block text-sm font-semibold text-fg">
                        Price valid from
                        <DateInput
                          className={fieldClass}
                          value={posting.effectiveFrom}
                          onChange={(e) =>
                            setPosting({ effectiveFrom: e.target.value })
                          }
                        />
                      </label>

                      <label className="block text-sm font-semibold text-fg">
                        Price valid until
                        <span className="ml-1 text-xs font-normal text-muted">
                          Optional
                        </span>
                        <DateInput
                          min={posting.effectiveFrom || undefined}
                          className={fieldClass}
                          value={posting.effectiveTo}
                          onChange={(e) =>
                            setPosting({ effectiveTo: e.target.value })
                          }
                        />
                      </label>

                      <label className="block text-sm font-semibold text-fg sm:col-span-2">
                        Price notes
                        <span className="ml-1 text-xs font-normal text-muted">
                          Optional
                        </span>
                        <textarea
                          rows={2}
                          className={fieldClass}
                          value={posting.priceNotes}
                          onChange={(e) =>
                            setPosting({ priceNotes: e.target.value })
                          }
                          placeholder="Any notes about this price..."
                        />
                      </label>
                    </div>
                  </section>

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <h4 className="text-sm font-semibold text-fg">
                      Review this demand
                    </h4>

                    <dl className="mt-3 divide-y divide-line">
                      <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <dt className="text-muted">Company and agency</dt>
                        <dd className="font-medium text-fg">
                          {selectedLink ? linkLabel(selectedLink) : 'Not selected'}
                        </dd>
                      </div>

                      <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <dt className="text-muted">Job title</dt>
                        <dd className="font-medium text-fg">
                          {nameOf(
                            [...(options.data?.jobTitles ?? []), ...addedTitles],
                            posting.jobTitleId
                          )}
                        </dd>
                      </div>

                      <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <dt className="text-muted">Vacancies</dt>
                        <dd className="font-medium text-fg">
                          {posting.vacancies || '—'}
                        </dd>
                      </div>

                      <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <dt className="text-muted">Salary offered</dt>
                        <dd className="font-medium text-fg">
                          {posting.salaryAmount
                            ? `${posting.salaryAmount} ${posting.salaryCurrency}`
                            : 'Not entered'}
                        </dd>
                      </div>

                      <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <dt className="text-muted">Total price</dt>
                        <dd className="font-semibold text-fg">
                          {posting.standardAmount
                            ? `${posting.currency} ${posting.standardAmount}`
                            : 'Not entered'}
                        </dd>
                      </div>
                    </dl>
                  </section>


                </div>
              )}
            </>
          )}

          {(showValidation || step === 3) && validationMessage() && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3 py-3 text-sm text-danger"
            >
              {validationMessage()}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3 py-3 text-sm text-danger"
            >
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-7">
          <div>
            {step > 1 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setStep(step === 3 ? 2 : 1);
                  setShowValidation(false);
                  setError('');
                }}
              >
                ← Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>

            {step < 3 ? (
              <Button
                disabled={busy || options.loading || !!options.error}
                onClick={nextStep}
              >
                Continue →
              </Button>
            ) : (
              <Button
                disabled={busy || options.loading || !!options.error || Boolean(validationMessage())}
                onClick={() => void save()}
              >
                {busy ? 'Saving...' : 'Create job order'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </FormBackdrop>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DEMANDS LIST                                  */
/* -------------------------------------------------------------------------- */

const orderForm = (row: { id: string }): FormDef => ({
  title: 'Edit job order',
  path: `/resource/demands/${row.id}`,
  method: 'PATCH' as const,
  fields: [
    {
      name: 'receivedAt',
      label: 'Received on',
      type: 'date',
      required: true,
    },
    {
      name: 'expiresAt',
      label: 'Expires on',
      type: 'date',
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: statusOptions,
    },
    {
      name: 'notes',
      label: 'Notes',
      type: 'textarea',
    },
  ],
});

const orderInitial = (row: any) => ({
  ...row,
  receivedAt: dateInputValue(row.receivedAt, true),
  expiresAt: dateInputValue(row.expiresAt, true),
});

export function DemandsPage(): JSX.Element {
  const { can } = useAuth();

  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const options = useJson<Options>('/catalogue/options');

  const canManage = can('CEO', 'STAFF');

  if (!canManage) {
    return <EmptyState title="You do not have access to this page." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Job orders"
        hint="Manage overseas job requirements, vacancies and prices."
        actions={
          <><Link to="/agencies?manageCountries=1" className="text-primary underline">Manage Countries</Link><Button onClick={() => setOpen(true)}>
            + New job order
          </Button></>
        }
      />

      <ListPage
        cfg={{
          refreshKey: refresh,
          title: 'Job orders',
          resource: 'demands',
          embedded: true,
          responsive: true,
          actionMenu: true,
          wideSearch: true,
          preserveQuery: true,
          searchPlaceholder: 'Search by job, company or agency',
          filters: [
            {
              key: 'status',
              label: 'Status',
              type: 'select',
              options: statusOptions,
            },
          ],
          columns: [
            {
              header: 'Job',
              mobile: true,
              cell: (row: any) => (
                <div>
                  <p className="font-semibold text-fg">
                    {row.jobPostings?.[0]?.jobTitle?.name || 'Job demand'}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {row.jobPostings?.[0]?.vacancies ?? '—'} vacancies
                  </p>
                </div>
              ),
            },
            {
              header: 'Agency / company',
              mobile: true,
              className: 'hidden md:table-cell',
              cell: (row: any) => (
                <div>
                  <p className="font-medium text-fg">
                    {row.link?.company?.name || '—'}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {row.link?.agency?.name || '—'}
                  </p>
                </div>
              ),
            },
            {
              header: 'Received',
              mobile: true,
              className: 'hidden lg:table-cell',
              cell: (row: any) => displayDate(row.receivedAt, true),
            },
            {
              header: 'Expires',
              mobile: true,
              className: 'hidden lg:table-cell',
              cell: (row: any) =>
                row.expiresAt
                  ? displayDate(row.expiresAt, true)
                  : 'No expiry',
            },
            {
              header: 'Status',
              mobile: true,
              cell: (row: any) => <StatusBadge value={row.status} />,
            },
          ],
          rowTo: (row: any) => `/demands/${row.id}`,
          rowActions: [
            {
              label: 'Edit job order',
              perm: ['CEO', 'STAFF'],
              form: orderForm,
              initial: orderInitial,
            },
            // Status changes go through the lifecycle route; the generic update ignores status.
            {
              label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate job order' : 'Activate job order',
              perm: ['CEO', 'STAFF'],
              method: 'PATCH',
              path: (row: any) => `/resource/demands/${row.id}/lifecycle`,
              body: (row: any) => ({ action: row.status === 'ACTIVE' ? 'DEACTIVATE' : 'ACTIVATE' }),
              when: (row: any) => row.status !== 'CLOSED',
            },
            {
              label: 'Close job order',
              perm: ['CEO', 'STAFF'],
              method: 'PATCH',
              path: (row: any) => `/resource/demands/${row.id}/lifecycle`,
              body: () => ({ action: 'CLOSE' }),
              when: (row: any) => row.status !== 'CLOSED',
              confirmTitle: 'Close this job order? It stops taking new applicants. You can restore it later.',
            },
            {
              label: 'Restore job order',
              perm: ['CEO', 'STAFF'],
              method: 'PATCH',
              path: (row: any) => `/resource/demands/${row.id}/lifecycle`,
              body: () => ({ action: 'RESTORE' }),
              when: (row: any) => row.status === 'CLOSED',
            },
          ],
          empty: {
            title: 'No job orders yet',
            hint: 'Create a job order to record a new overseas job requirement.',
          },
        }}
      />

      {open && (
        <DemandCreate
          onClose={() => setOpen(false)}
          onSaved={(id) => {
            setOpen(false);
            options.reload();
            setRefresh((value) => value + 1);
            navigate("/demands/"+id);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                          DEMAND DETAIL COMPONENTS                          */
/* -------------------------------------------------------------------------- */

type Price = {
  id: string;
  currency: string;
  standardAmount: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  notes: string | null;
  components: { id: string; name: string; amount: string }[];
};

type Posting = {
  id: string;
  jobTitle: { name: string };
  destinationCountry: { name: string } | null;
  vacancies: number;
  salaryAmount: string | null;
  salaryCurrency: string | null;
  requirements: string | null;
  priceVersions: Price[];
};

type OrderDetail = {
  id: string;
  demandReference: string;
  status: string;
  receivedAt: string;
  expiresAt: string | null;
  notes: string | null;
  link: { id: string; company: { name: string }; agency: { name: string } };
  jobPostings: Posting[];
};

const columns = 'grid gap-4 min-[561px]:grid-cols-2 min-[821px]:grid-cols-3';
const panel = 'rounded-xl border border-line bg-surface p-4 sm:p-6';
const heading = 'flex flex-wrap items-center justify-between gap-3';
const hint = 'mt-1 text-sm text-muted';
const eyebrow = 'text-xs font-semibold uppercase tracking-wider text-primary';

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="mt-1 font-semibold">{children}</dd>
  </div>;
}

function SummaryMetric({ label, value, description }: {
  label: string; value: ReactNode; description: string;
}) {
  return <div className={panel}>
    <dt className="text-sm font-medium text-muted">{label}</dt>
    <dd className="mt-2 text-xl font-semibold tabular-nums">{value}</dd>
    <dd className={hint}>{description}</dd>
  </div>;
}

function PostingFields({ posting }: { posting: Posting }) {
  return <>
    <dl className={columns}>
      <DetailField label="Vacancies">{posting.vacancies}</DetailField>
      <DetailField label="Destination">{posting.destinationCountry?.name || 'Not specified'}</DetailField>
      <DetailField label="Salary">
        {posting.salaryAmount == null ? 'Not recorded' :
          <Money amount={posting.salaryAmount} currency={posting.salaryCurrency ?? ''} />}
      </DetailField>
    </dl>
    <div>
      <h4 className="font-semibold">Requirements</h4>
      <p className="mt-1 whitespace-pre-wrap text-sm">{posting.requirements || 'No requirements recorded for this position.'}</p>
    </div>
  </>;
}

function PriceHistory({ versions, current }: { versions: Price[]; current: Price | null }) {
  const [expanded, setExpanded] = useState(false);
  return <div>
    <div className={heading}>
      <h4 className="font-semibold">Price history{expanded && ` (${versions.length})`}</h4>
      {versions.length > 0 && (
        <button type="button" className="text-sm font-semibold text-primary hover:underline"
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : 'Show all versions'}
        </button>
      )}
    </div>
    <div className="mt-3">
      {!versions.length ? <p className={hint}>No price versions have been recorded for this posting.</p> :
        <DataTable headers={['Standard amount', 'Effective from', 'Effective to', 'Details']}>
          {(expanded ? versions : versions.slice(0, 3)).map(price => (
            <tr key={price.id}>
              <td><Money currency={price.currency} amount={price.standardAmount} />
                {price === current && <span className="ml-2 text-xs font-semibold text-primary">Current</span>}
              </td>
              <td>{displayDate(price.effectiveFrom, true)}</td>
              <td>{price.effectiveTo ? displayDate(price.effectiveTo, true) : 'Open-ended'}</td>
              <td>
                {price.notes}
                {price.components.length ? (
                  <details open={expanded}>
                    <summary className="cursor-pointer text-primary">Components</summary>
                    {price.components.map(part => (
                      <div key={part.id}>{part.name} · <Money currency={price.currency} amount={part.amount} /></div>
                    ))}
                    <strong>Total <Money currency={price.currency} amount={price.components.reduce((sum, part) => sum + Number(part.amount), 0)} /></strong>
                  </details>
                ) : expanded ? 'No components recorded.' : !price.notes && '—'}
              </td>
            </tr>
          ))}
        </DataTable>}
    </div>
  </div>;
}

export function DemandDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id = '' } = useParams();
  const canManage = can('CEO', 'STAFF');
  const { data, loading, error, reload } = useJson<OrderDetail>(
    canManage && id ? `/catalogue/demands/${id}` : ''
  );
  const [editing, setEditing] = useState<'order' | 'link' | null>(null);
  const [viewing, setViewing] = useState<Posting | null>(null);
  const [priceTarget, setPriceTarget] = useState<string | null>(null);

  if (!canManage) return <EmptyState title="You do not have access to this page." />;
  if (loading || (!data && !error && id)) return <SkeletonRows rows={7} />;
  if (error || !data) return <ErrorState message={error || 'Job order not found.'} />;

  const { link, jobPostings: rows } = data;
  const company = link.company.name;
  const agency = link.agency.name;
  const todayKey = today();
  const currentVersion = (versions: Price[]) =>
    versions.find(price =>
      price.effectiveFrom.slice(0, 10) <= todayKey &&
      (!price.effectiveTo || price.effectiveTo.slice(0, 10) >= todayKey)
    ) ?? versions[0] ?? null;

  return (
    <div className="space-y-5 rounded-xl bg-bg p-3 text-fg [overflow-wrap:anywhere] sm:p-5">
      <nav aria-label="Breadcrumb" className="flex gap-2 text-sm text-muted">
        <Link className="font-medium text-primary hover:underline" to="/demands">← Job orders</Link>
        <span>/</span> Job order details
      </nav>
      <div>
        <p className={eyebrow}>Job order · {data.demandReference || id}</p>
        <PageHeader title="Job order details" hint={`${company} · ${agency}`}
          actions={<Button onClick={() => setEditing('order')}>Edit job order</Button>} />
      </div>
      <dl className={columns}>
        <SummaryMetric label="Job postings" value={rows.length} description="Position listed in this order" />
        <SummaryMetric label="Total vacancies" value={rows.reduce((sum, row) => sum + Number(row.vacancies), 0)} description="Across the job postings" />
        <SummaryMetric label="Price overview" value="See posting prices" description="Current amount and price history below" />
      </dl>
      <Tabs tabs={[{ key: 'overview', label: 'Overview' }]} value="overview" onChange={() => {}} />
      <TabPanel label="Overview">
        <section className={panel}>
          <h2 className="text-lg font-semibold">Job posting</h2>
          <p className={hint}>The position requested under this job order.</p>
          {!rows.length && <EmptyState title="No job postings recorded." />}
          {rows.map((posting, index) => {
            const current = currentVersion(posting.priceVersions);
            return (
              <article key={posting.id} className="mt-5 space-y-5 border-t border-line pt-5">
                <div className={heading}>
                  <div>
                    <p className={eyebrow}>Position {index + 1}</p>
                    <h3 className="mt-1 text-xl font-semibold">{posting.jobTitle.name}</h3>
                    <p className={hint}>Requested by {company} · through {agency}</p>
                  </div>
                  <Button variant="secondary" onClick={() => setViewing(posting)}>View posting</Button>
                </div>
                <PostingFields posting={posting} />
                <div className="border-t border-line pt-5">
                  <div className={heading}>
                    <div>
                      <h4 className="font-semibold">Price for this posting</h4>
                      <p className={hint}>Amounts and dates are specific to this job posting.</p>
                    </div>
                    <Button onClick={() => setPriceTarget(String(posting.id))}>Manage price</Button>
                  </div>
                  <div className="mt-4 grid gap-4 min-[561px]:grid-cols-2">
                    <div className="rounded-xl border border-line p-4">
                      <p className="text-sm text-muted">Current standard amount</p>
                      <p className="mt-2 text-xl font-semibold">
                        {current ? <Money amount={current.standardAmount} currency={current.currency} /> : 'Not set'}
                      </p>
                      <p className={hint}>{current ? `Effective from ${displayDate(current.effectiveFrom, true)}` : 'No active price available'}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--soft-matcha)] p-4 text-primary">
                      <p className="text-sm">Price status</p>
                      <p className="mt-2 text-lg font-semibold">{current ? 'Price recorded' : 'Needs a price'}</p>
                      <p className="mt-1 text-sm">{current
                        ? current.effectiveTo ? `Effective until ${displayDate(current.effectiveTo, true)}` : 'No end date'
                        : 'Add a price to make this posting ready for use.'}</p>
                    </div>
                  </div>
                </div>
                <PriceHistory versions={posting.priceVersions} current={current} />
              </article>
            );
          })}
        </section>
        <section className={`mt-5 space-y-5 ${panel}`}>
          <div className={heading}>
            <div>
              <h2 className="text-lg font-semibold">Company and agency relationship</h2>
              <p className={hint}>The organizations connected to this job order.</p>
            </div>
            <Button variant="secondary" onClick={() => setEditing('link')}>Edit relationship</Button>
          </div>
          <dl className={columns}>
            <DetailField label="Company">{company}</DetailField>
            <DetailField label="Foreign agency">{agency}</DetailField>
            <DetailField label="Job order status"><StatusBadge value={data.status} /></DetailField>
          </dl>
          <div className="border-t border-line pt-4">
            <h3 className="font-semibold">Demand notes</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm">{data.notes || 'No notes recorded.'}</p>
          </div>
        </section>
      </TabPanel>
      {editing && (
        <FormDialog open
          form={editing === 'order' ? orderForm(data) : {
            title: 'Edit relationship', path: `/catalogue/links/${link.id}`, method: 'PATCH', fields: linkFields,
          }}
          initial={editing === 'order' ? orderInitial(data) : linkInitial(link)}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
      {viewing && (
        <Dialog title={viewing.jobTitle.name} onClose={() => setViewing(null)}>
          <div className="mt-4 max-h-[65vh] space-y-4 overflow-auto">
            <p className={hint}>Requested by {company} · through {agency}</p>
            <PostingFields posting={viewing} />
          </div>
        </Dialog>
      )}
      {priceTarget && (
        <PriceVersionModal postingId={priceTarget} onClose={(saved) => {
          setPriceTarget(null);
          if (saved) reload();
        }} />
      )}
    </div>
  );
}
