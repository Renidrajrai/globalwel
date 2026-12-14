const labels: Record<string, string> = {
  ACTIVE: 'In progress', ON_HOLD: 'Waiting',
  STOPPED_PENDING_SETTLEMENT: 'Stopped, money still to settle',
  CLOSED_SUCCESSFULLY: 'Completed, person has travelled',
  CLOSED_UNSUCCESSFULLY: 'Closed, not successful',
  PENDING: 'Not done yet', VERIFIED: 'Checked', REJECTED: 'Not accepted',
  DIRECT: 'Came by themselves', REFERRED: 'Came through an agent',
};

export function statusLabel(value: string | null | undefined): string {
  if (!value) return '-';
  if (Object.hasOwn(labels, value)) return labels[value];
  return /^[A-Z][A-Z_]+$/.test(value) && !['CEO', 'NPR', 'USD'].includes(value)
    ? value[0] + value.slice(1).toLowerCase().replaceAll('_', ' ')
    : value;
}
