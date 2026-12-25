import { statusLabel } from '../lib/labels';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate,useParams,useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from '../components/ui';
import { MODULES } from '../lib/modules';
import { api } from '../lib/api';
import { useJson } from '../lib/useApi';

type Summary = { candidates: number; applications: number; activeApplications: number; activeDemands: number; successfulPlacements: number; expenses?: number };
type SearchResult = {
  applications: { id: number; applicationCode: string; status: string; candidateName: string; passportNumber: string | null; agencyName: string | null; companyName: string | null }[];
  candidates: { id: number; candidateCode: string; name: string; phone: string }[];
  demands: { id: number; demandReference: string; agencyName: string; companyName: string }[];
  companies: { id: number; name: string; contactName: string | null }[];
  agencies: { id: number; name: string; contactName: string | null }[];
  users: { id: number; fullName: string; email: string }[];
};
type Performance = { trend: { month: string; count: number }[]; statuses: { status: string; count: number }[] };
type SearchGroup = { label: string; items: { key: string; title: string; detail: string; to: string }[] };

function searchGroups(data: SearchResult | null): SearchGroup[] {
  if (!data) return [];
  return [
    { label: 'Applications', items: data.applications.map((a) => ({ key: `app-${a.id}`, title: `${a.candidateName} · ${a.applicationCode}`, detail: [a.passportNumber ? `Passport ${a.passportNumber}` : null, a.agencyName, a.companyName, statusLabel(a.status)].filter(Boolean).join(' · '), to: `/applications/${a.id}` })) },
    { label: 'Applicants', items: data.candidates.map((c) => ({ key: `cand-${c.id}`, title: c.name, detail: `${c.candidateCode} · ${c.phone}`, to: `/candidates/${c.id}` })) },
    { label: 'Job orders', items: data.demands.map((d) => ({ key: `dem-${d.id}`, title: d.demandReference, detail: `${d.agencyName} · ${d.companyName}`, to: `/demands/${d.id}` })) },
    { label: 'Companies', items: data.companies.map((c) => ({ key: `co-${c.id}`, title: c.name, detail: c.contactName ?? '', to: `/companies/${c.id}` })) },
    { label: 'Agencies', items: data.agencies.map((a) => ({ key: `ag-${a.id}`, title: a.name, detail: a.contactName ?? '', to: `/agencies/${a.id}` })) },
    { label: 'Users', items: data.users.map((u) => ({ key: `usr-${u.id}`, title: u.fullName, detail: u.email, to: '/users' })) },
  ].filter((group) => group.items.length > 0);
}

const attentionLabels={missing:'Applications waiting for a passport',passport:'Passports ending within 90 days',document:'Documents ending soon or expired',interview:'Interviews today',job:'Applications waiting for a final job'};
type AttentionKind=keyof typeof attentionLabels;
const attentionHints: Record<AttentionKind, string> = {
  missing: 'Choose a current passport or record a renewal.',
  passport: 'Review upcoming renewal dates.',
  document: 'Check expired documents and those due within 30 days.',
  interview: 'Review today’s schedule in Kathmandu.',
  job: 'Choose a final job to confirm the recruitment price.',
};
function AttentionBox() {
  const result = useJson<Record<AttentionKind, number>>('/analytics/attention');
  // Only reminders with work waiting are shown; empty categories are hidden.
  const links = result.data
    ? (Object.keys(attentionLabels) as AttentionKind[]).filter((key) => (result.data![key] ?? 0) > 0)
    : [];
  return <section className="mt-5 rounded-xl border border-line bg-surface p-4">
    <h2 className="title-3">Needs your attention</h2>
    {result.error ? <ErrorState message="Could not load reminders. Try again." retry={result.reload} />
      : result.loading || !result.data ? <SkeletonRows rows={2} />
      : !links.length ? <p className="body-6 mt-2 text-muted">Nothing needs your attention right now.</p>
      : <ul className="mt-2 divide-y divide-line">{links.map(key => (
        <li key={key}>
          <Link className="flex items-center gap-3 rounded-lg p-3 hover:bg-soft-matcha focus-visible:ring-2 focus-visible:ring-primary" to={'/attention/' + key}>
            <span className="flex-1"><strong>{attentionLabels[key]}</strong>
              <span className="block text-sm text-muted">{attentionHints[key]}</span></span>
            <span className="rounded-full bg-soft-matcha px-3 py-1 font-semibold text-primary">{result.data![key]}</span>
            <span className="text-sm font-medium text-primary underline">View</span>
          </Link>
        </li>
      ))}</ul>}
  </section>;
}

