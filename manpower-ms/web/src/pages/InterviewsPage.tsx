import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from '../components/ui';
import { ApiError, api } from '../lib/api';

type Posting = {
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
  selectedJobPostingId?: number | null;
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
    jobPosting: Posting;
  }>;
};

type Interview = {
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
    candidate: ApplicationOption['candidate'];
  };
  jobPosting?: Posting | null;
};

type InterviewResponse = {
  data: Interview[];
  total: number;
};

const inputClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-fg outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';

function candidateName(candidate?: ApplicationOption['candidate'] | null) {
  return [candidate?.firstName, candidate?.lastName].filter(Boolean).join(' ') || candidate?.candidateCode || 'Applicant';
}

function dateKey(date: Date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function dateFromKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function calendarDays(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(date);
}

function timeLabel(value?: string | null) {
  if (!value) return 'Time not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time not set';
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kathmandu' }).format(date);
}

function dateTimeInput(value?: string | null) {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? '';
  return part('year') + '-' + part('month') + '-' + part('day') + 'T' + part('hour') + ':' + part('minute');
}

function toNepalIso(value: string) {
  return new Date(value + ':00+05:45').toISOString();
}

function postingLabel(posting?: Posting | null) {
  if (!posting) return 'No job posting';
  const title = posting.jobTitle?.name || 'Job';
  const company = posting.demand?.link?.company?.name;
  return company ? title + ' · ' + company : title;
}

function outcomeOf(interview: Interview) {
  const result = (interview.result ?? '').toUpperCase();
  if (/NOT_SELECTED|REJECT|NOT SELECT|UNSUCCESS/.test(result)) return 'NOT_SELECTED';
  if (/SELECT|PASS|SUCCESS|ACCEPT/.test(result)) return 'SELECTED';
  if (interview.completedAt) return 'AWAITING_RESULT';
  return 'SCHEDULED';
}

function outcomeLabel(interview: Interview) {
  const outcome = outcomeOf(interview);
  if (outcome === 'SELECTED') return 'Selected';
  if (outcome === 'NOT_SELECTED') return 'Not selected';
  if (outcome === 'AWAITING_RESULT') return 'Awaiting decision';
  return 'Scheduled';
}

function outcomeClass(interview: Interview) {
  const outcome = outcomeOf(interview);
  if (outcome === 'SELECTED') return 'bg-soft-matcha text-primary';
  if (outcome === 'NOT_SELECTED') return 'bg-surface text-danger';
  return 'bg-surface text-muted';
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="title-4">{children}</span>;
}

export default function InterviewsPage() {
  const { can } = useAuth();
  const allowed = can('CEO', 'STAFF');
  const [month, setMonth] = useState(() => new Date());
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [scheduleDate, setScheduleDate] = useState<string | null>(null);
  const [editing, setEditing] = useState<Interview | null>(null);

  const days = useMemo(() => calendarDays(month), [month]);
  const today = dateKey(new Date());
  const from = dateKey(days[0]);
  const lastDay = new Date(days[41]);
  lastDay.setDate(lastDay.getDate() + 1);
  const to = dateKey(lastDay);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    const params = new URLSearchParams({
      from: toNepalIso(from + 'T00:00'),
      to: toNepalIso(to + 'T00:00'),
      page: '1',
      pageSize: '200',
    });
    if (query) params.set('q', query);
    setLoading(true);
    setError('');
    api<InterviewResponse>('/intake/interviews?' + params.toString())
      .then((response) => {
        if (active) setInterviews(response.data ?? []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Could not load interview dates.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [allowed, from, to, query, refreshKey]);

  const byDate = useMemo(() => {
    const grouped: Record<string, Interview[]> = {};
    for (const interview of interviews) {
      if (!interview.scheduledAt) continue;
      const key = dateKey(new Date(interview.scheduledAt));
      grouped[key] ??= [];
      grouped[key].push(interview);
    }
    for (const items of Object.values(grouped)) {
      items.sort((a, b) => new Date(a.scheduledAt ?? 0).getTime() - new Date(b.scheduledAt ?? 0).getTime());
    }
    return grouped;
  }, [interviews]);

  function changeMonth(offset: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function applySearch(event: FormEvent) {
    event.preventDefault();
    setQuery(queryInput.trim());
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
        hint="View interview dates, schedule applicants and record selection results."
        actions={<Button onClick={() => setScheduleDate('')}>Schedule interview</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => changeMonth(-1)} aria-label="Previous month">‹</Button>
          <h2 className="title-2 min-w-40 text-center">{monthLabel(month)}</h2>
          <Button type="button" size="sm" variant="secondary" onClick={() => changeMonth(1)} aria-label="Next month">›</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setMonth(new Date())}>Today</Button>
        </div>
        <form onSubmit={applySearch} className="flex w-full gap-2 sm:w-auto">
          <input
            aria-label="Search applicant interviews"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="Search applicant or application"
            className={inputClass + ' min-w-0 sm:w-72'}
          />
          <Button type="submit" size="sm" variant="secondary">Search</Button>
        </form>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-4 caption-5 text-muted">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Selected</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-stone-400" /> Scheduled / awaiting decision</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-danger" /> Not selected</span>
      </div>

      {loading ? <SkeletonRows /> : error ? <ErrorState message={error} retry={refresh} /> : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="grid grid-cols-7 border-b border-line bg-soft-matcha/50">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div key={day} className="caption-4 p-2 text-center text-muted sm:p-3">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const key = dateKey(day);
              const items = byDate[key] ?? [];
              const inMonth = day.getMonth() === month.getMonth();
              return (
                <div key={key} className={'min-h-24 border-b border-r border-line p-1.5 last:border-r-0 sm:min-h-32 sm:p-2 ' + (inMonth ? 'bg-surface' : 'bg-bg/60')}>
                  <button type="button" onClick={() => setScheduleDate(key)} className={'mb-1 grid h-7 w-7 place-items-center rounded-full caption-4 ' + (key === today ? 'bg-primary text-white' : inMonth ? 'text-fg hover:bg-soft-matcha' : 'text-muted')}>
                    {day.getDate()}
                  </button>
                  <div className="space-y-1">
                    {items.slice(0, 3).map((interview) => (
                      <button
                        key={interview.id}
                        type="button"
                        onClick={() => setEditing(interview)}
                        title={candidateName(interview.application?.candidate) + ' · ' + postingLabel(interview.jobPosting)}
                        className={'block w-full truncate rounded-md border border-transparent px-1.5 py-1 text-left text-[10px] leading-4 hover:border-line sm:text-xs ' + (outcomeClass(interview))}
                      >
                        <span className="font-semibold">{timeLabel(interview.scheduledAt)}</span>
                        <span className="hidden sm:inline"> · </span>
                        <span>{candidateName(interview.application?.candidate)}</span>
                      </button>
                    ))}
                    {items.length > 3 && <p className="caption-5 px-1 text-muted">+{items.length - 3} more</p>}
                  </div>
                </div>
              );
            })}
          </div>
          {interviews.length === 0 && <p className="border-t border-line p-4 text-center body-6 text-muted">No interviews found for this month. Select a date or use Schedule Interview to add one.</p>}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="caption-5 text-muted">Select a date to schedule an applicant. Select an interview to update its date or result.</p>
        {query && <button type="button" onClick={() => { setQuery(''); setQueryInput(''); }} className="caption-4 text-primary underline-offset-2 hover:underline">Clear search</button>}
      </div>

      {scheduleDate !== null && <ScheduleDialog date={scheduleDate} onClose={() => setScheduleDate(null)} onSaved={() => { setScheduleDate(null); refresh(); }} />}
      {editing && <UpdateInterviewDialog interview={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}

function ScheduleDialog({ date, onClose, onSaved }: { date: string; onClose: () => void; onSaved: () => void }) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<ApplicationOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [application, setApplication] = useState<ApplicationOption | null>(null);
  const [jobPostingId, setJobPostingId] = useState('');
  const [scheduledAt, setScheduledAt] = useState(date ? date + 'T10:00' : '');
  const [roundType, setRoundType] = useState('Employer interview');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (query.trim().length < 2) {
        setOptions([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setSearchError('');
      api<{ data: ApplicationOption[] }>('/intake/interview-options?q=' + encodeURIComponent(query.trim()))
        .then((response) => { if (active) setOptions(response.data ?? []); })
        .catch((err: unknown) => { if (active) setSearchError(err instanceof ApiError ? err.message : 'Could not search applicants.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!application) {
      setError('Search for and select an applicant first.');
      return;
    }
    if (!jobPostingId) {
      setError('Select the job posting for this interview.');
      return;
    }
    if (!scheduledAt) {
      setError('Choose the interview date and time.');
      return;
    }
    setBusy(true);
    try {
      await api('/intake/applications/' + application.id + '/interviews', {
        method: 'POST',
        body: {
          jobPostingId: Number(jobPostingId),
          roundType,
          scheduledAt: toNepalIso(scheduledAt),
          notes: notes.trim() || null,
        },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not schedule this interview.');
    } finally {
      setBusy(false);
    }
  }

  const chosenPosting = application?.preferences.find((item) => String(item.jobPostingId) === jobPostingId)?.jobPosting;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="schedule-title" className="rise w-full max-w-xl rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="caption-4 font-semibold uppercase tracking-wide text-primary">New interview</p>
            <h2 id="schedule-title" className="heading-6 mt-1">Schedule applicant</h2>
          </div>
          <button type="button" disabled={busy} aria-label="Close" onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-soft-matcha">×</button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="flex flex-col gap-1">
            <FieldLabel>Search applicant</FieldLabel>
            <input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setApplication(null); setJobPostingId(''); }} placeholder="Type applicant name, phone or application code" className={inputClass} />
            <span className="caption-5 text-muted">Enter at least two characters, then select the correct application.</span>
          </label>

          {loading && <p className="caption-5 text-muted">Searching…</p>}
          {searchError && <p role="alert" className="caption-5 text-danger">{searchError}</p>}
          {options.length > 0 && !application && (
            <div className="max-h-44 overflow-y-auto rounded-lg border border-line">
              {options.map((item) => (
                <button key={item.id} type="button" onClick={() => { setApplication(item); setJobPostingId(item.selectedJobPostingId ? String(item.selectedJobPostingId) : item.preferences.length === 1 ? String(item.preferences[0].jobPostingId) : ''); }} className="block w-full border-b border-line px-3 py-2.5 text-left last:border-b-0 hover:bg-soft-matcha">
                  <span className="body-5 block">{candidateName(item.candidate)}</span>
                  <span className="caption-5 mt-0.5 block text-muted">{item.applicationCode} · {item.preferences.length} job preference(s)</span>
                </button>
              ))}
            </div>
          )}
          {query.trim().length >= 2 && !loading && !searchError && !options.length && !application && <p className="caption-5 text-muted">No matching applications found.</p>}

          {application && (
            <div className="rounded-lg border border-primary/40 bg-soft-matcha p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="title-4">{candidateName(application.candidate)}</p>
                  <p className="caption-5 mt-1 text-muted">{application.applicationCode} · {application.candidate.phone || 'No phone recorded'}</p>
                </div>
                <button type="button" onClick={() => { setApplication(null); setJobPostingId(''); }} className="caption-4 text-primary underline-offset-2 hover:underline">Change</button>
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1">
            <FieldLabel>Job posting</FieldLabel>
            <select required disabled={!application} value={jobPostingId} onChange={(event) => setJobPostingId(event.target.value)} className={inputClass}>
              <option value="">Select a preferred job</option>
              {(application?.preferences ?? []).map((item) => (
                <option key={item.jobPostingId} value={item.jobPostingId}>
                  {item.jobPosting.jobTitle?.name || 'Job'} · {item.jobPosting.demand?.link?.company?.name || 'Company'}
                </option>
              ))}
            </select>
            {chosenPosting && <span className="caption-5 text-muted">{chosenPosting.demand?.link?.agency?.name || 'Agency not recorded'} · {chosenPosting.demand?.demandReference || 'Demand'}</span>}
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FieldLabel>Date and time</FieldLabel>
              <input required type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <FieldLabel>Interview type</FieldLabel>
              <select value={roundType} onChange={(event) => setRoundType(event.target.value)} className={inputClass}>
                <option>Employer interview</option>
                <option>Technical interview</option>
                <option>Final interview</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <FieldLabel>Notes <span className="font-normal text-muted">(optional)</span></FieldLabel>
            <textarea rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass + ' resize-y'} placeholder="Any short instructions" />
          </label>

          {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || !application}>{busy ? 'Saving…' : 'Schedule interview'}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}

function UpdateInterviewDialog({ interview, onClose, onSaved }: { interview: Interview; onClose: () => void; onSaved: () => void }) {
  const [scheduledAt, setScheduledAt] = useState(dateTimeInput(interview.scheduledAt));
  const [outcome, setOutcome] = useState(outcomeOf(interview));
  const [notes, setNotes] = useState(interview.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const completed = outcome !== 'SCHEDULED';
    try {
      await api('/intake/interviews/' + interview.id, {
        method: 'PATCH',
        body: {
          scheduledAt: scheduledAt ? toNepalIso(scheduledAt) : null,
          completedAt: completed ? (interview.completedAt || new Date().toISOString()) : null,
          result: outcome === 'SELECTED' ? 'SELECTED' : outcome === 'NOT_SELECTED' ? 'NOT_SELECTED' : outcome === 'AWAITING_RESULT' ? 'PENDING' : null,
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
      <section role="dialog" aria-modal="true" aria-labelledby="update-title" className="rise w-full max-w-lg rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="caption-4 font-semibold uppercase tracking-wide text-primary">Interview result</p>
            <h2 id="update-title" className="heading-6 mt-1">{candidateName(interview.application?.candidate)}</h2>
            <p className="caption-5 mt-1 text-muted">{interview.application?.applicationCode} · {postingLabel(interview.jobPosting)}</p>
          </div>
          <button type="button" disabled={busy} aria-label="Close" onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-soft-matcha">×</button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="flex flex-col gap-1">
            <FieldLabel>Interview date and time</FieldLabel>
            <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <FieldLabel>Applicant selection</FieldLabel>
            <select value={outcome} onChange={(event) => setOutcome(event.target.value)} className={inputClass}>
              <option value="SCHEDULED">Interview scheduled / not yet taken</option>
              <option value="AWAITING_RESULT">Interview taken · awaiting decision</option>
              <option value="SELECTED">Selected</option>
              <option value="NOT_SELECTED">Not selected</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <FieldLabel>Notes <span className="font-normal text-muted">(optional)</span></FieldLabel>
            <textarea rows={3} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass + ' resize-y'} />
          </label>
          {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save result'}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
