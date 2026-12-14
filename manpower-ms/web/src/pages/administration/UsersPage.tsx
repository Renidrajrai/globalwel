import { statusLabel } from '../../lib/labels';
import { useState, type JSX } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge } from '../../components/ui';
import { AccessDenied, DataTable } from '../shared/pageLayout';
import { dateTime } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';
import { ApiFormDialog } from '../shared/ApiFormDialog';

const ROLES = ['CEO', 'STAFF'];

const USER_STATUSES = ['ACTIVE', 'INACTIVE'];

export function UsersPage(): JSX.Element {
  const { isCeo } = useAuth();
  const { data, loading, error, reload } = useApiData<any[]>(isCeo ? '/admin/users' : '');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  if (!isCeo) return <AccessDenied />;
  const roleOptions = ROLES.map((value) => ({ value, label: statusLabel(value) }));
  const statusOptions = USER_STATUSES.map((value) => ({ value, label: statusLabel(value) }));

  return (
    <div>
      <PageHeader title="Users" hint="Manage CEO and STAFF accounts and their status." actions={<Button onClick={() => setCreating(true)}>New user</Button>} />
      {loading ? <SkeletonRows rows={4} /> : error ? <ErrorState message={error} retry={reload} /> : (data ?? []).length === 0 ? <EmptyState title="No user accounts yet." /> : (
        <DataTable headers={['Name', 'Email', 'Role', 'Status', 'Last sign in', 'Actions']}>
          {(data ?? []).map((user: any) => (
            <tr key={user.id} className="border-t border-line">
              <td className="body-6 p-3">{user.fullName}</td>
              <td className="body-6 p-3">{user.email}</td>
              <td className="body-6 p-3"><StatusBadge value={user.role} /></td>
              <td className="body-6 p-3"><StatusBadge value={user.status === 'DISABLED' ? 'INACTIVE' : user.status} /></td>
              <td className="body-6 p-3">{dateTime(user.lastLoginAt)}</td>
              <td className="body-6 p-3"><Button size="sm" variant="secondary" onClick={() => setEditing(user)}>Edit</Button></td>
            </tr>
          ))}
        </DataTable>
      )}
      <ApiFormDialog
        open={creating}
        form={{
          title: 'New user',
          path: '/admin/users',
          fields: [
            { name: 'email', label: 'Email', required: true },
            { name: 'fullName', label: 'Full name', required: true },
            { name: 'password', label: 'Password', type: 'password', required: true, help: 'At least 12 characters.' },
            { name: 'role', label: 'Role', type: 'select', required: true, options: roleOptions },
            { name: 'status', label: 'Status', type: 'select', required: true, options: statusOptions },
          ],
          transform: (body) => ({ ...body, ...(body.status === 'INACTIVE' ? { status: 'DISABLED' } : {}) }),
        }}
        initial={{ role: 'STAFF', status: 'ACTIVE' }}
        onClose={() => setCreating(false)}
        onSaved={reload}
      />
      <ApiFormDialog
        open={!!editing}
        form={{
          title: 'Edit user',
          path: `/admin/users/${editing?.id ?? ''}`,
          method: 'PATCH',
          fields: [
            { name: 'fullName', label: 'Full name', required: true },
            { name: 'role', label: 'Role', type: 'select', required: true, options: roleOptions },
            { name: 'status', label: 'Status', type: 'select', required: true, options: statusOptions },
            { name: 'password', label: 'New password', type: 'password', help: 'Leave blank to keep the current password.' },
          ],
          transform: (body) => ({ ...body, ...(body.status === 'INACTIVE' ? { status: 'DISABLED' } : {}) }),
        }}
        initial={editing ? { ...editing, status: editing.status === 'DISABLED' ? 'INACTIVE' : editing.status } : null}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); reload(); }}
      />
    </div>
  );
}
