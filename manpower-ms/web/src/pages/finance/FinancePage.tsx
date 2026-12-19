import { useState, type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { ListPage } from '../../components/engines';
import { EmptyState, ErrorState, Money, PageHeader, SkeletonRows, StatusBadge } from '../../components/ui';
import { AccessDenied, Tabs, TabPanel, DataTable } from '../shared/pageLayout';
import { dateOnly, dateTime, applicationLabel } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';
import { commissionNeedsReview, commissionPaidCents, installmentPaidCents, paymentProgress } from './paymentAmounts';

export function FinancePage(): JSX.Element {
  const { can, isCeo } = useAuth();
  const [tab, setTab] = useState('payments');
  const overviewPath = isCeo ? '/finance/overview' : '';
  const { data: overview, loading: overviewLoading, error: overviewError, reload: reloadOverview } = useApiData<any>(overviewPath);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;

  const tabs = [
    { key: 'plans', label: 'Payment plans' },
    { key: 'stages', label: 'Plan stages' },
    { key: 'application-plans', label: 'Application plans' },
    { key: 'installments', label: 'Payment parts' },
    { key: 'payments', label: 'Payments' },
    { key: 'charges', label: 'Additional charges' },
    { key: 'expense-categories', label: 'Expense categories' },
    ...(isCeo ? [{ key: 'company-expenses', label: 'Company expenses' }, { key: 'settlements', label: 'Refund calculations' }, { key: 'refunds', label: 'Refunds' }, { key: 'commissions', label: 'Agent payments' }, { key: 'overview', label: 'Overview' }] : []),
  ];
  const groups = [{key:'payments',label:'Money received',items:['payments','application-plans','installments','charges']},{key:isCeo?'company-expenses':'expense-categories',label:'Company costs',items:['company-expenses','expense-categories','overview']},...(isCeo?[{key:'refunds',label:'Refunds',items:['refunds','settlements']},{key:'commissions',label:'Agent payments',items:['commissions']},{key:'plans',label:'Settings',items:['plans','stages']}]:[])];
  const group=groups.find(g=>g.items.includes(tab)) || groups[0];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];

  const overviewCurrencies = Array.from(new Set(['received', 'expenses', 'commissions', 'refunds'].flatMap((key) => Object.keys((overview as any)?.[key] ?? {})))).sort();

  return (
    <div>
      <PageHeader title="Finance" hint="Payment plans, receipts, charges and, for CEO users, company costs and refund calculations." />
      <Tabs tabs={groups} value={group.key} onChange={setTab} />
      {group.items.length>1 && <label>Show <select value={active.key} onChange={e=>setTab(e.target.value)}>{tabs.filter(t=>group.items.includes(t.key)).map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select></label>}
      <TabPanel label={active.label}>
        {active.key === 'plans' && (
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
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'minTotalAmount', label: 'Minimum total', type: 'number' },
                    { name: 'maxTotalAmount', label: 'Maximum total', type: 'number' },
                  ],
                },
              },
              rowActions: [{ label: 'Activate', kind: 'post', path: (row: any) => `/finance/payment-plan-templates/${row.id}/activate`, when: (row: any) => row.status !== 'ACTIVE', confirmTitle: 'Activate this template?' }],
              empty: { title: 'No payment plan templates yet.' },
            }}
          />
        )}
        {active.key === 'stages' && (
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
              empty: { title: 'No plan stages yet.' },
            }}
          />
        )}
        {active.key === 'application-plans' && (
          <ListPage<any>
            cfg={{
              title: 'Application payment plans',
              resource: 'application-payment-plans',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Template', cell: (row: any) => row.template?.name || '-' },
                { header: 'Agreed', cell: (row: any) => <Money amount={row.agreedAmountSnapshot} currency={row.currency} /> },
                { header: 'Created', cell: (row: any) => dateTime(row.createdAt) },
              ],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No application payment plans yet.' },
            }}
          />
        )}
        {active.key === 'installments' && (
          <ListPage<any>
            cfg={{
              title: 'Payment parts',
              resource: 'installments',
              embedded: true,
              columns: [
                { header: 'Plan', cell: (row: any) => applicationLabel(row.paymentPlan?.application) },
                { header: 'Seq', cell: (row: any) => row.sequenceNumber },
                { header: 'Milestone', cell: (row: any) => row.milestoneNameSnapshot },
                { header: 'Trigger', cell: (row: any) => row.triggerEventSnapshot || '—' },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountDue} currency={row.currency ?? 'NPR'} /> },
                { header: 'Milestone status', cell: (row: any) => <StatusBadge value={row.status} /> },
                { header: 'Payment', cell: (row: any) => { const p = paymentProgress(row.amountDue, installmentPaidCents(row)); return <span className={`body-6 ${p.tone}`}>{p.label}</span>; } },
              ],
              rowActions: [{ label: 'Trigger', kind: 'post', path: (row: any) => `/finance/installments/${row.id}/trigger`, when: (row: any) => !row.triggeredAt, form: (row: any) => ({ title: `Trigger · ${row.milestoneNameSnapshot}`, path: `/finance/installments/${row.id}/trigger`, fields: [{ name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'note', label: 'Note' }] }) }],
              empty: { title: 'No payment parts yet.' },
            }}
          />
        )}
        {active.key === 'payments' && (
          <ListPage<any>
            cfg={{
              title: 'Payments',
              resource: 'candidate-payments',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Received', cell: (row: any) => dateTime(row.receivedAt) },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountReceived} currency={row.currency} /> },
                { header: 'Method', cell: (row: any) => row.paymentMethod || '—' },
                { header: 'Reference', cell: (row: any) => row.transactionReference || '—' },
              ],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No payments yet.' },
            }}
          />
        )}
        {active.key === 'charges' && (
          <ListPage<any>
            cfg={{
              title: 'Additional charges',
              resource: 'additional-charges',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Description', cell: (row: any) => row.description },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amount} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              primary: {
                label: 'Add charge',
                form: {
                  title: 'Add additional charge',
                  path: '/finance/additional-charges',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', required: true, optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'description', label: 'Description', required: true },
                    { name: 'amount', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }] },
                  ],
                },
              },
              rowActions: [{ label: 'Update status', perm: ['CEO', 'STAFF'], form: (row: any) => ({ title: `Update charge · ${row.description}`, path: `/finance/additional-charges/${row.id}`, method: 'PATCH' as const, fields: [{ name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Pending approval' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }] }] }), initial: (row: any) => ({ status: row.status }) }],
              empty: { title: 'No additional charges yet.' },
            }}
          />
        )}
        {active.key === 'expense-categories' && (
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
              primary: isCeo ? {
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
              } : undefined,
              empty: { title: 'No expense categories yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'company-expenses' && (
          <ListPage<any>
            cfg={{
              title: 'Company expenses',
              resource: 'company-expenses',
              embedded: true,
              columns: [
                { header: 'Date', cell: (row: any) => dateOnly(row.expenseDate) },
                { header: 'Application', cell: (row: any) => row.applicationId ? applicationLabel(row.application) : '—' },
                { header: 'Description', cell: (row: any) => row.description },
                { header: 'Payee', cell: (row: any) => row.payee || '—' },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amount} currency={row.currency} /> },
                { header: 'Payment', cell: (row: any) => <StatusBadge value={row.paymentStatus} /> },
              ],
              primary: {
                label: 'Record expense',
                form: {
                  title: 'Record company expense',
                  path: '/finance/company-expenses',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'expenseCategoryId', label: 'Category', type: 'select', required: true, optionsResource: { resource: 'expense-categories', label: (row: any) => row.name } },
                    { name: 'description', label: 'Description', required: true },
                    { name: 'payee', label: 'Payee' },
                    { name: 'amount', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'expenseDate', label: 'Expense date', type: 'date', required: true },
                    { name: 'expenseFrequency', label: 'Frequency' },
                    { name: 'paymentStatus', label: 'Payment status', required: true },
                    { name: 'paidAt', label: 'Paid on', type: 'date' },
                    { name: 'paymentMethod', label: 'Payment method' },
                    { name: 'reference', label: 'Reference' },
                  ],
                },
              },
              rowActions: [{ label: 'Open application', kind: 'navigate', to: (row: any) => `/applications/${row.applicationId}`, when: (row: any) => Boolean(row.applicationId) }],
              empty: { title: 'No company expenses yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'settlements' && (
          <ListPage<any>
            cfg={{
              title: 'Refund calculations',
              resource: 'settlements',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Reason', cell: (row: any) => row.reason },
                { header: 'Deductions', cell: (row: any) => <Money amount={row.totalDeductions} currency={row.currency} /> },
                { header: 'Refund due', cell: (row: any) => <Money amount={row.refundDue} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              rowActions: [{ label: 'Approve', kind: 'post', path: (row: any) => `/finance/settlements/${row.id}/approve`, when: (row: any) => row.status === 'DRAFT', confirmTitle: 'Approve this settlement?' }],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No refund calculations yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'refunds' && (
          <ListPage<any>
            cfg={{
              title: 'Refunds',
              resource: 'refund-payments',
              embedded: true,
              columns: [
                { header: 'Refund calculation', cell: (row: any) => row.settlement?.reason || '-' },
                { header: 'Refunded', cell: (row: any) => dateTime(row.refundedAt) },
                { header: 'Amount', cell: (row: any) => <Money amount={row.amountRefunded} currency={row.currency} /> },
                { header: 'Method', cell: (row: any) => row.paymentMethod || '—' },
                { header: 'Reference', cell: (row: any) => row.transactionReference || '—' },
              ],
              primary: {
                label: 'Record refund',
                form: {
                  title: 'Record refund',
                  path: '/finance/refund-payments',
                  fields: [
                    { name: 'settlementId', label: 'Refund calculation', type: 'select', required: true, optionsResource: { resource: 'settlements', label: (row: any) => row.reason || '-' } },
                    { name: 'amountRefunded', label: 'Amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'paymentMethod', label: 'Payment method' },
                    { name: 'transactionReference', label: 'Transaction reference' },
                    { name: 'refundedAt', label: 'Refunded at', type: 'datetime' },
                  ],
                },
              },
              empty: { title: 'No refunds yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'commissions' && (
          <ListPage<any>
            cfg={{
              title: 'Partner agent payments',
              resource: 'partner-commissions',
              embedded: true,
              columns: [
                { header: 'Application', cell: (row: any) => applicationLabel(row.application) },
                { header: 'Partner', cell: (row: any) => row.partner?.name || '-' },
                { header: 'Agreed', cell: (row: any) => <Money amount={row.agreedAmount} currency={row.currency} /> },
                { header: 'Paid', cell: (row: any) => <Money amount={(commissionPaidCents(row) / 100).toFixed(2)} currency={row.currency} /> },
                { header: 'Remaining', cell: (row: any) => commissionNeedsReview(row) ? <span className="body-6 text-danger">Review required</span> : <Money amount={(Math.max(Math.round(Number(row.agreedAmount || 0) * 100) - commissionPaidCents(row), 0) / 100).toFixed(2)} currency={row.currency} /> },
                { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
              ],
              primary: {
                label: 'Set agent payment',
                form: {
                  title: 'Set agent payment',
                  path: '/finance/commissions',
                  fields: [
                    { name: 'applicationId', label: 'Application', type: 'select', required: true, optionsResource: { resource: 'applications', label: (row: any) => row.applicationCode } },
                    { name: 'referralPartnerId', label: 'Partner', type: 'select', required: true, optionsResource: { resource: 'referral-partners', label: (row: any) => row.name } },
                    { name: 'agreedAmount', label: 'Agreed amount', type: 'number', required: true },
                    { name: 'currency', label: 'Currency', required: true },
                    { name: 'notes', label: 'Notes', type: 'textarea' },
                  ],
                },
              },
              rowActions: [{ label: 'Record payment', kind: 'post', path: (row: any) => `/finance/commissions/${row.id}/payments`, form: (row: any) => ({ title: 'Record agent payment', path: `/finance/commissions/${row.id}/payments`, fields: [{ name: 'amountPaid', label: 'Amount', type: 'number', required: true }, { name: 'currency', label: 'Currency', required: true }, { name: 'paymentMethod', label: 'Payment method' }, { name: 'transactionReference', label: 'Transaction reference' }, { name: 'paidAt', label: 'Paid at', type: 'datetime' }], submitLabel: 'Record' }) }],
              rowTo: (row: any) => `/applications/${row.applicationId}`,
              empty: { title: 'No agent payments yet.' },
            }}
          />
        )}
        {isCeo && active.key === 'overview' && (
          overviewLoading ? <SkeletonRows rows={4} /> : overviewError ? <ErrorState message={overviewError} retry={reloadOverview} /> : overviewCurrencies.length ? (
            <div className="space-y-4">
              <p className="body-6 text-muted">All time · amounts grouped by currency. These are recorded totals, not a cash balance or profit.</p>
              <DataTable headers={['Currency', 'Received', 'Expenses recorded (paid or unpaid)', 'Commissions agreed', 'Refunds paid']}>
                {overviewCurrencies.map((currency) => (
                  <tr key={currency} className="border-t border-line">
                    <td className="body-6 p-3">{currency}</td>
                    <td className="body-6 p-3"><Money amount={overview?.received?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.expenses?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.commissions?.[currency]} currency={currency} /></td>
                    <td className="body-6 p-3"><Money amount={overview?.refunds?.[currency]} currency={currency} /></td>
                  </tr>
                ))}
              </DataTable>
              <p className="body-6 text-muted">Refund calculations recorded (all statuses): {overview?.settlements ?? 0}</p>
            </div>
          ) : <EmptyState title="No finance activity yet." />
        )}
      </TabPanel>
    </div>
  );
}
