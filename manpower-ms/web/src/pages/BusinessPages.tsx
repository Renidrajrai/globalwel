import { statusLabel } from '../lib/labels';
import { FormBackdrop } from '../components/FormBackdrop';
import { useState, type FormEvent, type JSX } from 'react';
import { useSearchParams, Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { DetailPage, ListPage } from '../components/engines';
import { EmptyState, ErrorState, FormDialog, PageHeader, SkeletonRows, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { dateInputValue, displayDate } from '../lib/dates';
import { useJson, useResource } from '../lib/useApi';

const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }];
const flag = (iso2?: string) => iso2 && /^[A-Z]{2}$/i.test(iso2) ? String.fromCodePoint(...[...iso2.toUpperCase()].map((letter) => 127397 + letter.charCodeAt(0))) : '◉';

const linkFields = [
  { name: 'startedAt', label: 'Started on', type: 'date' as const, required: true },
  { name: 'endedAt', label: 'Ended on', type: 'date' as const },
  { name: 'status', label: 'Status', type: 'select' as const, options: statusOptions },
  { name: 'notes', label: 'Notes', type: 'textarea' as const },
];
const linkInitial = (row: any) => ({ startedAt: dateInputValue(row.startedAt, true), endedAt: dateInputValue(row.endedAt, true), status: row.status ?? 'ACTIVE', notes: row.notes ?? '' });

