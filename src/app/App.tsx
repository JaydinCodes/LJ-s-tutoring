import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { routeRedirects } from './routeManifest';

const AdminAllocationsRoute = lazy(() => import('../features/admin/AdminAllocationsRoute').then((module) => ({ default: module.AdminAllocationsRoute })));
const AdminAssignmentsRoute = lazy(() => import('../features/admin/AdminAssignmentsRoute').then((module) => ({ default: module.AdminAssignmentsRoute })));
const AdminClassesRoute = lazy(() => import('../features/admin/AdminClassesRoute').then((module) => ({ default: module.AdminClassesRoute })));
const AdminActionCentreRoute = lazy(() => import('../features/admin/AdminActionCentre').then((module) => ({ default: module.AdminActionCentreRoute })));
const AdminDashboardRoute = lazy(() => import('../features/admin/AdminDashboardRoute').then((module) => ({ default: module.AdminDashboardRoute })));
const AdminApprovalsRoute = lazy(() => import('../features/admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminApprovalsRoute })));
const AdminAuditRoute = lazy(() => import('../features/admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminAuditRoute })));
const AdminAiGradingRoute = lazy(() => import('../features/assignments/AssignmentMarkingWorkspace').then((module) => ({ default: module.AdminMarkingWorkspace })));
const AdminOpsRunbookRoute = lazy(() => import('../features/admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminOpsRunbookRoute })));
const AdminPrivacyRequestsRoute = lazy(() => import('../features/admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminPrivacyRequestsRoute })));
const AdminRetentionRoute = lazy(() => import('../features/admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminRetentionRoute })));
const AdminInvoicesRoute = lazy(() => import('../features/admin/AdminInvoicesRoute').then((module) => ({ default: module.AdminInvoicesRoute })));
const AdminCommunicationsRoute = lazy(() => import('../features/admin/AdminCommunicationsRoute').then((module) => ({ default: module.AdminCommunicationsRoute })));
const AdminSchedulingRoute = lazy(() => import('../features/scheduling/SchedulingRoutes').then((module) => ({ default: module.AdminSchedulingRoute })));
const AdminPaymentsRoute = lazy(() => import('../features/admin/AdminPaymentsRoute').then((module) => ({ default: module.AdminPaymentsRoute })));
const AdminPayrollRoute = lazy(() => import('../features/admin/AdminPayrollRoute').then((module) => ({ default: module.AdminPayrollRoute })));
const AdminReportsRoute = lazy(() => import('../features/admin/AdminReportsRoute').then((module) => ({ default: module.AdminReportsRoute })));
const AdminResultsRoute = lazy(() => import('../features/admin/AdminResultsRoute').then((module) => ({ default: module.AdminResultsRoute })));
const AdminStudentsRoute = lazy(() => import('../features/admin/AdminStudentsRoute').then((module) => ({ default: module.AdminStudentsRoute })));
const AdminTutorsRoute = lazy(() => import('../features/admin/AdminTutorsRoute').then((module) => ({ default: module.AdminTutorsRoute })));
const AdminUsersRoute = lazy(() => import('../features/admin/AdminAccountManagementRoute').then((module) => ({ default: module.AdminAccountManagementRoute })));
const AdminLearningContentRoute = lazy(() => import('../features/admin/AdminLearningContentRoute').then((module) => ({ default: module.AdminLearningContentRoute })));
const AdminAssessmentManagementRoute = lazy(() => import('../features/admin/AdminAssessmentManagementRoute').then((module) => ({ default: module.AdminAssessmentManagementRoute })));
const LoginRoute = lazy(() => import('../features/auth/LoginRoute').then((module) => ({ default: module.LoginRoute })));
const NgoReportsRoute = lazy(() => import('../features/ngo/NgoReportsRoute').then((module) => ({ default: module.NgoReportsRoute })));
const OnboardingRoute = lazy(() => import('../features/onboarding/OnboardingRoute').then((module) => ({ default: module.OnboardingRoute })));
const ParentReportsRoute = lazy(() => import('../features/parents/ParentReportsRoute').then((module) => ({ default: module.ParentReportsRoute })));
const StudentAssignmentDetailRoute = lazy(() => import('../features/students/StudentAssignmentDetailRoute').then((module) => ({ default: module.StudentAssignmentDetailRoute })));
const StudentAssignmentsRoute = lazy(() => import('../features/students/StudentAssignmentsRoute').then((module) => ({ default: module.StudentAssignmentsRoute })));
const StudentCareersRoute = lazy(() => import('../features/students/StudentCareersRoute').then((module) => ({ default: module.StudentCareersRoute })));
const StudentDashboardRoute = lazy(() => import('../features/students/StudentDashboardRoute').then((module) => ({ default: module.StudentDashboardRoute })));
const StudentResultDetailRoute = lazy(() => import('../features/students/StudentResultsRoute').then((module) => ({ default: module.StudentResultDetailRoute })));
const StudentResultsRoute = lazy(() => import('../features/students/StudentResultsRoute').then((module) => ({ default: module.StudentResultsRoute })));
const StudentResultsSubjectRoute = lazy(() => import('../features/students/StudentResultsRoute').then((module) => ({ default: module.StudentResultsSubjectRoute })));
const StudentCommunityRoute = lazy(() => import('../features/students/StudentSupportRoutes').then((module) => ({ default: module.StudentCommunityRoute })));
const StudentReportsRoute = lazy(() => import('../features/students/StudentSupportRoutes').then((module) => ({ default: module.StudentReportsRoute })));
const StudentTutorSessionsRoute = lazy(() => import('../features/students/StudentSupportRoutes').then((module) => ({ default: module.StudentTutorSessionsRoute })));
const StudentSettingsRoute = lazy(() => import('../features/settings/PortalSettingsRoute').then((module) => ({ default: () => <PortalSettingsRoute role="student" /> })));
const TutorClassesRoute = lazy(() => import('../features/tutors/TutorClassesRoute').then((module) => ({ default: module.TutorClassesRoute })));
const TutorAssignmentsRoute = lazy(() => import('../features/tutors/TutorAssignmentsRoute').then((module) => ({ default: module.TutorAssignmentsRoute })));
const TutorDashboardRoute = lazy(() => import('../features/tutors/TutorDashboardRoute').then((module) => ({ default: module.TutorDashboardRoute })));
const TutorLearnerBriefRoute = lazy(() => import('../features/tutors/TutorLearnerBriefRoute').then((module) => ({ default: module.TutorLearnerBriefRoute })));
const TutorLearningRoute = lazy(() => import('../features/tutors/TutorLearningRoute').then((module) => ({ default: module.TutorLearningRoute })));
const TutorReportsRoute = lazy(() => import('../features/tutors/TutorOperationsRoutes').then((module) => ({ default: module.TutorReportsRoute })));
const TutorRiskRoute = lazy(() => import('../features/tutors/TutorOperationsRoutes').then((module) => ({ default: module.TutorRiskRoute })));
const TutorSessionsRoute = lazy(() => import('../features/tutors/TutorOperationsRoutes').then((module) => ({ default: module.TutorSessionsRoute })));
const TutorSchedulingRoute = lazy(() => import('../features/scheduling/SchedulingRoutes').then((module) => ({ default: module.TutorSchedulingRoute })));
const TutorSubmissionsRoute = lazy(() => import('../features/tutors/TutorSubmissionsRoute').then((module) => ({ default: module.TutorSubmissionsRoute })));
const TutorResultsRoute = lazy(() => import('../features/tutors/TutorSubmissionsRoute').then((module) => ({ default: module.TutorResultsRoute })));
const PortalSettingsRoute = lazy(() => import('../features/settings/PortalSettingsRoute').then((module) => ({ default: module.PortalSettingsRoute })));
const AboutRoute = lazy(() => import('./routes/PublicRoutes').then((module) => module.withPublicStyles({ default: module.AboutRoute })));
const PrivacyRoute = lazy(() => import('./routes/PublicRoutes').then((module) => module.withPublicStyles({ default: module.PrivacyRoute })));
const ProgramsRoute = lazy(() => import('./routes/PublicRoutes').then((module) => module.withPublicStyles({ default: module.ProgramsRoute })));
const PublicHomeRoute = lazy(() => import('./routes/PublicRoutes').then((module) => module.withPublicStyles({ default: module.PublicHomeRoute })));
const TermsRoute = lazy(() => import('./routes/PublicRoutes').then((module) => module.withPublicStyles({ default: module.TermsRoute })));
const NotFoundRoute = lazy(() => import('./routes/NotFoundRoute').then((module) => ({ default: module.NotFoundRoute })));
// Vite library builds emit this CSS separately but do not automatically
// attach a <link> for CSS imported by lazy route chunks. Load it before any
// learning page renders; other pages do not pay for this stylesheet.
// In Vite dev, native CSS imports/HMR already load it.
let studentLearningCssPromise: Promise<void> | null = null;
function ensureStudentLearningCss(): Promise<void> {
  if (import.meta.env.DEV) return Promise.resolve();
  if (!studentLearningCssPromise) {
    studentLearningCssPromise = new Promise<void>((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/react-app-dist/student-learning.css';
      link.dataset.odysseusLearningStyles = 'true';
      link.onload = () => resolve();
      link.onerror = () => {
        studentLearningCssPromise = null;
        link.remove();
        reject(new Error('Student learning stylesheet could not be loaded'));
      };
      document.head.appendChild(link);
    });
  }
  return studentLearningCssPromise;
}

function loadWithStudentLearningCss<T>(importer: () => Promise<T>): Promise<T> {
  // Download CSS and the route module together, but wait for both before
  // rendering so navigating from the dashboard never flashes unstyled lessons.
  return Promise.all([ensureStudentLearningCss(), importer()]).then(([, route]) => route);
}

const StudentLearningRoute = lazy(() =>
  loadWithStudentLearningCss(() => import('../features/learning/StudentLearningRoute'))
    .then((module) => ({
      default: module.StudentLearningRoute,
    }))
);
const StudentDiagnosticRoute = lazy(() =>
  loadWithStudentLearningCss(() => import('../features/learning/StudentDiagnosticRoute'))
    .then((module) => ({
      default: module.StudentDiagnosticRoute,
    }))
);
const StudentActivityRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentActivityRoute')).then((module) => ({ default: module.StudentActivityRoute })));
const StudentIndependentPracticeRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentIndependentPracticeRoute')).then((module) => ({ default: module.StudentIndependentPracticeRoute })));
const StudentLearningTopicRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentLearningTopicRoute')).then((module) => ({ default: module.StudentLearningTopicRoute })));
const StudentLearningLessonRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentLearningLessonRoute')).then((module) => ({ default: module.StudentLearningLessonRoute })));
const StudentLearningBridgeRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentLearningBridgeRoute')).then((module) => ({ default: module.StudentLearningBridgeRoute })));
const StudentAssessmentIntroductionRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentAssessmentRoutes')).then((module) => ({ default: module.StudentAssessmentIntroductionRoute })));
const StudentAssessmentSessionRoute = lazy(() => loadWithStudentLearningCss(() => import('../features/learning/StudentAssessmentRoutes')).then((module) => ({ default: module.StudentAssessmentSessionRoute })));
function RouteLoadingFallback() {
  return (
    <main className="min-h-screen bg-brand-parchment px-4 py-5 text-brand-obsidian dark:bg-slate-950 dark:text-brand-parchment" aria-busy="true">
      <div className="mx-auto grid max-w-[1720px] gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        <div className="hidden min-h-[calc(100vh-2.5rem)] rounded-3xl bg-brand-navy p-5 lg:block"><img className="h-14 w-14 object-contain" src="/assets/learning-studio/brand-mark.webp" width={56} height={56} alt="" /><div className="mt-8 space-y-3">{[0, 1, 2, 3, 4].map((item) => <div className="h-11 animate-pulse rounded-xl bg-white/10" key={item} />)}</div></div>
        <div className="min-w-0"><div className="h-20 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900" /><div className="mt-4 h-72 animate-pulse rounded-3xl bg-brand-navy" /><div className="mt-4 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((item) => <div className="h-36 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900" key={item} />)}</div><p className="sr-only" role="status">Preparing your Project Odysseus page</p></div>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<PublicHomeRoute />} />
          {routeRedirects.map((redirect) => <Route key={redirect.from} path={redirect.from} element={<Navigate to={redirect.to} replace />} />)}
        <Route path="/student/assignments/:assignmentId" element={<ProtectedRoute roles={['student']}><StudentAssignmentDetailRoute /></ProtectedRoute>} />
        <Route path="/student/results" element={<ProtectedRoute roles={['student']}><StudentResultsRoute /></ProtectedRoute>} />
        <Route path="/student/results/subjects/:subject" element={<ProtectedRoute roles={['student']}><StudentResultsSubjectRoute /></ProtectedRoute>} />
        <Route path="/student/results/:resultId" element={<ProtectedRoute roles={['student']}><StudentResultDetailRoute /></ProtectedRoute>} />
        <Route path="/about" element={<AboutRoute />} />
        <Route path="/programs" element={<ProgramsRoute />} />
        <Route path="/privacy" element={<PrivacyRoute />} />
        <Route path="/terms" element={<TermsRoute />} />
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/dashboard/login" element={<LoginRoute />} />
        <Route path="/onboarding/student" element={<OnboardingRoute role="student" />} />
        <Route path="/onboarding/tutor" element={<OnboardingRoute role="tutor" />} />
        <Route path="/dashboard/student" element={<ProtectedRoute roles={['student']}><StudentDashboardRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/assignments" element={<ProtectedRoute roles={['student']}><StudentAssignmentsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/assignments/:assignmentId" element={<ProtectedRoute roles={['student']}><StudentAssignmentDetailRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/progress" element={<ProtectedRoute roles={['student']}><StudentResultsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/results" element={<ProtectedRoute roles={['student']}><StudentResultsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/results/subjects/:subject" element={<ProtectedRoute roles={['student']}><StudentResultsSubjectRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/results/:resultId" element={<ProtectedRoute roles={['student']}><StudentResultDetailRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/careers" element={<ProtectedRoute roles={['student']}><StudentCareersRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/sessions" element={<ProtectedRoute roles={['student']}><StudentTutorSessionsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/community" element={<ProtectedRoute roles={['student']}><StudentCommunityRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/reports" element={<ProtectedRoute roles={['student']}><StudentReportsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/settings" element={<ProtectedRoute roles={['student']}><StudentSettingsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/parent/reports" element={<ProtectedRoute roles={['parent']}><ParentReportsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/ngo/reports" element={<ProtectedRoute roles={['ngo_partner']}><NgoReportsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboardRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/actions" element={<ProtectedRoute roles={['admin']}><AdminActionCentreRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/students" element={<ProtectedRoute roles={['admin']}><AdminStudentsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/users" element={<ProtectedRoute roles={['admin']}><AdminUsersRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/tutors" element={<ProtectedRoute roles={['admin']}><AdminTutorsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/allocations" element={<ProtectedRoute roles={['admin']}><AdminAllocationsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/classes" element={<ProtectedRoute roles={['admin']}><AdminClassesRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/assignments" element={<ProtectedRoute roles={['admin']}><AdminAssignmentsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/approvals" element={<ProtectedRoute roles={['admin']}><AdminApprovalsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/schedule" element={<ProtectedRoute roles={['admin']}><AdminSchedulingRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/communications" element={<ProtectedRoute roles={['admin']}><AdminCommunicationsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/invoices" element={<ProtectedRoute roles={['admin']}><AdminInvoicesRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/payments" element={<ProtectedRoute roles={['admin']}><AdminPaymentsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/payroll" element={<ProtectedRoute roles={['admin']}><AdminPayrollRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/reconciliation" element={<ProtectedRoute roles={['admin']}><Navigate to="/dashboard/admin/payments?view=receipts" replace /></ProtectedRoute>} />
        <Route path="/dashboard/admin/audit" element={<ProtectedRoute roles={['admin']}><AdminAuditRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/ai-grading" element={<ProtectedRoute roles={['admin']}><AdminAiGradingRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/privacy-requests" element={<ProtectedRoute roles={['admin']}><AdminPrivacyRequestsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/retention" element={<ProtectedRoute roles={['admin']}><AdminRetentionRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/results" element={<ProtectedRoute roles={['admin']}><AdminResultsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/learning-content" element={<ProtectedRoute roles={['admin']}><AdminLearningContentRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/assessments" element={<ProtectedRoute roles={['admin']}><AdminAssessmentManagementRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/ops-runbook" element={<ProtectedRoute roles={['admin']}><AdminOpsRunbookRoute /></ProtectedRoute>} />
        <Route path="/dashboard/admin/reports" element={<ProtectedRoute roles={['admin']}><AdminReportsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor" element={<ProtectedRoute roles={['tutor']}><TutorDashboardRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/learners/:studentId" element={<ProtectedRoute roles={['tutor']}><TutorLearnerBriefRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/classes" element={<ProtectedRoute roles={['tutor']}><TutorClassesRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/assignments" element={<ProtectedRoute roles={['tutor']}><TutorAssignmentsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/submissions" element={<ProtectedRoute roles={['tutor']}><TutorSubmissionsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/results" element={<ProtectedRoute roles={['tutor']}><TutorResultsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/sessions" element={<ProtectedRoute roles={['tutor']}><TutorSchedulingRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/session-reports" element={<ProtectedRoute roles={['tutor']}><TutorSessionsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/reports" element={<ProtectedRoute roles={['tutor']}><TutorReportsRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/learning" element={<ProtectedRoute roles={['tutor']}><TutorLearningRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/risk" element={<ProtectedRoute roles={['tutor']}><TutorRiskRoute /></ProtectedRoute>} />
        <Route path="/dashboard/tutor/settings" element={<ProtectedRoute roles={['tutor']}><PortalSettingsRoute role="tutor" /></ProtectedRoute>} />
<Route path="/dashboard/student/learning/activity/:activityCode" element={<ProtectedRoute roles={['student']}><StudentActivityRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/bridge/:skillCode" element={<ProtectedRoute roles={['student']}><StudentLearningBridgeRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/practice" element={<ProtectedRoute roles={['student']}><StudentIndependentPracticeRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/topic/:topicCode/lesson/:skillCode" element={<ProtectedRoute roles={['student']}><StudentLearningLessonRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/assessment/session/:sessionId" element={<ProtectedRoute roles={['student']}><StudentAssessmentSessionRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/assessment/:definitionId" element={<ProtectedRoute roles={['student']}><StudentAssessmentIntroductionRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/topic/:topicCode" element={<ProtectedRoute roles={['student']}><StudentLearningTopicRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning" element={<ProtectedRoute roles={['student']}><StudentLearningRoute /></ProtectedRoute>} />
        <Route path="/dashboard/student/learning/diagnostic/:diagnosticCode" element={<ProtectedRoute roles={['student']}><StudentDiagnosticRoute /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundRoute />} />
        </Routes>
      </Suspense>
  );
}
