import { statusLabel } from '../lib/labels';
import { FormBackdrop } from '../components/FormBackdrop';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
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

type DemandOption = { id: number; demandReference: string; externalReference: string | null;
  link: { company: { name: string }; agency: { name: string } }; jobPostings: Posting[] };

type ApplicantOption = {
  applicationId: number;
  applicationCode: string;
  status: string;
  candidate: {
    id: number;
    candidateCode?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
  hasPassport: boolean;
  previousInterviewCount: number;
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
    candidate: ApplicantOption['candidate'];
  };
  jobPosting?: Posting | null;
};

type InterviewResponse = {
  data: Interview[];
  total: number;
};

const inputClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-fg outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';
const nepalDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit',
});

function candidateName(candidate?: ApplicantOption['candidate'] | null) {
  return [candidate?.firstName, candidate?.lastName].filter(Boolean).join(' ') || candidate?.candidateCode || 'Applicant';
}

function nepalDateKey(date: Date) {
  const parts = nepalDate.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function currentCalendarDate() {
  return new Date(nepalDateKey(new Date()) + 'T00:00:00Z');
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function calendarDays(month: Date) {
  const first = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const start = new Date(first);
  start.setUTCDate(first.getUTCDate() - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    return day;
  });
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(date);
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(value + 'T00:00:00Z'));
}

function timeLabel(value?: string | null) {
  if (!value) return 'Time not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time not set';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kathmandu',
  }).format(date);
}

