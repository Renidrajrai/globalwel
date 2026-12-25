// Payment methods stay free text in the API, so this list only guides entry.
export const PAYMENT_METHODS = ['Cash', 'Bank transfer', 'Cheque', 'Mobile wallet', 'Other'];
export const centsOf = (value: string | number | null | undefined) => Math.round(Number(value || 0) * 100);

const sumCents = (rows: any[] | null | undefined, field: string) => (rows ?? []).reduce((total, row) => total + centsOf(row?.[field]), 0);

// Display-only payment progress, derived from the money actually recorded against an obligation.
// It sits beside the stored milestone status (pending/triggered) and never replaces it.
export function paymentProgress(dueValue: string | number | null | undefined, paidCents: number): { label: string; tone: string } {
  const due = centsOf(dueValue);
  if (due === 0) return { label: 'Nothing due', tone: 'text-muted' };
  if (paidCents === 0) return { label: 'Unpaid', tone: 'text-muted' };
  if (paidCents < due) return { label: 'Partly paid', tone: 'text-fg' };
  if (paidCents === due) return { label: 'Paid', tone: 'text-primary font-medium' };
  return { label: 'Review: more than due', tone: 'text-danger' };
}
export const installmentPaidCents = (installment: any) => sumCents(installment?.allocations, 'amount');
export const commissionPaidCents = (commission: any) => sumCents((commission?.payments ?? []).filter((row: any) => row.currency === commission?.currency), 'amountPaid');
// Older records could hold a payout in another currency or above the agreed amount; flag them instead of hiding them.
export const commissionNeedsReview = (commission: any) => (commission?.payments ?? []).some((row: any) => row.currency !== commission?.currency) || commissionPaidCents(commission) > centsOf(commission?.agreedAmount);
