import { type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { ListPage } from '../../components/engines';
import { AccessDenied } from '../shared/pageLayout';
import { dateTime } from '../shared/displayValues';

export function AuditPage(): JSX.Element {
  const { isCeo } = useAuth();
  if (!isCeo) return <AccessDenied />;
  return (
    <ListPage<any>
      cfg={{
        title: 'Activity record',
        hint: 'Recorded system activity.',
        resource: 'audit-logs',
        columns: [
          { header: 'When', cell: (row: any) => dateTime(row.occurredAt) },
          { header: 'Actor', cell: (row: any) => row.userId ? `#${row.userId}` : '—' },
          { header: 'Action', cell: (row: any) => row.action },
          { header: 'Entity', cell: (row: any) => row.entityType ? `${row.entityType}${row.entityId ? ` #${row.entityId}` : ''}` : '—' },
        ],
        empty: { title: 'No audit events yet.' },
      }}
    />
  );
}
