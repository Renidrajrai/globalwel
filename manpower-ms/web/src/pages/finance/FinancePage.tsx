import { useState, type FormEvent, type JSX, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { ListPage } from '../../components/engines';
import { Field } from '../../components/Field';
import { EmptyState, ErrorState, Money, SkeletonRows, StatusBadge } from '../../components/ui';
import { DateInput } from '../../components/DateInput';
import { downloadFile, downloadPath } from '../../lib/api';
import { displayDate } from '../../lib/dates';
import { AccessDenied, controlClass, DataTable, Dialog } from '../shared/pageLayout';
import { candidateName, errorText } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';
import { ExpenseDialog, ExpensePaidDialog } from './ExpenseDialogs';
import { PaymentDialog } from './RecordPaymentDialog';

// Same list as CurrencySelect.
const currencyOptions = ['NPR', 'USD', 'EUR', 'MYR', 'AED', 'QAR', 'SAR'].map((value) => ({ value, label: value }));
const currencyField = { name: 'currency', label: 'Currency', type: 'select' as const, required: true, options: currencyOptions };

const TABS = [
  { key: 'applicants', label: 'Applicants' },
  { key: 'history', label: 'Money history' },
  { key: 'settings', label: 'Settings', ceo: true },
];
const KINDS: Record<string, string> = { PAYMENT: 'Received from applicant', EXPENSE: 'Expense', AGENT: 'Paid to agent', REFUND: 'Refunded to applicant' };

const navButton = (current: boolean) => `body-6 shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 font-semibold transition-colors ${current ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-fg'}`;

function Totals({ values }: { values?: Record<string, string> }): JSX.Element {
  const rows = Object.entries(values ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return <>{rows.length ? rows.map(([currency, amount]) => <div key={currency}><Money amount={amount} currency={currency} /></div>) : <span className="text-muted">None</span>}</>;
}

/** Search box, one filter and pages around a /finance list. */
function FinanceList({ path, filter, empty, version, children }: { path: string; filter: { key: string; label: string; options: Record<string, string> } | null; empty: string; version: number; children: (rows: any[]) => ReactNode }): JSX.Element {
  const [q, setQ] = useState('');
  const [choice, setChoice] = useState('');
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ q: q.trim(), page: String(page), v: String(version), ...(filter ? { [filter.key]: choice } : {}) });
  const { data, loading, error, reload } = useApiData<{ rows: any[]; total: number; pageSize: number }>(`${path}?${query}`);
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 20)));
  return <>
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-80"><Field id="finance-q" label="Search" type="search" placeholder="Applicant name, phone or application code" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      {filter && <label className="title-4 flex w-full flex-col gap-2 sm:w-56">{filter.label}
        <select value={choice} onChange={(e) => { setChoice(e.target.value); setPage(1); }} className={controlClass}>
          {Object.entries(filter.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
    </div>
    {loading && !data ? <SkeletonRows rows={6} /> : error ? <ErrorState message={error} retry={reload} /> : !data?.rows.length ? <EmptyState title={empty} /> : <div className="@container">{children(data.rows)}</div>}
    {(pageCount > 1 || page > 1) && <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <span className="caption-5 text-muted">Page {page} of {pageCount} · {data?.total} total</span>
      <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</Button>
    </nav>}
  </>;
}

const applicationFinance = (id: number) => `/applications/${id}?tab=finance`;

function Applicants({ isCeo, version, onSaved }: { isCeo: boolean; version: number; onSaved: () => void }): JSX.Element {
  const [open, setOpen] = useState<{ kind: 'payment' | 'expense'; row: any } | null>(null);
  const close = () => setOpen(null);
  const saved = () => { close(); onSaved(); };
  return <>
    <FinanceList path="/finance/accounts" version={version} empty="No applicants found." filter={{ key: 'show', label: 'Show', options: { '': 'All applicants', due: 'Balance due only' } }}>
      {(rows) => <DataTable minWidth="data-table-fit" headers={['Applicant', 'Paid', 'Balance due', ...(isCeo ? ['Expenses'] : []), 'Action']}>
        {rows.map((row) => <tr key={row.id} className="border-t border-line">
          <td className="body-6">
            <Link className="font-semibold text-primary hover:underline" to={applicationFinance(row.id)}>{candidateName(row.candidate)}</Link>
            <div className="text-muted">{[row.applicationCode, row.jobTitle].filter(Boolean).join(' · ')}</div>
            {row.chargesToApprove > 0 && <div>Expense waiting for approval</div>}
            {row.refundToApprove && <div>Refund waiting for approval</div>}
          </td>
          <td data-label="Paid" className="body-6"><div>
            <div className="whitespace-nowrap"><Money amount={row.received} currency={row.currency} /></div>
            <div className="text-muted">{row.priced || Number(row.payable) > 0 ? <span className="whitespace-nowrap">of <Money amount={row.payable} currency={row.currency} /></span> : 'Final job not chosen'}</div>
          </div></td>
          <td data-label="Balance due" className="body-6 whitespace-nowrap font-semibold">{row.priced || Number(row.payable) > 0 ? <Money amount={row.balance} currency={row.currency} /> : '—'}</td>
          {isCeo && <td data-label="Expenses" className="body-6 whitespace-nowrap"><div><Totals values={row.expenses} /></div></td>}
          <td><div className="flex flex-wrap gap-2 whitespace-nowrap">
            {row.canPay && <Button size="sm" onClick={() => setOpen({ kind: 'payment', row })}>Record payment</Button>}
            {isCeo && <Button size="sm" variant="secondary" onClick={() => setOpen({ kind: 'expense', row })}>Add expense</Button>}
          </div></td>
        </tr>)}
      </DataTable>}
    </FinanceList>
    {open?.kind === 'payment' && <PaymentDialog applicationId={open.row.id} applicant={candidateName(open.row.candidate)} onClose={close} onSaved={saved} />}
    {open?.kind === 'expense' && <ExpenseDialog isCeo={isCeo} applicationId={open.row.id} applicant={candidateName(open.row.candidate)} currency={open.row.currency} onClose={close} onSaved={saved} />}
  </>;
}

function MoneyHistory({ isCeo, version, onSaved }: { isCeo: boolean; version: number; onSaved: () => void }): JSX.Element {
  const [expenseId, setExpenseId] = useState<number | null>(null);
  const [error, setError] = useState('');
  return <>
    {error && <p role="alert" className="body-6 mb-2 text-danger">{error}</p>}
    <FinanceList path="/finance/transactions" version={version} empty="No money recorded yet." filter={isCeo ? { key: 'kind', label: 'Show', options: { '': 'Everything', ...KINDS } } : null}>
      {(rows) => <DataTable minWidth="data-table-fit" headers={['Date', 'Applicant', 'What for', 'Amount', 'Recorded by']}>
        {rows.map((row) => <tr key={row.kind + row.id} className="border-t border-line">
          <td data-label="Date" className="body-6 whitespace-nowrap">{displayDate(row.at, row.kind === 'EXPENSE')}</td>
          <td data-label="Applicant" className="body-6"><div><Link className="font-semibold text-primary hover:underline" to={applicationFinance(row.application.id)}>{candidateName(row.application.candidate)}</Link><div className="text-muted">{row.application.applicationCode}</div></div></td>
          <td data-label="What for" className="body-6"><div><strong className="font-semibold">{KINDS[row.kind]}</strong>{row.details.map((item: any, index: number) => <div key={index} className="text-muted">{item.label}{item.amount != null && row.details.length > 1 && <>: <Money amount={item.amount} currency={row.currency} /></>}</div>)}</div></td>
          <td data-label="Amount" className="body-6"><div>
            <strong className="whitespace-nowrap font-semibold">{row.status === 'UNPAID' ? '' : row.kind === 'PAYMENT' ? '+ ' : '− '}<Money amount={row.amount} currency={row.currency} /></strong>
            {row.status === 'UNPAID' ? <div className="text-muted">Not paid yet <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setExpenseId(row.id)}>Mark paid</button></div> : (row.method || row.reference) && <div className="text-muted">{[row.method, row.reference].filter(Boolean).join(' · ')}</div>}
          </div></td>
          <td data-label="Recorded by" className="body-6"><div>{row.by || '—'}{row.receiptFileId && <div><button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setError(''); downloadFile(row.receiptFileId, 'receipt').catch((err) => setError(errorText(err))); }}>Receipt</button></div>}</div></td>
        </tr>)}
      </DataTable>}
    </FinanceList>
    {expenseId !== null && <ExpensePaidDialog expenseId={expenseId} onClose={() => setExpenseId(null)} onSaved={onSaved} />}
  </>;
}

function SettingsSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }): JSX.Element {
  return <details className="rounded-2xl border border-line bg-surface">
    <summary className="title-4 cursor-pointer px-5 py-4">{title}<span className="body-6 ml-2 font-normal text-muted">{hint}</span></summary>
    <div className="border-t border-line px-5 pb-5">{children}</div>
  </details>;
}

function FinanceSettings(): JSX.Element {
  return <div className="space-y-4">
    <SettingsSection title="Payment plans" hint="Applied automatically with an applicant's first payment.">
      <ListPage<any>
        cfg={{
          title: 'Payment plan templates',
          resource: 'payment-plan-templates',
          embedded: true,
          columns: [
            { header: 'Name', cell: (row: any) => row.name },
            { header: 'Currency', cell: (row: any) => row.currency },
            { header: 'Min', cell: (row: any) => <Money amount={row.minTotalAmount} currency={row.currency} /> },
            { header: 'Max', cell: (row: any) => <Money amount={row.maxTotalAmount} currency={row.currency} /> },
            { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
          ],
          primary: {
            label: 'New template',
            form: {
              title: 'New payment plan template',
              path: '/resource/payment-plan-templates',
              fields: [
                { name: 'name', label: 'Name', required: true },
                currencyField,
                { name: 'minTotalAmount', label: 'Minimum total', type: 'number' },
                { name: 'maxTotalAmount', label: 'Maximum total', type: 'number' },
              ],
            },
          },
          rowActions: [
            { label: 'Activate', kind: 'post', path: (row: any) => `/finance/payment-plan-templates/${row.id}/activate`, when: (row: any) => row.status !== 'ACTIVE', confirmTitle: 'Activate this template?' },
            { label: 'Return to draft', method: 'PATCH', path: (row: any) => `/resource/payment-plan-templates/${row.id}`, body: () => ({ status: 'DRAFT' }), when: (row: any) => row.status === 'ACTIVE', confirmTitle: 'Return this template to draft? New application plans cannot use it until it is activated again.' },
            { label: 'Archive', method: 'PATCH', path: (row: any) => `/resource/payment-plan-templates/${row.id}`, body: () => ({ status: 'ARCHIVED' }), when: (row: any) => row.status !== 'ARCHIVED', confirmTitle: 'Archive this template? Existing application plans keep their payment parts.' },
            { label: 'Edit', form: (row: any) => ({ title: `Edit template · ${row.name}`, path: `/resource/payment-plan-templates/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'name', label: 'Name', required: true }, { name: 'minTotalAmount', label: 'Minimum total', type: 'number' as const }, { name: 'maxTotalAmount', label: 'Maximum total', type: 'number' as const }] }), initial: (row: any) => ({ name: row.name, minTotalAmount: row.minTotalAmount ?? '', maxTotalAmount: row.maxTotalAmount ?? '' }), when: (row: any) => row.status !== 'ACTIVE' },
          ],
          empty: { title: 'No payment plan templates yet.' },
        }}
      />
    </SettingsSection>
    <SettingsSection title="Plan stages" hint="How each plan splits the price. Stages must total 100%.">
      <ListPage<any>
        cfg={{
          title: 'Payment plan stages',
          resource: 'payment-plan-stages',
          embedded: true,
          columns: [
            { header: 'Template', cell: (row: any) => row.template?.name || '-' },
            { header: 'Sequence', cell: (row: any) => row.sequenceNumber },
            { header: 'Milestone', cell: (row: any) => row.milestoneName },
            { header: 'Trigger', cell: (row: any) => row.triggerEvent || '—' },
            { header: 'Percentage', cell: (row: any) => `${row.percentage}%` },
          ],
          primary: {
            label: 'Add stage',
            form: {
              title: 'Add payment plan stage',
              path: '/resource/payment-plan-stages',
              fields: [
                { name: 'paymentPlanTemplateId', label: 'Template', type: 'select', required: true, optionsResource: { resource: 'payment-plan-templates', label: (row: any) => row.name } },
                { name: 'sequenceNumber', label: 'Sequence', type: 'number', required: true },
                { name: 'milestoneName', label: 'Milestone', required: true },
                { name: 'triggerEvent', label: 'Trigger event' },
                { name: 'percentage', label: 'Percentage', type: 'number', required: true },
              ],
            },
          },
          rowActions: [{ label: 'Edit', form: (row: any) => ({ title: `Edit stage · ${row.milestoneName}`, path: `/resource/payment-plan-stages/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'sequenceNumber', label: 'Sequence', type: 'number' as const, required: true }, { name: 'milestoneName', label: 'Milestone', required: true }, { name: 'triggerEvent', label: 'Trigger event' }, { name: 'percentage', label: 'Percentage', type: 'number' as const, required: true }] }), initial: (row: any) => ({ sequenceNumber: row.sequenceNumber, milestoneName: row.milestoneName, triggerEvent: row.triggerEvent ?? '', percentage: row.percentage }) }],
          empty: { title: 'No plan stages yet.' },
        }}
      />
    </SettingsSection>
    <SettingsSection title="Expense categories" hint="Labels to choose from when adding an expense.">
      <ListPage<any>
        cfg={{
          title: 'Expense categories',
          resource: 'expense-categories',
          embedded: true,
          columns: [
            { header: 'Name', cell: (row: any) => row.name },
            { header: 'Scope', cell: (row: any) => <StatusBadge value={row.scope} /> },
            { header: 'Parent', cell: (row: any) => row.parentCategoryId ? `#${row.parentCategoryId}` : '—' },
            { header: 'Active', cell: (row: any) => row.active ? 'Yes' : 'No' },
          ],
          primary: {
            label: 'New category',
            form: {
              title: 'New expense category',
              path: '/resource/expense-categories',
              fields: [
                { name: 'name', label: 'Name', required: true },
                { name: 'scope', label: 'Scope', type: 'select', required: true, options: [{ value: 'COMPANY', label: 'COMPANY' }, { value: 'APPLICATION', label: 'APPLICATION' }, { value: 'BOTH', label: 'BOTH' }] },
                { name: 'parentCategoryId', label: 'Parent category', type: 'select', optionsResource: { resource: 'expense-categories', label: (row: any) => row.name } },
                { name: 'description', label: 'Description', type: 'textarea' },
                { name: 'active', label: 'Active', type: 'boolean' },
              ],
            },
          },
          rowActions: [{ label: 'Edit', form: (row: any) => ({ title: `Edit category · ${row.name}`, path: `/resource/expense-categories/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'name', label: 'Name', required: true }, { name: 'description', label: 'Description', type: 'textarea' as const }, { name: 'active', label: 'Active', type: 'boolean' as const }] }), initial: (row: any) => ({ name: row.name, description: row.description ?? '', active: row.active }) }],
          empty: { title: 'No expense categories yet.' },
        }}
      />
    </SettingsSection>
  </div>;
}

function ExportDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await downloadPath(`/finance/export?${new URLSearchParams({ from, to })}`, `finance-report${from && `-from-${from}`}${to && `-to-${to}`}.xlsx`);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return <Dialog title="Export to Excel" onClose={onClose}>
    <form onSubmit={(e) => void submit(e)} className="mt-4 flex flex-col gap-4">
      <p className="body-6 text-muted">Leave the dates empty to export everything. Applicant balances are always as of now.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="title-4 flex flex-col gap-1">From<DateInput value={from} onChange={(e) => setFrom(e.target.value)} className={controlClass} /></label>
        <label className="title-4 flex flex-col gap-1">To<DateInput value={to} onChange={(e) => setTo(e.target.value)} className={controlClass} /></label>
      </div>
      {error && <p role="alert" className="body-6 text-danger">{error}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Preparing…' : 'Download'}</Button></div>
    </form>
  </Dialog>;
}

export function FinancePage(): JSX.Element {
  const { can, isCeo } = useAuth();
  const [tab, setTab] = useState('applicants');
  const [version, setVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const { data: overview, error: overviewError, reload: reloadOverview } = useApiData<any>(isCeo ? '/finance/overview' : '');

  if (!can('CEO', 'STAFF')) return <AccessDenied />;

  const saved = () => { setVersion((value) => value + 1); reloadOverview(); };
  const totals = [['received', 'Received'], ['toCollect', 'Still to collect'], ['expenses', 'Expenses'], ['agentPayments', 'Paid to agents'], ['refunds', 'Refunded']];

  return (
    <div>
      <nav aria-label="Breadcrumb" className="caption-5 mb-4 flex gap-2 text-muted"><Link className="hover:text-primary" to="/">Home</Link><span aria-hidden="true">›</span><span aria-current="page" className="font-semibold text-fg">Finance</span></nav>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="heading-5">Finance</h1>
        <p className="body-6 mt-2 text-muted">{isCeo ? 'What each applicant has paid, still owes and has cost.' : 'What each applicant has paid and still owes.'}</p></div>
        <Button variant="secondary" onClick={() => setExporting(true)}>Export to Excel</Button>
      </header>
      {isCeo && (overviewError ? <ErrorState message={overviewError} retry={reloadOverview} /> : <dl className="mb-5 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface px-5 py-4 lg:grid-cols-5" aria-label="Totals for all applications">
        {totals.map(([key, label]) => <div key={key}><dt className="caption-5 text-muted">{label}</dt><dd className="title-3 mt-1">{overview ? <Totals values={overview[key]} /> : '…'}</dd></div>)}
      </dl>)}
      <nav aria-label="Finance sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.filter((item) => isCeo || !item.ceo).map((item) => <button key={item.key} type="button" aria-current={tab === item.key ? 'page' : undefined} className={navButton(tab === item.key)} onClick={() => setTab(item.key)}>{item.label}</button>)}
      </nav>
      {tab === 'applicants' && <Applicants isCeo={isCeo} version={version} onSaved={saved} />}
      {tab === 'history' && <MoneyHistory isCeo={isCeo} version={version} onSaved={saved} />}
      {isCeo && tab === 'settings' && <FinanceSettings />}
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </div>
  );
}
