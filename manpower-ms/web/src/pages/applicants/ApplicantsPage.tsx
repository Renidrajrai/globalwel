import { statusLabel } from '../../lib/labels';
import { type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { ListPage } from '../../components/engines';
import { StatusBadge } from '../../components/ui';
import { AccessDenied } from '../shared/pageLayout';
import { candidateName } from '../shared/displayValues';

export const CANDIDATE_STATUSES = ['ACTIVE', 'INACTIVE'];

export function CandidatesPage(): JSX.Element {
  const { can } = useAuth();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return (
    <ListPage<any>
      cfg={{
        title: 'Applicants',
        hint: 'Search and manage reusable applicant profiles by code, name, phone and status.',
        resource: 'candidates',
        responsive: true,
        wideSearch: true,
        largeSearch: true,
        preserveQuery: true,
        searchPlaceholder: 'Search by applicant code, name or phone',
        filters: [{ key: 'status', label: 'Status', type: 'select', options: CANDIDATE_STATUSES.map((value) => ({ value, label: statusLabel(value) })) }],
        columns: [
          { header: 'Applicant', cell: (row: any) => <div><span className="title-4">{candidateName(row)}</span><span className="caption-5 mt-1 block text-muted">{row.candidateCode}</span></div> },
          { header: 'Phone', cell: (row: any) => row.phone || '—' },
          { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
        ],
        rowTo: (row: any) => `/candidates/${row.id}`,
        primary: { label: 'New register applicant', to: '/intake' },
        empty: { title: 'No applicants yet.' },
      }}
    />
  );
}
