import { statusLabel } from '../../lib/labels';
import { useState, type JSX } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { ListPage } from '../../components/engines';
import { Button } from '../../components/Button';
import { ErrorState, Money, PageHeader, SkeletonRows, StatusBadge } from '../../components/ui';
import { useOne } from '../../lib/useApi';
import { AccessDenied, Tabs, TabPanel } from '../shared/pageLayout';
import { candidateName, dateOnly } from '../shared/displayValues';
import { ApiFormDialog } from '../shared/ApiFormDialog';
import { CANDIDATE_STATUSES } from './ApplicantsPage';
import { CandidatePassports } from './ApplicantPassports';

function initials(person: { firstName?: string; lastName?: string }) {
  return [person.firstName, person.lastName].map((part) => part?.trim()[0] ?? '').join('').toUpperCase() || '?';
}

export function CandidateDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  const { data, loading, error, reload } = useOne<any>('candidates', id);
  const [candidateParams] = useSearchParams();
  const [tab, setTab] = useState(() => candidateParams.get('tab') === 'passports' ? 'passports' : 'applications');
  const [editOpen, setEditOpen] = useState(false);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  if (loading) return <SkeletonRows />;
  if (error || !data) return <ErrorState message={error || 'Candidate not found.'} retry={reload} />;

  const tabs = [{ key: 'applications', label: 'Applications' }, { key: 'passports', label: 'Passports' }];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];

  return (
    <div className="min-w-0">
      <PageHeader title="Applicant profile" hint="Personal details, applications and passport history." actions={<><Link className="button-link-primary" to={'/intake?candidateId=' + data.id}>+ New application for this person</Link><Button variant="secondary" onClick={() => setEditOpen(true)}>Edit applicant</Button></>} />
      <section aria-label="Applicant details" className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-4 border-b border-line p-5 sm:p-6">
          <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-soft-matcha text-lg font-semibold text-primary">
            {initials(data)}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="title-2 break-words">{candidateName(data)}</h2>
            <p className="caption-5 mt-1 text-muted">Applicant code {data.candidateCode}</p>
          </div>
          <StatusBadge value={data.status} />
        </div>
        <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          {[
            ['Phone', data.phone || '—'],
            ['Email', data.email || '—'],
            ['Date of birth', dateOnly(data.dateOfBirth) || '—'],
            ['Address', data.address || '—'],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="caption-5 text-muted">{label}</dt>
              <dd className="body-5 mt-1 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="mt-8" aria-label={active.label}>
        <Tabs tabs={tabs} value={active.key} onChange={setTab} />
        <TabPanel label={active.label}>
          {active.key === 'applications' ? (
            <ListPage<any>
              cfg={{
                title: 'Applications',
                resource: 'applications',
                fixed: { candidateId: id ?? '' },
                embedded: true,
                columns: [
                  { header: 'Application', cell: (row: any) => <span className="title-4">{row.applicationCode}</span> },
                  { header: 'Source', cell: (row: any) => statusLabel(row.sourceType) },
                  { header: 'Job', cell: (row: any) => row.selectedJobPosting?.jobTitle?.name || 'Not selected' },
                  { header: 'Status', cell: (row: any) => <StatusBadge value={row.status} /> },
                  { header: 'Agreed', cell: (row: any) => (row.selectedJobPostingId && row.agreedBaseAmount != null ? <Money amount={row.agreedTotalSnapshot} currency={row.currency} /> : <span className="text-muted">Not priced yet</span>) },
                ],
                rowTo: (row: any) => `/applications/${row.id}`,
                empty: { title: 'No applications for this applicant.' },
              }}
            />
          ) : (
            <CandidatePassports id={id ?? ''} />
          )}
        </TabPanel>
      </section>
      <ApiFormDialog
        open={editOpen}
        form={{
          title: 'Edit applicant',
          path: `/resource/candidates/${id}`,
          method: 'PATCH',
          fields: [
            { name: 'firstName', label: 'First name', required: true },
            { name: 'lastName', label: 'Last name', required: true },
            { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
            { name: 'phone', label: 'Phone', required: true },
            { name: 'email', label: 'Email' },
            { name: 'address', label: 'Address', type: 'textarea' },
            { name: 'status', label: 'Status', type: 'select', options: CANDIDATE_STATUSES.map((value) => ({ value, label: statusLabel(value) })) },
          ],
        }}
        initial={data}
        onClose={() => setEditOpen(false)}
        onSaved={reload}
      />
    </div>
  );
}
