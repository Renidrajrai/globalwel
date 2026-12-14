import { FormBackdrop } from '../../components/FormBackdrop';
import { useState, type FormEvent, type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, FormDialog, SkeletonRows, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { useResource } from '../../lib/useApi';

const flag = (iso2?: string) => iso2 && /^[A-Z]{2}$/i.test(iso2) ? String.fromCodePoint(...[...iso2.toUpperCase()].map((letter) => 127397 + letter.charCodeAt(0))) : '◉';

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
