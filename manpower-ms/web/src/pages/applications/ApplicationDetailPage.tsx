import { ApplicantPhoto } from '../shared/ApplicantPhoto';
import { displayDate } from '../../lib/dates';
import { statusLabel } from '../../lib/labels';
import { useState, type JSX } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, Money, SkeletonRows, StatusBadge } from '../../components/ui';
import { api, downloadFile } from '../../lib/api';
import { useOne, useResource } from '../../lib/useApi';
import { AccessDenied, Tabs, TabPanel, DataTable } from '../shared/pageLayout';
import { errorText, candidateName, dateOnly, dateTime } from '../shared/displayValues';
import { useApiData } from '../shared/useApiData';
import { ApiFormDialog } from '../shared/ApiFormDialog';
import { APPLICATION_STATUSES } from './ApplicationsPage';
import { validityLabel, DocumentPreview, DocumentThumbnail, documentProgress, DocumentUploadDialog } from './ApplicationDocuments';
import { ApplicationPassportDialog } from './ApplicationPassportDialog';
import { InterviewUpdateDialog } from './ApplicationInterviewDialog';
import { DeploymentDialog, travelProgress } from './ApplicationTravelDialog';
import { ExpenseDialog, ExpensePaidDialog } from '../finance/ExpenseDialogs';
import { PaymentDialog } from '../finance/RecordPaymentDialog';
import { SettlementDraftDialog } from '../finance/RefundCalculationDialog';
import { ChargeStatusDialog, InstallmentTriggerDialog } from '../finance/PaymentPartActions';
import { centsOf, commissionNeedsReview, commissionPaidCents, installmentPaidCents, paymentProgress } from '../finance/paymentAmounts';

export function ApplicationDetailPage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return <ApplicationDetail id={id ?? ''} />;
}

export function ApplicationWorkspacePage(): JSX.Element {
  const { can } = useAuth();
  const { id } = useParams();
  if (!can('CEO', 'STAFF')) return <AccessDenied />;
  return <ApplicationDetail id={id ?? ''} />;
}

