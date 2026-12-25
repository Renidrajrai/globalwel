import { ApplicantPhoto } from '../shared/ApplicantPhoto';
import { statusLabel } from '../../lib/labels';
import { useState, type JSX } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, Money, PageHeader, SkeletonRows, StatusBadge } from '../../components/ui';
import { useResource } from '../../lib/useApi';
import { controlClass, AccessDenied, DataTable } from '../shared/pageLayout';
import { candidateName, dateOnly } from '../shared/displayValues';

export const APPLICATION_STATUSES = ['ACTIVE', 'ON_HOLD', 'STOPPED_PENDING_SETTLEMENT', 'CLOSED_SUCCESSFULLY', 'CLOSED_UNSUCCESSFULLY'];

const SOURCE_TYPES = ['DIRECT', 'REFERRED'];

export function ApplicationsPage(): JSX.Element {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const pageSize = 20;
  const { data: rows, total, loading, error, reload } = useResource<any>('applications', { q: q.trim() || undefined, status: status || undefined, sourceType: sourceType || undefined }, page, pageSize);

  if (!can('CEO', 'STAFF')) return <AccessDenied />;

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-w-0">
      <PageHeader
        title="Applications"
        hint="Find applications by code, status or source and follow recruitment progress."
        actions={<Button onClick={() => navigate('/intake')}>Register applicant</Button>}
      />
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="title-4 flex w-full flex-col gap-1 sm:min-w-[28rem] sm:flex-1 lg:max-w-3xl">
          Search
          <input type="search" value={q} placeholder="Search by name, phone or code" onChange={(e) => { setQ(e.target.value); setPage(1); }} className={controlClass + " min-h-12 py-3 text-lg!"} />
        </label>
        <label className="title-4 flex w-full flex-col gap-1 sm:w-48">
          Status
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={controlClass}>
            <option value="">All</option>
            {APPLICATION_STATUSES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </label>
        <label className="title-4 flex w-full flex-col gap-1 sm:w-48">
          Source
          <select value={sourceType} onChange={(e) => { setSourceType(e.target.value); setPage(1); }} className={controlClass}>
            <option value="">All</option>
            {SOURCE_TYPES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </label>
        {(q || status || sourceType) && <Button variant="ghost" size="sm" onClick={() => { setQ(''); setStatus(''); setSourceType(''); setPage(1); }}>Clear filters</Button>}
      </div>
      <div className="mt-4">
        {loading ? <SkeletonRows rows={10} /> : error && !rows.length ? <ErrorState message={error} retry={reload} /> : !rows.length ? <EmptyState title="No applications yet." /> : (
          <DataTable headers={['Application', 'Source', 'Selected posting', 'Status', 'Agreed', 'Closed']}>
            {rows.map((row: any) => (
              <tr key={row.id} className="border-t border-line">
                <td className="body-6 p-1.5">
                  <Link
                    to={`/applications/${row.id}`}
                    aria-label={`Open application ${row.applicationCode} for ${candidateName(row.candidate)}`}
                    className="group flex items-center gap-3 cursor-pointer rounded-lg p-1.5 transition-colors hover:bg-soft-matcha focus-visible:bg-soft-matcha focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <ApplicantPhoto person={row.candidate} small /><span><span className="title-4 block underline decoration-line underline-offset-2 group-hover:decoration-primary">{candidateName(row.candidate)}</span>
                    <span className="caption-5 mt-1 block text-muted group-hover:text-fg">{row.applicationCode}</span></span>
                  </Link>
                </td>
                <td className="body-6 p-3">{statusLabel(row.sourceType)}</td>
                <td className="body-6 p-3">{row.selectedJobPosting?.jobTitle?.name || <span className="text-muted">Not selected</span>}</td>
                <td className="body-6 p-3"><StatusBadge value={row.status} /></td>
                <td className="body-6 p-3">{(row.selectedJobPostingId && row.agreedBaseAmount != null ? <Money amount={row.agreedTotalSnapshot} currency={row.currency} /> : <span className="text-muted">Not priced yet</span>)}</td>
                <td className="body-6 p-3">{dateOnly(row.closedAt)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>
      {rows.length > 0 && (
        <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
          <span className="caption-5 text-muted">Page {page} of {pageCount} · {total} total</span>
          <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}