export function AttentionPage() {
  const { kind } = useParams();
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page') ?? '1');
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 100000 ? rawPage : 1;
  const label = kind && Object.hasOwn(attentionLabels, kind) ? attentionLabels[kind as AttentionKind] : undefined;
  const result = useJson<{ rows: { name: string; to: string }[]; more: boolean }>(
    label ? '/analytics/attention?kind=' + encodeURIComponent(kind!) + '&page=' + page : '',
  );
  const counts = useJson<Record<AttentionKind, number>>('/analytics/attention');
  const rows = result.data?.rows ?? [];
  const more = result.data?.more === true;
  return <section>
    <PageHeader title={label ?? 'Reminder not found'} actions={<Link className="button-link-primary" to="/">Back to Home</Link>} />
    {label && counts.data && <p className="mb-4 text-base font-medium">{counts.data[kind as AttentionKind]} matching records</p>}
    {!label ? <EmptyState title="This reminder does not exist." hint="Return to Home to choose another reminder." />
      : result.error ? <ErrorState message="Could not load these records. Try again." retry={result.reload} />
      : !result.data ? <SkeletonRows rows={2} />
      : !rows.length ? <><EmptyState title="No records on this page" hint="There are no matching records here." />{page > 1 && <Button className="mt-3" type="button" variant="secondary" onClick={() => setParams({ page: '1' })}>Back to first page</Button>}</>
      : <><ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((row, i) => <li key={row.to + ':' + i}><Link className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-4 hover:bg-soft-matcha focus-visible:ring-2 focus-visible:ring-primary" to={row.to}><span><strong>{row.name.split(' · ').slice(0, 2).join(' ')}</strong><span className="block text-sm text-muted">{row.name.split(' · ').slice(2).join(' · ')}</span></span><span className="text-sm font-medium text-primary">{kind === 'passport' ? 'Open applicant' : 'Open application'}</span></Link></li>)}
        </ul>
        {(page > 1 || more) && <nav aria-label="Reminder pages" className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" disabled={page === 1} onClick={() => setParams({ page: String(page - 1) })}>Previous</Button>
          <span className="body-6 text-muted">Page {page}</span>
          <Button type="button" variant="secondary" disabled={!more} onClick={() => setParams({ page: String(page + 1) })}>Next</Button>
        </nav>}
      </>}
  </section>;
}

export default function HomePage() {
  const { me, can, isCeo } = useAuth();
  const navigate = useNavigate();
  const summary = useJson<Summary>('/analytics/summary');
  const performance = useJson<Performance>('/analytics/application-performance');
  const modules = MODULES.filter((m) => m.path && can(...m.anyOf));
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<{ data: SearchResult | null; loading: boolean; error: string | null }>({ data: null, loading: false, error: null });
  useEffect(() => {
    if (query.trim().length < 2) { setSearch({ data: null, loading: false, error: null }); return; }
    let ignore = false;
    const timer = window.setTimeout(() => {
      setSearch((current) => ({ ...current, loading: true, error: null }));
      api<{ data: SearchResult }>(`/analytics/search?q=${encodeURIComponent(query.trim())}`)
        .then((result) => { if (!ignore) setSearch({ data: result.data, loading: false, error: null }); })
        .catch((err) => { if (!ignore) setSearch({ data: null, loading: false, error: err instanceof Error ? err.message : 'Search could not be completed.' }); });
    }, 300);
    return () => { ignore = true; window.clearTimeout(timer); };
  }, [query]);
  const showResults = query.trim().length >= 2;
  const groups = searchGroups(search.data);
  const hasResults = groups.some((group) => group.items.length > 0);
  return <div>
    <header className="rise max-w-2xl">
      <h1 className="heading-5">Welcome, {me?.user.fullName}</h1>
      <p className="body-6 mt-2 text-muted">Business activity and quick actions · {new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'Asia/Kathmandu' }).format(new Date())}</p>
      <div className="mt-4 flex flex-wrap gap-2"><Link to="/intake" className="button-link-primary">Register applicant</Link><Link to="/applications" className="button-link-secondary">Track applications</Link><Link to="/demands" className="button-link-secondary">Review job orders</Link>{isCeo && <Link to="/users" className="button-link-secondary">Manage users</Link>}</div>
    </header><AttentionBox/>

    <section className="relative mt-7 max-w-4xl" aria-label="Workspace search">
      <label htmlFor="dashboard-search" className="sr-only">Search applications, applicants, passport numbers, agencies, companies, job orders and users</label>
      <div className="flex items-center gap-3 rounded-xl border border-line bg-bg px-4 shadow-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-fg">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        <input id="dashboard-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search applications, applicants, passports, agencies, companies, job orders or users..." className="body-3 min-w-0 flex-1 bg-transparent py-4 outline-none placeholder:text-muted" aria-controls="dashboard-search-results" aria-expanded={showResults} />
      </div>
      {showResults && <div id="dashboard-search-results" role="region" aria-label="Search results" className="absolute inset-x-0 top-full z-20 mt-2 max-h-[min(28rem,70vh)] overflow-y-auto rounded-xl border border-line bg-bg shadow-xl">
        {search.loading ? <p className="body-6 p-4 text-muted" role="status">Searching the workspace…</p> : search.error ? <div className="p-4"><p role="alert" className="body-6 text-danger">{search.error}</p></div> : !hasResults ? <p className="body-6 p-4 text-muted">Nothing matches this search.</p> : groups.map((group) => <div key={group.label} className="border-b border-line last:border-0"><p className="caption-5 px-4 pt-3 font-medium uppercase tracking-wide text-muted">{group.label}</p><ul>{group.items.map((item) => <li key={item.key}><button type="button" onClick={() => navigate(item.to)} className="w-full px-4 py-3 text-left hover:bg-surface focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-fg"><span className="title-4 block">{item.title}</span>{item.detail && <span className="caption-5 mt-1 block text-muted">{item.detail}</span>}</button></li>)}</ul></div>)}
      </div>}
    </section>

    <section className="mt-8 max-w-4xl" aria-labelledby="metrics-heading">
      <h2 id="metrics-heading" className="title-2">At a glance</h2>
      {summary.loading ? <div className="mt-4"><SkeletonRows rows={3} /></div> : summary.error ? <div className="mt-4"><ErrorState message={summary.error} retry={summary.reload} /></div> : <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Applicants" value={summary.data?.candidates} to="/candidates"/><Metric label="Applications" value={summary.data?.applications} to="/applications"/><Metric label="Active applications" value={summary.data?.activeApplications} to="/applications"/><Metric label="Active job orders" value={summary.data?.activeDemands} to="/demands"/><Metric label="Placement rate" value={summary.data?.applications ? `${Math.round(summary.data.successfulPlacements / summary.data.applications * 100)}%` : '—'} to="/applications" hint="Applications with a recorded company join date divided by all applications."/>{isCeo && <Metric label="Expense records" value={summary.data?.expenses} to="/finance"/>}
      </dl>}
    </section>

    <section className="mt-9 max-w-4xl" aria-labelledby="performance-heading">
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 id="performance-heading" className="title-2">Application performance</h2><p className="body-6 mt-1 text-muted">Monthly applications and current status distribution. Placement rate counts applications with a recorded company join date.</p></div></div>
      {performance.loading ? <div className="mt-4"><SkeletonRows rows={4}/></div> : performance.error ? <div className="mt-4"><ErrorState message={performance.error} retry={performance.reload}/></div> : !performance.data?.trend.some((item) => item.count) ? <div className="mt-4 rounded-xl border border-line p-6 body-6 text-muted">Application activity will appear here when records are available.</div> : <div className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="rounded-xl border border-line bg-bg p-4 sm:p-5"><h3 className="title-4">Applications over time</h3><TrendChart points={performance.data.trend}/></div>
        <div className="rounded-xl border border-line bg-bg p-4 sm:p-5"><h3 className="title-4">Status breakdown</h3><StatusBars rows={performance.data.statuses}/></div>
      </div>}
    </section>

    <section className="mt-10" aria-labelledby="workspace-heading"><h2 id="workspace-heading" className="title-2">Workspace</h2><p className="body-6 mt-1 text-muted">Modules available to your role.</p>{modules.length === 0 ? <div className="mt-4 rounded-xl border border-line p-6"><p className="title-3">No modules are assigned to your role</p></div> : <ul className="mt-4 grid md:grid-cols-2 md:gap-x-10">{modules.map((m) => <li key={m.key} className="border-b border-line"><NavLink to={m.path!} className="-mx-3 flex items-start gap-3 rounded-lg px-3 py-3 transition-colors duration-300 ease-weighted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg"><m.icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-muted"/><span className="min-w-0"><span className="title-4 block">{m.title}</span><span className="body-6 mt-1 block text-muted">{m.description}</span></span></NavLink></li>)}</ul>}</section>
  </div>;
}

function Metric({ label, value, to, hint }: { label: string; value?: number | string | null; to: string; hint?: string }): ReactNode { return <Link to={to} title={hint} className="min-w-0 rounded-xl border border-line bg-bg p-5 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg"><dt className="caption-5 text-muted">{label}{hint && <span aria-hidden="true"> ⓘ</span>}</dt><dd className="heading-4 mt-2 tabular-nums">{value ?? '—'}</dd></Link>; }

function TrendChart({ points }: { points: Performance['trend'] }) {
  const width = 680, height = 210, pad = { top: 16, right: 10, bottom: 36, left: 30 };
  const max = Math.max(1, ...points.map((point) => point.count));
  const innerWidth = width - pad.left - pad.right, innerHeight = height - pad.top - pad.bottom;
  return <div className="mt-4 w-full overflow-x-auto"><svg role="img" aria-label="Monthly application count for the last twelve months" viewBox={`0 0 ${width} ${height}`} className="h-auto min-w-[34rem] w-full">
    {[0, .5, 1].map((step) => { const y = pad.top + innerHeight * step; return <g key={step}><line x1={pad.left} x2={width-pad.right} y1={y} y2={y} stroke="currentColor" className="text-line"/><text x={pad.left-7} y={y+4} textAnchor="end" className="fill-muted" fontSize="11">{Math.round(max*(1-step))}</text></g>; })}
    {points.map((point, index) => { const slot = innerWidth / points.length, barWidth = Math.max(5, slot * .55), barHeight = point.count / max * innerHeight, x = pad.left + index*slot + (slot-barWidth)/2; const label = new Intl.DateTimeFormat(undefined,{month:'short'}).format(new Date(`${point.month.slice(0,7)}-01T00:00:00`)); return <g key={point.month}><rect x={x} y={pad.top+innerHeight-barHeight} width={barWidth} height={Math.max(1,barHeight)} rx="3" className="fill-primary"><title>{label}: {point.count} applications</title></rect><text x={x+barWidth/2} y={height-11} textAnchor="middle" className="fill-muted" fontSize="10">{label}</text></g>; })}
  </svg></div>;
}

function StatusBars({ rows }: { rows: Performance['statuses'] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return <ul className="mt-4 space-y-4">{rows.map((row) => <li key={row.status}><div className="mb-1 flex justify-between gap-3 body-6"><span className="truncate">{statusLabel(row.status)}</span><span className="tabular-nums text-muted">{row.count} · {total ? Math.round(row.count/total*100) : 0}%</span></div><div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-primary" style={{width:`${total ? row.count/total*100 : 0}%`}}/></div></li>)}</ul>;
}