export function CountryManagementDrawer({ onClose, onCreated }: { onClose: () => void; onCreated?: (country: any) => void }): JSX.Element {
  const { can } = useAuth();
  const canManage = can('CEO', 'STAFF');
  const { data, loading, error, reload, mutate, setData } = useResource<any>('countries', {}, 1, 300);
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [editingCountry, setEditingCountry] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [name, setName] = useState('');
  const [iso2, setIso2] = useState('');
  const [iso3, setIso3] = useState('');
  const [active, setActive] = useState(true);

  if (!canManage) return <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"><section role="dialog" aria-modal="true" className="rounded-xl border border-line bg-bg p-6"><EmptyState title="You do not have access to country management." /><Button onClick={onClose}>Close</Button></section></div>;

  const visible = data.filter((row) => (!query.trim() || `${row.name} ${row.iso2} ${row.iso3}`.toLowerCase().includes(query.trim().toLowerCase())) && (!status || String(row.active) === status));

  async function addCountry(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const result = await api<{ data: any }>('/resource/countries', { method: 'POST', body: { name: name.trim(), iso2: iso2.trim().toUpperCase(), iso3: iso3.trim().toUpperCase(), active } });
      setData((rows) => [...rows, result.data]);
      setName('');
      setIso2('');
      setIso3('');
      setActive(true);
      setAddOpen(false);
      setNotice(`${result.data.name} was added to the shared country catalogue.`);
      onCreated?.(result.data);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add this country.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row: any) {
    try {
      const result = await api<{ data: any }>(`/resource/countries/${row.id}`, { method: 'PATCH', body: { active: !row.active } });
      mutate(row.id, result.data);
      onCreated?.(result.data);
      setActionError('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update the country status.');
    }
  }

  return <FormBackdrop className="fixed inset-0 z-[60] flex justify-end bg-black/40" onClose={onClose}>
    <section role="dialog" aria-modal="true" aria-label="Manage Countries" className="rise flex h-full w-full max-w-2xl flex-col border-l border-line bg-bg shadow-xl">
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7"><div><h2 className="heading-6">Manage Countries</h2><p className="body-6 mt-1 text-muted">Set the countries staff can choose.</p></div><Button variant="ghost" onClick={onClose} aria-label="Close country manager">×</Button></header>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-4 sm:px-7"><input type="search" aria-label="Search countries" placeholder="Search countries…" value={query} onChange={(e) => setQuery(e.target.value)} className="body-3 min-w-48 flex-1 rounded-lg border border-line bg-surface px-3 py-2 focus-visible:outline-2 focus-visible:outline-primary" /><select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="body-6 rounded-lg border border-line bg-surface px-3 py-2"><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select>{canManage && <Button size="sm" onClick={() => { setFormError(''); setAddOpen(true); }}>+ Add Country</Button>}</div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-7">
        {notice && <p role="status" className="body-6 mb-3 rounded-lg border border-primary/30 bg-soft-matcha p-3 text-fg">{notice}</p>}
        {actionError && <p role="alert" className="body-6 mb-3 rounded-lg border border-danger/30 bg-danger/5 p-3 text-danger">{actionError}</p>}
        {loading ? <SkeletonRows rows={7} /> : error ? <ErrorState message={error} retry={reload} /> : visible.length === 0 ? <EmptyState title="No countries match this search." hint="Try another search or clear the status filter." /> : <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">{visible.map((row) => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4"><div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="text-xl">{flag(row.iso2)}</span><div><p className="title-4">{row.name}</p><p className="caption-5 mt-1 text-muted">{row.iso2} · {row.iso3} · {row.active ? 'Active' : 'Inactive'}</p></div></div><div className="flex flex-wrap items-center gap-2"><StatusBadge value={row.active ? 'ACTIVE' : 'INACTIVE'} /><Button size="sm" variant="secondary" onClick={() => setEditingCountry(row)}>Edit</Button><Button size="sm" variant="secondary" onClick={() => void toggleActive(row)}>{row.active ? 'Deactivate' : 'Activate'}</Button></div>{editingCountry?.id === row.id && <FormDialog open form={{ title: 'Edit country', path: `/resource/countries/${row.id}`, method: 'PATCH', fields: [
          { name: 'name', label: 'Country name', required: true },
          { name: 'iso2', label: 'ISO alpha-2', required: true },
          { name: 'iso3', label: 'ISO alpha-3', required: true },
          { name: 'active', label: 'Active', type: 'boolean' },
        ] }} initial={{ name: row.name, iso2: row.iso2, iso3: row.iso3, active: row.active }} onClose={() => setEditingCountry(null)} onSaved={() => { setEditingCountry(null); reload(); onCreated?.(row); }} />}</article>)}</div>}
      </div>
    </section>
    {addOpen && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-4"><form role="dialog" aria-modal="true" aria-label="Add Country" onSubmit={(e) => void addCountry(e)} className="w-full max-w-md rounded-2xl border border-line bg-bg p-6 shadow-xl"><div className="flex items-center justify-between"><h3 className="heading-6">Add Country</h3><Button type="button" variant="ghost" aria-label="Close add country form" onClick={() => setAddOpen(false)}>×</Button></div><p className="body-6 mt-1 text-muted">Use the official ISO alpha-2 and alpha-3 country codes.</p><label className="title-4 mt-5 flex flex-col gap-1">Country name<input autoFocus required minLength={2} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className="body-3 rounded-lg border border-line bg-surface px-3 py-2" placeholder="Country name" /></label><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="title-4 flex flex-col gap-1">ISO alpha-2<input required minLength={2} maxLength={2} value={iso2} onChange={(e) => setIso2(e.target.value.toUpperCase())} className="body-3 rounded-lg border border-line bg-surface px-3 py-2" placeholder="NP" /></label><label className="title-4 flex flex-col gap-1">ISO alpha-3<input required minLength={3} maxLength={3} value={iso3} onChange={(e) => setIso3(e.target.value.toUpperCase())} className="body-3 rounded-lg border border-line bg-surface px-3 py-2" placeholder="NPL" /></label></div><label className="title-4 mt-4 flex items-center gap-2"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded border-line" />Active</label>{formError && <p role="alert" className="body-6 mt-3 text-danger">{formError}</p>}<div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || !canManage}>{saving ? 'Adding…' : 'Add Country'}</Button></div></form></div>}
  </FormBackdrop>;
}

