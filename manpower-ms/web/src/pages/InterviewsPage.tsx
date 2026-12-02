import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from '../components/ui';
import { ApiError, api } from '../lib/api';

type PostingChoice = {
  id: number;
  jobTitle?: { name?: string };
  demand?: {
    demandReference?: string;
    link?: {
      company?: { name?: string };
      agency?: { name?: string };
    };
  };
};

type ApplicationOption = {
  id: number;
  applicationCode: string;
  status: string;
  candidate: {
    id: number;
    candidateCode?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
  preferences: Array<{
    jobPostingId: number;
    preferenceOrder: number;
    jobPosting: PostingChoice;
  }>;
};

type InterviewRecord = {
  id: number;
  applicationId: number;
  jobPostingId: number | null;
  roundType: string;
  scheduledAt: string | null;
  completedAt: string | null;
  result: string | null;
  notes: string | null;
  application: {
    id: number;
    applicationCode: string;
    status: string;
    candidate: ApplicationOption['candidate'];
  };
  jobPosting?: PostingChoice | null;
};

type ListResponse = {
  data: InterviewRecord[];
  total: number;
  page: number;
  pageSize: number;
};

type OptionsResponse = { data: ApplicationOption[] };

type ScheduleRow = {
  key: number;
  applicationId: string;
  jobPostingId: string;
  roundType: string;
  scheduledAt: string;
  notes: string;
};

const controlClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-fg outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';
const mutedControlClass = controlClass + ' placeholder:text-muted';

function candidateName(candidate?: ApplicationOption['candidate'] | null) {
  if (!candidate) return 'Applicant';
  return [candidate.firstName, candidate.lastName].filter(Boolean).join(' ') || candidate.candidateCode || 'Applicant';
}

function formatDateTime(value?: string | null) {
  if (!value) return 'Date not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Kathmandu',
  }).format(date);
}

function toDateTimeInput(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (key: string) => parts.find((item) => item.type === key)?.value ?? '';
  return part('year') + '-' + part('month') + '-' + part('day') + 'T' + part('hour') + ':' + part('minute');
}

function postingCompany(posting?: PostingChoice | null) {
  return posting?.demand?.link?.company?.name || 'Company not linked';
}

function postingAgency(posting?: PostingChoice | null) {
  return posting?.demand?.link?.agency?.name || 'Agency not linked';
}

function postingLabel(posting?: PostingChoice | null) {
  if (!posting) return 'No posting assigned';
  const title = posting.jobTitle?.name || 'Job posting';
  const demand = posting.demand?.demandReference || 'Demand';
  return title + ' · ' + demand + ' · ' + postingCompany(posting);
}

function interviewState(interview: InterviewRecord) {
  if (interview.completedAt) return { label: 'Completed', className: 'bg-soft-matcha text-primary' };
  if (!interview.scheduledAt) return { label: 'Unscheduled', className: 'bg-surface text-muted' };
  if (new Date(interview.scheduledAt).getTime() >= Date.now()) return { label: 'Upcoming', className: 'bg-soft-matcha text-primary' };
  return { label: 'Awaiting result', className: 'bg-surface text-fg' };
}

function StatusPill({ interview }: { interview: InterviewRecord }) {
  const state = interviewState(interview);
  return <span className={'caption-4 inline-flex w-fit rounded-md px-2 py-1 ' + state.className}>{state.label}</span>;
}

function emptyScheduleRow(): ScheduleRow {
  return {
    key: Date.now() + Math.floor(Math.random() * 100000),
    applicationId: '',
    jobPostingId: '',
    roundType: 'Employer interview',
    scheduledAt: '',
    notes: '',
  };
}

