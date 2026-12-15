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
      <PageHeader title={candidateName(data)} hint={data.candidateCode} actions={<><Link className="text-primary underline" to={"/intake?candidateId="+data.id}>New application for this person</Link><Button onClick={() => setEditOpen(true)}>Edit applicant</Button></>} />
      <dl className="mt-2 grid gap-4 sm:grid-cols-2">
        {[
          ['Code', data.candidateCode],
          ['First name', data.firstName],
          ['Last name', data.lastName],
          ['Date of birth', dateOnly(data.dateOfBirth)],
          ['Phone', data.phone || '—'],
          ['Email', data.email || '—'],
          ['Address', data.address || '—'],
          ['Status', <StatusBadge value={data.status} />],
        ].map(([label, value]) => (
          <div key={String(label)} className="border-b border-line pb-3">
            <dt className="caption-5 text-muted">{label}</dt>
            <dd className="body-5 mt-1">{value}</dd>
          </div>
        ))}
      </dl>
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
                  { header: 'Source', cell: (row: any) => row.sourceType },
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
