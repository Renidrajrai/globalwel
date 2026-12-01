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
type DraftComponent = { name: string; amount: string; description: string };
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
  components: DraftComponent[];
};

const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'CLOSED', label: 'Closed' }];
const fieldClass = 'body-3 w-full rounded-lg border border-line bg-bg px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const cents = (value: string) => Math.round(Number(value) * 100);
const nameOf = (rows: any[] | undefined, id: any) => rows?.find((row) => String(row.id) === String(id))?.name || '—';
const optionOf = (rows: any[] | undefined, id: any) => rows?.find((row) => String(row.id) === String(id));
const emptyComponent = (): DraftComponent => ({ name: '', amount: '', description: '' });
const emptyPosting = (): DraftPosting => ({ jobTitleId: '', destinationCountryId: '', vacancies: '1', salaryAmount: '', salaryCurrency: 'NPR', requirements: '', standardAmount: '', currency: 'NPR', effectiveFrom: today(), effectiveTo: '', priceNotes: '', components: [emptyComponent()] });

function DemandCreate({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }): JSX.Element {
  const options = useJson<Options>('/catalogue/options');
  const [linkId, setLinkId] = useState('');
  const [demandReference, setDemandReference] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [receivedAt, setReceivedAt] = useState(today());
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [postings, setPostings] = useState<DraftPosting[]>([emptyPosting()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setPosting = (index: number, patch: Partial<DraftPosting>) => setPostings((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const setComponent = (index: number, componentIndex: number, patch: Partial<DraftComponent>) => setPostings((rows) => rows.map((row, i) => i === index ? { ...row, components: row.components.map((part, j) => j === componentIndex ? { ...part, ...patch } : part) } : row));
  const linkLabel = (link: any) => `${nameOf(options.data?.agencies, link.agencyId)} · ${nameOf(options.data?.companies, link.companyId)} · from ${displayDate(link.startedAt, true)}`;
  const componentsTotal = (posting: DraftPosting) => posting.components.reduce((sum, part) => sum + cents(part.amount), 0);
  const totalVacancies = postings.reduce((sum, row) => sum + (Number(row.vacancies) || 0), 0);

  const valid = !!linkId && !!receivedAt && (demandReference.trim() === '' || demandReference.trim().length >= 3) && (!expiresAt || expiresAt >= receivedAt) && postings.length > 0 && postings.every((posting) =>
    !!posting.jobTitleId && Number.isInteger(Number(posting.vacancies)) && Number(posting.vacancies) > 0 && posting.salaryAmount !== '' && Number(posting.salaryAmount) >= 0 && /^[A-Z]{3}$/.test(posting.salaryCurrency) &&
    posting.standardAmount !== '' && Number(posting.standardAmount) >= 0 && /^[A-Z]{3}$/.test(posting.currency) && !!posting.effectiveFrom && (!posting.effectiveTo || posting.effectiveTo >= posting.effectiveFrom) &&
    posting.components.length > 0 && posting.components.every((part) => part.name.trim().length >= 2 && part.amount !== '' && Number(part.amount) >= 0) && componentsTotal(posting) === cents(posting.standardAmount));

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/catalogue/demands/with-postings', { method: 'POST', body: {
        linkId: Number(linkId),
        demandReference: demandReference.trim() || undefined,
        externalReference: externalReference.trim() || null,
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
            components: posting.components.map((part) => ({ name: part.name.trim(), amount: Number(part.amount), description: part.description.trim() || null })),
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
        <section className="space-y-3"><h3 className="title-2">1. Agency-company link</h3><select aria-label="Agency company link" className={fieldClass} value={linkId} onChange={(e) => setLinkId(e.target.value)}><option value="">Select an active link</option>{(options.data?.links ?? []).map((link) => <option key={link.id} value={link.id}>{linkLabel(link)}</option>)}</select>{!options.data?.links?.length && <p className="caption-5 text-muted">No active links are available. Add one from the agency or company page first.</p>}</section>
        <section className="space-y-3"><h3 className="title-2">2. Demand details</h3><div className="grid gap-3 sm:grid-cols-2"><label className="title-4 flex flex-col gap-1">Demand reference (optional)<input className={fieldClass} value={demandReference} onChange={(e) => setDemandReference(e.target.value)} placeholder="Generated if left blank" /></label><label className="title-4 flex flex-col gap-1">External reference<input className={fieldClass} value={externalReference} onChange={(e) => setExternalReference(e.target.value)} placeholder="Company reference" /></label><label className="title-4 flex flex-col gap-1">Received on<input type="date" required className={fieldClass} value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} /></label><label className="title-4 flex flex-col gap-1">Expires on<input type="date" className={fieldClass} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label></div><label className="title-4 flex flex-col gap-1">Notes<textarea rows={2} className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional demand notes" /></label></section>
        <section className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><div><h3 className="title-2">3. Postings</h3><p className="caption-4 text-muted">Each posting carries a standard price whose components must add up to that amount.</p></div><span className="caption-5 text-muted">{totalVacancies} vacancies total</span></div>
          {postings.map((posting, index) => {
            const total = componentsTotal(posting);
            const standard = cents(posting.standardAmount);
            return <fieldset key={index} className="rounded-xl border border-line p-4"><legend className="title-4 px-1">Posting {index + 1}</legend>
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
              </div><label className="title-4 mt-3 flex flex-col gap-1">Price notes<input className={fieldClass} value={posting.priceNotes} onChange={(e) => setPosting(index, { priceNotes: e.target.value })} placeholder="Optional price notes" /></label>
                <div className="mt-4 space-y-2"><p className="title-4">Price components</p>{posting.components.map((part, componentIndex) => <div key={componentIndex} className="grid gap-2 sm:grid-cols-[1fr_8rem_1fr_auto]"><input aria-label={`Component ${componentIndex + 1} name`} className={fieldClass} placeholder="Name (e.g. Service charge)" value={part.name} onChange={(e) => setComponent(index, componentIndex, { name: e.target.value })} /><input aria-label={`Component ${componentIndex + 1} amount`} type="number" min="0" className={fieldClass} placeholder="Amount" value={part.amount} onChange={(e) => setComponent(index, componentIndex, { amount: e.target.value })} /><input aria-label={`Component ${componentIndex + 1} description`} className={fieldClass} placeholder="Description" value={part.description} onChange={(e) => setComponent(index, componentIndex, { description: e.target.value })} /><Button size="sm" variant="secondary" disabled={posting.components.length === 1} onClick={() => setPosting(index, { components: posting.components.filter((_, i) => i !== componentIndex) })} aria-label={`Remove component ${componentIndex + 1}`}>×</Button></div>)}
                  <div className="flex flex-wrap items-center justify-between gap-2"><Button size="sm" variant="secondary" onClick={() => setPosting(index, { components: [...posting.components, emptyComponent()] })}>+ Add component</Button><span className={`caption-5 tabular-nums ${total === standard ? 'text-muted' : 'text-danger'}`}>Components {posting.currency} {(total / 100).toFixed(2)} · Standard {posting.currency} {(standard / 100).toFixed(2)}</span></div>
                </div>
              </div>
              {postings.length > 1 && <div className="mt-3 text-right"><Button size="sm" variant="ghost" onClick={() => setPostings((rows) => rows.filter((_, i) => i !== index))}>Remove posting</Button></div>}
            </fieldset>;
          })}
          <Button size="sm" variant="secondary" onClick={() => setPostings((rows) => [...rows, emptyPosting()])}>+ Add posting</Button>
        </section>
        <section className="space-y-2"><h3 className="title-2">4. Save</h3><p className="caption-5 text-muted">The system generates a demand reference when you leave it blank.</p></section>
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

  const linkOf = (row: any) => optionOf(options.data?.links, row.agencyCompanyLinkId);
  return <div><PageHeader title="Demands" hint="Find and manage overseas job requirements." actions={<>{canManage && <Button onClick={() => setOpen(true)}>+ New Demand</Button>}</>} />
    <ListPage cfg={{ refreshKey: refresh, title: 'Demands', resource: 'demands', embedded: true, responsive: true, actionMenu: true, wideSearch: true, preserveQuery: true, searchPlaceholder: 'Search by demand or external reference', filters: [{ key: 'status', label: 'Status', type: 'select', options: statusOptions }], columns: [
      { header: 'Demand', mobile: true, cell: (row: any) => <div><p className="title-4">{row.demandReference}</p>{row.externalReference && <p className="caption-5 text-muted">External: {row.externalReference}</p>}</div> },
      { header: 'Agency / company', mobile: true, className: 'hidden md:table-cell', cell: (row: any) => { const link = linkOf(row); return <div><p>{nameOf(options.data?.companies, link?.companyId)}</p><p className="caption-5 text-muted">{nameOf(options.data?.agencies, link?.agencyId)}</p></div>; } },
      { header: 'Received', mobile: true, className: 'hidden lg:table-cell', cell: (row: any) => displayDate(row.receivedAt, true) },
      { header: 'Expires', mobile: true, className: 'hidden lg:table-cell', cell: (row: any) => row.expiresAt ? displayDate(row.expiresAt, true) : 'No expiry' },
      { header: 'Status', mobile: true, cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowTo: (row: any) => `/demands/${row.id}`, rowActions: [
      { label: 'Edit demand', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit demand', path: `/resource/demands/${row.id}`, method: 'PATCH' as const, fields: [
        { name: 'externalReference', label: 'External reference' }, { name: 'receivedAt', label: 'Received on', type: 'date', required: true }, { name: 'expiresAt', label: 'Expires on', type: 'date' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }, { name: 'notes', label: 'Notes', type: 'textarea' },
      ] }), initial: (row: any) => ({ ...row, receivedAt: dateInputValue(row.receivedAt, true), expiresAt: dateInputValue(row.expiresAt, true) }) },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate demand' : 'Activate demand', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/demands/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], empty: { title: 'No demands yet.', hint: 'Create a demand to add postings and standard prices.' } }} />
    {open && <DemandCreate onClose={() => setOpen(false)} onSaved={() => { setOpen(false); options.reload(); setRefresh((value) => value + 1); }} />}
  </div>;
}

function SummaryMetric({ label, value }: { label: string; value: ReactNode }): JSX.Element {
  return <div className="min-w-0 py-1"><dt className="caption-4 text-muted">{label}</dt><dd className="title-2 mt-1 tabular-nums">{value}</dd></div>;
}

function OverviewRow({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return <div className="grid gap-1 py-3 sm:grid-cols-[minmax(9rem,0.8fr)_minmax(0,1.4fr)] sm:gap-4"><dt className="caption-4 text-muted">{label}</dt><dd className="body-5 min-w-0">{children}</dd></div>;
}

function versionTotal(price: any): number {
  return (price?.components ?? []).reduce((sum: number, part: any) => sum + Number(part.amount), 0);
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
    <PageHeader title={data.demandReference} hint={`Demand ${data.demandReference} · ${link.data?.company?.name || 'Company not set'} · ${data.status}`} />
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-y border-line py-3 sm:grid-cols-3"><SummaryMetric label="Postings" value={rows.length} /><SummaryMetric label="Vacancies" value={totalVacancies} /><SummaryMetric label="Standard total" value={standardTotals.length ? standardTotals : '—'} /></dl>
    <div role="tablist" aria-label="Demand details" className="mt-6 flex flex-wrap gap-2 border-b border-line pb-2">{[{ key: 'overview', label: 'Overview' }, { key: 'postings', label: 'Postings & prices' }].map((item) => <Button key={item.key} role="tab" aria-selected={tab === item.key} variant={tab === item.key ? 'primary' : 'ghost'} onClick={() => setTab(item.key)}>{item.label}</Button>)}</div>
    {tab === 'overview' && <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><section><h2 className="title-3">Demand information</h2><dl className="mt-2 divide-y divide-line border-y border-line"><OverviewRow label="Demand reference">{data.demandReference}</OverviewRow><OverviewRow label="External reference">{data.externalReference || '—'}</OverviewRow><OverviewRow label="Company">{link.data?.company?.name || '—'}</OverviewRow><OverviewRow label="Agency">{link.data?.agency?.name || '—'}</OverviewRow><OverviewRow label="Received on">{displayDate(data.receivedAt, true)}</OverviewRow><OverviewRow label="Expires on">{data.expiresAt ? displayDate(data.expiresAt, true) : 'No expiry'}</OverviewRow><OverviewRow label="Status"><StatusBadge value={data.status} /></OverviewRow></dl></section><section><h2 className="title-3">Notes</h2><p className="body-6 mt-2 whitespace-pre-wrap">{data.notes || 'No notes recorded.'}</p></section></div>}
    {tab === 'postings' && <div className="mt-5 space-y-4">{rows.map((posting) => {
      const versions = posting.priceVersions ?? [];
      const current = currentVersion(versions);
      return <article key={posting.id} className="rounded-xl border border-line p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="title-3">{posting.jobTitle?.name || 'Job posting'}</h3><p className="body-6 mt-1 text-muted">{posting.vacancies} vacancies · {posting.destinationCountry?.name || 'Destination not set'}</p>{posting.salaryAmount != null && <p className="caption-5 mt-2 text-muted">Salary offered: {posting.salaryCurrency} {posting.salaryAmount}</p>}</div><div className="flex flex-wrap items-center gap-3">{current && <div className="text-right"><span className="caption-5 text-muted">Current standard</span><div className="title-4"><Money currency={current.currency} amount={current.standardAmount} /></div></div>}{canManage && <Button size="sm" variant="secondary" onClick={() => setPriceTarget(String(posting.id))}>+ Price version</Button>}</div></div>
        {posting.requirements && <p className="body-6 mt-3 whitespace-pre-wrap">{posting.requirements}</p>}
        <div className="mt-4 space-y-3 border-t border-line pt-3"><h4 className="title-4">Price versions ({versions.length})</h4>{versions.length === 0 ? <p className="body-6 text-muted">No price versions recorded.</p> : versions.map((price: any) => <div key={price.id} className="rounded-lg border border-line p-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><div><Money currency={price.currency} amount={price.standardAmount} /><span className="caption-5 ml-2 text-muted">From {displayDate(price.effectiveFrom, true)} · To {price.effectiveTo ? displayDate(price.effectiveTo, true) : 'no end date'}</span></div><span className="caption-5 tabular-nums">Components total: <Money currency={price.currency} amount={versionTotal(price)} /></span></div>{price.notes && <p className="body-6 mt-2 text-muted">{price.notes}</p>}{(price.components ?? []).length > 0 && <ul className="mt-2 grid gap-1 sm:grid-cols-2">{(price.components ?? []).map((part: any) => <li key={part.id} className="body-6 flex flex-wrap gap-x-2"><span className="title-4">{part.name}</span><span><Money currency={price.currency} amount={part.amount} /></span>{part.description && <span className="caption-5 text-muted">{part.description}</span>}</li>)}</ul>}</div>)}</div>
      </article>;
    })}{rows.length === 0 && <EmptyState title="No postings on this demand." />}</div>}
    {postings.error && <p role="alert" className="body-6 mt-3 text-danger">{postings.error}</p>}
    {priceTarget && <PriceVersionModal postingId={priceTarget} onClose={(saved) => { setPriceTarget(null); if (saved) reloadAll(); }} />}
  </div>;
}
