import { ApiError } from '../../lib/api';

export function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
}

export function candidateName(row: any): string {
  return `${row?.firstName ?? ''} ${row?.lastName ?? ''}`.trim() || row?.candidateCode || 'Candidate';
}

export function dateOnly(value: any): string {
  return value ? String(value).slice(0, 10) : '—';
}

export function dateTime(value: any): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '—';
}

export function applicationLabel(app: any): string {
  return [app?.applicationCode, [app?.candidate?.firstName, app?.candidate?.lastName].filter(Boolean).join(' ')].filter(Boolean).join(' / ') || '-';
}