function ApplicationDetail({ id }: { id: string }): JSX.Element {
  const { isCeo } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, loading, error, reload } = useApiData<any>(`/intake/applications/${id}`);
  const { data: summary, reload: reloadSummary } = useApiData<any>(`/finance/application/${id}`);
  const { data: referralPartner } = useOne<any>('referral-partners', data?.referralPartnerId ? String(data.referralPartnerId) : undefined);

  const { data: expenses, error: expensesError, reload: reloadExpenses } = useResource<any>(isCeo ? 'company-expenses' : '', { applicationId: id }, 1, 200);

  const tab = (() => {
    const requested = searchParams.get('tab');
    if (requested === 'documents') return 'documents';
    if (['interviews', 'deployment', 'recruitment'].includes(requested ?? '')) return 'recruitment';
    if (['finance', 'settlement', 'commission'].includes(requested ?? '')) return 'finance';
    return 'overview';
  })();

  const [statusOpen, setStatusOpen] = useState(false);
  const [postingOpen, setPostingOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);
  const [candidateDocumentOpen, setCandidateDocumentOpen] = useState(false);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [deploymentOpen, setDeploymentOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [paidExpenseId, setPaidExpenseId] = useState<number | null>(null);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [commissionPaymentOpen, setCommissionPaymentOpen] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<any>(null);
  const [actionError, setActionError] = useState('');

  if (loading) return <SkeletonRows />;
  if (error || !data) return <ErrorState message={error || 'Application not found.'} retry={reload} />;

  const preferences: any[] = data.preferences ?? [];
  const installments: any[] = data.paymentPlan?.installments ?? [];
  const payments: any[] = data.payments ?? [];
  const charges: any[] = data.additionalCharges ?? [];
  const due: any[] = summary?.due ?? [];
  // One row per expense, with the applicant's charge for it; charges without an expense follow.
  const expenseRows: { expense?: any; charge?: any }[] = [
    ...expenses.map((expense) => ({ expense, charge: charges.find((item) => item.companyExpenseId === expense.id) })),
    ...charges.filter((charge) => !expenses.some((expense) => expense.id === charge.companyExpenseId)).map((charge) => ({ charge })),
  ];
  const documentSummary = documentProgress(data);
  const documents: any[] = documentSummary.documents;
  const priced = Boolean(data.selectedJobPostingId) && data.agreedBaseAmount != null;
  const unpriced = 'Not priced yet — choose the final job';
  const interviews: any[] = data.interviews ?? [];

  const nextInterview = interviews
    .filter((item) => item.scheduledAt && !item.completedAt && new Date(item.scheduledAt).getTime() >= Date.now())
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
  const latestCompletedInterview = interviews
    .filter((item) => item.completedAt)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())[0];
  const refundsPaid = (data.settlement?.refunds ?? []).reduce((total: number, item: any) => total + centsOf(item.amountRefunded), 0);
  const refundRemaining = Math.max(centsOf(data.settlement?.refundDue) - refundsPaid, 0);
  const postingLabel = (postingId: any) => preferences.find((item) => item.jobPostingId === postingId)?.jobPosting?.jobTitle?.name || '—';

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'documents', label: 'Documents' },
    { key: 'recruitment', label: 'Recruitment' },
    { key: 'finance', label: 'Finance' },
  ];
  const active = tabs.find((item) => item.key === tab) ?? tabs[0];


  const reloadFinance = () => { reload(); reloadSummary(); reloadExpenses(); };

  async function chargeExpense(expenseId: number) {
    setActionError('');
    try {
      await api(`/finance/company-expenses/${expenseId}/charge`, { method: 'POST' });
      reloadFinance();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  async function createPaymentPlan() {
    setActionError('');
    try {
      await api(`/finance/applications/${id}/payment-plan`, { method: 'POST' });
      reload();
      reloadSummary();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  async function approveSettlement(settlementId: any) {
    setActionError('');
    try {
      await api(`/finance/settlements/${settlementId}/approve`, { method: 'POST' });
      reload();
      reloadSummary();
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  return (
    <div className="min-w-0">
      <nav className="mb-4 flex flex-wrap items-center gap-3">
        <Link className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary px-4 font-medium text-primary hover:bg-soft-matcha focus-visible:ring-2 focus-visible:ring-primary" to="/applications">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="2"><path d="M9 3l-7 7 7 7M2 10h16"/></svg>
          Back to Applications
        </Link>
      </nav>
      <header className="flex flex-wrap items-center gap-4">
        <ApplicantPhoto person={data.candidate} />
        <div className="min-w-0 flex-1 basis-52">
          <h1 className="title-2 break-words"><Link className="hover:text-primary hover:underline" to={'/candidates/' + data.candidateId}>{candidateName(data.candidate)}</Link></h1>
          <p className="mt-1 text-sm">Applicant {data.candidate.candidateCode} · Application {data.applicationCode}</p>
        </div>
        <StatusBadge value={data.status} />
            <details className="rounded-lg border border-line p-2"><summary className="cursor-pointer text-sm">More actions</summary>{!data.closedAt && !data.status.startsWith("CLOSED_") && <Button type="button" variant="ghost" size="sm" onClick={() => setPassportOpen(true)}>Choose passport</Button>}<Button type="button" size="sm" variant="ghost" onClick={() => setStatusOpen(true)}>Change status</Button></details>
      </header>
      {actionError && <p role="alert" className="body-6 mb-4 text-danger">{actionError}</p>}

        <section className="mt-5" aria-label="Application workspace">
          <Tabs
            tabs={tabs}
            value={active.key}
            onChange={(next) => {
              navigate(`/applications/${id}/stats?tab=${encodeURIComponent(next)}`, { replace: true });
            }}
          />

          <TabPanel label={active.label}>
            {active.key === 'overview' && (
              <div className="mt-5 space-y-5">
                {data.holdReason && (
                  <section aria-label="Action needed" className="rounded-xl border border-primary/30 bg-soft-matcha px-4 py-4 sm:px-5">
                    <h2 className="text-sm font-semibold text-fg">Action needed</h2>
                    <p className="mt-1 text-sm leading-6 text-muted">{data.holdReason}</p>
                  </section>
                )}

                <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="title-3">Application at a glance</h2>
                      <p className="mt-1 text-sm text-muted">Applicant details and the current recruitment situation.</p>
                    </div>
                    <StatusBadge value={data.status} />
                  </div>
                  <dl className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Applicant', <Link className="text-primary underline-offset-2 hover:underline" to={`/candidates/${data.candidateId}`}>{candidateName(data.candidate)}</Link>],
                      ['Application code', data.applicationCode],
                      ['Phone', data.candidate.phone || '—'],
                      ['Email', data.candidate.email || '—'],
                      ['Applied', dateTime(data.appliedAt)],
                      ['Source', statusLabel(data.sourceType)],
                      ['Passport', data.usedPassport ? `Expires ${dateOnly(data.usedPassport.expiryDate)}` : 'No passport selected'],
                      ...(data.sourceType === 'REFERRED' ? [['Referred by', referralPartner?.name || '—']] : []),
                    ].map(([label, value]) => (
                      <div key={String(label)} className="border-b border-line py-3">
                        <dt className="caption-5 text-muted">{label}</dt>
                        <dd className="body-5 mt-1">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                  <div>
                    <div>
                      <h2 className="title-3">Recruitment progress</h2>
                      <p className="mt-1 text-sm text-muted">A quick check of what is complete and what is coming next.</p>
                    </div>
                  </div>
                  <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-line p-3">
                      <dt className="caption-5 text-muted">Documents</dt>
                      <dd className="body-5 mt-1">{documentSummary.complete} completed · {documentSummary.outstanding} outstanding</dd>
                    </div>
                    <div className="rounded-lg border border-line p-3">
                      <dt className="caption-5 text-muted">Interview</dt>
                      <dd className="body-5 mt-1">{nextInterview ? `Next: ${nextInterview.roundType} · ${dateTime(nextInterview.scheduledAt)}` : latestCompletedInterview ? `Last result: ${latestCompletedInterview.result || 'Completed'}` : 'No interview scheduled'}</dd>
                    </div>
                    <div className="rounded-lg border border-line p-3">
                      <dt className="caption-5 text-muted">Travel</dt>
                      <dd className="body-5 mt-1">{travelProgress(data.deployment)}</dd>
                    </div>
                  </dl>
                  <Link className="mt-4 inline-flex text-sm font-semibold text-primary underline-offset-2 hover:underline" to={`/applications/${id}/stats?tab=recruitment`}>Open recruitment details</Link>
                </section>

                <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="title-3">Job and agreed price</h2>
                      <p className="mt-1 text-sm text-muted">The selected job and the price recorded for this application.</p>
                    </div>
                    {!data.selectedJobPostingId && preferences.length > 0 && (
                      <Button size="sm" onClick={() => setPostingOpen(true)}>Choose the final job</Button>
                    )}
                  </div>
                  <div className="mt-4 rounded-lg border border-line p-3">
                    <p className="text-sm font-semibold text-fg">{data.selectedJobPosting?.jobTitle?.name || 'Job not selected'}</p>
                    {data.selectedJobPosting?.demand?.link && <p className="mt-1 text-sm text-muted">{data.selectedJobPosting.demand.link.company?.name} · {data.selectedJobPosting.demand.link.agency?.name}</p>}
                  </div>
                  {preferences.length > 0 && (
                    <details open className="mt-3 rounded-lg border border-line bg-surface">
                      <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-fg">Job preferences ({preferences.length})</summary>
                      <div className="divide-y divide-line border-t border-line px-5">
                        {preferences.slice().sort((a, b) => a.preferenceOrder - b.preferenceOrder).map((item: any) => (
                          <div key={item.jobPostingId} className="flex flex-wrap items-center gap-3 py-3">
                            <span className="shrink-0 text-sm font-medium text-muted">Job choice {item.preferenceOrder}</span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-fg">{item.jobPosting?.jobTitle?.name || 'Job posting'}</p>
                              <p className="mt-1 text-sm text-muted">{item.jobPosting?.demand?.link?.company?.name || '—'} · {item.jobPosting?.demand?.link?.agency?.name || '—'}</p>
                            </div>
                            <span className="text-sm text-muted">{data.selectedJobPostingId ? (item.jobPostingId === data.selectedJobPostingId ? 'Selected' : 'Not selected') : 'Pending'}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="border-b border-line py-3">
                      <dt className="caption-5 text-muted">Base job price</dt>
                      <dd className="body-5 mt-1">{data.agreedBaseAmount != null ? <Money amount={data.agreedBaseAmount} currency={data.currency} /> : '—'}</dd>
                    </div>
                    <div className="border-b border-line py-3">
                      <dt className="caption-5 text-muted">Total payable</dt>
                      <dd className="body-5 mt-1">{priced ? <Money amount={summary?.totalPayable ?? data.agreedTotalSnapshot} currency={data.currency} /> : unpriced}</dd>
                    </div>
                  </dl>
                  {(data.priceComponents ?? []).length > 0 && (
                    <div className="mt-3 border-t border-line pt-2">
                      <h3 className="text-sm font-semibold text-fg">Price breakdown</h3>
                      <dl className="mt-2 divide-y divide-line">
                        {data.priceComponents.map((item: any) => (
                          <div key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                            <dt className="text-muted">{item.componentName}</dt>
                            <dd className="font-medium text-fg"><Money amount={item.amount} currency={item.currency} /></dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="title-3">Expenses the applicant pays</h2>
                      <p className="mt-1 text-sm text-muted">Paid on top of the agreed job price.</p>
                    </div>
                    <Link className="text-sm font-semibold text-primary underline-offset-2 hover:underline" to={`/applications/${id}/stats?tab=finance`}>View finance</Link>
                  </div>
                  {charges.length ? (
                    <dl className="mt-3 divide-y divide-line border-t border-line">
                      {charges.map((charge: any) => (
                        <div key={charge.id} className="flex flex-wrap justify-between gap-2 py-3">
                          <dt className="text-sm text-fg">{charge.description}<span className="ml-2 text-xs text-muted">{statusLabel(charge.status)}</span></dt>
                          <dd className="text-sm font-medium text-fg"><Money amount={charge.amount} currency={charge.currency} /></dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-3 text-sm text-muted">None.</p>
                  )}
                  <div className="mt-3 flex justify-between gap-3 border-t border-line pt-3 text-sm">
                    <span className="text-muted">Approved total</span>
                    <Money amount={summary?.additionalCharges ?? 0} currency={data.currency} />
                  </div>
                </section>
              </div>
            )}

            {active.key === 'documents' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-fg">Documents</h2>
                    <p className="mt-1 text-sm text-muted">Manage this application's documents and uploaded files.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setCandidateDocumentOpen(true)}>Link existing</Button>
                    <Button size="sm" onClick={() => setDocumentOpen(true)}>Upload document</Button>
                  </div>
                </div>

                                <div className="rounded-xl border border-line bg-surface p-4">
                  <p className="title-4">{documentSummary.complete} of {documentSummary.required.length} required documents complete</p>
                  {documentSummary.needsAttention.length > 0 && <ul className="mt-2 space-y-1 body-6 text-muted">
                    {documentSummary.needsAttention.map(({ label, reason }) => <li key={label}>{label} — {reason}</li>)}
                  </ul>}
                </div>

                {documents.length ? (
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                    {documents.map((doc: any) => {
                      const expired = Boolean(doc.expiryDate && String(doc.expiryDate).slice(0, 10) < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' }));
                      return (
                        <article key={doc.id} className="flex flex-wrap items-start gap-3 p-4">
                          {doc.storedFileId && <DocumentThumbnail fileId={doc.storedFileId} mimeType={doc.storedFile?.mimeType} title={doc.documentType} onClick={() => setPreviewDocument(doc)} />}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-fg">{doc.documentType}</h3>{doc.expiryDate && <span className="rounded-md bg-surface px-2">{validityLabel(doc.expiryDate)}</span>}
                              {doc.isCurrent && <span className="rounded-full bg-soft-matcha px-2 py-0.5 text-sm font-medium text-primary">Current</span>}
                              {expired ? <StatusBadge value="EXPIRED" /> : doc.verificationStatus && <StatusBadge value={doc.verificationStatus} />}
                            </div>
                            <p className="mt-1 text-sm leading-5 text-muted">{[doc.documentNumber ? `Number: ${doc.documentNumber}` : null, `Version ${doc.versionNumber}`, `Source: ${doc.source}`].filter(Boolean).join(' · ')}</p>
                            <p className="mt-1 text-sm text-muted">Issued: {dateOnly(doc.issueDate)} · Expires: {dateOnly(doc.expiryDate)}</p>
                          </div>
                          {doc.storedFileId && (
                            <div className="flex shrink-0 flex-wrap gap-1">
                              <Button size="sm" variant="ghost" onClick={() => setPreviewDocument(doc)}>Preview</Button>
                              <Button size="sm" variant="ghost" onClick={() => void downloadFile(doc.storedFileId, doc.storedFile?.originalFileName || doc.documentType).catch((err) => setActionError(errorText(err)))}>Download</Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : <EmptyState title="No documents yet." hint="Upload a document or link one from the applicant's existing records." />}
              </div>
            )}

            {active.key === 'recruitment' && (
              <div className="space-y-6">
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-fg">Interviews</h2>
                      <p className="mt-1 text-sm text-muted">Schedule interviews and record their results.</p>
                    </div>
                    <Button size="sm" onClick={() => setInterviewOpen(true)}>Schedule interview</Button>
                  </div>
                  {interviews.length ? (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                      <DataTable headers={['Interview', 'Date', 'Result', 'Action']} minWidth="min-w-[36rem]">
                        {interviews.map((interview: any) => (
                          <tr key={interview.id} className="border-t border-line">
                            <td className="body-6 p-3">
                              <p className="font-semibold text-fg">{interview.roundType}</p>
                              <p className="mt-1 text-sm text-muted">{postingLabel(interview.jobPostingId)}</p>
                            </td>
                            <td className="body-6 p-3">
                              <p>{dateTime(interview.scheduledAt)}</p>
                              {interview.completedAt && <p className="mt-1 text-sm text-muted">Completed: {dateTime(interview.completedAt)}</p>}
                            </td>
                            <td className="body-6 p-3">
                              {interview.result || 'Pending'}
                              {interview.notes && <p className="mt-1 text-sm text-muted">{interview.notes}</p>}
                            </td>
                            <td className="body-6 p-3"><InterviewUpdateDialog interview={interview} onSaved={reload} /></td>
                          </tr>
                        ))}
                      </DataTable>
                    </div>
                  ) : <div className="mt-4"><EmptyState title="No interviews recorded." hint="Schedule an interview when the applicant is ready." /></div>}
                </section>

                <section className="border-t border-line pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-fg">Travel</h2>
                      <p className="mt-1 text-sm text-muted">Track the applicant's journey from Nepal to joining the company.</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="body-6 text-muted">{travelProgress(data.deployment)}</span>
                      <Button size="sm" variant="secondary" onClick={() => setDeploymentOpen(true)}>Update</Button>
                    </div>
                  </div>

                  <div className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface px-4">
                    {[
                      { label: 'Sent to company', done: Boolean(data.deployment?.sentToCompanyAt), detail: data.deployment?.sentToCompanyAt ? `${dateTime(data.deployment.sentToCompanyAt)} · ${data.deployment.sentTo || 'Recipient not recorded'}` : 'Not recorded yet' },
                      { label: 'Departed Nepal', done: Boolean(data.deployment?.departedNepalAt), detail: data.deployment?.departedNepalAt ? `${dateTime(data.deployment.departedNepalAt)} · ${data.deployment.flightReference || 'No flight reference'}` : 'Not recorded yet' },
                      { label: 'Arrived', done: Boolean(data.deployment?.arrivedAt), detail: data.deployment?.arrivedAt ? dateTime(data.deployment.arrivedAt) : 'Not recorded yet' },
                      { label: 'Joined company', done: Boolean(data.deployment?.joinedCompanyAt), detail: data.deployment?.joinedCompanyAt ? dateTime(data.deployment.joinedCompanyAt) : 'Not recorded yet' },
                    ].map((item) => (
                      <div key={item.label} className="flex flex-wrap items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-fg">{item.label}</p>
                          <p className="mt-1 text-sm text-muted">{item.detail}</p>
                        </div>
                        <span className={`shrink-0 text-sm font-medium ${item.done ? 'text-primary' : 'text-muted'}`}>{item.done ? 'Recorded' : 'Not recorded'}</span>
                      </div>
                    ))}
                  </div>

                  {data.deployment?.notes && (
                    <details className="mt-3 rounded-lg border border-line bg-surface">
                      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-fg">Travel notes</summary>
                      <p className="whitespace-pre-wrap border-t border-line px-4 py-3 text-sm text-muted">{data.deployment.notes}</p>
                    </details>
                  )}
                </section>
              </div>
            )}

            {active.key === 'finance' && (
              <div className="space-y-5">
                <section>
                  <h2 className="text-base font-semibold text-fg">Payment summary</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {[
                      { label: 'Total payable', value: priced ? summary?.totalPayable ?? data.agreedTotalSnapshot : null },
                      { label: 'Amount received', value: summary?.received },
                      { label: 'Remaining balance', value: priced ? summary?.outstanding : null },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
                        <p className="text-sm text-muted">{item.label}</p>
                        <p className="mt-2 text-lg font-semibold tabular-nums text-fg">{!priced && item.label !== 'Amount received' ? unpriced : item.value == null ? 'Unavailable' : <Money amount={item.value} currency={data.currency} />}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <div className="flex flex-wrap gap-2">
                  {!priced && !data.selectedJobPostingId && preferences.length > 0 && <Button size="sm" variant="secondary" onClick={() => setPostingOpen(true)}>Choose the final job</Button>}
                  <Button size="sm" disabled={!due.length} onClick={() => setPaymentOpen(true)}>Record payment</Button>
                  <Button size="sm" variant="secondary" onClick={() => setExpenseOpen(true)}>Add expense</Button>
                </div>
                {summary && !due.length && <p className="body-6 text-muted">{!priced ? 'Choose the final job, or add an expense the applicant pays back, before recording a payment.' : 'Nothing is due.'}</p>}

                <details open={installments.length <= 5} className="rounded-xl border border-line bg-surface">
                  <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-fg">Payment parts ({installments.length})</summary>
                  <div className="border-t border-line p-3">
                    {installments.length ? (
                      <DataTable headers={['Milestone', 'Amount', 'Due date', 'Milestone status', 'Payment', 'Action']} minWidth="min-w-[44rem]">
                        {installments.map((item: any) => (
                          <tr key={item.id} className="border-t border-line">
                            <td className="body-6 p-3"><p className="font-medium text-fg">{item.milestoneNameSnapshot}</p><p className="mt-1 text-sm text-muted">{item.triggerEventSnapshot || 'No trigger specified'} · {item.percentageSnapshot}%</p></td>
                            <td className="body-6 p-3"><Money amount={item.amountDue} currency={data.currency} /></td>
                            <td className="body-6 p-3">{dateOnly(item.dueDate)}</td>
                            <td className="body-6 p-3"><StatusBadge value={item.status} /></td>
                            <td className="body-6 p-3">{(() => { const p = paymentProgress(item.amountDue, installmentPaidCents(item)); return <span className={p.tone}>{p.label}</span>; })()}</td>
                            <td className="body-6 p-3">{item.triggeredAt ? <span className="text-sm text-muted">Triggered</span> : <InstallmentTriggerDialog installment={item} onSaved={reload} />}</td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : <div><EmptyState title="No payment parts yet." hint="They are created automatically with the first payment." />{priced && !data.paymentPlan && <Button size="sm" variant="ghost" onClick={() => void createPaymentPlan()}>Create them now</Button>}</div>}
                  </div>
                </details>

                <details open={payments.length <= 5} className="rounded-xl border border-line bg-surface">
                  <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-fg">Payments received ({payments.length})</summary>
                  <div className="border-t border-line p-3">
                    {payments.length ? (
                      <DataTable headers={['Received', 'Amount', 'Payment details', 'Receipt']} minWidth="min-w-[36rem]">
                        {payments.map((payment: any) => (
                          <tr key={payment.id} className="border-t border-line">
                            <td className="body-6 p-3">{dateTime(payment.receivedAt)}</td>
                            <td className="body-6 p-3 font-semibold"><Money amount={payment.amountReceived} currency={payment.currency} /></td>
                            <td className="body-6 p-3">
                              <p>{payment.paymentMethod || '—'}</p>
                              <p className="mt-1 text-sm text-muted">{payment.transactionReference || 'No reference'}</p>
                              {(payment.allocations ?? []).map((allocation: any, index: number) => {
                                const label = allocation.installmentId
                                  ? installments.find((item: any) => item.id === allocation.installmentId)?.milestoneNameSnapshot
                                  : charges.find((item: any) => item.id === allocation.additionalChargeId)?.description;
                                return <p key={index} className="mt-1 text-sm text-muted">{label || 'Obligation'}: {data.currency} {allocation.amount}</p>;
                              })}
                            </td>
                            <td className="body-6 p-3">{payment.receiptFileId ? <Button size="sm" variant="ghost" onClick={() => void downloadFile(payment.receiptFileId, 'receipt')}>Download</Button> : '—'}</td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : <EmptyState title="No payments recorded." />}
                  </div>
                </details>

                <details open={expenseRows.length <= 5} className="rounded-xl border border-line bg-surface">
                  <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-fg">Expenses ({expenseRows.length})</summary>
                  <div className="@container border-t border-line p-3">
                    {expensesError && <ErrorState message={expensesError} retry={reloadExpenses} />}
                    {expenseRows.length ? (
                      <DataTable headers={['Expense', 'Amount', ...(isCeo ? ['Company paid'] : []), 'Applicant pays back']} minWidth="data-table-fit">
                        {expenseRows.map(({ expense, charge }) => (
                          <tr key={expense ? `e${expense.id}` : `c${charge.id}`} className="border-t border-line">
                            <td className="body-6"><p className="font-medium text-fg">{(expense ?? charge).description}</p><p className="text-sm text-muted">{[displayDate(expense?.expenseDate ?? charge.chargedAt, Boolean(expense)), expense?.payee].filter(Boolean).join(' · ')}</p></td>
                            <td data-label="Amount" className="body-6 whitespace-nowrap"><Money amount={(expense ?? charge).amount} currency={(expense ?? charge).currency} /></td>
                            {isCeo && <td data-label="Company paid" className="body-6">{!expense ? '—' : expense.paymentStatus.toUpperCase() === 'PAID' ? 'Paid' : <div>Not yet<Button size="sm" variant="ghost" onClick={() => setPaidExpenseId(expense.id)}>Mark paid</Button></div>}</td>}
                            <td data-label="Pays back" className="body-6">{!charge ? <div>No<Button size="sm" variant="ghost" onClick={() => void chargeExpense(expense.id)}>Charge applicant</Button></div>
                              : ['APPROVED', 'PAID'].includes(charge.status) ? <div><Money amount={installmentPaidCents(charge) / 100} currency={charge.currency} /> of <Money amount={charge.amount} currency={charge.currency} /> received{charge.status === 'APPROVED' && !charge.allocations?.length && <ChargeStatusDialog charge={charge} onSaved={reloadFinance} />}</div>
                                : <div>{charge.status === 'PENDING' ? 'Waiting for approval' : 'Not charged'}<ChargeStatusDialog charge={charge} onSaved={reloadFinance} /></div>}</td>
                          </tr>
                        ))}
                      </DataTable>
                    ) : !expensesError && <EmptyState title="No expenses recorded." />}
                  </div>
                </details>

                {isCeo && (
                  <>
                    <details className="rounded-xl border border-line bg-surface">
                      <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-fg">
                        Settlement and refunds{data.settlement?.status ? ` · ${statusLabel(data.settlement.status)}` : ''}
                      </summary>
                      <div className="space-y-4 border-t border-line p-4">
                        {data.settlement ? (
                          <>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {[
                                { label: 'Total received', value: data.settlement.totalReceivedSnapshot },
                                { label: 'Deductions', value: data.settlement.totalDeductions },
                                { label: 'Refund due', value: data.settlement.refundDue },
                                { label: 'Refunds paid', value: (refundsPaid / 100).toFixed(2) },
                                { label: 'Remaining refund', value: (refundRemaining / 100).toFixed(2) },
                              ].map((item) => (
                                <div key={item.label}><p className="text-sm text-muted">{item.label}</p><p className="mt-1 text-sm font-semibold text-fg"><Money amount={item.value} currency={data.settlement.currency} /></p></div>
                              ))}
                            </div>
                            <p className="text-sm text-muted">Reason: {data.settlement.reason}</p>
                            {(data.settlement.lines ?? []).length > 0 && (
                              <DataTable headers={['Deduction', 'Description', 'Amount']}>
                                {data.settlement.lines.map((line: any) => (
                                  <tr key={line.id} className="border-t border-line">
                                    <td className="body-6 p-3">{line.deductionType}</td>
                                    <td className="body-6 p-3">{line.description}</td>
                                    <td className="body-6 p-3"><Money amount={line.retainedAmount} currency={line.currency} /></td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                            {(data.settlement.refunds ?? []).length > 0 && (
                              <DataTable headers={['Refunded', 'Amount', 'Method', 'Reference']}>
                                {data.settlement.refunds.map((refund: any) => (
                                  <tr key={refund.id} className="border-t border-line">
                                    <td className="body-6 p-3">{dateTime(refund.refundedAt)}</td>
                                    <td className="body-6 p-3"><Money amount={refund.amountRefunded} currency={refund.currency} /></td>
                                    <td className="body-6 p-3">{refund.paymentMethod || '—'}</td>
                                    <td className="body-6 p-3">{refund.transactionReference || '—'}</td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                            <div className="flex flex-wrap gap-2">
                              {data.settlement.status === 'DRAFT' && <Button size="sm" variant="secondary" onClick={() => setSettlementOpen(true)}>Edit draft</Button>}
                              {data.settlement.status === 'DRAFT' && <Button size="sm" onClick={() => void approveSettlement(data.settlement.id)}>Approve refund calculation</Button>}
                              {data.settlement.status === 'APPROVED' && <Button size="sm" onClick={() => setRefundOpen(true)}>Record refund</Button>}
                            </div>
                          </>
                        ) : (
                          <div>
                            <EmptyState title="No refund calculation recorded." hint="Prepare a refund calculation after receipts are reviewed." />
                            <div className="mt-3"><Button size="sm" onClick={() => setSettlementOpen(true)}>Prepare refund calculation</Button></div>
                          </div>
                        )}
                      </div>
                    </details>

                    <details className="rounded-xl border border-line bg-surface">
                      <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-fg">Referral partner payment</summary>
                      <p className="px-4 pb-3 text-sm">{referralPartner?.name || "No referral partner"}</p>
                      <div className="space-y-4 border-t border-line p-4">
                        {data.commission ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div><p className="text-sm text-muted">Agreed commission</p><p className="mt-1 text-lg font-semibold text-fg"><Money amount={data.commission.agreedAmount} currency={data.commission.currency} /></p></div>
                              <StatusBadge value={data.commission.status} />
                            </div>
                            <div className="flex flex-wrap gap-6 text-sm"><div><p className="text-sm text-muted">Paid</p><Money amount={(commissionPaidCents(data.commission) / 100).toFixed(2)} currency={data.commission.currency} /></div><div><p className="text-sm text-muted">Remaining</p>{commissionNeedsReview(data.commission) ? <span className="text-danger">Review required: payouts in another currency or above the agreed amount</span> : <Money amount={(Math.max(centsOf(data.commission.agreedAmount) - commissionPaidCents(data.commission), 0) / 100).toFixed(2)} currency={data.commission.currency} />}</div></div>
                            <Button size="sm" onClick={() => setCommissionPaymentOpen(true)}>Record agent payment</Button>
                            {(data.commission.payments ?? []).length > 0 && (
                              <DataTable headers={['Paid', 'Amount', 'Method', 'Reference']}>
                                {data.commission.payments.map((payment: any) => (
                                  <tr key={payment.id} className="border-t border-line">
                                    <td className="body-6 p-3">{dateTime(payment.paidAt)}</td>
                                    <td className="body-6 p-3"><Money amount={payment.amountPaid} currency={payment.currency} /></td>
                                    <td className="body-6 p-3">{payment.paymentMethod || '—'}</td>
                                    <td className="body-6 p-3">{payment.transactionReference || '—'}</td>
                                  </tr>
                                ))}
                              </DataTable>
                            )}
                          </>
                        ) : (
                          <div>
                            <EmptyState title="No agent payment recorded." hint="Referral agent payments are visible to CEO users only." />
                            {data.referralPartnerId && <div className="mt-3"><Button size="sm" onClick={() => setCommissionOpen(true)}>Set agent payment</Button></div>}
                          </div>
                        )}
                      </div>
                    </details>
                  </>
                )}
              </div>
            )}
          </TabPanel>
        </section>

      {previewDocument?.storedFileId && <DocumentPreview fileId={previewDocument.storedFileId} title={previewDocument.documentType} onClose={() => setPreviewDocument(null)} />}

      <ApiFormDialog
        open={statusOpen}
        form={{
          title: 'Change status',
          path: `/intake/applications/${id}/status`,
          method: 'PATCH',
          reason: true,
          fields: [
            { name: 'status', label: 'Status', type: 'select', required: true, options: APPLICATION_STATUSES.filter(value => isCeo || !value.startsWith('CLOSED_')).map(value => ({ value, label: statusLabel(value) })) },
            { name: 'holdReason', label: 'Hold reason' },
            ...(isCeo ? [{ name: 'unpaidApproval', label: 'Why close with unpaid parts? (Completed only)' }, { name: 'noRefundReason', label: 'Why is no refund due? (Not successful only)' }] : []),
          ],
        }}
        initial={{ status: data.status, holdReason: data.holdReason }}
        onClose={() => setStatusOpen(false)}
        onSaved={reload}
      />

      <ApiFormDialog
        open={postingOpen}
        form={{
          title: 'Select job',
          path: `/intake/applications/${id}/select-posting`,
          fields: [{ name: 'jobPostingId', label: 'Preferred job', type: 'select', required: true, options: preferences.map((item: any) => ({ value: String(item.jobPostingId), label: item.jobPosting?.jobTitle?.name || '-' })) }],
        }}
        onClose={() => setPostingOpen(false)}
        onSaved={reload}
      />

      {passportOpen && <ApplicationPassportDialog applicationId={id} candidateId={data.candidateId} selectedId={data.usedPassportId} onClose={() => setPassportOpen(false)} onSaved={() => { setPassportOpen(false); reload(); }} />}
      {documentOpen && <DocumentUploadDialog applicationId={id} onClose={() => setDocumentOpen(false)} onSaved={() => { setDocumentOpen(false); reload(); }} />}

      <ApiFormDialog
        open={candidateDocumentOpen}
        form={{
          title: 'Link applicant document',
          path: `/intake/applications/${id}/candidate-documents`,
          fields: [
            { name: 'candidateDocumentId', label: 'Applicant document', type: 'select', required: true, optionsResource: { resource: 'candidate-documents', label: (row: any) => `${row.documentType} · version ${row.versionNumber}`, params: { candidateId: data.candidateId } } },
            { name: 'purpose', label: 'Purpose' },
          ],
        }}
        onClose={() => setCandidateDocumentOpen(false)}
        onSaved={reload}
      />

      <ApiFormDialog
        open={interviewOpen}
        form={{
          title: 'Schedule interview',
          path: `/intake/applications/${id}/interviews`,
          fields: [
            { name: 'jobPostingId', label: 'Job', type: 'select', required: true, options: preferences.map((item: any) => ({ value: String(item.jobPostingId), label: item.jobPosting?.jobTitle?.name || '-' })) },
            { name: 'roundType', label: 'Round', required: true },
            { name: 'scheduledAt', label: 'Scheduled at', required: true, type: 'datetime' },
            { name: 'result', label: 'Result' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ],
        }}
        onClose={() => setInterviewOpen(false)}
        onSaved={reload}
      />

      {deploymentOpen && <DeploymentDialog applicationId={id} deployment={data.deployment} onClose={() => setDeploymentOpen(false)} onSaved={() => { setDeploymentOpen(false); reload(); }} />}

      {paymentOpen && (
        <PaymentDialog
          applicationId={id}
          onClose={() => setPaymentOpen(false)}
          onSaved={() => { setPaymentOpen(false); reload(); reloadSummary(); }}
        />
      )}

      {expenseOpen && <ExpenseDialog isCeo={isCeo} applicationId={id} currency={data.currency} onClose={() => setExpenseOpen(false)} onSaved={reloadFinance} />}

      {paidExpenseId !== null && <ExpensePaidDialog expenseId={paidExpenseId} onClose={() => setPaidExpenseId(null)} onSaved={reloadExpenses} />}

      {isCeo && (
        <>
          {settlementOpen && <SettlementDraftDialog applicationId={id} currency={data.currency} received={summary?.received ?? '0'} settlement={data.settlement} onClose={(saved) => { setSettlementOpen(false); if (saved) { reload(); reloadSummary(); } }} />}
          <ApiFormDialog
            open={refundOpen}
            form={{
              title: 'Record refund',
              path: '/finance/refund-payments',
              fields: [
                { name: 'settlementId', label: 'Refund calculation', type: 'hidden' },
                { name: 'amountRefunded', label: 'Amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'paymentMethod', label: 'Payment method' },
                { name: 'transactionReference', label: 'Transaction reference' },
                { name: 'refundedAt', label: 'Refunded at', type: 'datetime' },
              ],
            }}
            initial={{ settlementId: data.settlement?.id, currency: data.settlement?.currency }}
            onClose={() => setRefundOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
          <ApiFormDialog
            open={commissionOpen}
            form={{
              title: 'Set agent payment',
              path: '/finance/commissions',
              fields: [
                { name: 'applicationId', label: 'Application', type: 'hidden' },
                { name: 'referralPartnerId', label: 'Partner', type: 'hidden' },
                { name: 'agreedAmount', label: 'Agreed amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'notes', label: 'Notes', type: 'textarea' },
              ],
            }}
            initial={{ applicationId: id, referralPartnerId: data.referralPartnerId, currency: data.currency }}
            onClose={() => setCommissionOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
          <ApiFormDialog
            open={commissionPaymentOpen}
            form={{
              title: 'Record referral payment',
              path: `/finance/commissions/${data.commission?.id}/payments`,
              fields: [
                { name: 'amountPaid', label: 'Amount', type: 'number', required: true },
                { name: 'currency', label: 'Currency', required: true },
                { name: 'paymentMethod', label: 'Payment method' },
                { name: 'transactionReference', label: 'Transaction reference' },
                { name: 'paidAt', label: 'Paid at', type: 'datetime' },
              ],
            }}
            initial={{ currency: data.commission?.currency }}
            onClose={() => setCommissionPaymentOpen(false)}
            onSaved={() => { reload(); reloadSummary(); }}
          />
        </>
      )}
    </div>
  );
}
