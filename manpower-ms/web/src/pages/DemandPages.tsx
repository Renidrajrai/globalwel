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
  Money,
  PageHeader,
  SkeletonRows,
  StatusBadge,
} from '../components/ui';
import { api, ApiError } from '../lib/api';
import { dateInputValue, displayDate } from '../lib/dates';
import { useJson, useOne } from '../lib/useApi';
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
  const [notes, setNotes] = useState('');
  const [postings, setPostings] = useState<DraftPosting[]>([emptyPosting()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showValidation, setShowValidation] = useState(false);

  const [newTitle,setNewTitle] = useState<string|null>(null);
  const [addedTitles,setAddedTitles] = useState<{id:number;name:string}[]>([]);
  async function addTitle(){
    if(!newTitle?.trim() || busy)return;
    setBusy(true);setError('');
    try{const {data}=await api<{data:{id:number;name:string}}>('/resource/job-titles',{method:'POST',body:{name:newTitle.trim()}});setAddedTitles(list=>[...list,data]);setPosting({jobTitleId:String(data.id)});setNewTitle(null);}catch(err){setError(err instanceof Error?err.message:'Could not add this title. Try again.');}finally{setBusy(false)}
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
    { number: 1, label: 'Company & Agency' },
    { number: 2, label: 'Job details' },
    { number: 3, label: 'Price' },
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
                  <span className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        active
                          ? 'bg-white/20 text-white'
                          : completed
                            ? 'bg-primary text-white'
                            : 'bg-surface text-muted'
                      }`}
                    >
                      {completed ? '✓' : item.number}
                    </span>
                    <span className="truncate text-xs font-semibold sm:text-sm">
                      {item.label}
                    </span>
                  </span>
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
                      Which agency and company is this job order for?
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
                      Demand dates
                    </h4>
                    <p className="mt-1 text-sm text-muted">
                      Record when the job requirement was received.
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-fg">
                        Received on
                        <input
                          type="date"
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
                        <input
                          type="date"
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
                  </section>
                </div>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-fg">
                      What job is the agency offering?
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Enter the position, number of vacancies and salary.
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
                      <div>{newTitle===null ? <Button type="button" variant="ghost" onClick={()=>setNewTitle("")}>+ Add new job title</Button> : <><label>New job title<input className={fieldClass} value={newTitle} onChange={e=>setNewTitle(e.target.value)} /></label><Button type="button" disabled={busy || !newTitle.trim()} onClick={addTitle}>Save title</Button></>}</div>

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
                          Salary offered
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
                          Currency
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
                      Set the total price
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Record the price applicable to this job and when it
                      becomes effective.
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
                        Total price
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
                        Currency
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
                        <input
                          type="date"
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
                        <input
                          type="date"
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

                  <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                    <label className="block text-sm font-semibold text-fg">
                      Demand notes
                      <span className="ml-1 text-xs font-normal text-muted">
                        Optional
                      </span>
                      <textarea
                        rows={3}
                        className={fieldClass}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Additional information about this job order..."
                      />
                    </label>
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
          <><Link to="/agencies?manageCountries=1" className="text-primary underline">Manage Countries</Link><Link to="/job-titles" className="text-primary underline">Job titles</Link><Button onClick={() => setOpen(true)}>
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
          rowTo: (row: any) => `/job orders/${row.id}`,
          rowActions: [
            {
              label: 'Edit job order',
              perm: ['CEO', 'STAFF'],
              form: (row: any) => ({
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
              }),
              initial: (row: any) => ({
                ...row,
                receivedAt: dateInputValue(row.receivedAt, true),
                expiresAt: dateInputValue(row.expiresAt, true),
              }),
            },
            {
              label: (row: any) =>
                row.status === 'ACTIVE'
                  ? 'Deactivate demand'
                  : 'Activate demand',
              perm: ['CEO', 'STAFF'],
              method: 'PATCH',
              path: (row: any) => `/resource/job orders/${row.id}`,
              body: (row: any) => ({
                status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
              }),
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

function SummaryMetric({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}): JSX.Element {
  return (
    <div className="min-w-0 rounded-xl bg-bg px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd className="mt-2 text-xl font-semibold tabular-nums text-fg">
        {value}
      </dd>
    </div>
  );
}

function OverviewRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[minmax(9rem,0.8fr)_minmax(0,1.4fr)] sm:gap-4">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold text-fg">
        {children}
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DEMAND DETAILS                                */
/* -------------------------------------------------------------------------- */

export function DemandDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id = '' } = useParams();

  const { data, loading, error, reload } = useOne<any>('demands', id);
  const link = useOne<any>('links', data?.agencyCompanyLinkId);
  const postings = useJson<any[]>(
    id ? `/catalogue/demands/${id}/postings` : ''
  );

  const [tab, setTab] = useState<'overview' | 'postings'>('overview');
  const [priceTarget, setPriceTarget] = useState<string | null>(null);

  const canManage = can('CEO', 'STAFF');

  if (!canManage) {
    return <EmptyState title="You do not have access to this page." />;
  }

  if (loading || postings.loading) {
    return (
      <div className="py-5">
        <SkeletonRows rows={7} />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || 'Demand not found.'} />;
  }

  function reloadAll() {
    reload();
    link.reload();
    postings.reload();
  }

  const rows = postings.data ?? [];
  const todayKey = today();

  const currentVersion = (versions: any[]) =>
    versions.find(
      (price: any) =>
        price.effectiveFrom?.slice(0, 10) <= todayKey &&
        (!price.effectiveTo || price.effectiveTo.slice(0, 10) >= todayKey)
    ) ??
    versions[0] ??
    null;

  const totals = rows.reduce<Record<string, number>>((acc, posting) => {
    const price = currentVersion(posting.priceVersions ?? []);

    if (price) {
      const currency = price.currency || 'NPR';
      acc[currency] = (acc[currency] ?? 0) + Number(price.standardAmount);
    }

    return acc;
  }, {});

  const totalVacancies = rows.reduce(
    (sum, posting) => sum + Number(posting.vacancies || 0),
    0
  );

  const standardTotals = Object.entries(totals).map(
    ([currency, amount]) => (
      <Money key={currency} currency={currency} amount={amount} />
    )
  );

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <Link
        className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-muted transition hover:text-primary"
        to="/demands"
      >
        ← Back to demands
      </Link>

      {/* Page heading */}
      <PageHeader
        title={data.demandReference || `Demand #${id}`}
        hint={`${link.data?.company?.name || 'Company not set'} · ${
          link.data?.agency?.name || 'Agency not set'
        }`}
        actions={<StatusBadge value={data.status} />}
      />

      {data.externalReference && (
        <div className="rounded-lg border border-line bg-surface px-4 py-3 text-sm">
          <span className="text-muted">External reference: </span>
          <span className="font-semibold text-fg">
            {data.externalReference}
          </span>
        </div>
      )}

      {/* Key information */}
      <dl className="grid gap-3 rounded-2xl border border-line bg-surface p-3 sm:grid-cols-3 sm:p-4">
        <SummaryMetric label="Jobs" value={rows.length} />
        <SummaryMetric label="Total vacancies" value={totalVacancies} />
        <SummaryMetric
          label="Total price total"
          value={
            standardTotals.length ? (
              <div className="flex flex-col gap-1 text-base">
                {standardTotals}
              </div>
            ) : (
              '—'
            )
          }
        />
      </dl>

      {/* Main tabs */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="border-b border-line px-4 pt-4 sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-fg">
              Demand information
            </h2>
            <p className="mt-1 text-sm text-muted">
              View the demand summary, job details and pricing history.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Job order details"
            className="mt-4 flex flex-wrap gap-2"
          >
            <Button
              size="sm"
              role="tab"
              aria-selected={tab === 'overview'}
              variant={tab === 'overview' ? 'primary' : 'secondary'}
              onClick={() => setTab('overview')}
            >
              Overview
            </Button>

            <Button
              size="sm"
              role="tab"
              aria-selected={tab === 'postings'}
              variant={tab === 'postings' ? 'primary' : 'secondary'}
              onClick={() => setTab('postings')}
            >
              Postings & prices
            </Button>
          </div>
        </div>

        {/* Overview tab */}
        {tab === 'overview' && (
          <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
            <section className="rounded-xl border border-line bg-bg p-4 sm:p-5">
              <h3 className="text-base font-semibold text-fg">
                Company and agency
              </h3>
              <p className="mt-1 text-sm text-muted">
                The relationship this demand belongs to.
              </p>

              <dl className="mt-3 divide-y divide-line">
                <OverviewRow label="Company">
                  {link.data?.company?.name || '—'}
                </OverviewRow>
                <OverviewRow label="Foreign agency">
                  {link.data?.agency?.name || '—'}
                </OverviewRow>
              </dl>
            </section>

            <section className="rounded-xl border border-line bg-bg p-4 sm:p-5">
              <h3 className="text-base font-semibold text-fg">
                Dates and status
              </h3>
              <p className="mt-1 text-sm text-muted">
                Important dates for this job requirement.
              </p>

              <dl className="mt-3 divide-y divide-line">
                <OverviewRow label="Received date">
                  {displayDate(data.receivedAt, true)}
                </OverviewRow>
                <OverviewRow label="Expiry date">
                  {data.expiresAt
                    ? displayDate(data.expiresAt, true)
                    : 'No expiry'}
                </OverviewRow>
                <OverviewRow label="Current status">
                  <StatusBadge value={data.status} />
                </OverviewRow>
              </dl>
            </section>

            <section className="rounded-xl border border-line bg-bg p-4 sm:p-5 md:col-span-2">
              <h3 className="text-base font-semibold text-fg">
                Demand notes
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-fg">
                {data.notes || 'No notes have been recorded for this demand.'}
              </p>
            </section>
          </div>
        )}

        {/* Postings and prices tab */}
        {tab === 'postings' && (
          <div className="space-y-4 p-4 sm:p-5">
            {rows.map((posting) => {
              const versions = posting.priceVersions ?? [];
              const current = currentVersion(versions);

              return (
                <article
                  key={posting.id}
                  className="rounded-xl border border-line bg-bg p-4 sm:p-5"
                >
                  {/* Job summary */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Job posting
                      </p>

                      <h3 className="mt-1 text-lg font-semibold text-fg">
                        {posting.jobTitle?.name || 'Job posting'}
                      </h3>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                        <span className="text-muted">
                          Vacancies:{' '}
                          <strong className="font-semibold text-fg">
                            {posting.vacancies}
                          </strong>
                        </span>

                        <span className="text-muted">
                          Destination:{' '}
                          <strong className="font-semibold text-fg">
                            {posting.destinationCountry?.name ||
                              'Not specified'}
                          </strong>
                        </span>
                      </div>

                      {posting.salaryAmount != null && (
                        <p className="mt-2 text-sm text-muted">
                          Salary offered:{' '}
                          <span className="font-semibold text-fg">
                            <Money
                              currency={posting.salaryCurrency}
                              amount={posting.salaryAmount}
                            />
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      {current && (
                        <div className="sm:text-right">
                          <p className="text-xs font-medium text-muted">
                            Current total price
                          </p>
                          <p className="mt-1 text-xl font-semibold tabular-nums text-fg">
                            <Money
                              currency={current.currency}
                              amount={current.standardAmount}
                            />
                          </p>
                        </div>
                      )}

                      {canManage && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPriceTarget(String(posting.id))}
                        >
                          + Price version
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Requirements */}
                  <section className="mt-5 border-t border-line pt-4">
                    <h4 className="text-sm font-semibold text-fg">
                      Job requirements
                    </h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">
                      {posting.requirements || 'No requirements recorded.'}
                    </p>
                  </section>

                  {/* Price versions */}
                  <section className="mt-5 border-t border-line pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-base font-semibold text-fg">
                          Price history
                        </h4>
                        <p className="mt-1 text-sm text-muted">
                          {versions.length} recorded price version
                          {versions.length === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    {versions.length === 0 ? (
                      <p className="mt-3 rounded-lg bg-surface px-3 py-4 text-sm text-muted">
                        No price versions recorded.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {versions.map(
                          (price: any, versionIndex: number) => {
                            const components = Array.isArray(price.components)
                              ? price.components
                              : [];

                            const isCurrent = current === price;

                            return (
                              <div
                                key={price.id ?? versionIndex}
                                className="rounded-xl border border-line bg-surface p-4"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-lg font-semibold tabular-nums text-fg">
                                        <Money
                                          currency={price.currency}
                                          amount={price.standardAmount}
                                        />
                                      </span>

                                      {isCurrent && (
                                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                                          Current
                                        </span>
                                      )}
                                    </div>

                                    <div className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                                      <p className="text-muted">
                                        From:{' '}
                                        <span className="font-medium text-fg">
                                          {displayDate(
                                            price.effectiveFrom,
                                            true
                                          )}
                                        </span>
                                      </p>

                                      <p className="text-muted">
                                        To:{' '}
                                        <span className="font-medium text-fg">
                                          {price.effectiveTo
                                            ? displayDate(
                                                price.effectiveTo,
                                                true
                                              )
                                            : 'No end date'}
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                {price.notes && (
                                  <p className="mt-3 whitespace-pre-wrap border-t border-line pt-3 text-sm leading-6 text-muted">
                                    {price.notes}
                                  </p>
                                )}

                                {components.length > 0 && (
                                  <div className="mt-4 border-t border-line pt-3">
                                    <h5 className="text-sm font-semibold text-fg">
                                      Price components
                                    </h5>

                                    <dl className="mt-2 divide-y divide-line">
                                      {components.map(
                                        (
                                          part: any,
                                          componentIndex: number
                                        ) => (
                                          <div
                                            key={
                                              part.id ??
                                              `${part.name}-${componentIndex}`
                                            }
                                            className="flex items-center justify-between gap-3 py-2 text-sm"
                                          >
                                            <dt className="min-w-0 text-fg">
                                              {part.name}
                                            </dt>
                                            <dd className="shrink-0 font-medium tabular-nums text-fg">
                                              <Money
                                                currency={price.currency}
                                                amount={part.amount}
                                              />
                                            </dd>
                                          </div>
                                        )
                                      )}
                                    </dl>

                                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
                                      <span className="font-semibold text-fg">
                                        Components total
                                      </span>
                                      <span className="font-semibold tabular-nums text-fg">
                                        <Money
                                          currency={price.currency}
                                          amount={components.reduce(
                                            (sum: number, part: any) =>
                                              sum +
                                              Number(part.amount || 0),
                                            0
                                          )}
                                        />
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    )}
                  </section>
                </article>
              );
            })}

            {rows.length === 0 && (
              <EmptyState title="No jobs are recorded for this job order." />
            )}
          </div>
        )}
      </section>

      {postings.error && (
        <p role="alert" className="text-sm text-danger">
          {postings.error}
        </p>
      )}

      {priceTarget && (
        <PriceVersionModal
          postingId={priceTarget}
          onClose={(saved) => {
            setPriceTarget(null);
            if (saved) reloadAll();
          }}
        />
      )}
    </div>
  );
}

export function JobTitlesPage(){
  const fields=[{name:'name',label:'Job title',required:true}];
  return <ListPage<{id:string;name:string;active:boolean}> cfg={{title:'Job titles',resource:'job-titles',empty:{title:'No job titles found.'},columns:[{header:'Job title',cell:r=>r.name},{header:'Status',cell:r=>r.active?'Active':'Inactive'}],primary:{label:'Add job title',form:{title:'Add job title',path:'/resource/job-titles',fields}},rowActions:[{label:'Edit',initial:r=>({name:r.name}),form:r=>({title:'Edit job title',path:'/resource/job-titles/'+r.id,method:'PATCH',fields})},{label:'Make inactive',when:r=>r.active,method:'PATCH',path:r=>'/resource/job-titles/'+r.id,body:()=>({active:false})}]}} />;
}