function dateTimeInput(value?: string | null) {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function toNepalIso(value: string) {
  return new Date(value + ':00+05:45').toISOString();
}

function postingLabel(posting?: Posting | null) {
  if (!posting) return 'No job posting';
  const title = posting.jobTitle?.name || 'Job';
  const company = posting.demand?.link?.company?.name;
  return company ? `${title} · ${company}` : title;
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
  const navigate = useNavigate();
  const location = useLocation();
  const savedDate = location.state?.interviewDate;
  const [month, setMonth] = useState(() => savedDate ? new Date(savedDate + 'T00:00:00Z') : currentCalendarDate());
  const [selectedDate, setSelectedDate] = useState<string | null>(savedDate ?? null);
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState<Interview | null>(null);

  const days = useMemo(() => calendarDays(month), [month]);
  const today = nepalDateKey(new Date());
  const from = dateKey(days[0]);
  const lastDay = new Date(days[41]);
  lastDay.setUTCDate(lastDay.getUTCDate() + 1);
  const to = dateKey(lastDay);
  const monthKey = `${month.getUTCFullYear()}-${month.getUTCMonth()}`;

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

    async function loadInterviews() {
      const rows: Interview[] = [];
      for (let page = 1; active; page += 1) {
        params.set('page', String(page));
        const response = await api<InterviewResponse>('/intake/interviews?' + params.toString());
        rows.push(...response.data);
        if (!response.data.length || rows.length >= response.total) break;
      }
      if (active) setInterviews(rows);
    }

    loadInterviews()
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
      const key = nepalDateKey(new Date(interview.scheduledAt));
      grouped[key] ??= [];
      grouped[key].push(interview);
    }
    for (const items of Object.values(grouped)) {
      items.sort((a, b) => new Date(a.scheduledAt ?? 0).getTime() - new Date(b.scheduledAt ?? 0).getTime());
    }
    return grouped;
  }, [interviews]);

  const visibleInterviews = useMemo(() => {
    if (selectedDate) return byDate[selectedDate] ?? [];
    return interviews
      .filter((interview) => Boolean(interview.scheduledAt))
      .sort((a, b) => new Date(a.scheduledAt ?? 0).getTime() - new Date(b.scheduledAt ?? 0).getTime());
  }, [byDate, interviews, selectedDate]);

  function changeMonth(offset: number) {
    setMonth((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + offset, 1)));
    setSelectedDate(null);
  }

  function selectCalendarDate(key: string, day: Date) {
    setSelectedDate(key);
    if (day.getUTCMonth() !== month.getUTCMonth() || day.getUTCFullYear() !== month.getUTCFullYear()) {
      setMonth(new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1)));
    }
  }

  function selectToday() {
    const day = currentCalendarDate();
    selectCalendarDate(dateKey(day), day);
  }

  function applySearch(event: FormEvent) {
    event.preventDefault();
    setQuery(queryInput.trim());
  }

  function refresh() {
    setRefreshKey((value) => value + 1);
  }

  function openSchedule() {
    navigate('/interviews/schedule?date=' + (selectedDate ?? today));
  }

  if (!allowed) {
    return <EmptyState title="You do not have access to this page." hint="Ask an administrator if you need access." />;
  }

  return (
    <div className="min-w-0">
      <style>{`
        @keyframes interview-calendar-enter {
          from { opacity: 0.35; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .interview-calendar-enter { animation: interview-calendar-enter 190ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .interview-calendar-enter { animation: none; }
        }
      `}</style>

      {location.state?.createdCount && <p role="status">{location.state.createdCount} interviews scheduled.</p>}
      <PageHeader
        title="Interviews"
        hint="Plan applicant interviews, view scheduled people and record decisions."
      />

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.55fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-3">
            <div className="min-w-0">
              <p className="caption-5 text-muted">CALENDAR</p>
              <h2 className="title-3 mt-0.5 truncate">{monthLabel(month)}</h2>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="button" size="sm" variant="secondary" onClick={() => changeMonth(-1)} aria-label="Previous month">‹</Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => changeMonth(1)} aria-label="Next month">›</Button>
            </div>
          </div>

          <div className="px-2 pb-2 pt-2">
            <div className="mb-1 grid grid-cols-7">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                <div key={`${day}-${index}`} className="caption-5 py-2 text-center text-muted">{day}</div>
              ))}
            </div>

            <div key={monthKey} className="interview-calendar-enter grid grid-cols-7 overflow-hidden rounded-lg border-l border-t border-line">
              {days.map((day) => {
                const key = dateKey(day);
                const count = byDate[key]?.length ?? 0;
                const inMonth = day.getUTCMonth() === month.getUTCMonth();
                const selected = selectedDate === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCalendarDate(key, day)}
                    aria-pressed={selected}
                    aria-label={`${dateLabel(key)}${count ? `, ${count} interviews` : ', no interviews'}`}
                    className={[
                      'relative flex min-h-[56px] flex-col items-center justify-center gap-1 border-b border-r border-line px-1 py-1.5 transition-colors sm:min-h-[62px]',
                      selected ? 'bg-soft-matcha' : count > 0 ? 'bg-soft-matcha/70 hover:bg-soft-matcha' : inMonth ? 'bg-surface hover:bg-bg' : 'bg-bg/60 hover:bg-bg',
                    ].join(' ')}
                  >
                    <span className={[
                      'grid h-7 w-7 place-items-center rounded-full caption-4',
                      selected ? 'bg-primary font-semibold text-on-primary' : key === today ? 'border border-primary font-semibold text-primary' : inMonth ? 'text-fg' : 'text-muted',
                    ].join(' ')}>
                      {day.getUTCDate()}
                    </span>
                    {count > 0 ? (
                      <span className="caption-6 rounded-full bg-primary px-1.5 leading-4 text-on-primary">{count}</span>
                    ) : <span className="h-4" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="caption-5 text-muted">Select a date to filter the list</span>
              <Button type="button" size="sm" variant="ghost" onClick={selectToday}>Today</Button>
            </div>
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="caption-5 text-muted">SCHEDULE</p>
              <h2 className="title-3 mt-0.5">{selectedDate ? dateLabel(selectedDate) : 'Scheduled interviews'}</h2>
              <p className="caption-5 mt-1 text-muted">
                {selectedDate ? `${visibleInterviews.length} interview${visibleInterviews.length === 1 ? '' : 's'} on this date` : `${visibleInterviews.length} interview${visibleInterviews.length === 1 ? '' : 's'} in ${monthLabel(month)}`}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {selectedDate && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setSelectedDate(null)}>Show month</Button>
              )}
              <Button type="button" onClick={openSchedule}>Schedule applicants</Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row">
            <form onSubmit={applySearch} className="flex min-w-0 flex-1 gap-2">
              <input
                aria-label="Search scheduled interviews"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search applicant, phone or application code"
                className={inputClass + ' min-w-0'}
              />
              <Button type="submit" size="sm" variant="secondary">Search</Button>
            </form>
            {query && (
              <button type="button" onClick={() => { setQuery(''); setQueryInput(''); }} className="caption-4 px-2 text-primary hover:underline">
                Clear search
              </button>
            )}
          </div>

          {loading ? <div className="p-4"><SkeletonRows rows={4} /></div> : error ? (
            <div className="p-4"><ErrorState message={error} retry={refresh} /></div>
          ) : visibleInterviews.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="title-4">{selectedDate ? 'No interviews on this date' : 'No interviews scheduled this month'}</p>
              <p className="body-6 mt-1 text-muted">
                {selectedDate ? 'Schedule applicants for this date or choose another date from the calendar.' : 'Choose a date or schedule applicants for a job posting.'}
              </p>
              <Button className="mt-4" size="sm" onClick={openSchedule}>Schedule applicants</Button>
            </div>
          ) : (
            <div className="max-h-[620px] divide-y divide-line overflow-y-auto">
              {visibleInterviews.map((interview) => {
                const scheduledDate = interview.scheduledAt ? nepalDateKey(new Date(interview.scheduledAt)) : '';
                return (
                  <button
                    key={interview.id}
                    type="button"
                    onClick={() => setEditing(interview)}
                    className="flex w-full min-w-0 items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-bg/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    <div className="w-[72px] shrink-0 rounded-lg bg-bg px-2 py-2 text-center">
                      <span className="caption-5 block text-muted">{selectedDate ? 'TIME' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(scheduledDate + 'T00:00:00Z'))}</span>
                      <span className="title-4 mt-0.5 block tabular-nums">{timeLabel(interview.scheduledAt)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="body-4 truncate font-semibold text-fg">{candidateName(interview.application?.candidate)}</p>
                        <span className={'caption-6 rounded-full px-2 py-0.5 ' + outcomeClass(interview)}>{outcomeLabel(interview)}</span>
                      </div>
                      <p className="caption-5 mt-1 truncate text-muted">
                        {interview.application?.applicationCode || `Application ${interview.applicationId}`} · {postingLabel(interview.jobPosting)}
                      </p>
                      <p className="caption-5 mt-1 truncate text-muted">{interview.roundType}</p>
                    </div>
                    <span className="caption-5 shrink-0 self-center text-muted">Edit</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <p className="caption-5 mt-3 text-muted">The calendar uses Nepal time. Select an interview to update its date or record the result.</p>

      {editing && (
        <UpdateInterviewDialog
          interview={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh(); }}
        />
      )}
    </div>
  );
}

export function ScheduleInterviewsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { can } = useAuth();
  const allowed = can('CEO', 'STAFF');
  const date = params.get('date') || nepalDateKey(new Date());
  const onClose = () => navigate('/interviews');
  const [demands, setDemands] = useState<DemandOption[]>([]);
  const [demand, setDemand] = useState<DemandOption | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [postingsLoading, setPostingsLoading] = useState(false);
  const [postingsError, setPostingsError] = useState('');
  const [jobPostingId, setJobPostingId] = useState('');
  const [applicants, setApplicants] = useState<ApplicantOption[]>([]);
  const [applicantsLoading, setApplicantsLoading] = useState(false);
  const [applicantsError, setApplicantsError] = useState('');
  const [applicantQuery, setApplicantQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [scheduledAt, setScheduledAt] = useState(date + 'T10:00');
  const [roundType, setRoundType] = useState('Employer interview');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!allowed || demand) return;
    let active = true;
    setPostingsLoading(true);
    setPostingsError('');
    setDemands([]);
    const timer = setTimeout(() => {
      api<{ data: DemandOption[]; total: number }>(`/intake/interview-demands?page=${page}&pageSize=50&q=${encodeURIComponent(search)}`)
        .then(result => { if (active) { setDemands(result.data); setTotal(result.total); } })
        .catch(err => { if (active) setPostingsError(err.message); })
        .finally(() => { if (active) setPostingsLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [allowed, demand, search, page]);

  function changeDemand(next: DemandOption | null) {
    setDemand(next);
    setJobPostingId('');
    setSelectedIds([]);
    setApplicants([]);
    setApplicantQuery('');
    setError('');
    setApplicantsError('');
  }

  useEffect(() => {
    if (!allowed || !demand) return;
    let active = true;
    const demandId = demand.id;
    setApplicantsLoading(true);
    async function load() {
      const { data } = await api<{ data: Posting[] }>(`/catalogue/demands/${demandId}/postings?view=interview`);
      if (!active) return;
      if (data.length !== 1) throw new Error(data.length ? 'Data integrity issue: this Demand has multiple job postings.' : 'This Demand does not have an associated job posting.');
      const postingId = data[0].id;
      setJobPostingId(String(postingId));
      const rows: ApplicantOption[] = [];
      for (let page = 1; active; page++) {
        const result = await api<{ data: ApplicantOption[]; total: number }>(`/intake/interview-demands/${demandId}/applicants?jobPostingId=${postingId}&pageSize=200&page=${page}`);
        rows.push(...result.data);
        if (!result.data.length || rows.length >= result.total) break;
      }
      if (active) setApplicants(rows);
    }
    load().catch(err => { if (active) setApplicantsError(err.message); })
      .finally(() => { if (active) setApplicantsLoading(false); });
    return () => { active = false; };
  }, [allowed, demand]);

  const filteredApplicants = useMemo(() => {
    const needle = applicantQuery.trim().toLowerCase();
    if (!needle) return applicants;
    return applicants.filter((item) => [
      candidateName(item.candidate), item.applicationCode, item.candidate.phone, item.candidate.candidateCode,
    ].some((value) => value?.toLowerCase().includes(needle)));
  }, [applicants, applicantQuery]);

  const allVisibleSelected = filteredApplicants.length > 0 && filteredApplicants.every((item) => selectedIds.includes(item.applicationId));

  function toggleApplicant(applicationId: number, checked: boolean) {
    setSelectedIds((current) => checked
      ? current.includes(applicationId) ? current : [...current, applicationId]
      : current.filter((id) => id !== applicationId));
  }

  function toggleAllVisible() {
    const visibleIds = filteredApplicants.map((item) => item.applicationId);
    setSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : [...new Set([...current, ...visibleIds])]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!jobPostingId) {
      setError('Choose a job posting first.');
      return;
    }
    if (!selectedIds.length) {
      setError('Select at least one applicant.');
      return;
    }
    if (!scheduledAt) {
      setError('Choose the interview date and time.');
      return;
    }

    setBusy(true);
    try {
      const result = await api<{ createdCount: number }>('/intake/interviews/bulk', {
        method: 'POST',
        body: {
          demandId: demand?.id,
          jobPostingId: Number(jobPostingId),
          applicationIds: selectedIds,
          roundType,
          scheduledAt: toNepalIso(scheduledAt),
          notes: notes.trim() || null,
        },
      });
      navigate('/interviews', { replace: true, state: { interviewDate: scheduledAt.slice(0, 10), createdCount: result.createdCount } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not schedule these applicants.');
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) return <EmptyState title="You do not have access to this page." />;
  return (
    <div>
      <section className="rounded-xl border border-line bg-bg">
        <PageHeader
          title="Schedule interviews"
          hint="Choose a job order and select the applications to schedule."
          actions={<Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Back to Interviews</Button>}
        />
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="space-y-4 px-5 py-4">
            <div>
              {!demand && <label>Search job orders<input className={inputClass} value={search} maxLength={200} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>}
              {postingsLoading ? <p>Loading job orders…</p> : postingsError ? <p role="alert">{postingsError}</p> : !demands.length ? <p>No matching job orders.</p> :
                demands.map(d => {
                  const selected = demand?.id === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={selected}
                      className={`block w-full border-b border-line p-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${selected ? 'bg-soft-matcha font-semibold' : 'hover:bg-soft-matcha/60'}`}
                      onClick={() => { if (!selected) changeDemand(d); }}
                    >
                      {d.demandReference} {d.externalReference} · {d.link.company.name} · {d.link.agency.name} · {d.jobPostings.map(p => p.jobTitle?.name).join(', ')}
                    </button>
                  );
                })}
              {demand ? (
                <Button type="button" variant="secondary" className="mt-2" onClick={() => changeDemand(null)}>Change job order</Button>
              ) : !postingsLoading && !postingsError && total > 50 && <div>
                <Button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span> Page {page} of {Math.ceil(total / 50)} </span>
                <Button type="button" disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>Next</Button>
              </div>}
            </div>
            {demand && !jobPostingId && <p role="status">{applicantsError || 'Loading job posting…'}</p>}
            {jobPostingId && (
              <section className="overflow-hidden rounded-xl border border-line">
                <div className="flex flex-col gap-3 border-b border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="title-4">Applicants for this job</p>
                    <p className="caption-5 mt-0.5 text-muted">
                      {applicantsLoading ? 'Loading applicants…' : `${applicants.length} applicant${applicants.length === 1 ? '' : 's'} available · ${selectedIds.length} selected`}
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <input
                      aria-label="Filter applicants"
                      value={applicantQuery}
                      onChange={(event) => setApplicantQuery(event.target.value)}
                      placeholder="Find an applicant"
                      className={inputClass + ' min-w-0 sm:w-48'}
                    />
                    <label><input type="checkbox" checked={allVisibleSelected} disabled={!filteredApplicants.length}
                      ref={el => { if (el) el.indeterminate = !allVisibleSelected && filteredApplicants.some(a => selectedIds.includes(a.applicationId)); }}
                      onChange={toggleAllVisible} /> Select all visible</label>
                  </div>
                </div>

                {applicantsLoading ? (
                  <div className="p-4"><SkeletonRows rows={3} /></div>
                ) : applicantsError ? (
                  <p role="alert" className="p-4 body-6 text-danger">{applicantsError}</p>
                ) : filteredApplicants.length === 0 ? (
                  <p className="p-6 text-center body-6 text-muted">
                    {applicants.length ? 'No applicants match this search.' : 'There are no applications recorded for this job posting.'}
                  </p>
                ) : (
                  <div className="max-h-64 divide-y divide-line overflow-y-auto">
                    {filteredApplicants.map((item) => {
                      const checked = selectedIds.includes(item.applicationId);
                      return (
                        <label key={item.applicationId} className={'flex cursor-pointer items-center gap-3 px-3 py-3 transition-colors ' + (checked ? 'bg-soft-matcha/60' : 'hover:bg-surface')}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={busy}
                            onChange={(event) => toggleApplicant(item.applicationId, event.target.checked)}
                            className="h-4 w-4 shrink-0 accent-[#58734D]"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="body-5 block truncate font-medium text-fg">{candidateName(item.candidate)}</span>
                            <span className="caption-5 mt-0.5 block truncate text-muted">
                              {item.candidate.candidateCode} · {item.hasPassport ? 'Passport on file' : 'No passport on file'} · {item.applicationCode} · {item.candidate.phone || 'No phone recorded'} · {statusLabel(item.status)}
                            </span>
                          </span>
                          {item.previousInterviewCount > 0 && (
                            <span className="caption-6 shrink-0 rounded-full bg-bg px-2 py-1 text-muted">
                              {item.previousInterviewCount} previous round{item.previousInterviewCount === 1 ? '' : 's'}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <FieldLabel>Date and time</FieldLabel>
                <input required type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={inputClass} />
                <span className="caption-6 text-muted">Nepal time (UTC+05:45). Interviews start 20 minutes apart.</span>
              </label>
              <label className="flex flex-col gap-1.5">
                <FieldLabel>Interview type</FieldLabel>
                <select value={roundType} onChange={(event) => setRoundType(event.target.value)} className={inputClass}>
                  <option>Employer interview</option>
                  <option>Technical interview</option>
                  <option>Final interview</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <FieldLabel>Notes <span className="font-normal text-muted">(optional)</span></FieldLabel>
              <textarea rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass + ' resize-y'} placeholder="Shared instructions for these applicants" />
            </label>
            {selectedIds.length > 0 && <section><h2>Scheduling summary</h2>
              <p>{demand?.demandReference} · {demand?.link.company.name} · {demand?.link.agency.name} · {demand?.jobPostings[0]?.jobTitle?.name}</p>
              <p>{applicants.filter(a => selectedIds.includes(a.applicationId)).map(a => candidateName(a.candidate) + ' (' + a.applicationCode + ')').join(', ')}</p>
              <p>{roundType} · {scheduledAt.replace('T', ' ')} Nepal time · {notes || 'No notes'}</p></section>}
            {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-5 py-3 sm:px-6">
            <p className="caption-5 text-muted">{selectedIds.length} applicant{selectedIds.length === 1 ? '' : 's'} selected</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={busy || postingsLoading || applicantsLoading || !jobPostingId || selectedIds.length === 0}>
                {busy ? 'Scheduling…' : `Schedule ${selectedIds.length || ''} applicant${selectedIds.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}

function UpdateInterviewDialog({ interview, onClose, onSaved }: { interview: Interview; onClose: () => void; onSaved: () => void }) {
  const navigate = useNavigate();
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
    <FormBackdrop className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 p-4" onClose={onClose} busy={busy}>
      <section role="dialog" aria-modal="true" aria-labelledby="update-title" className="rise my-auto w-full min-w-0 max-w-xl rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="caption-4 font-semibold uppercase tracking-wide text-primary">Interview details</p>
            <h2 id="update-title" className="heading-6 mt-1 truncate">{candidateName(interview.application?.candidate)}</h2>
            <p className="caption-5 mt-1 text-muted">{interview.application?.applicationCode} · {postingLabel(interview.jobPosting)}</p>
          </div>
          <button type="button" disabled={busy} aria-label="Close" onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-soft-matcha">×</button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="flex flex-col gap-1.5">
            <FieldLabel>Interview date and time</FieldLabel>
            <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5">
            <FieldLabel>Applicant selection</FieldLabel>
            <select value={outcome} onChange={(event) => setOutcome(event.target.value)} className={inputClass}>
              <option value="SCHEDULED">Interview scheduled / not yet taken</option>
              <option value="AWAITING_RESULT">Interview taken · awaiting decision</option>
              <option value="SELECTED">Selected</option>
              <option value="NOT_SELECTED">Not selected</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <FieldLabel>Notes <span className="font-normal text-muted">(optional)</span></FieldLabel>
            <textarea rows={3} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass + ' resize-y'} />
          </label>
          {error && <p role="alert" className="body-6 text-danger">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => navigate(`/applications/${interview.applicationId}`)}>View Application</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
          </div>
        </form>
      </section>
    </FormBackdrop>
  );
}