function LinkHistory({ agencyId, companyId }: { agencyId?: string; companyId?: string }): JSX.Element {
  const query = new URLSearchParams({ ...(agencyId ? { agencyId } : {}), ...(companyId ? { companyId } : {}) }).toString();
  const { data, loading, error, reload } = useJson<any[]>(`/catalogue/links/history?${query}`);
  if (loading) return <SkeletonRows rows={5} />;
  if (error) return <ErrorState message={error} retry={reload} />;
  if (!data?.length) return <EmptyState title="No link history found." hint="Past and current agency-company links will appear here with their dates." />;
  return <div className="w-full overflow-x-auto rounded-2xl border border-line"><table className="data-table min-w-[40rem]"><thead><tr>{['Agency', 'Company', 'Started', 'Ended', 'Status', 'Notes'].map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{data.map((row) => <tr key={row.id} className="border-t border-line"><td className="body-6 p-3">{row.agency?.name || '—'}</td><td className="body-6 p-3">{row.company?.name || '—'}</td><td className="body-6 p-3">{displayDate(row.startedAt, true)}</td><td className="body-6 p-3">{row.endedAt ? displayDate(row.endedAt, true) : '—'}</td><td className="body-6 p-3"><StatusBadge value={row.status} /></td><td className="body-6 p-3">{row.notes || '—'}</td></tr>)}</tbody></table></div>;
}

function AgencyCompanies({ agencyId }: { agencyId: string }): JSX.Element {
  const links = useResource<any>('links', { agencyId }, 1, 200);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const rows = links.data.filter((row) => row.status === 'ACTIVE' && !row.endedAt);
  return <section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="title-2">Companies</h2><p className="body-6 mt-1 text-muted">Companies connected to this agency and the dates of each relationship.</p></div><Button onClick={() => setDialog(true)}>+ Add company</Button></div>
    {links.loading ? <SkeletonRows rows={4}/> : links.error ? <ErrorState message={links.error} retry={links.reload}/> : !rows.length ? <div><EmptyState title="No companies are currently linked to this agency." hint="Link a company already in your system or create a reusable company record."/><Button onClick={() => setDialog(true)}>Add company</Button></div> : <div className="w-full overflow-x-auto rounded-xl border border-line"><table className="data-table min-w-[48rem]"><thead><tr>{['Company','Started','Ended','Status','Notes','Actions'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-line"><td className="body-6 p-3"><Link className="text-primary underline-offset-2 hover:underline" to={`/agencies/${agencyId}/companies/${row.companyId}`}>{row.company?.name || '—'}</Link></td><td className="body-6 p-3">{displayDate(row.startedAt,true)}</td><td className="body-6 p-3">{row.endedAt ? displayDate(row.endedAt,true) : '—'}</td><td className="body-6 p-3"><StatusBadge value={row.status}/></td><td className="body-6 p-3">{row.notes || '—'}</td><td className="p-3"><Button size="sm" variant="secondary" onClick={() => setEditing(row)}>Edit relationship</Button></td></tr>)}</tbody></table></div>}
    {dialog && <AgencyCompanyDialog agencyId={agencyId} onClose={() => setDialog(false)} onSaved={() => { setDialog(false); links.reload(); }}/>}
    {editing && <FormDialog open form={{title:'Edit relationship',path:`/catalogue/links/${editing.id}`,method:'PATCH',fields:linkFields}} initial={linkInitial(editing)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); links.reload(); }}/>}
  </section>;
}

function AgencyCompanyDialog({ agencyId, onClose, onSaved }: { agencyId: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const countries = useResource<any>('countries', { active: 'true' }, 1, 200);
  const companies = useResource<any>('companies', {}, 1, 200);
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
  const existing = companies.data.filter((row) => row.name.toLowerCase().includes(companySearch.trim().toLowerCase()));
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'existing') await api(`/catalogue/links`, { method:'POST', body:{agencyId:Number(agencyId),companyId:Number(companyId),startedAt,endedAt:endedAt||null,status,notes} });
      else await api(`/catalogue/agencies/${agencyId}/companies`, { method:'POST', body:{company:{...company,countryId:Number(company.countryId)},startedAt,endedAt:endedAt||null,status,notes} });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save this company relationship.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/40 p-4"><form role="dialog" aria-modal="true" aria-labelledby="add-company-heading" onSubmit={(e)=>void save(e)} className="my-auto max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-bg p-5 shadow-xl sm:p-6">
    <div className="flex items-start justify-between gap-3"><div><h2 id="add-company-heading" className="heading-6">Add a company to this agency</h2><p className="body-6 mt-1 text-muted">Choose an existing reusable company record or create a new one.</p></div><Button type="button" variant="ghost" aria-label="Close" onClick={onClose}>×</Button></div>
    <div className="mt-4 flex gap-2"><Button type="button" variant={mode==='existing'?'primary':'secondary'} onClick={()=>setMode('existing')}>Link existing company</Button><Button type="button" variant={mode==='new'?'primary':'secondary'} onClick={()=>setMode('new')}>Create new company</Button></div>
    {mode==='existing' ? <div className="mt-4 space-y-3"><label className="title-4 block">Search companies<input className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2" type="search" value={companySearch} onChange={(e)=>setCompanySearch(e.target.value)} placeholder="Company name" /></label><label className="title-4 block">Company<select required value={companyId} onChange={(e)=>setCompanyId(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="">Choose a company</option>{existing.map((item)=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>{!companies.loading && existing.length===0 && <p className="body-6 text-muted">No companies match your search. You can create one from the other option.</p>}</div> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="title-4 sm:col-span-2">Company name<input required minLength={2} value={company.name} onChange={(e)=>setCompany({...company,name:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label>
      <label className="title-4">Company country<select required value={company.countryId} onChange={(e)=>setCompany({...company,countryId:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="">Choose country</option>{countries.data.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="title-4">Status<select value={company.status} onChange={(e)=>setCompany({...company,status:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="ACTIVE">{statusLabel("ACTIVE")}</option><option value="INACTIVE">Inactive</option></select></label>
      {(['contactName','phone','email','address'] as const).map((key)=><label key={key} className="title-4">{{contactName:'Contact person',phone:'Phone',email:'Email',address:'Address'}[key]}<input type={key==='email'?'email':'text'} value={company[key]} onChange={(e)=>setCompany({...company,[key]:e.target.value})} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label>)}
    </div>}
    <h3 className="title-3 mt-5">Relationship details</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="title-4">Started on<input required type="date" value={startedAt} onChange={(e)=>setStartedAt(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label><label className="title-4">Ended on<input type="date" value={endedAt} onChange={(e)=>setEndedAt(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label><label className="title-4">Relationship status<select value={status} onChange={(e)=>setStatus(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"><option value="ACTIVE">{statusLabel("ACTIVE")}</option><option value="INACTIVE">Inactive</option></select></label><label className="title-4 sm:col-span-2">Notes<textarea value={notes} maxLength={1000} onChange={(e)=>setNotes(e.target.value)} className="body-3 mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2"/></label></div>
    {error && <p role="alert" className="body-6 mt-3 text-danger">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || (mode==='existing'&&!companyId)}>{busy?'Saving…':mode==='existing'?'Link company':'Create and link company'}</Button></div>
  </form></div>;
}

function LinkList({ agencyId, companyId }: { agencyId?: string; companyId?: string }): JSX.Element {
  const fixed: Record<string, string> = agencyId ? { agencyId } : { companyId: companyId ?? '' };
  const linkForm = {
    title: 'Add agency works with company',
    path: '/catalogue/links',
    fields: [
      ...(agencyId ? [{ name: 'agencyId', label: 'Agency', type: 'hidden' as const }] : [{ name: 'agencyId', label: 'Agency', type: 'select' as const, required: true, optionsResource: { resource: 'agencies', label: (row: any) => row.name } }]),
      ...(companyId ? [{ name: 'companyId', label: 'Company', type: 'hidden' as const }] : [{ name: 'companyId', label: 'Company', type: 'select' as const, required: true, optionsResource: { resource: 'companies', label: (row: any) => row.name } }]),
      ...linkFields,
    ],
  };
  return <ListPage cfg={{
    title: 'Agency-company links',
    hint: 'Started and ended dates, status and notes for this relationship.',
    resource: 'links',
    fixed,
    wideSearch: true,
    embedded: true,
    columns: [
      { header: agencyId ? 'Company' : 'Agency', cell: (row: any) => {
        if (agencyId) return row.company?.name || '—';
        const name = row.agency?.name;
        if (!row.agencyId || !name) return '—';
        return <Link className="text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" to={`/agencies/${row.agencyId}`}>{name}</Link>;
      } },
      { header: 'Started', cell: (row: any) => displayDate(row.startedAt, true) },
      { header: 'Ended', cell: (row: any) => row.endedAt ? displayDate(row.endedAt, true) : '—' },
      { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
      { header: 'Notes', cell: (row: any) => row.notes || '—' },
    ],
    rowActions: [{ label: 'Edit link', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit agency works with company', path: `/catalogue/links/${row.id}`, method: 'PATCH' as const, fields: linkFields }), initial: linkInitial }],
    primary: { label: 'Add link', perm: ['CEO', 'STAFF'], form: linkForm, initial: { agencyId: agencyId ?? '', companyId: companyId ?? '', ...linkInitial({ status: 'ACTIVE' }) } },
    empty: { title: 'No agency-company links yet.', hint: 'Add a link with the date the relationship started.' },
  }} />;
}

function AgencyDetail(): JSX.Element {
  const { id = '' } = useParams();
  const countries = useResource<any>('countries', {}, 1, 200);
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || 'Country not set';
  return <DetailPage cfg={{ resource: 'agencies', backLink: { to: '/agencies', label: 'Back to Agencies' }, title: (row) => row.name, hint: (row) => `Foreign agency · ${countryName(row.countryId)}`, primary: { label: 'Edit agency', perm: ['CEO','STAFF'], form: { title: 'Edit foreign agency', path: `/resource/agencies/${id}`, method: 'PATCH', fields: [
    { name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
    { name: 'name', label: 'Agency name', required: true }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions },
  ] } }, fields: [
    { label: 'Country', value: (row) => countryName(row.countryId) },
    { label: 'Contact person', value: (row) => row.contactName || 'None' },
    { label: 'Phone', value: (row) => row.phone || 'None' },
    { label: 'Email', value: (row) => row.email || 'None' },
    { label: 'Address', value: (row) => row.address || 'None' },
    { label: 'Status', value: (row) => <StatusBadge value={row.status} /> },
  ], tabs: [
    { key: 'links', label: 'Companies', render: () => <AgencyCompanies agencyId={id} /> },
    { key: 'history', label: 'Relationship History', render: () => <LinkHistory agencyId={id} /> },
  ] }} />;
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
        { name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
        { name: 'name', label: 'Agency name', required: true }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions },
      ] }), initial: (row: any) => ({ ...row, countryId: String(row.countryId) }) },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/agencies/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], primary: { label: 'Add foreign agency', perm: ['CEO', 'STAFF'], form: { title: 'Add foreign agency', path: '/resource/agencies', fields: [
      { name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (row: any) => row.name } },
      { name: 'name', label: 'Agency name', required: true }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions },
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

function CompanyDetail(): JSX.Element {
  const { id: routeId, companyId, agencyId } = useParams();
  const id = companyId ?? routeId ?? '';
  const countries = useResource<any>('countries', {}, 1, 200);
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || '—';
  return <DetailPage cfg={{ resource: 'companies', ...(agencyId ? { backLink: { to: `/agencies/${agencyId}`, label: 'Back to Agency' } } : {}), title: (row) => row.name, hint: (row) => `Company · ${countryName(row.countryId)}`, fields: [
    { label: 'Country', value: (row) => countryName(row.countryId) },
    { label: 'Contact person', value: (row) => row.contactName || 'None' },
    { label: 'Phone', value: (row) => row.phone || 'None' },
    { label: 'Email', value: (row) => row.email || 'None' },
    { label: 'Address', value: (row) => row.address || 'None' },
    { label: 'Status', value: (row) => <StatusBadge value={row.status} /> },
  ], tabs: [
    { key: 'links', label: 'Agency links', render: () => <section>
      <h2 className="title-2">Agency links</h2>
      <p className="body-6 mt-1 text-muted">Foreign agencies working with this company and the dates of each relationship.</p>
      <div className="mt-4"><LinkList companyId={id} /></div>
    </section> },
    { key: 'history', label: 'Dated link history', render: () => <LinkHistory companyId={id} /> },
  ] }} />;
}

export function CompaniesPage(): JSX.Element {
  const { can } = useAuth();
  const { id, companyId } = useParams();
  const countries = useResource<any>('countries', {}, 1, 200);
  const canManage = can('CEO', 'STAFF');
  const countryName = (countryId: any) => countries.data.find((row) => String(row.id) === String(countryId))?.name || '—';
  if (!canManage) return <EmptyState title="You do not have access to this page." />;
  if (id || companyId) return <CompanyDetail />;
  return <div><PageHeader title="Companies" hint="Manage companies and their foreign agency links." />
    <ListPage cfg={{ title: 'Companies', resource: 'companies', wideSearch: true, embedded: true, columns: [
      { header: 'Company', cell: (row: any) => row.name },
      { header: 'Country', cell: (row: any) => countryName(row.countryId) },
      { header: 'Contact', cell: (row: any) => row.contactName || row.email || row.phone || '—' },
      { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
    ], rowTo: (row: any) => `/companies/${row.id}`, rowActions: [
      { label: 'Edit', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: 'Edit company', path: `/resource/companies/${row.id}`, method: 'PATCH' as const, fields: [
        { name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (country: any) => country.name } },
        { name: 'name', label: 'Company name', required: true }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions },
      ] }), initial: (row: any) => ({ ...row, countryId: String(row.countryId) }) },
      { label: (row: any) => row.status === 'ACTIVE' ? 'Deactivate' : 'Activate', perm: ['CEO', 'STAFF'], method: 'PATCH', path: (row: any) => `/resource/companies/${row.id}`, body: (row: any) => ({ status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }) },
    ], primary: { label: 'Add company', perm: ['CEO', 'STAFF'], form: { title: 'Add company', path: '/resource/companies', fields: [
      { name: 'countryId', label: 'Country', type: 'select', required: true, optionsResource: { resource: 'countries', label: (row: any) => row.name } },
      { name: 'name', label: 'Company name', required: true }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'status', label: 'Status', type: 'select', options: statusOptions },
    ] }, initial: { status: 'ACTIVE' } }, empty: { title: 'No companies have been added yet.' } }} />
  </div>;
}