export default function InterviewsPage() {
  const { can } = useAuth();
  const allowed = can('CEO', 'STAFF');
  const [filter, setFilter] = useState('UPCOMING');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [records, setRecords] = useState<InterviewRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editing, setEditing] = useState<InterviewRecord | null>(null);
  const pageSize = 50;

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    if (filter !== 'ALL') params.set('status', filter);
    if (search) params.set('q', search);

    api<ListResponse>('/intake/interviews?' + params.toString())
      .then((response) => {
        if (!active) return;
        setRecords(response.data ?? []);
        setTotal(response.total ?? 0);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not load interviews.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [allowed, filter, page, search, refreshKey]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function applySearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function refresh() {
    setRefreshKey((value) => value + 1);
  }

  if (!allowed) {
    return <EmptyState title="You do not have access to this page." hint="Ask an administrator if you need access." />;
  }

  return (
    <div className="min-w-0">
      <PageHeader
        title="Interviews"
        hint="Plan interview schedules across applicants and keep every result connected to its application."
        actions={<Button onClick={() => setScheduleOpen(true)}>Create interview list</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="title-3">Interview schedule</p>
          <p className="caption-5 mt-1 text-muted">{total} interview records</p>
        </div>
        <form onSubmit={applySearch} className="flex w-full gap-2 sm:w-auto">
          <input
            aria-label="Search interviews"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Applicant, application, company or job"
            className={mutedControlClass + ' min-w-0 sm:w-80'}
          />
          <Button type="submit" variant="secondary">Search</Button>
        </form>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Interview filters">
        {[
          { value: 'UPCOMING', label: 'Upcoming' },
          { value: 'AWAITING_RESULT', label: 'Awaiting result' },
          { value: 'COMPLETED', label: 'Completed' },
          { value: 'ALL', label: 'All interviews' },
        ].map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant={filter === item.value ? 'primary' : 'secondary'}
            aria-selected={filter === item.value}
            role="tab"
            onClick={() => {
              setFilter(item.value);
              setPage(1);
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorState message={error} retry={refresh} />
      ) : records.length ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="data-table min-w-[66rem]">
              <thead>
                <tr>
                  <th>Date and time</th>
                  <th>Applicant</th>
                  <th>Interview</th>
                  <th>Job posting</th>
                  <th>Company / agency</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((interview) => (
                  <tr key={interview.id} className="border-t border-line">
                    <td className="body-6 p-3 tabular-nums">{formatDateTime(interview.scheduledAt)}</td>
                    <td className="body-6 p-3">
                      <Link className="title-4 text-primary underline-offset-2 hover:underline" to={'/applications/' + interview.applicationId + '/stats?tab=interviews'}>
                        {candidateName(interview.application?.candidate)}
                      </Link>
                      <span className="caption-5 mt-1 block text-muted">{interview.application?.applicationCode || 'Application #' + interview.applicationId}</span>
                    </td>
                    <td className="body-6 p-3">
                      <p className="font-medium text-fg">{interview.roundType}</p>
                      {interview.result && <p className="caption-5 mt-1 text-muted">Result: {interview.result}</p>}
                    </td>
                    <td className="body-6 p-3">
                      <p>{interview.jobPosting?.jobTitle?.name || '—'}</p>
                      <p className="caption-5 mt-1 text-muted">{interview.jobPosting?.demand?.demandReference || ''}</p>
                    </td>
                    <td className="body-6 p-3">
                      <p>{postingCompany(interview.jobPosting)}</p>
                      <p className="caption-5 mt-1 text-muted">{postingAgency(interview.jobPosting)}</p>
                    </td>
                    <td className="body-6 p-3"><StatusPill interview={interview} /></td>
                    <td className="body-6 p-3">
                      <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(interview)}>Update</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="caption-5 text-muted">Page {page} of {pageCount} · {total} total</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <Button type="button" size="sm" variant="secondary" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</Button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          title={filter === 'UPCOMING' ? 'No upcoming interviews.' : 'No interviews found.'}
          hint={search ? 'Try another search or clear the search field.' : 'Create an interview list to schedule one or more applicants together.'}
        />
      )}

      {scheduleOpen && <ScheduleDialog onClose={() => setScheduleOpen(false)} onCreated={() => { setScheduleOpen(false); setFilter('UPCOMING'); setPage(1); setSearch(''); setSearchInput(''); refresh(); }} />}
      {editing && <UpdateInterviewDialog interview={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}

function ScheduleDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [options, setOptions] = useState<ApplicationOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [rows, setRows] = useState<ScheduleRow[]>([emptyScheduleRow()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<OptionsResponse>('/intake/interview-options?pageSize=200')
      .then((response) => {
        if (active) setOptions(response.data ?? []);
      })
      .catch((err: unknown) => {
        if (active) setOptionsError(err instanceof ApiError ? err.message : 'Could not load applications.');
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleOptions = useMemo(() => {
    const query = appSearch.trim().toLowerCase();
    if (!query) return options;
    return options.filter((item) => {
      const name = candidateName(item.candidate).toLowerCase();
      return name.includes(query) || item.applicationCode.toLowerCase().includes(query) || String(item.candidate.phone ?? '').toLowerCase().includes(query);
    });
  }, [appSearch, options]);

  function updateRow(key: number, patch: Partial<ScheduleRow>) {
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!rows.length || rows.some((row) => !row.applicationId || !row.jobPostingId || !row.roundType.trim() || !row.scheduledAt)) {
      setError('Choose an application, job posting, interview round and date/time for every row.');
      return;
    }

    const uniquePairs = new Set(rows.map((row) => row.applicationId + ':' + row.jobPostingId));
    if (uniquePairs.size !== rows.length) {
      setError('The same applicant and job posting have been added more than once.');
      return;
    }

    setBusy(true);
    try {
      await api('/intake/interviews/bulk', {
        method: 'POST',
        body: {
          interviews: rows.map((row) => ({
            applicationId: Number(row.applicationId),
            jobPostingId: Number(row.jobPostingId),
            roundType: row.roundType.trim(),
            scheduledAt: new Date(row.scheduledAt).toISOString(),
            notes: row.notes.trim() || null,
          })),
        },
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this interview list.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="schedule-interviews-title" className="rise flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <p className="caption-4 font-semibold uppercase tracking-wide text-primary">Interview planning</p>
            <h2 id="schedule-interviews-title" className="heading-6 mt-1">Create interview list</h2>
            <p className="body-6 mt-1 text-muted">Add each applicant, choose their preferred posting and set an individual interview time.</p>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-soft-matcha hover:text-fg">×</button>
        </header>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="overflow-y-auto px-5 py-5 sm:px-6">
            {optionsLoading ? (
              <SkeletonRows />
            ) : optionsError ? (
              <p role="alert" className="body-6 rounded-lg border border-danger/30 bg-surface p-3 text-danger">{optionsError}</p>
            ) : options.length === 0 ? (
              <EmptyState title="No applications are ready for interview scheduling." hint="Applications need at least one recorded job preference before they can be added here." />
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <label className="flex w-full flex-col gap-1 sm:max-w-md">
                    <span className="title-4">Find an applicant</span>
                    <input value={appSearch} onChange={(event) => setAppSearch(event.target.value)} placeholder="Search by name, application code or phone" className={mutedControlClass} />
                  </label>
                  <p className="caption-5 text-muted">{rows.length} applicant row{rows.length === 1 ? '' : 's'} in this list</p>
                </div>

                <div className="space-y-3">
                  {rows.map((row, index) => {
                    const selected = options.find((item) => String(item.id) === row.applicationId);
                    const postingOptions = selected?.preferences ?? [];
                    const selectedPosting = postingOptions.find((item) => String(item.jobPostingId) === row.jobPostingId)?.jobPosting;
                    return (
                      <section key={row.key} className="rounded-xl border border-line bg-surface p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <p className="title-4">Applicant {index + 1}</p>
                          <button type="button" disabled={busy || rows.length === 1} onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))} className="caption-4 text-muted underline-offset-2 hover:text-danger hover:underline disabled:opacity-40">Remove</button>
                        </div>

                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                          <label className="flex min-w-0 flex-col gap-1 xl:col-span-2">
                            <span className="title-4">Application and applicant</span>
                            <select required value={row.applicationId} onChange={(event) => {
                              const next = options.find((item) => String(item.id) === event.target.value);
                              updateRow(row.key, { applicationId: event.target.value, jobPostingId: next?.preferences.length === 1 ? String(next.preferences[0].jobPostingId) : '' });
                            }} className={controlClass}>
                              <option value="">Select an application</option>
                              {visibleOptions.map((item) => (
                                <option key={item.id} value={item.id}>{item.applicationCode + ' · ' + candidateName(item.candidate) + ' · ' + item.status.replaceAll('_', ' ')}</option>
                              ))}
                            </select>
                            {selected && <span className="caption-5 text-muted">{selected.candidate.phone || 'No phone recorded'} · {selected.preferences.length} job preference{selected.preferences.length === 1 ? '' : 's'}</span>}
                          </label>

                          <label className="flex min-w-0 flex-col gap-1 xl:col-span-2">
                            <span className="title-4">Job posting</span>
                            <select required disabled={!selected || postingOptions.length === 0} value={row.jobPostingId} onChange={(event) => updateRow(row.key, { jobPostingId: event.target.value })} className={controlClass}>
                              <option value="">Select a preferred posting</option>
                              {postingOptions.map((item) => (
                                <option key={item.jobPostingId} value={item.jobPostingId}>{postingLabel(item.jobPosting)}</option>
                              ))}
                            </select>
                            {selectedPosting && <span className="caption-5 text-muted">{postingCompany(selectedPosting)} · {postingAgency(selectedPosting)}</span>}
                            {selected && postingOptions.length === 0 && <span className="caption-5 text-danger">This application has no job preferences.</span>}
                          </label>

                          <label className="flex min-w-0 flex-col gap-1">
                            <span className="title-4">Interview round</span>
                            <input required maxLength={50} value={row.roundType} onChange={(event) => updateRow(row.key, { roundType: event.target.value })} className={controlClass} placeholder="Employer interview" />
                          </label>

                          <label className="flex min-w-0 flex-col gap-1">
                            <span className="title-4">Date and time</span>
                            <input required type="datetime-local" value={row.scheduledAt} onChange={(event) => updateRow(row.key, { scheduledAt: event.target.value })} className={controlClass} />
                          </label>

                          <label className="flex min-w-0 flex-col gap-1 md:col-span-2">
                            <span className="title-4">Notes <span className="font-normal text-muted">(optional)</span></span>
                            <input maxLength={1000} value={row.notes} onChange={(event) => updateRow(row.key, { notes: event.target.value })} className={controlClass} placeholder="Meeting instructions or other details" />
                          </label>
                        </div>
                      </section>
                    );
                  })}
                </div>

                <Button type="button" variant="secondary" className="mt-4" disabled={busy} onClick={() => setRows((current) => [...current, emptyScheduleRow()])}>+ Add another applicant</Button>
              </>
            )}

            {error && <p role="alert" className="body-6 mt-4 rounded-lg border border-danger/30 bg-surface p-3 text-danger">{error}</p>}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-6">
            <p className="caption-5 text-muted">Each row creates one interview linked to its application.</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={busy || optionsLoading || options.length === 0}>{busy ? 'Saving list…' : 'Save interview list'}</Button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}

function UpdateInterviewDialog({ interview, onClose, onSaved }: { interview: InterviewRecord; onClose: () => void; onSaved: () => void }) {
  const [scheduledAt, setScheduledAt] = useState(toDateTimeInput(interview.scheduledAt));
  const [completedAt, setCompletedAt] = useState(toDateTimeInput(interview.completedAt));
  const [result, setResult] = useState(interview.result ?? '');
  const [notes, setNotes] = useState(interview.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/intake/interviews/' + interview.id, {
        method: 'PATCH',
        body: {
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          completedAt: completedAt ? new Date(completedAt).toISOString() : null,
          result: result.trim() || null,
          notes: notes.trim() || null,
        },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update this interview.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="update-interview-title" className="rise w-full max-w-xl rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="caption-4 font-semibold uppercase tracking-wide text-primary">Interview record</p>
            <h2 id="update-interview-title" className="heading-6 mt-1">Update interview</h2>
            <p className="body-6 mt-1 text-muted">{interview.application?.applicationCode} · {candidateName(interview.application?.candidate)}</p>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-soft-matcha hover:text-fg">×</button>
        </div>

        <div className="mt-4 rounded-lg border border-line bg-surface p-3">
          <p className="title-4">{interview.roundType}</p>
          <p className="caption-5 mt-1 text-muted">{postingLabel(interview.jobPosting)}</p>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="flex flex-col gap-1">
            <span className="title-4">Interview date and time</span>
            <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={controlClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="title-4">Completed at <span className="font-normal text-muted">(leave blank while pending)</span></span>
            <input type="datetime-local" value={completedAt} onChange={(event) => setCompletedAt(event.target.value)} className={controlClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="title-4">Interview result</span>
            <input maxLength={100} value={result} onChange={(event) => setResult(event.target.value)} className={controlClass} placeholder="e.g. Passed, Not selected, Awaiting feedback" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="title-4">Notes</span>
            <textarea rows={3} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={controlClass + ' resize-y'} />
          </label>

          {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
