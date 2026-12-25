import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { RequireAuth, RequireRole } from './auth/RequireAuth';
import { AppShell } from './components/AppShell';
import HomePage, { AttentionPage } from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import { CandidatesPage } from './pages/applicants/ApplicantsPage';
import { CandidateDetailPage } from './pages/applicants/ApplicantDetailPage';
import { ApplicationsPage } from './pages/applications/ApplicationsPage';
import { ApplicationDetailPage, ApplicationWorkspacePage } from './pages/applications/ApplicationDetailPage';
import { FinancePage } from './pages/finance/FinancePage';
import { UsersPage } from './pages/administration/UsersPage';
import { AuditPage } from './pages/administration/ActivityRecordPage';
import { AgenciesPage, CompaniesPage } from './pages/BusinessPages';
import { DemandDetailPage, DemandsPage } from './pages/DemandPages';
import RegisterApplicantPage from './pages/applicants/RegisterApplicantPage';
import InterviewsPage, { ScheduleInterviewsPage } from './pages/InterviewsPage';

function ApplicantRedirect() {
  const { id } = useParams();
  const { search, hash } = useLocation();
  return <Navigate replace to={'/candidates/' + encodeURIComponent(id ?? '') + search + hash} />;
}

function NotFound() {
  return (
    <div>
      <h1 className="heading-5">Page not found</h1>
      <p className="body-3 mt-2 text-muted">This page does not exist or has not been built yet.</p>
      <Link to="/" className="body-5 mt-4 inline-block underline">
        Back to home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} /><Route path="attention/:kind" element={<AttentionPage/>}/>
          <Route path="candidates" element={<CandidatesPage />} />
          <Route path="candidates/:id" element={<CandidateDetailPage />} />
          <Route path="applicants/:id" element={<ApplicantRedirect />} />
          <Route path="applicants" element={<Navigate to="/candidates" replace />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="interviews/schedule" element={<ScheduleInterviewsPage />} />
          <Route path="interviews" element={<InterviewsPage />} />
          <Route path="applications/:id" element={<ApplicationDetailPage />} />
          <Route path="applications/:id/stats" element={<ApplicationWorkspacePage />} />
          <Route path="intake" element={<RegisterApplicantPage />} />
          <Route path="countries" element={<Navigate to="/agencies?manageCountries=1" replace />} />
          <Route path="countries/:id" element={<Navigate to="/agencies?manageCountries=1" replace />} />
          <Route path="agencies/:agencyId/companies/:companyId" element={<CompaniesPage />} />
          <Route path="agencies" element={<AgenciesPage />} />
          <Route path="agencies/:id" element={<AgenciesPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route path="companies/:id" element={<CompaniesPage />} />
          <Route path="job-titles" element={<Navigate replace to="/demands" />} />
          <Route path="demands" element={<DemandsPage />} />
          <Route path="demands/:id" element={<DemandDetailPage />} />
          <Route path="agents" element={<Navigate to="/agencies" replace />} />
          <Route path="catalogue" element={<Navigate to="/demands" replace />} />
          <Route path="finance" element={<FinancePage />} />
          <Route path="users" element={<RequireRole role="CEO"><UsersPage /></RequireRole>} />
          <Route path="audit" element={<RequireRole role="CEO"><AuditPage /></RequireRole>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
