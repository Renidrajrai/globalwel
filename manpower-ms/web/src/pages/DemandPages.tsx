import { useState, type JSX, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { ListPage } from '../components/engines';
import { EmptyState, ErrorState, Money, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { dateInputValue, displayDate } from '../lib/dates';
import { useJson, useOne } from '../lib/useApi';
import { PriceVersionModal } from './PriceVersionModal';

type Options = { countries: any[]; agencies: any[]; companies: any[]; links: any[]; jobTitles: any[] };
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

const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'CLOSED', label: 'Closed' }];
const fieldClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const nameOf = (rows: any[] | undefined, id: any) => rows?.find((row) => String(row.id) === String(id))?.name || '—';
const emptyPosting = (): DraftPosting => ({ jobTitleId: '', destinationCountryId: '', vacancies: '1', salaryAmount: '', salaryCurrency: 'NPR', requirements: '', standardAmount: '', currency: 'NPR', effectiveFrom: today(), effectiveTo: '', priceNotes: '' });

function DemandCreate({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }): JSX.Element {
  const options = useJson<Options>('/catalogue/options');
  const [linkId, setLinkId] = useState('');
  const [receivedAt, setReceivedAt] = useState(today());
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [postings, setPostings] = useState<DraftPosting[]>([emptyPosting()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setPosting = (index: number, patch: Partial<DraftPosting>) => setPostings((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const linkLabel = (link: any) => `${nameOf(options.data?.agencies, link.agencyId)} · ${nameOf(options.data?.companies, link.companyId)} · from ${displayDate(link.startedAt, true)}`;
  const valid = !!linkId && !!receivedAt && (!expiresAt || expiresAt >= receivedAt) && postings.every((posting) =>
    !!posting.jobTitleId && Number.isInteger(Number(posting.vacancies)) && Number(posting.vacancies) > 0 && posting.salaryAmount !== '' && Number(posting.salaryAmount) >= 0 && /^[A-Z]{3}$/.test(posting.salaryCurrency) &&
    posting.standardAmount !== '' && Number(posting.standardAmount) >= 0 && /^[A-Z]{3}$/.test(posting.currency) && !!posting.effectiveFrom && (!posting.effectiveTo || posting.effectiveTo >= posting.effectiveFrom));

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/catalogue/demands/with-postings', { method: 'POST', body: {
        linkId: Number(linkId),
        receivedAt,
        expiresAt: expiresAt || null,
        status: 'ACTIVE',
        notes: notes.trim() || null,
        postings: postings.map((posting) => ({
          jobTitleId: Number(posting.jobTitleId),
          destinationCountryId: posting.destinationCountryId ? Number(posting.destinationCountryId) : null,
          vacancies: Number(posting.vacancies),
          salaryAmount: Number(posting.salaryAmount),
          salaryCurrency: posting.salaryCurrency,
          requirements: posting.requirements.trim() || null,
          price: {
            standardAmount: Number(posting.standardAmount),
            currency: posting.currency,
            effectiveFrom: posting.effectiveFrom,
            effectiveTo: posting.effectiveTo || null,
            notes: posting.priceNotes.trim() || null,
          },
        })),
      } });
      onSaved();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save this demand. Check the details and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label="Create demand" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-line bg-bg p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4"><div><h2 className="heading-6">Create demand</h2><p className="body-6 mt-1 text-muted">Choose an active agency-company link, then add postings with their prices.</p></div><Button variant="ghost" onClick={onClose}>Close</Button></div>
      {options.loading ? <div className="mt-5"><SkeletonRows rows={5} /></div> : options.error ? <div className="mt-5"><ErrorState message={options.error} retry={options.reload} /></div> : <div className="mt-6 space-y-6">
        <section className="space-y-3"><h3 className="title-2">1. Company and Agency</h3><select aria-label="Select company and agency" className={fieldClass} value={linkId} onChange={(e) => setLinkId(e.target.value)}><option value="">Select an active company and agency</option>{(options.data?.links ?? []).map((link) => <option key={link.id} value={link.id}>{linkLabel(link)}</option>)}</select>{!options.data?.links?.length && <p className="caption-5 text-muted">No active links are available. Add one from the agency or company page first.</p>}</section>
        <section className="space-y-3"><h3 className="title-2">2. Demand details</h3><div className="grid gap-3 sm:grid-cols-2"><label className="title-4 flex flex-col gap-1">Received on<input type="date" required className={fieldClass} value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} /></label><label className="title-4 flex flex-col gap-1">Expires on<input type="date" className={fieldClass} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label></div><label className="title-4 flex flex-col gap-1">Notes<textarea rows={2} className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional demand notes" /></label></section>
        <section className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><div><h3 className="title-2">3. Job Details</h3><p className="caption-4 text-muted">One demand is for one job position.</p></div></div>
          {postings.map((posting, index) => {
            return <fieldset key={index} className="rounded-xl border border-line p-4"><legend className="title-4 px-1">Job details</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="title-4 flex flex-col gap-1">Job title<select className={fieldClass} value={posting.jobTitleId} onChange={(e) => setPosting(index, { jobTitleId: e.target.value })}><option value="">Select title</option>{(options.data?.jobTitles ?? []).map((title) => <option key={title.id} value={title.id}>{title.name}</option>)}</select></label>
                <label className="title-4 flex flex-col gap-1">Destination country<select className={fieldClass} value={posting.destinationCountryId} onChange={(e) => setPosting(index, { destinationCountryId: e.target.value })}><option value="">Not specified</option>{(options.data?.countries ?? []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}</select></label>
                <label className="title-4 flex flex-col gap-1">Vacancies<input type="number" min="1" step="1" className={fieldClass} value={posting.vacancies} onChange={(e) => setPosting(index, { vacancies: e.target.value })} /></label>
                <label className="title-4 flex flex-col gap-1">Salary offered<input type="number" min="0" className={fieldClass} value={posting.salaryAmount} onChange={(e) => setPosting(index, { salaryAmount: e.target.value })} /></label>
                <label className="title-4 flex flex-col gap-1">Salary currency<input maxLength={3} className={fieldClass} value={posting.salaryCurrency} onChange={(e) => setPosting(index, { salaryCurrency: e.target.value.toUpperCase() })} /></label>
                <label className="title-4 flex flex-col gap-1">Requirements<textarea rows={2} className={fieldClass} value={posting.requirements} onChange={(e) => setPosting(index, { requirements: e.target.value })} placeholder="Optional requirements" /></label>
              </div>
              <div className="mt-4 rounded-lg border border-line bg-surface p-3"><p className="title-4">Initial price version</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="title-4 flex flex-col gap-1">Standard amount<input type="number" min="0" className={fieldClass} value={posting.standardAmount} onChange={(e) => setPosting(index, { standardAmount: e.target.value })} /></label>
                <label className="title-4 flex flex-col gap-1">Currency<input maxLength={3} className={fieldClass} value={posting.currency} onChange={(e) => setPosting(index, { currency: e.target.value.toUpperCase() })} /></label>
                <label className="title-4 flex flex-col gap-1">Effective from<input type="date" className={fieldClass} value={posting.effectiveFrom} onChange={(e) => setPosting(index, { effectiveFrom: e.target.value })} /></label>
                <label className="title-4 flex flex-col gap-1">Effective to<input type="date" className={fieldClass} value={posting.effectiveTo} onChange={(e) => setPosting(index, { effectiveTo: e.target.value })} /></label>
              </div><label className="title-4 mt-3 flex flex-col gap-1">Price notes<input className={fieldClass} value={posting.priceNotes} onChange={(e) => setPosting(index, { priceNotes: e.target.value })} placeholder="Optional price notes" /></label></div>
            </fieldset>;
          })}
        </section>
      </div>}
      {error && <p role="alert" className="body-6 mt-4 text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={busy || options.loading || !valid} onClick={() => void save()}>{busy ? 'Saving…' : 'Save demand'}</Button></div>
    </div>
  </div>;
}

export function DemandsPage(): JSX.Element {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const options = useJson<Options>('/catalogue/options');
  const canManage = can('CEO', 'STAFF');

  if (!canManage) return <EmptyState title="You do not have access to this page." />;

  return <div><PageHeader title="Demands" hint="Find and manage overseas job requirements." actions={<>{canManage && <Button onClick={() => setOpen(true)}>+ New Demand</Button>}</>} />
    <ListPage cfg={{ refreshKey: refresh, title: 'Demands', resource: 'demands', embedded: true, responsive: true, actionMenu: true, wideSearch: true, preserveQuery: true, searchPlaceholder: 'Search by company or agency', filters: [{ key: 'status', label: 'Status', type: 'select', options: statusOptions }], columns: [
      { header: 'Job', mobile: true, cell: (row: any) => <div><p className="title-4">{row.jobPostings?.[0]?.jobTitle?.name || 'Job demand'}</p><p className="caption-5 text-muted">{row.jobPostings?.[0]?.vacancies ?? '—'} vacancies</p></div> },
      { header: 'Agency / company', mobile: true, className: 'hidden md:table-cell', cell: (row: any) => <div><p>{row.link?.company?.name || '—'}</p><p className="caption-5 text-muted">{row.link?.agency?.name || '—'}</p></div> },
      { header: 'Received', mobile: true, className: 'hidden lg:table-cell', cell: (row: any) => displayDate(row.receivedAt, true) },
      { header: 'Expires', mobile: true, className: 'hidden lg:table-cell', cell: (row: any) => row.expiresAt ? displayDate(row.expiresAt, true) : 'No expiry' },
      { header: 'Status', mobile: true, cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowTo: (row: any) => `/demands/${row.id}`, rowActions: [
      { label: 'Edit demand', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit demand', path: `/resource/demands/${row.id}`, method: 'PATCH' as const, fields: [
        { name: 'receivedAt', label: 'Received on', type: 'date', required: true }, { name: 'expiresAt', label: 'Expires on', type: 'date' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }, { name: 'notes', label: 'Notes', type: 'textarea' },
      ] }), initial: (row: any) => ({ ...row, receivedAt: dateInputValue(row.receivedAt, true), expiresAt: dateInputValue(row.expiresAt, true) }) },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate demand' : 'Activate demand', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/demands/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], empty: { title: 'No demands yet.', hint: 'Create a demand to add postings and standard prices.' } }} />
    {open && <DemandCreate onClose={() => setOpen(false)} onSaved={() => { setOpen(false); options.reload(); setRefresh((value) => value + 1); }} />}
  </div>;
}

function SummaryMetric({ label, value }: { label: string; value: ReactNode }): JSX.Element {
  return <div className="min-w-0 py-1"><dt className="caption-5 font-medium uppercase tracking-wide text-muted">{label}</dt><dd className="title-2 mt-1 font-semibold tabular-nums text-fg">{value}</dd></div>;
}

function OverviewRow({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return <div className="grid gap-1 py-3 sm:grid-cols-[minmax(9rem,0.8fr)_minmax(0,1.4fr)] sm:gap-4"><dt className="text-[13px] font-medium text-muted">{label}</dt><dd className="min-w-0 text-sm font-medium text-fg">{children}</dd></div>;
}

export function DemandDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id = '' } = useParams();
  const { data, loading, error, reload } = useOne<any>('demands', id);
  const link = useOne<any>('links', data?.agencyCompanyLinkId);
  const postings = useJson<any[]>(id ? `/catalogue/demands/${id}/postings` : '');
  const [tab, setTab] = useState('overview');
  const [priceTarget, setPriceTarget] = useState<string | null>(null);
  const canManage = can('CEO', 'STAFF');

  if (!canManage) return <EmptyState title="You do not have access to this page." />;
  if (loading || postings.loading) return <SkeletonRows rows={7} />;
  if (error || !data) return <ErrorState message={error || 'Demand not found.'} />;

  function reloadAll() { reload(); link.reload(); postings.reload(); }
  const rows = postings.data ?? [];
  const todayKey = today();
  const currentVersion = (versions: any[]) => versions.find((price: any) => price.effectiveFrom?.slice(0, 10) <= todayKey && (!price.effectiveTo || price.effectiveTo.slice(0, 10) >= todayKey)) ?? versions[0] ?? null;
  const totals = rows.reduce<Record<string, number>>((acc, posting) => { const price = currentVersion(posting.priceVersions ?? []); if (price) { const currency = price.currency || 'NPR'; acc[currency] = (acc[currency] ?? 0) + Number(price.standardAmount); } return acc; }, {});
  const totalVacancies = rows.reduce((sum, posting) => sum + Number(posting.vacancies || 0), 0);
  const standardTotals = Object.entries(totals).map(([currency, amount]) => <Money key={currency} currency={currency} amount={amount} />);

  return <div>
    <Link className="caption-4 mb-3 inline-flex text-muted hover:text-fg" to="/demands">← Back to demands</Link>
    <PageHeader title={data.demandReference || (id ? `Demand #${id}` : 'Demand details')} hint={`${link.data?.company?.name || 'Company not set'} · ${link.data?.agency?.name || 'Agency not set'} · ${data.status}`} />
    {data.externalReference && <p className="body-6 -mt-3 mb-3 text-muted">External reference: <span className="font-medium text-fg">{data.externalReference}</span></p>}
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-y border-line py-3 sm:grid-cols-3"><SummaryMetric label="Postings" value={rows.length} /><SummaryMetric label="Vacancies" value={totalVacancies} /><SummaryMetric label="Standard total" value={standardTotals.length ? standardTotals : '—'} /></dl>
    <div role="tablist" aria-label="Demand details" className="mt-6 flex flex-wrap gap-2 border-b border-line pb-2">{[{ key: 'overview', label: 'Overview' }, { key: 'postings', label: 'Postings & prices' }].map((item) => <Button key={item.key} role="tab" aria-selected={tab === item.key} variant={tab === item.key ? 'primary' : 'ghost'} onClick={() => setTab(item.key)}>{item.label}</Button>)}</div>
    {tab === 'overview' && <div className="mt-5 grid gap-5 md:grid-cols-2">
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-[17px] font-semibold text-fg">Company and Agency</h2>
        <dl className="mt-3 divide-y divide-line"><OverviewRow label="Company">{link.data?.company?.name || '—'}</OverviewRow><OverviewRow label="Overseas agency">{link.data?.agency?.name || '—'}</OverviewRow></dl>
      </section>
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-[17px] font-semibold text-fg">Demand timeline and status</h2>
        <dl className="mt-3 divide-y divide-line"><OverviewRow label="Received date">{displayDate(data.receivedAt, true)}</OverviewRow><OverviewRow label="Expiry date">{data.expiresAt ? displayDate(data.expiresAt, true) : 'No expiry'}</OverviewRow><OverviewRow label="Current status"><StatusBadge value={data.status} /></OverviewRow></dl>
      </section>
      <section className="rounded-xl border border-line bg-surface p-5 md:col-span-2">
        <h2 className="text-[17px] font-semibold text-fg">Notes</h2>
        <p className="body-6 mt-3 whitespace-pre-wrap text-fg">{data.notes || 'No notes recorded.'}</p>
      </section>
    </div>}
    {tab === 'postings' && <div className="mt-5 space-y-4">{rows.map((posting) => {
      const versions = posting.priceVersions ?? [];
      const current = currentVersion(versions);
      return <article key={posting.id} className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[17px] font-semibold text-fg">{posting.jobTitle?.name || 'Job posting'}</h3>
            <div className="body-6 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted"><span><span className="font-medium text-fg">{posting.vacancies}</span> vacancies</span><span>Destination: <span className="font-medium text-fg">{posting.destinationCountry?.name || 'Destination not set'}</span></span></div>
            {posting.salaryAmount != null && <p className="body-6 mt-2 text-muted">Salary offered: <span className="font-medium text-fg"><Money currency={posting.salaryCurrency} amount={posting.salaryAmount} /></span></p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {current && <div className="text-right"><span className="caption-5 text-muted">Current standard price</span><div className="mt-1 text-xl font-semibold tabular-nums text-fg"><Money currency={current.currency} amount={current.standardAmount} /></div></div>}
            {canManage && <Button size="sm" variant="secondary" onClick={() => setPriceTarget(String(posting.id))}>+ Price version</Button>}
          </div>
        </div>
        <section className="mt-5">
          <h4 className="text-[13px] font-semibold uppercase tracking-wide text-muted">Requirements</h4>
          {posting.requirements ? <p className="body-6 mt-2 whitespace-pre-wrap text-fg">{posting.requirements}</p> : <p className="body-6 mt-2 text-muted">No requirements recorded.</p>}
        </section>
        <section className="mt-5 border-t border-line pt-4">
          <h4 className="text-[17px] font-semibold text-fg">Price versions ({versions.length})</h4>
          {versions.length === 0 ? <p className="body-6 mt-3 text-muted">No price versions recorded.</p> : <div className="mt-3 space-y-3">{versions.map((price: any, versionIndex: number) => {
            const components = Array.isArray(price.components) ? price.components : [];
            const isCurrent = current === price;
            return <div key={price.id ?? versionIndex} className="rounded-lg border border-line bg-bg p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2"><span className="text-lg font-semibold tabular-nums text-fg"><Money currency={price.currency} amount={price.standardAmount} /></span>{isCurrent && <span className="caption-5 font-semibold text-primary">Current</span>}</div>
                  <p className="body-6 mt-2 text-muted">Effective from: <span className="font-medium text-fg">{displayDate(price.effectiveFrom, true)}</span></p>
                  <p className="body-6 text-muted">Effective to: <span className="font-medium text-fg">{price.effectiveTo ? displayDate(price.effectiveTo, true) : 'No end date'}</span></p>
                </div>
              </div>
              {price.notes && <p className="body-6 mt-3 whitespace-pre-wrap text-muted">{price.notes}</p>}
              {components.length > 0 && <div className="mt-4 border-t border-line pt-3">
                <h5 className="text-[13px] font-semibold text-fg">Price components</h5>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">{components.map((part: any, componentIndex: number) => <div key={part.id ?? `${part.name}-${componentIndex}`} className="flex items-baseline justify-between gap-3 rounded-lg bg-surface px-3 py-2"><dt className="body-6 min-w-0 text-fg">{part.name}</dt><dd className="body-6 shrink-0 font-medium tabular-nums text-fg"><Money currency={price.currency} amount={part.amount} /></dd></div>)}</dl>
                <p className="body-6 mt-2 text-right font-medium tabular-nums text-fg">Components total: <Money currency={price.currency} amount={components.reduce((sum: number, part: any) => sum + Number(part.amount || 0), 0)} /></p>
              </div>}
            </div>;
          })}</div>}
        </section>
      </article>;
    })}{rows.length === 0 && <EmptyState title="No postings on this demand." />}</div>}
    {postings.error && <p role="alert" className="body-6 mt-3 text-danger">{postings.error}</p>}
    {priceTarget && <PriceVersionModal postingId={priceTarget} onClose={(saved) => { setPriceTarget(null); if (saved) reloadAll(); }} />}
  </div>;
}
