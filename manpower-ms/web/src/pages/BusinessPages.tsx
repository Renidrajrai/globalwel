import { DateInput } from '../components/DateInput';
import { CountryManagementDrawer } from './countries/ManageCountries';
import { statusLabel } from '../lib/labels';
import { useState, type FormEvent, type JSX } from 'react';
import { useSearchParams, Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { ListPage } from '../components/engines';
import { EmptyState, ErrorState, FormDialog, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { dateInputValue, displayDate } from '../lib/dates';
import { useJson, useOne, useResource } from '../lib/useApi';

const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }];

export const linkFields = [
  { name: 'startedAt', label: 'Started on', type: 'date' as const, required: true },
  { name: 'endedAt', label: 'Ended on', type: 'date' as const },
  { name: 'status', label: 'Status', type: 'select' as const, options: statusOptions },
  { name: 'notes', label: 'Notes', type: 'textarea' as const },
];
export const linkInitial = (row: any) => ({ startedAt: dateInputValue(row.startedAt, true), endedAt: dateInputValue(row.endedAt, true), status: row.status ?? 'ACTIVE', notes: row.notes ?? '' });

function AgencyCompanyDialog({ agencyId, onClose, onSaved }: { agencyId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const countries = useResource<any>('countries', { active: 'true' }, 1, 200);
  const [mode, setMode] = useState<'existing'|'new'>('existing');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [startedAt, setStartedAt] = useState(new Date().toISOString().slice(0,10));
  const [endedAt, setEndedAt] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [notes, setNotes] = useState('');
  const [company, setCompany] = useState({countryId:'',name:'',contactName:'',phone:'',email:'',address:'',status:'ACTIVE'});
  const [companySearch, setCompanySearch] = useState('');
  const companies = useResource<any>('companies', { q: companySearch.trim() || undefined }, 1, 200);
  const existing = companies.data.filter((row) => row.name.toLowerCase().includes(companySearch.trim().toLowerCase()));
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'new') {
        const name = company.name.trim().replace(/\s+/g, ' ');
        const query = new URLSearchParams({ countryId: company.countryId, q: name, pageSize: '200' });
        const matches = await api<{ data: {name: string}[] }>('/resource/companies?' + query);
        if (matches.data.some(row => row.name.trim().toLowerCase() === name.toLowerCase())) {
          setCompanySearch(name);
          setCompanyId('');
          setMode('existing');
          setError('This company already exists in that country. Select it below to link it.');
          return;
        }
      }
      if (mode === 'existing') await api(`/catalogue/links`, { method:'POST', body:{agencyId:Number(agencyId),companyId:Number(companyId),startedAt,endedAt:endedAt||null,status,notes} });
      else await api(`/catalogue/agencies/${agencyId}/companies`, { method:'POST', body:{company:{...company,name:company.name.trim().replace(/\s+/g, ' '),countryId:Number(company.countryId)},startedAt,endedAt:endedAt||null,status,notes} });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save this company relationship.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/40 p-4"><form role="dialog" aria-modal="true" aria-labelledby="add-company-heading" onSubmit={(e)=>void save(e)} className="my-auto max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
    <div className="flex items-start justify-between gap-3"><div><h2 id="add-company-heading" className="heading-6">Add a company to this agency</h2><p className="body-6 mt-1 text-muted">Choose an existing reusable company record or create a new one.</p></div><Button type="button" variant="ghost" aria-label="Close" onClick={onClose}>×</Button></div>
    <div className="mt-4 flex gap-2"><Button type="button" variant={mode==='existing'?'primary':'secondary'} onClick={()=>setMode('existing')}>Link existing company</Button><Button type="button" variant={mode==='new'?'primary':'secondary'} onClick={()=>setMode('new')}>Create new company</Button></div>
    {mode==='existing' ? <div className="mt-4 space-y-3"><label className="title-4 block">Search companies<input className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2" type="search" value={companySearch} onChange={(e)=>{setCompanySearch(e.target.value);setCompanyId('')}} placeholder="Company name" /></label><label className="title-4 block">Company<select required value={companyId} onChange={(e)=>setCompanyId(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="">Choose a company</option>{existing.map((item)=><option value={item.id} key={item.id}>{item.name} · {countries.data.find(c => c.id === item.countryId)?.name ?? item.countryId}</option>)}</select></label>{!companies.loading && existing.length===0 && <p className="body-6 text-muted">No companies match your search. You can create one from the other option.</p>}</div> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <h3 className="title-3 sm:col-span-2">Company details</h3>
      <label className="title-4 sm:col-span-2">Company name<input required minLength={2} value={company.name} onChange={(e)=>setCompany({...company,name:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label>
      <label className="title-4">Company country<select required value={company.countryId} onChange={(e)=>setCompany({...company,countryId:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="">Choose country</option>{countries.data.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="title-4">Status<select value={company.status} onChange={(e)=>setCompany({...company,status:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="ACTIVE">{statusLabel("ACTIVE")}</option><option value="INACTIVE">Inactive</option></select></label>
      <h3 className="title-3 sm:col-span-2">Contact information</h3>
      {(['contactName','phone','email','address'] as const).map((key)=><label key={key} className="title-4">{{contactName:'Contact person',phone:'Phone',email:'Email',address:'Address'}[key]}<input type={key==='email'?'email':'text'} value={company[key]} onChange={(e)=>setCompany({...company,[key]:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label>)}
    </div>}
    <h3 className="title-3 mt-5">Relationship details</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="title-4">Started on<DateInput required value={startedAt} onChange={(e)=>setStartedAt(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label><label className="title-4">Ended on<DateInput value={endedAt} onChange={(e)=>setEndedAt(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label><label className="title-4">Relationship status<select value={status} onChange={(e)=>setStatus(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="ACTIVE">{statusLabel("ACTIVE")}</option><option value="INACTIVE">Inactive</option></select></label><label className="title-4 sm:col-span-2">Notes<textarea value={notes} maxLength={1000} onChange={(e)=>setNotes(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label></div>
    {error && <p role="alert" className="body-6 mt-3 text-danger">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || (mode==='existing'&&!companyId)}>{busy?'Saving…':mode==='existing'?'Link company':'Create and link company'}</Button></div>
  </form></div>;
}

const agencyFields = [
  { heading: 'Agency details', name: 'countryId', label: 'Country', type: 'select' as const, required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
  { name: 'name', label: 'Agency name', required: true }, { name: 'status', label: 'Status', type: 'select' as const, options: statusOptions }, { heading: 'Contact information', name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' },
];

type AgencyLink = {
  id: string;
  companyId: string;
  company: { id: string; name: string; countryId?: string } | null;
  startedAt: string;
  endedAt: string | null;
  status: string;
  notes: string | null;
};

// Same layout as CompanyDetail: breadcrumb, header, information card, relationship table card.
function AgencyDetail(): JSX.Element {
  const { id = '' } = useParams();
  const countries = useResource<any>('countries', {}, 1, 200);
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || 'Country not set';
  const agency = useOne('agencies', id);
  const history = useJson<AgencyLink[]>(`/catalogue/links/history?agencyId=${encodeURIComponent(id)}`);
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<'agency' | 'add' | AgencyLink | null>(null);
  const row = agency.data;
  if (agency.error) return <ErrorState message={agency.error} retry={agency.reload} />;
  if (!row || agency.loading) return <SkeletonRows rows={6} />;

  const country = countryName(row.countryId);
  const fields = [
    { label: 'Country', value: country },
    { label: 'Contact person', value: row.contactName },
    { label: 'Phone', value: row.phone },
    { label: 'Email', value: row.email && <a className="text-primary hover:underline" href={`mailto:${row.email}`}>{row.email}</a> },
    { label: 'Address', value: row.address },
    { label: 'Status', value: <StatusBadge value={row.status} /> },
  ];
  const links = history.data ?? [];
  const active = links.filter((link) => link.status?.toUpperCase() === 'ACTIVE' && !link.endedAt).length;
  const search = query.trim().toLowerCase();
  const filtered = links.filter((link) => [link.company?.name, link.notes, link.status].join(' ').toLowerCase().includes(search));
  const close = () => setDialog(null);
  const savedLink = () => { close(); history.reload(); };

  return <div className="space-y-5">
    <nav aria-label="Breadcrumb" className="body-6 flex flex-wrap gap-2 text-muted">
      <Link className="text-primary hover:underline" to="/agencies">Agencies</Link>
      <span aria-hidden="true">/</span><span aria-current="page">{row.name}</span>
    </nav>
    <PageHeader title={row.name} hint={`Foreign agency · ${country}`} actions={
      <Button variant="secondary" onClick={() => setDialog('agency')}>Edit agency</Button>
    } />
    <section aria-labelledby="agency-info" className="rounded-2xl border border-line bg-bg">
      <h2 id="agency-info" className="title-2 border-b border-line p-5">Agency information</h2>
      <dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(({ label, value }) => <div key={label} className="min-w-0">
          <dt className="body-6 text-muted">{label}</dt>
          <dd className="body-6 mt-1 break-words">{value || '—'}</dd>
        </div>)}
      </dl>
    </section>
    <section aria-labelledby="company-history" className="overflow-hidden rounded-2xl border border-line bg-bg">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 id="company-history" className="title-2">Company relationship history</h2>
          {history.data && <p className="body-6 mt-1 text-muted">{links.length} total {links.length === 1 ? 'link' : 'links'} · {active} currently active</p>}
        </div>
        <Button onClick={() => setDialog('add')}>Add company</Button>
      </div>
      {history.error ? <ErrorState message={history.error} retry={history.reload} /> : history.loading || !history.data ? <SkeletonRows rows={5} /> : <>
        <div className="px-5 pb-4">
          <input className="body-6 w-full rounded-lg border border-line bg-bg px-3 py-2 sm:max-w-sm" type="search"
            aria-label="Search company links" placeholder="Search company links" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[46rem]">
            <thead><tr>{['Company', 'Started', 'Ended', 'Status', 'Notes', 'Actions'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {filtered.map((link) => <tr key={link.id} className="body-6 border-t border-line">
                <td className="p-3">
                  <Link className="font-bold text-primary hover:underline" to={`/agencies/${id}/companies/${link.companyId ?? link.company?.id}`}>{link.company?.name || 'Unnamed company'}</Link>
                  <div className="text-muted">{link.company?.countryId ? countryName(link.company.countryId) : 'Company'}</div>
                </td>
                <td className="whitespace-nowrap p-3">{displayDate(link.startedAt, true)}</td>
                <td className="whitespace-nowrap p-3">{link.endedAt ? displayDate(link.endedAt, true) : '—'}</td>
                <td className="p-3"><StatusBadge value={link.status} /></td>
                <td className="max-w-xs break-words p-3">{link.notes || '—'}</td>
                <td className="p-3"><Button variant="ghost" aria-label={`Edit link for ${link.company?.name || 'company'}`} onClick={() => setDialog(link)}>Edit link</Button></td>
              </tr>)}
              {!filtered.length && <tr><td colSpan={6} className="body-6 p-6 text-center text-muted">
                {links.length ? 'No company links match your search.' : 'No company links have been recorded yet.'}
              </td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="body-6 border-t border-line px-5 py-3 text-muted">Showing {filtered.length} of {links.length} links</footer>
      </>}
    </section>
    {dialog === 'agency' && <FormDialog open form={{ title: 'Edit foreign agency', path: `/resource/agencies/${id}`, method: 'PATCH', fields: agencyFields }}
      initial={{ ...row, countryId: String(row.countryId) }} onClose={close} onSaved={() => { close(); agency.reload(); }} />}
    {dialog === 'add' && <AgencyCompanyDialog agencyId={id} onClose={close} onSaved={savedLink} />}
    {dialog && typeof dialog === 'object' && <FormDialog open
      form={{ title: 'Edit link', path: `/catalogue/links/${dialog.id}`, method: 'PATCH', fields: linkFields }}
      initial={linkInitial(dialog)} onClose={close} onSaved={savedLink} />}
  </div>;
}

export function AgenciesPage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  const [tab, setTab] = useState('agencies');
  const [countryParams, setCountryParams] = useSearchParams();
  const countriesOpen = countryParams.get('manageCountries') === '1';
  function setCountriesOpen(open: boolean) {
    const next = new URLSearchParams(countryParams);
    if (open) next.set('manageCountries', '1');
    else next.delete('manageCountries');
    setCountryParams(next, { replace: !open });
  }
  const countries = useResource<any>('countries', {}, 1, 200);
  const canManage = can('CEO', 'STAFF');
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || '—';
  if (!canManage) return <EmptyState title="You do not have access to this page." />;
  if (id) return <AgencyDetail />;
  return <div><PageHeader title="Agencies" hint="Manage foreign agencies, agents (Nepal) and their company links." actions={tab === 'agencies' ? <Button variant="secondary" onClick={() => setCountriesOpen(true)}>Manage Countries</Button> : undefined} />
    <div role="tablist" aria-label="Agency types" className="mb-5 flex gap-2 border-b border-line pb-2">{[{ key: 'agencies', label: 'Foreign agencies' }, { key: 'referrals', label: 'Agents (Nepal)' }].map((item) => <Button key={item.key} role="tab" aria-selected={tab === item.key} variant={tab === item.key ? 'primary' : 'ghost'} onClick={() => setTab(item.key)}>{item.label}</Button>)}</div>
    {tab === 'agencies' ? <ListPage cfg={{ title: 'Foreign agencies', hint: 'Foreign agencies that supply job job orders.', resource: 'agencies', wideSearch: true, embedded: true, columns: [
      { header: 'Agency', cell: (row: any) => row.name },
      { header: 'Country', cell: (row: any) => countryName(row.countryId) },
      { header: 'Contact', cell: (row: any) => row.contactName || row.phone || row.email || '—' },
      { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowTo: (row: any) => `/agencies/${row.id}`, rowActions: [
      { label: 'Edit', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit foreign agency', path: `/resource/agencies/${row.id}`, method: 'PATCH' as const, fields: [
        { heading: 'Agency details', name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
        { name: 'name', label: 'Agency name', required: true }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }, { heading: 'Contact information', name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' },
      ] }), initial: (row: any) => ({ ...row, countryId: String(row.countryId) }) },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/agencies/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], primary: { label: 'Add foreign agency', perm: ['CEO', 'STAFF'], form: { title: 'Add foreign agency', path: '/resource/agencies', fields: [
      { heading: 'Agency details', name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (row: any) => row.name } },
      { name: 'name', label: 'Agency name', required: true }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }, { heading: 'Contact information', name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' },
    ] }, initial: { status: 'ACTIVE' } }, empty: { title: 'No foreign agencies yet.' } }} /> : <ListPage cfg={{ title: 'Agents (Nepal)', hint: 'Nepal-side sources who refer applicants.', resource: 'referral-partners', wideSearch: true, embedded: true, columns: [
      { header: 'Agent (Nepal)', cell: (row: any) => row.name },
      { header: 'Phone', cell: (row: any) => row.phone || '—' },
      { header: 'Address', cell: (row: any) => row.address || '—' },
      { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowActions: [
      { label: 'Edit', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit agent (Nepal)', path: `/resource/referral-partners/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }] }), initial: (row: any) => row },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/referral-partners/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], primary: { label: 'Add agent (Nepal)', perm: ['CEO', 'STAFF'], form: { title: 'Add agent (Nepal)', path: '/resource/referral-partners', fields: [{ name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }] }, initial: { status: 'ACTIVE' } }, empty: { title: 'No agents (Nepal) have been added yet.' } }} />}{countriesOpen && <CountryManagementDrawer onClose={() => setCountriesOpen(false)} onCreated={() => countries.reload()} />}
  </div>;
}

const companyEdit = {
  form: (row: any) => ({ title: 'Edit company', path: `/resource/companies/${row.id}`, method: 'PATCH' as const, fields: [
    { heading: 'Company details', name: 'countryId', label: 'Country', type: 'select' as const, required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
    { name: 'name', label: 'Company name', required: true }, { name: 'status', label: 'Status', type: 'select' as const, options: statusOptions }, { heading: 'Contact information', name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' },
  ] }),
  initial: (row: any) => ({ ...row, countryId: String(row.countryId) }),
};

type CompanyLink = {
  id: string;
  agencyId: string;
  agency: { id: string; name: string; country?: { name: string } | null };
  startedAt: string;
  endedAt: string | null;
  status: string;
  notes: string | null;
};

function CompanyDetail({ id, agencyId, countryName }: {
  id: string;
  agencyId?: string;
  countryName: (countryId: string) => string;
}): JSX.Element {
  const company = useOne('companies', id);
  const history = useJson<CompanyLink[]>(`/catalogue/links/history?companyId=${encodeURIComponent(id)}`);
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<'company' | 'add' | CompanyLink | null>(null);
  const row = company.data;
  if (company.error) return <ErrorState message={company.error} retry={company.reload} />;
  if (!row || company.loading) return <SkeletonRows rows={6} />;

  const country = countryName(row.countryId);
  const fields = [
    { label: 'Country', value: country },
    { label: 'Contact person', value: row.contactName },
    { label: 'Phone', value: row.phone },
    { label: 'Email', value: row.email && <a className="text-primary hover:underline" href={`mailto:${row.email}`}>{row.email}</a> },
    { label: 'Address', value: row.address },
    { label: 'Status', value: <StatusBadge value={row.status} /> },
  ];
  const links = history.data ?? [];
  const active = links.filter((link) => link.status?.toUpperCase() === 'ACTIVE' && !link.endedAt).length;
  const search = query.trim().toLowerCase();
  const filtered = links.filter((link) => [link.agency?.name, link.notes, link.status].join(' ').toLowerCase().includes(search));
  const parent = links.find((link) => String(link.agencyId ?? link.agency?.id) === agencyId)?.agency;
  const close = () => setDialog(null);
  const savedLink = () => { close(); history.reload(); };

  return <div className="space-y-5">
    <nav aria-label="Breadcrumb" className="body-6 flex flex-wrap gap-2 text-muted">
      <Link className="text-primary hover:underline" to={agencyId ? `/agencies/${agencyId}` : '/companies'}>
        {agencyId ? parent?.name || 'Back to Agency' : 'Companies'}
      </Link>
      <span aria-hidden="true">/</span><span aria-current="page">{row.name}</span>
    </nav>
    <PageHeader title={row.name} hint={`Company · ${country}`} actions={
      <Button variant="secondary" onClick={() => setDialog('company')}>Edit company</Button>
    } />
    <section aria-labelledby="company-info" className="rounded-2xl border border-line bg-bg">
      <h2 id="company-info" className="title-2 border-b border-line p-5">Company information</h2>
      <dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(({ label, value }) => <div key={label} className="min-w-0">
          <dt className="body-6 text-muted">{label}</dt>
          <dd className="body-6 mt-1 break-words">{value || '—'}</dd>
        </div>)}
      </dl>
    </section>
    <section aria-labelledby="agency-history" className="overflow-hidden rounded-2xl border border-line bg-bg">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 id="agency-history" className="title-2">Agency relationship history</h2>
          {history.data && <p className="body-6 mt-1 text-muted">{links.length} total {links.length === 1 ? 'link' : 'links'} · {active} currently active</p>}
        </div>
        <Button onClick={() => setDialog('add')}>Add link</Button>
      </div>
      {history.error ? <ErrorState message={history.error} retry={history.reload} /> : history.loading || !history.data ? <SkeletonRows rows={5} /> : <>
        <div className="px-5 pb-4">
          <input className="body-6 w-full rounded-lg border border-line bg-bg px-3 py-2 sm:max-w-sm" type="search"
            aria-label="Search agency links" placeholder="Search agency links" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[46rem]">
            <thead><tr>{['Agency', 'Started', 'Ended', 'Status', 'Notes', 'Actions'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {filtered.map((link) => <tr key={link.id} className="body-6 border-t border-line">
                <td className="p-3">
                  <Link className="font-bold text-primary hover:underline" to={`/agencies/${link.agencyId ?? link.agency?.id}`}>{link.agency?.name || 'Unnamed agency'}</Link>
                  <div className="text-muted">{link.agency?.country?.name || 'Overseas agency'}</div>
                </td>
                <td className="whitespace-nowrap p-3">{displayDate(link.startedAt, true)}</td>
                <td className="whitespace-nowrap p-3">{link.endedAt ? displayDate(link.endedAt, true) : '—'}</td>
                <td className="p-3"><StatusBadge value={link.status} /></td>
                <td className="max-w-xs break-words p-3">{link.notes || '—'}</td>
                <td className="p-3"><Button variant="ghost" aria-label={`Edit link for ${link.agency?.name || 'agency'}`} onClick={() => setDialog(link)}>Edit link</Button></td>
              </tr>)}
              {!filtered.length && <tr><td colSpan={6} className="body-6 p-6 text-center text-muted">
                {links.length ? 'No agency links match your search.' : 'No agency links have been recorded yet.'}
              </td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="body-6 border-t border-line px-5 py-3 text-muted">Showing {filtered.length} of {links.length} links</footer>
      </>}
    </section>
    {dialog === 'company' && <FormDialog open form={companyEdit.form(row)} initial={companyEdit.initial(row)}
      onClose={close} onSaved={() => { close(); company.reload(); }} />}
    {dialog === 'add' && <FormDialog open form={{ title: 'Add link', path: '/catalogue/links', fields: [
      { name: 'agencyId', label: 'Agency', type: 'select', required: true, optionsResource: { resource: 'agencies', label: (agency: any) => agency.name } },
      { name: 'companyId', label: 'Company', type: 'hidden' },
      ...linkFields,
    ] }} initial={{ agencyId: '', companyId: id, ...linkInitial({}) }} onClose={close} onSaved={savedLink} />}
    {dialog && typeof dialog === 'object' && <FormDialog open
      form={{ title: 'Edit link', path: `/catalogue/links/${dialog.id}`, method: 'PATCH', fields: linkFields }}
      initial={linkInitial(dialog)} onClose={close} onSaved={savedLink} />}
  </div>;
}

export function CompaniesPage(): JSX.Element {
  const { can } = useAuth();
  const { id, companyId, agencyId } = useParams();
  const countries = useResource<any>('countries', {}, 1, 200);
  const canManage = can('CEO', 'STAFF');
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || '—';
  if (!canManage) return <EmptyState title="You do not have access to this page." />;
  const detailId = companyId ?? id;
  if (detailId) return <CompanyDetail key={detailId} id={detailId} agencyId={agencyId} countryName={countryName} />;
  return <div><PageHeader title="Companies" hint="Manage companies and their foreign agency links." />
    <ListPage cfg={{ title: 'Companies', resource: 'companies', wideSearch: true, embedded: true, columns: [
      { header: 'Company', cell: (row: any) => row.name },
      { header: 'Country', cell: (row: any) => countryName(row.countryId) },
      { header: 'Contact', cell: (row: any) => row.contactName || row.email || row.phone || '—' },
      { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowTo: (row: any) => `/companies/${row.id}`, rowActions: [
      { label: 'Edit', perm: ['CEO', 'STAFF'], ...companyEdit },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/companies/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], primary: { label: 'Add company', perm: ['CEO', 'STAFF'], form: { title: 'Add company', path: '/resource/companies', fields: [
      { heading: 'Company details', name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (row: any) => row.name } },
      { name: 'name', label: 'Company name', required: true }, { name: 'status', label: 'Status', type: 'select', options: statusOptions }, { heading: 'Contact information', name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' },
    ] }, initial: { status: 'ACTIVE' } }, empty: { title: 'No companies have been added yet.' } }} />
  </div>;
}
