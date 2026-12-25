import type { JSX } from 'react';
import { dateInputValue } from '../../lib/dates';
import { useResource } from '../../lib/useApi';
import { ApiFormDialog } from '../shared/ApiFormDialog';
import { PAYMENT_METHODS } from './paymentAmounts';

const methodField = { name: 'paymentMethod', label: 'Payment method', type: 'select' as const, options: PAYMENT_METHODS.map((value) => ({ value, label: value })) };

/** Staff can add only what the applicant owes; company costs are CEO-only. */
export function ExpenseDialog({ isCeo, applicationId, applicant, currency, onClose, onSaved }: { isCeo: boolean; applicationId: string | number; applicant?: string; currency: string; onClose: () => void; onSaved: () => void }): JSX.Element {
  const { data: categories } = useResource<any>(isCeo ? 'expense-categories' : '', { active: true }, 1, 200);
  if (!isCeo) return <ApiFormDialog
    open
    form={{
      title: 'Add expense for the applicant to pay',
      path: '/finance/additional-charges',
      fields: [
        { name: 'description', label: 'What is it for?', required: true },
        { name: 'amount', label: `Amount (${currency})`, type: 'number', required: true },
        { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'PENDING', label: 'Waiting for approval' }, { value: 'APPROVED', label: 'Approved, ready to pay' }] },
      ],
      transform: (body) => ({ ...body, currency, applicationId: Number(applicationId) }),
    }}
    initial={{ status: 'PENDING' }}
    onClose={onClose}
    onSaved={onSaved}
  />;
  return <ApiFormDialog
    open
    form={{
      title: applicant ? `Add expense · ${applicant}` : 'Add expense',
      path: '/finance/company-expenses',
      fields: [
        { name: 'description', label: 'What was it for?', required: true },
        { name: 'expenseCategoryId', label: 'Category', type: 'select', required: true, options: categories.filter((row) => row.scope !== 'COMPANY').map((row) => ({ value: String(row.id), label: row.name })) },
        { name: 'amount', label: 'Amount', type: 'number', required: true },
        { name: 'currency', label: 'Currency', required: true },
        { name: 'applicantPays', label: 'Does the applicant pay this back?', type: 'select', required: true, help: 'Yes adds it to Record payment.', options: [{ value: 'YES', label: 'Yes, applicant pays' }, { value: 'NO', label: 'No, company pays' }] },
        { name: 'expenseDate', label: 'Date', type: 'date', required: true },
        { name: 'paymentStatus', label: 'Has the company paid it?', type: 'select', required: true, options: [{ value: 'PAID', label: 'Yes, paid' }, { value: 'UNPAID', label: 'Not yet' }] },
        { name: 'payee', label: 'Paid to' },
        methodField,
        { name: 'reference', label: 'Reference' },
      ],
      transform: (body) => ({ ...body, applicantPays: body.applicantPays === 'YES', applicationId: Number(applicationId), paidAt: body.paymentStatus === 'PAID' ? body.expenseDate : null }),
    }}
    initial={{ currency, expenseDate: dateInputValue(new Date()), paymentStatus: 'PAID' }}
    onClose={onClose}
    onSaved={onSaved}
  />;
}

export function ExpensePaidDialog({ expenseId, onClose, onSaved }: { expenseId: number; onClose: () => void; onSaved: () => void }): JSX.Element {
  return <ApiFormDialog
    open
    form={{
      title: 'Mark expense as paid',
      path: `/finance/company-expenses/${expenseId}`,
      method: 'PATCH',
      fields: [{ name: 'paidAt', label: 'Paid on', type: 'date', required: true }, methodField, { name: 'reference', label: 'Reference' }],
      transform: (body) => ({ ...body, paymentStatus: 'PAID' }),
    }}
    initial={{ paidAt: dateInputValue(new Date()) }}
    onClose={onClose}
    onSaved={onSaved}
  />;
}
