import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  FileText,
  Home,
  KeyRound,
  Link2,
  Plus,
  Receipt,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { recordAuditEvent } from '../../lib/audit/auditLog';
import { requireSupabase } from '../../lib/supabase/client';
import type { PaymentArrangement, RecordStatus } from '../../types/lms';
import { formatZar } from './adminFinanceRepository';
import { loadAdminStudentDetail } from './adminStudentDetailRepository';
import {
  formatPaymentArrangement,
  loadStudentDirectory,
  PAYMENT_ARRANGEMENT_OPTIONS,
  type StudentDirectoryRow,
} from './adminStudentsRepository';
import { assignTutorToStudent, deactivateTutorStudentAllocation } from './allocationManagementMutations';
import { financePrimary, financeSecondary } from './FinanceActionDialog';
import { GuardianDirectoryPanel } from './GuardianDirectoryPanel';
import {
  createGuardianRecord,
  deactivateGuardianLink,
  linkGuardianToStudent,
} from './guardianMutations';
import { archiveStudentProfile, updateStudentRecord } from './rosterMutations';
import { StudentAttendanceAcademicPanel, StudentFinanceHistoryPanel } from './StudentHistoryPanels';

const GRADE_OPTIONS = ['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'] as const;
const DEFAULT_SUBJECT_CHIPS = [
  'Mathematics',
  'Physical Sciences',
  'Life Sciences',
  'English',
  'Accounting',
  'Geography',
  'History',
] as const;

const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/75';
const th = 'px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300';
const td = 'px-3 py-3 text-sm align-top';

type DirectoryView = 'students' | 'guardians';
type WorkspaceTab = 'profile' | 'guardians' | 'tutors' | 'finance' | 'attendance';

interface AdminInviteStudentResponse {
  ok: true;
  mode: 'invite' | 'create' | 'resend_invite' | 'reset_student_password';
  role?: 'student' | 'tutor' | 'admin';
  userId: string;
  profileId: string;
  studentId?: string;
  inviteUrl?: string;
}

function generateTemporaryPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
}

async function extractFunctionError(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    if (context && typeof context.json === 'function') {
      const payload = await context.json().catch(() => null);
      if (payload?.error === 'duplicate_email') return 'A student or user account with this email already exists.';
      if (payload?.error === 'external_onboarding_frozen') return 'New account creation is currently paused for this environment.';
      if (payload?.error === 'invite_already_accepted') return 'This student has already signed in. Use password reset instead.';
      if (payload?.error) return payload.error.replace(/_/g, ' ');
    }
  }
  return error instanceof Error ? error.message : fallback;
}

function toggleListValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function AdminStudentsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadStudentDirectory, []);

  const [view, setView] = useState<DirectoryView>('students');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('profile');
  const [showCreateStudent, setShowCreateStudent] = useState(false);
  const [showCreateGuardian, setShowCreateGuardian] = useState(false);

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');

  // Simplified student onboarding form
  const [createStudentForm, setCreateStudentForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    grade: '',
    school: '',
    subjects: [] as string[],
    customSubject: '',
    ngoPartnerId: '',
    defaultHourlyRate: '',
    paymentArrangement: 'per_session' as PaymentArrangement,
    paymentArrangementNotes: '',
    enrolmentNotes: '',
    status: 'active' as RecordStatus,
    guardianId: '',
    guardianRelationship: 'parent',
    guardianIsBilling: true,
    parentName: '',
    parentContact: '',
  });

  // Simplified guardian/household creation form
  const [createGuardianForm, setCreateGuardianForm] = useState({
    fullName: '',
    householdName: '',
    email: '',
    phone: '',
    billingAddress: '',
    communicationPreference: 'email',
    notes: '',
    status: 'active' as RecordStatus,
    linkStudentIds: [] as string[],
    relationshipType: 'parent',
    isPrimary: true,
    isBillingRecipient: true,
    canReceiveReports: true,
  });

  // Selected student edit form
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    grade: '',
    school: '',
    subjects: [] as string[],
    customSubject: '',
    parentName: '',
    parentContact: '',
    ngoPartnerId: '',
    defaultHourlyRate: '',
    paymentArrangement: 'per_session' as PaymentArrangement,
    paymentArrangementNotes: '',
    enrolmentNotes: '',
    status: 'active' as RecordStatus,
  });

  // Link existing guardian form inside student workspace
  const [guardianLinkForm, setGuardianLinkForm] = useState({
    guardianId: '',
    relationshipType: 'parent',
    isPrimary: true,
    isBillingRecipient: true,
    canReceiveReports: true,
  });

  // Inline tutor allocation form inside student workspace
  const [allocationForm, setAllocationForm] = useState({
    tutorId: '',
    subjectId: '',
    hourlyRateOverride: '',
    notes: '',
  });

  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const students = useMemo(() => data?.students ?? [], [data]);
  const guardians = useMemo(() => data?.guardians ?? [], [data]);
  const studentGuardians = useMemo(() => data?.studentGuardians ?? [], [data]);
  const ngoPartners = useMemo(() => data?.ngoPartners ?? [], [data]);
  const catalogSubjects = useMemo(() => {
    const names = new Set<string>(DEFAULT_SUBJECT_CHIPS);
    for (const subject of data?.subjects ?? []) {
      if (subject.name) names.add(subject.name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [data]);

  const activeGuardians = useMemo(
    () => guardians.filter((guardian) => !guardian.archived_at),
    [guardians],
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      if (!showArchived && student.archived_at) return false;
      if (gradeFilter !== 'all' && (student.grade || '') !== gradeFilter) return false;
      if (statusFilter !== 'all' && student.status !== statusFilter) return false;
      if (!query) return true;
      const haystack = [
        student.full_name,
        student.email,
        student.school ?? '',
        student.grade ?? '',
        student.subjects.join(' '),
        student.billing_guardian_name ?? '',
        student.billing_guardian_email ?? '',
        student.household_name ?? '',
        student.parent_name ?? '',
        student.ngo_partner_name ?? '',
      ].join(' ').toLowerCase();
      return haystack.includes(query);
    });
  }, [gradeFilter, search, showArchived, statusFilter, students]);

  const selectedStudent: StudentDirectoryRow | undefined = useMemo(
    () =>
      filteredStudents.find((student) => student.student_id === selectedStudentId)
      ?? filteredStudents[0]
      ?? students.find((student) => student.student_id === selectedStudentId),
    [filteredStudents, selectedStudentId, students],
  );

  const studentDetail = useAsyncResource(
    () => (selectedStudent ? loadAdminStudentDetail(selectedStudent.student_id) : Promise.resolve(null)),
    [selectedStudent?.student_id],
  );

  useEffect(() => {
    if (!selectedStudent) return;
    setSelectedStudentId(selectedStudent.student_id);
    setEditForm({
      fullName: selectedStudent.full_name,
      email: selectedStudent.email,
      phone: selectedStudent.phone ?? '',
      grade: selectedStudent.grade ?? '',
      school: selectedStudent.school ?? '',
      subjects: selectedStudent.subjects ?? [],
      customSubject: '',
      parentName: selectedStudent.parent_name ?? '',
      parentContact: selectedStudent.parent_contact ?? '',
      ngoPartnerId: selectedStudent.ngo_partner_id ?? '',
      defaultHourlyRate: selectedStudent.default_hourly_rate != null ? String(selectedStudent.default_hourly_rate) : '',
      paymentArrangement: (selectedStudent.payment_arrangement as PaymentArrangement) || 'per_session',
      paymentArrangementNotes: selectedStudent.payment_arrangement_notes ?? '',
      enrolmentNotes: selectedStudent.enrolment_notes ?? '',
      status: selectedStudent.status,
    });
    setInviteUrl('');
    setTemporaryPassword('');
    setResetPasswordInput('');
  }, [selectedStudent]);

  const guardianById = useMemo(
    () => new Map(guardians.map((guardian) => [guardian.id, guardian])),
    [guardians],
  );

  const selectedStudentLinks = useMemo(
    () =>
      selectedStudent
        ? studentGuardians.filter((link) => link.student_id === selectedStudent.student_id && link.status === 'active')
        : [],
    [selectedStudent, studentGuardians],
  );

  // Live duplicate-email hints before submitting
  const duplicateStudentEmailMatch = useMemo(() => {
    const email = createStudentForm.email.trim().toLowerCase();
    if (!email) return null;
    return students.find((student) => student.email.toLowerCase() === email) ?? null;
  }, [createStudentForm.email, students]);

  const duplicateGuardianEmailMatch = useMemo(() => {
    const email = createGuardianForm.email.trim().toLowerCase();
    if (!email) return null;
    return activeGuardians.find((guardian) => (guardian.email || '').toLowerCase() === email) ?? null;
  }, [activeGuardians, createGuardianForm.email]);

  // Top KPI calculations
  const activeStudentsCount = students.filter((s) => !s.archived_at && s.status !== 'inactive').length;
  const archivedStudentsCount = students.filter((s) => Boolean(s.archived_at)).length;
  const uniqueHouseholdsCount = new Set(
    activeGuardians.map((g) => (g.household_name || g.full_name).trim().toLowerCase()).filter(Boolean),
  ).size;
  const totalOutstanding = students.reduce((sum, s) => sum + s.outstanding_balance, 0);
  const totalOverdue = students.reduce((sum, s) => sum + s.overdue_balance, 0);
  const attendanceValues = students.map((s) => s.attendance_rate).filter((v): v is number => v != null);
  const avgAttendance = attendanceValues.length
    ? Math.round((attendanceValues.reduce((sum, v) => sum + v, 0) / attendanceValues.length) * 10) / 10
    : null;

  async function refreshAll() {
    await reload();
    if (selectedStudent) {
      await studentDetail.reload();
    }
  }

  async function handleCreateStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (duplicateStudentEmailMatch) {
      setFormError(`A student account already exists for ${duplicateStudentEmailMatch.email} (${duplicateStudentEmailMatch.full_name}).`);
      return;
    }
    const password = createStudentForm.password.trim() || generateTemporaryPassword();
    if (password.length < 10) {
      setFormError('Temporary password must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setNotice('');
    setTemporaryPassword('');
    try {
      const client = requireSupabase();
      const parsedRate = createStudentForm.defaultHourlyRate.trim()
        ? Number(createStudentForm.defaultHourlyRate)
        : undefined;
      if (parsedRate !== undefined && (!Number.isFinite(parsedRate) || parsedRate < 0)) {
        throw new Error('Individual hourly rate must be a valid non-negative number.');
      }

      const { data: result, error: invokeError } = await client.functions.invoke<{ ok: boolean; profileId: string; userId: string }>('admin-invite-user', {
        body: {
          mode: 'create',
          role: 'student',
          fullName: createStudentForm.fullName.trim(),
          email: createStudentForm.email.trim().toLowerCase(),
          phone: createStudentForm.phone.trim() || undefined,
          password,
          student: {
            grade: createStudentForm.grade || undefined,
            school: createStudentForm.school.trim() || undefined,
            subjects: createStudentForm.subjects,
            parentName: createStudentForm.parentName.trim() || undefined,
            parentContact: createStudentForm.parentContact.trim() || undefined,
            ngoPartnerId: createStudentForm.ngoPartnerId || undefined,
            defaultHourlyRate: parsedRate,
            paymentArrangement: createStudentForm.paymentArrangement,
            paymentArrangementNotes: createStudentForm.paymentArrangementNotes.trim() || undefined,
            enrolmentNotes: createStudentForm.enrolmentNotes.trim() || undefined,
            status: createStudentForm.status,
          },
        },
      });
      if (invokeError || !result?.ok) {
        throw new Error(await extractFunctionError(invokeError, 'Unable to create student account.'));
      }
      const createdStudentId = (result as { studentId?: string }).studentId;

      await recordAuditEvent({
        action: 'user.created',
        entityType: 'profile',
        entityId: result.profileId,
        metadata: { role: 'student', email: createStudentForm.email.trim().toLowerCase() },
      });

      if (createStudentForm.guardianId && createdStudentId) {
        await linkGuardianToStudent({
          studentId: createdStudentId,
          guardianId: createStudentForm.guardianId,
          relationshipType: createStudentForm.guardianRelationship || 'parent',
          isPrimary: true,
          isBillingRecipient: createStudentForm.guardianIsBilling,
          canReceiveReports: true,
          status: 'active',
        });
      }

      setTemporaryPassword(password);
      setNotice(`Created student account for ${createStudentForm.fullName.trim()}. Share the temporary password once; they will be prompted to replace it on sign-in.`);
      setCreateStudentForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        grade: '',
        school: '',
        subjects: [],
        customSubject: '',
        ngoPartnerId: '',
        defaultHourlyRate: '',
        paymentArrangement: 'per_session',
        paymentArrangementNotes: '',
        enrolmentNotes: '',
        status: 'active',
        guardianId: '',
        guardianRelationship: 'parent',
        guardianIsBilling: true,
        parentName: '',
        parentContact: '',
      });
      setShowCreateStudent(false);
      await reload();
      if (createdStudentId) {
        setSelectedStudentId(createdStudentId);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create student account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (duplicateGuardianEmailMatch) {
      setFormError(`A guardian with email ${duplicateGuardianEmailMatch.email} already exists (${duplicateGuardianEmailMatch.full_name}). Edit or link learners from the Guardians tab instead.`);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      const guardian = await createGuardianRecord({
        fullName: createGuardianForm.fullName,
        householdName: createGuardianForm.householdName,
        email: createGuardianForm.email,
        phone: createGuardianForm.phone,
        billingAddress: createGuardianForm.billingAddress,
        communicationPreference: createGuardianForm.communicationPreference,
        notes: createGuardianForm.notes,
        status: createGuardianForm.status,
      });

      for (const studentId of createGuardianForm.linkStudentIds) {
        await linkGuardianToStudent({
          studentId,
          guardianId: guardian.id,
          relationshipType: createGuardianForm.relationshipType || 'parent',
          isPrimary: createGuardianForm.isPrimary,
          isBillingRecipient: createGuardianForm.isBillingRecipient,
          canReceiveReports: createGuardianForm.canReceiveReports,
          status: 'active',
        });
      }

      const linkedCount = createGuardianForm.linkStudentIds.length;
      setNotice(
        linkedCount > 0
          ? `Added guardian ${guardian.full_name} and linked ${linkedCount} learner${linkedCount === 1 ? '' : 's'}.`
          : `Added guardian ${guardian.full_name}.`,
      );
      setCreateGuardianForm({
        fullName: '',
        householdName: '',
        email: '',
        phone: '',
        billingAddress: '',
        communicationPreference: 'email',
        notes: '',
        status: 'active',
        linkStudentIds: [],
        relationshipType: 'parent',
        isPrimary: true,
        isBillingRecipient: true,
        canReceiveReports: true,
      });
      setShowCreateGuardian(false);
      await refreshAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create guardian.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) return;
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await updateStudentRecord({
        profileId: selectedStudent.profile_id,
        studentId: selectedStudent.student_id,
        fullName: editForm.fullName,
        email: editForm.email,
        phone: editForm.phone,
        grade: editForm.grade,
        school: editForm.school,
        subjects: editForm.subjects,
        parentName: editForm.parentName,
        parentContact: editForm.parentContact,
        ngoPartnerId: editForm.ngoPartnerId,
        defaultHourlyRate: editForm.defaultHourlyRate,
        paymentArrangement: editForm.paymentArrangement,
        paymentArrangementNotes: editForm.paymentArrangementNotes,
        enrolmentNotes: editForm.enrolmentNotes,
        status: editForm.status,
      });
      await refreshAll();
      setNotice(`Saved student profile for ${editForm.fullName.trim()}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update student record.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveStudent() {
    if (!selectedStudent) return;
    const archive = !selectedStudent.archived_at;
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await archiveStudentProfile(selectedStudent.student_id, archive);
      await refreshAll();
      setNotice(
        archive
          ? `Archived ${selectedStudent.full_name}. Active tutor allocations were deactivated and full history was preserved.`
          : `Restored ${selectedStudent.full_name} to active enrolment.`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to change student archive status.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendInvite() {
    if (!selectedStudent) return;
    setSubmitting(true);
    setFormError('');
    setNotice('');
    setInviteUrl('');
    try {
      const client = requireSupabase();
      const { data: result, error: invokeError } = await client.functions.invoke<AdminInviteStudentResponse>('admin-invite-user', {
        body: { mode: 'resend_invite', profileId: selectedStudent.profile_id },
      });
      if (invokeError || !result?.ok || !result.inviteUrl) {
        throw new Error(await extractFunctionError(invokeError, 'Unable to generate a fresh sign-in link.'));
      }
      setInviteUrl(result.inviteUrl);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.inviteUrl).catch(() => {});
      }
      setNotice(`Generated a fresh sign-in link for ${selectedStudent.full_name}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to generate sign-in link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetStudentPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) return;
    const password = resetPasswordInput.trim() || generateTemporaryPassword();
    if (password.length < 10) {
      setFormError('Temporary password must be at least 10 characters.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    setNotice('');
    setTemporaryPassword('');
    try {
      const client = requireSupabase();
      const { data: result, error: invokeError } = await client.functions.invoke<AdminInviteStudentResponse>('admin-invite-user', {
        body: { mode: 'reset_student_password', profileId: selectedStudent.profile_id, password },
      });
      if (invokeError || !result?.ok) {
        throw new Error(await extractFunctionError(invokeError, 'Unable to reset temporary password.'));
      }
      setTemporaryPassword(password);
      setResetPasswordInput('');
      setNotice(`Temporary password reset for ${selectedStudent.full_name}. They will be asked to choose a new password on next sign-in.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to reset temporary password.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLinkGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent || !guardianLinkForm.guardianId) {
      setFormError('Choose a guardian before linking.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await linkGuardianToStudent({
        studentId: selectedStudent.student_id,
        guardianId: guardianLinkForm.guardianId,
        relationshipType: guardianLinkForm.relationshipType,
        isPrimary: guardianLinkForm.isPrimary,
        isBillingRecipient: guardianLinkForm.isBillingRecipient,
        canReceiveReports: guardianLinkForm.canReceiveReports,
        status: 'active',
      });
      setGuardianLinkForm((current) => ({ ...current, guardianId: '' }));
      await refreshAll();
      setNotice(`Linked guardian to ${selectedStudent.full_name}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to link guardian.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetBillingRecipient(linkId: string) {
    const link = selectedStudentLinks.find((item) => item.id === linkId);
    if (!link) return;
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await linkGuardianToStudent({
        studentId: link.student_id,
        guardianId: link.guardian_id,
        relationshipType: link.relationship_type,
        isPrimary: link.is_primary,
        isBillingRecipient: true,
        canReceiveReports: link.can_receive_reports,
        status: 'active',
      });
      await refreshAll();
      setNotice('Updated billing recipient.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update billing recipient.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivateGuardianLink(linkId: string) {
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await deactivateGuardianLink(linkId);
      await refreshAll();
      setNotice('Removed guardian link.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to remove guardian link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssignTutor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent || !allocationForm.tutorId) {
      setFormError('Choose a tutor before assigning.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await assignTutorToStudent({
        tutorId: allocationForm.tutorId,
        studentId: selectedStudent.student_id,
        subjectId: allocationForm.subjectId || undefined,
        rateOverride: allocationForm.hourlyRateOverride || undefined,
        focusNotes: allocationForm.notes || undefined,
        status: 'active',
      });
      setAllocationForm({ tutorId: '', subjectId: '', hourlyRateOverride: '', notes: '' });
      await refreshAll();
      setNotice(`Updated tutor assignment for ${selectedStudent.full_name}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to assign tutor.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivateAllocation(allocationId: string) {
    setSubmitting(true);
    setFormError('');
    setNotice('');
    try {
      await deactivateTutorStudentAllocation(allocationId);
      await refreshAll();
      setNotice('Deactivated tutor allocation.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to deactivate tutor allocation.');
    } finally {
      setSubmitting(false);
    }
  }

  function addCustomSubject(target: 'create' | 'edit') {
    if (target === 'create') {
      const next = createStudentForm.customSubject.trim();
      if (!next) return;
      setCreateStudentForm((c) => ({
        ...c,
        subjects: c.subjects.includes(next) ? c.subjects : [...c.subjects, next],
        customSubject: '',
      }));
    } else {
      const next = editForm.customSubject.trim();
      if (!next) return;
      setEditForm((c) => ({
        ...c,
        subjects: c.subjects.includes(next) ? c.subjects : [...c.subjects, next],
        customSubject: '',
      }));
    }
  }

  return (
    <DashboardShell
      section="admin"
      title="Students & Guardians"
      subtitle="Manage learner profiles, enrolment, multi-learner households, billing recipients, tutoring rates, and full academic, attendance, and financial history."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Learners &amp; households</p>
            <h2 className="font-display text-2xl font-semibold text-academy-navy dark:text-white">Student &amp; guardian directory</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={financePrimary}
              onClick={() => {
                setShowCreateStudent((open) => !open);
                setShowCreateGuardian(false);
                setFormError('');
              }}
            >
              <UserPlus className="h-4 w-4" />
              {showCreateStudent ? 'Close student form' : 'New student'}
            </button>
            <button
              type="button"
              className={financeSecondary}
              onClick={() => {
                setShowCreateGuardian((open) => !open);
                setShowCreateStudent(false);
                setFormError('');
              }}
            >
              <Plus className="h-4 w-4" />
              {showCreateGuardian ? 'Close guardian form' : 'Add guardian'}
            </button>
          </div>
        </div>

        {notice ? (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            <p className="font-medium">{notice}</p>
            {temporaryPassword ? (
              <p className="mt-1 font-mono text-xs">
                Temporary password: <strong className="select-all">{temporaryPassword}</strong>
              </p>
            ) : null}
            {inviteUrl ? (
              <p className="mt-1 break-all font-mono text-xs">
                Sign-in link: <span className="select-all">{inviteUrl}</span>
              </p>
            ) : null}
          </div>
        ) : null}

        {formError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            {formError}
          </div>
        ) : null}

        {loading ? <LoadingState title="Loading students and guardians" /> : null}
        {!loading && error ? (
          <ErrorState title="Unable to load student directory" description={error} onRetry={() => void reload()} />
        ) : null}

        {!loading && !error && data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className={panel}>
                <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Active learners</p>
                <p className="mt-1 font-display text-3xl font-semibold text-academy-navy dark:text-white">{activeStudentsCount}</p>
                <p className="mt-1 text-xs text-academy-muted">{archivedStudentsCount > 0 ? `${archivedStudentsCount} archived` : `${students.length} total enrolled`}</p>
              </div>
              <div className={panel}>
                <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Guardians &amp; households</p>
                <p className="mt-1 font-display text-3xl font-semibold text-academy-navy dark:text-white">{activeGuardians.length}</p>
                <p className="mt-1 text-xs text-academy-muted">{uniqueHouseholdsCount} household{uniqueHouseholdsCount === 1 ? '' : 's'} active</p>
              </div>
              <div className={panel}>
                <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Outstanding tuition</p>
                <p className="mt-1 font-display text-3xl font-semibold text-academy-navy dark:text-white">{formatZar(totalOutstanding)}</p>
                <p className="mt-1 text-xs text-academy-muted">{totalOverdue > 0 ? `${formatZar(totalOverdue)} overdue` : 'No overdue balances'}</p>
              </div>
              <div className={panel}>
                <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Average attendance</p>
                <p className="mt-1 font-display text-3xl font-semibold text-academy-navy dark:text-white">{avgAttendance != null ? `${avgAttendance}%` : '—'}</p>
                <p className="mt-1 text-xs text-academy-muted">{attendanceValues.length > 0 ? `Across ${attendanceValues.length} learner${attendanceValues.length === 1 ? '' : 's'}` : 'No approved sessions yet'}</p>
              </div>
            </div>

            {showCreateStudent ? (
              <section className={panel} aria-label="Onboard new student">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Onboard student</h2>
                    <p className="text-xs text-academy-muted">
                      Create the learner account, subjects, tutoring rate, payment arrangement, and optional household link in one step.
                    </p>
                  </div>
                </div>
                <form className="space-y-4" onSubmit={(event) => void handleCreateStudent(event)}>
                  <div className="grid gap-3 md:grid-cols-3">
                    <FormField label="Full name">
                      <TextInput required value={createStudentForm.fullName} onChange={(e) => setCreateStudentForm((c) => ({ ...c, fullName: e.target.value }))} />
                    </FormField>
                    <FormField label="Email address">
                      <TextInput type="email" required value={createStudentForm.email} onChange={(e) => setCreateStudentForm((c) => ({ ...c, email: e.target.value }))} />
                      {duplicateStudentEmailMatch ? (
                        <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                          Duplicate email: already belongs to {duplicateStudentEmailMatch.full_name}.
                        </p>
                      ) : null}
                    </FormField>
                    <FormField label="Phone (optional)">
                      <TextInput value={createStudentForm.phone} onChange={(e) => setCreateStudentForm((c) => ({ ...c, phone: e.target.value }))} />
                    </FormField>
                    <FormField label="Grade">
                      <select className={inputClassName} value={createStudentForm.grade} onChange={(e) => setCreateStudentForm((c) => ({ ...c, grade: e.target.value }))}>
                        <option value="">Choose grade</option>
                        {GRADE_OPTIONS.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                      </select>
                    </FormField>
                    <FormField label="School">
                      <TextInput value={createStudentForm.school} onChange={(e) => setCreateStudentForm((c) => ({ ...c, school: e.target.value }))} />
                    </FormField>
                    <FormField label="Enrolment status">
                      <select className={inputClassName} value={createStudentForm.status} onChange={(e) => setCreateStudentForm((c) => ({ ...c, status: e.target.value as RecordStatus }))}>
                        <option value="active">Active</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </FormField>
                    <FormField label="Individual hourly rate (ZAR/h)">
                      <TextInput
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        placeholder="350.00 (standard if blank)"
                        value={createStudentForm.defaultHourlyRate}
                        onChange={(e) => setCreateStudentForm((c) => ({ ...c, defaultHourlyRate: e.target.value }))}
                      />
                    </FormField>
                    <FormField label="Payment arrangement">
                      <select
                        className={inputClassName}
                        value={createStudentForm.paymentArrangement}
                        onChange={(e) => setCreateStudentForm((c) => ({ ...c, paymentArrangement: e.target.value as PaymentArrangement }))}
                      >
                        {PAYMENT_ARRANGEMENT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="NGO partner (optional)">
                      <select className={inputClassName} value={createStudentForm.ngoPartnerId} onChange={(e) => setCreateStudentForm((c) => ({ ...c, ngoPartnerId: e.target.value }))}>
                        <option value="">Private / none</option>
                        {ngoPartners.map((ngo) => <option key={ngo.id} value={ngo.id}>{ngo.name}</option>)}
                      </select>
                    </FormField>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-academy-muted">Subjects</p>
                    <div className="flex flex-wrap gap-1.5">
                      {catalogSubjects.map((subject) => {
                        const selected = createStudentForm.subjects.includes(subject);
                        return (
                          <button
                            key={subject}
                            type="button"
                            onClick={() => setCreateStudentForm((c) => ({ ...c, subjects: toggleListValue(c.subjects, subject) }))}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                              selected
                                ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                                : 'border border-slate-300 text-academy-navy hover:bg-slate-100 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10'
                            }`}
                          >
                            {subject}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex max-w-sm gap-2">
                      <TextInput
                        placeholder="Add custom subject…"
                        value={createStudentForm.customSubject}
                        onChange={(e) => setCreateStudentForm((c) => ({ ...c, customSubject: e.target.value }))}
                      />
                      <button type="button" className={financeSecondary} onClick={() => addCustomSubject('create')}>Add</button>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <FormField label="Link existing guardian / household (optional)">
                      <select className={inputClassName} value={createStudentForm.guardianId} onChange={(e) => setCreateStudentForm((c) => ({ ...c, guardianId: e.target.value }))}>
                        <option value="">Link later</option>
                        {activeGuardians.map((guardian) => (
                          <option key={guardian.id} value={guardian.id}>
                            {guardian.full_name}{guardian.household_name ? ` (${guardian.household_name})` : ''}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Temporary password">
                      <div className="flex gap-2">
                        <TextInput
                          placeholder="Auto-generated if left blank"
                          value={createStudentForm.password}
                          onChange={(e) => setCreateStudentForm((c) => ({ ...c, password: e.target.value }))}
                        />
                        <button
                          type="button"
                          className={financeSecondary}
                          onClick={() => setCreateStudentForm((c) => ({ ...c, password: generateTemporaryPassword() }))}
                        >
                          Generate
                        </button>
                      </div>
                    </FormField>
                    <FormField label="Payment arrangement notes">
                      <TextInput
                        placeholder="e.g. Debit order on 1st"
                        value={createStudentForm.paymentArrangementNotes}
                        onChange={(e) => setCreateStudentForm((c) => ({ ...c, paymentArrangementNotes: e.target.value }))}
                      />
                    </FormField>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button type="button" className={financeSecondary} onClick={() => setShowCreateStudent(false)}>Cancel</button>
                    <button type="submit" className={financePrimary} disabled={submitting || Boolean(duplicateStudentEmailMatch)}>
                      {submitting ? 'Creating…' : 'Create student account'}
                    </button>
                  </div>
                </form>
              </section>
            ) : null}

            {showCreateGuardian ? (
              <section className={panel} aria-label="Add guardian or household">
                <div className="mb-4">
                  <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Add guardian</h2>
                  <p className="text-xs text-academy-muted">
                    Create a guardian or household contact, designate billing details, and link one or more learners immediately.
                  </p>
                </div>
                <form className="space-y-4" onSubmit={(event) => void handleCreateGuardian(event)}>
                  <div className="grid gap-3 md:grid-cols-3">
                    <FormField label="Guardian full name">
                      <TextInput required value={createGuardianForm.fullName} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, fullName: e.target.value }))} />
                    </FormField>
                    <FormField label="Household name">
                      <TextInput placeholder="e.g. Mokoena Household" value={createGuardianForm.householdName} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, householdName: e.target.value }))} />
                    </FormField>
                    <FormField label="Email address">
                      <TextInput type="email" value={createGuardianForm.email} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, email: e.target.value }))} />
                      {duplicateGuardianEmailMatch ? (
                        <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                          Duplicate guardian email: already belongs to {duplicateGuardianEmailMatch.full_name}.
                        </p>
                      ) : null}
                    </FormField>
                    <FormField label="Phone">
                      <TextInput value={createGuardianForm.phone} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, phone: e.target.value }))} />
                    </FormField>
                    <FormField label="Communication preference">
                      <select className={inputClassName} value={createGuardianForm.communicationPreference} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, communicationPreference: e.target.value }))}>
                        <option value="email">Email</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="phone">Phone</option>
                        <option value="sms">SMS</option>
                      </select>
                    </FormField>
                    <FormField label="Billing address">
                      <TextInput placeholder="Street, suburb, city" value={createGuardianForm.billingAddress} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, billingAddress: e.target.value }))} />
                    </FormField>
                  </div>

                  <FormField label="Notes (optional)">
                    <TextInput value={createGuardianForm.notes} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, notes: e.target.value }))} />
                  </FormField>

                  <div className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
                    <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Link learners to this guardian (optional)</p>
                    <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
                      {students.filter((s) => !s.archived_at).map((learner) => {
                        const checked = createGuardianForm.linkStudentIds.includes(learner.student_id);
                        return (
                          <label key={learner.student_id} className="inline-flex cursor-pointer items-center gap-2 text-xs text-academy-navy dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setCreateGuardianForm((c) => ({
                                  ...c,
                                  linkStudentIds: toggleListValue(c.linkStudentIds, learner.student_id),
                                }))
                              }
                            />
                            <span className="truncate">{learner.full_name} ({learner.grade || 'No grade'})</span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-academy-navy dark:text-slate-200">
                      <label className="inline-flex items-center gap-1.5">
                        Relationship:
                        <input
                          type="text"
                          className="ml-1 w-28 rounded border border-slate-300 px-2 py-1 text-xs dark:border-white/20 dark:bg-slate-950"
                          value={createGuardianForm.relationshipType}
                          onChange={(e) => setCreateGuardianForm((c) => ({ ...c, relationshipType: e.target.value }))}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={createGuardianForm.isPrimary} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, isPrimary: e.target.checked }))} />
                        Primary guardian
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={createGuardianForm.isBillingRecipient} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, isBillingRecipient: e.target.checked }))} />
                        Billing recipient
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={createGuardianForm.canReceiveReports} onChange={(e) => setCreateGuardianForm((c) => ({ ...c, canReceiveReports: e.target.checked }))} />
                        Can receive reports
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button type="button" className={financeSecondary} onClick={() => setShowCreateGuardian(false)}>Cancel</button>
                    <button type="submit" className={financePrimary} disabled={submitting}>
                      {submitting ? 'Saving…' : 'Save guardian'}
                    </button>
                  </div>
                </form>
              </section>
            ) : null}

            {/* Primary View Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2 dark:border-white/10">
              <div className="flex gap-2" role="tablist" aria-label="Directory view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'students'}
                  onClick={() => setView('students')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    view === 'students'
                      ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                      : 'text-academy-navy hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  Learners ({students.filter((s) => showArchived || !s.archived_at).length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'guardians'}
                  onClick={() => setView('guardians')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    view === 'guardians'
                      ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                      : 'text-academy-navy hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  <Home className="h-4 w-4" />
                  Guardians &amp; households ({activeGuardians.length})
                </button>
              </div>
            </div>

            {view === 'guardians' ? (
              <GuardianDirectoryPanel
                guardians={guardians}
                studentGuardians={studentGuardians}
                students={students}
                onRefresh={refreshAll}
                onSelectStudent={(studentId) => {
                  setSelectedStudentId(studentId);
                  setView('students');
                  setWorkspaceTab('profile');
                }}
                onNotice={(message) => {
                  setNotice(message);
                  setFormError('');
                }}
                onError={(message) => setFormError(message)}
              />
            ) : (
              <div className="space-y-6">
                {/* Search and filters */}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/75">
                  <div className="relative min-w-60 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-academy-muted" />
                    <TextInput
                      aria-label="Search students"
                      placeholder="Search by learner, email, school, subject, or household…"
                      className="pl-9"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </div>
                  <div className="w-40">
                    <select className={inputClassName} aria-label="Filter by grade" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
                      <option value="all">All grades</option>
                      {GRADE_OPTIONS.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                    </select>
                  </div>
                  <div className="w-40">
                    <select className={inputClassName} aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="inactive">Inactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-academy-navy dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showArchived}
                      onChange={(event) => setShowArchived(event.target.checked)}
                    />
                    Show archived
                  </label>
                </div>

                {/* Students Directory Table */}
                <section className={panel}>
                  {filteredStudents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 px-6 py-8 text-center dark:border-white/15">
                      <p className="font-semibold text-academy-navy dark:text-white">No learners match this filter</p>
                      <p className="mt-1 text-sm text-academy-muted">Adjust your search or grade/status filters, or onboard a new student above.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
                        <thead className="bg-slate-50 dark:bg-white/5">
                          <tr>
                            <th className={th}>Learner</th>
                            <th className={th}>Grade &amp; school</th>
                            <th className={th}>Billing &amp; household</th>
                            <th className={th}>Rate &amp; arrangement</th>
                            <th className={th}>Balance / Attendance</th>
                            <th className={th}>Status</th>
                            <th className={th}>Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                          {filteredStudents.map((student) => {
                            const isSelected = selectedStudent?.student_id === student.student_id;
                            return (
                              <tr
                                key={student.student_id}
                                className={isSelected ? 'bg-academy-mist/35 dark:bg-white/5' : 'hover:bg-slate-50/80 dark:hover:bg-white/5'}
                              >
                                <td className={td}>
                                  <p className="font-semibold text-academy-navy dark:text-white">{student.full_name}</p>
                                  <p className="text-xs text-academy-muted">{student.email}</p>
                                  {student.subjects.length > 0 ? (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {student.subjects.slice(0, 3).map((subject) => (
                                        <span key={subject} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-white/10 dark:text-slate-300">
                                          {subject}
                                        </span>
                                      ))}
                                      {student.subjects.length > 3 ? (
                                        <span className="text-[11px] text-academy-muted">+{student.subjects.length - 3}</span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </td>
                                <td className={td}>
                                  <p className="font-medium text-academy-navy dark:text-white">{student.grade || 'Unassigned grade'}</p>
                                  <p className="text-xs text-academy-muted">{student.school || 'School not set'}</p>
                                  {student.ngo_partner_name ? (
                                    <p className="text-xs text-academy-aegean dark:text-academy-gold">{student.ngo_partner_name}</p>
                                  ) : null}
                                </td>
                                <td className={td}>
                                  {student.billing_guardian_name ? (
                                    <>
                                      <p className="font-medium text-academy-navy dark:text-white">{student.billing_guardian_name}</p>
                                      <p className="text-xs text-academy-muted">
                                        {student.household_name || student.billing_guardian_email || student.billing_guardian_phone || `${student.active_guardians_count} linked`}
                                      </p>
                                    </>
                                  ) : (
                                    <p className="text-xs text-academy-muted">{student.parent_name || 'No guardian linked'}</p>
                                  )}
                                </td>
                                <td className={td}>
                                  <p className="font-medium tabular-nums text-academy-navy dark:text-white">
                                    {student.default_hourly_rate != null ? `${formatZar(student.default_hourly_rate)}/h` : 'Standard rate'}
                                  </p>
                                  <p className="text-xs text-academy-muted">{formatPaymentArrangement(student.payment_arrangement)}</p>
                                </td>
                                <td className={td}>
                                  <p className={`font-medium tabular-nums ${student.overdue_balance > 0 ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>
                                    {formatZar(student.outstanding_balance)}
                                  </p>
                                  <p className="text-xs text-academy-muted">
                                    {student.attendance_rate != null ? `${student.attendance_rate}% attend · ${student.approved_hours}h` : `${student.active_tutors_count} tutor${student.active_tutors_count === 1 ? '' : 's'}`}
                                  </p>
                                </td>
                                <td className={td}>
                                  <StatusBadge value={student.archived_at ? 'archived' : student.status} />
                                </td>
                                <td className={td}>
                                  <button
                                    type="button"
                                    className={isSelected ? financePrimary : financeSecondary}
                                    onClick={() => setSelectedStudentId(student.student_id)}
                                  >
                                    {isSelected ? 'Selected' : 'Manage'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Selected Student Workspace */}
                {selectedStudent ? (
                  <section className={panel} aria-label={`Student workspace for ${selectedStudent.full_name}`}>
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-2xl font-semibold text-academy-navy dark:text-white">
                            {selectedStudent.full_name}
                          </h2>
                          <StatusBadge value={selectedStudent.archived_at ? 'archived' : selectedStudent.status} />
                        </div>
                        <p className="mt-1 text-sm text-academy-muted">
                          {selectedStudent.email}
                          {selectedStudent.grade ? ` · ${selectedStudent.grade}` : ''}
                          {selectedStudent.school ? ` · ${selectedStudent.school}` : ''}
                          {selectedStudent.default_hourly_rate != null ? ` · ${formatZar(selectedStudent.default_hourly_rate)}/h` : ''}
                          {` · ${formatPaymentArrangement(selectedStudent.payment_arrangement)}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link to="/dashboard/admin/invoices" className={financeSecondary}>
                          <FileText className="h-4 w-4" />
                          Invoices
                        </Link>
                        <button
                          type="button"
                          className={financeSecondary}
                          disabled={submitting}
                          onClick={() => void handleArchiveStudent()}
                        >
                          {selectedStudent.archived_at ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                          {selectedStudent.archived_at ? 'Restore student' : 'Archive student'}
                        </button>
                      </div>
                    </div>

                    {/* Workspace Tabs */}
                    <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-white/10" role="tablist" aria-label="Student detail sections">
                      {([
                        { id: 'profile', label: 'Profile & enrolment' },
                        { id: 'guardians', label: `Guardians & billing (${selectedStudentLinks.length})` },
                        { id: 'tutors', label: `Tutors (${studentDetail.data?.allocations.filter((a) => a.status === 'active').length ?? selectedStudent.active_tutors_count})` },
                        { id: 'finance', label: 'Financial history' },
                        { id: 'attendance', label: 'Attendance & academics' },
                      ] as const).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={workspaceTab === tab.id}
                          onClick={() => setWorkspaceTab(tab.id)}
                          className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                            workspaceTab === tab.id
                              ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                              : 'text-academy-navy hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-5">
                      {workspaceTab === 'profile' ? (
                        <div className="space-y-6">
                          <form className="space-y-4" onSubmit={(event) => void handleUpdateStudent(event)}>
                            <div className="grid gap-3 md:grid-cols-3">
                              <FormField label="Full name">
                                <TextInput required value={editForm.fullName} onChange={(e) => setEditForm((c) => ({ ...c, fullName: e.target.value }))} />
                              </FormField>
                              <FormField label="Email address">
                                <TextInput type="email" required value={editForm.email} onChange={(e) => setEditForm((c) => ({ ...c, email: e.target.value }))} />
                              </FormField>
                              <FormField label="Phone">
                                <TextInput value={editForm.phone} onChange={(e) => setEditForm((c) => ({ ...c, phone: e.target.value }))} />
                              </FormField>
                              <FormField label="Grade">
                                <select className={inputClassName} value={editForm.grade} onChange={(e) => setEditForm((c) => ({ ...c, grade: e.target.value }))}>
                                  <option value="">Choose grade</option>
                                  {GRADE_OPTIONS.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                                </select>
                              </FormField>
                              <FormField label="School">
                                <TextInput value={editForm.school} onChange={(e) => setEditForm((c) => ({ ...c, school: e.target.value }))} />
                              </FormField>
                              <FormField label="Enrolment status">
                                <select className={inputClassName} value={editForm.status} onChange={(e) => setEditForm((c) => ({ ...c, status: e.target.value as RecordStatus }))}>
                                  <option value="active">Active</option>
                                  <option value="pending">Pending</option>
                                  <option value="approved">Approved</option>
                                  <option value="inactive">Inactive</option>
                                  <option value="suspended">Suspended</option>
                                </select>
                              </FormField>
                              <FormField label="Individual tutoring rate (ZAR/h)">
                                <TextInput
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  step="0.01"
                                  placeholder="Standard rate if blank"
                                  value={editForm.defaultHourlyRate}
                                  onChange={(e) => setEditForm((c) => ({ ...c, defaultHourlyRate: e.target.value }))}
                                />
                              </FormField>
                              <FormField label="Payment arrangement">
                                <select
                                  className={inputClassName}
                                  value={editForm.paymentArrangement}
                                  onChange={(e) => setEditForm((c) => ({ ...c, paymentArrangement: e.target.value as PaymentArrangement }))}
                                >
                                  {PAYMENT_ARRANGEMENT_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                  ))}
                                </select>
                              </FormField>
                              <FormField label="NGO / sponsor partner">
                                <select className={inputClassName} value={editForm.ngoPartnerId} onChange={(e) => setEditForm((c) => ({ ...c, ngoPartnerId: e.target.value }))}>
                                  <option value="">Private / none</option>
                                  {ngoPartners.map((ngo) => <option key={ngo.id} value={ngo.id}>{ngo.name}</option>)}
                                </select>
                              </FormField>
                            </div>

                            <div>
                              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-academy-muted">Enrolled subjects</p>
                              <div className="flex flex-wrap gap-1.5">
                                {Array.from(new Set([...catalogSubjects, ...editForm.subjects])).map((subject) => {
                                  const selected = editForm.subjects.includes(subject);
                                  return (
                                    <button
                                      key={subject}
                                      type="button"
                                      onClick={() => setEditForm((c) => ({ ...c, subjects: toggleListValue(c.subjects, subject) }))}
                                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                        selected
                                          ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                                          : 'border border-slate-300 text-academy-navy hover:bg-slate-100 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10'
                                      }`}
                                    >
                                      {subject}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="mt-2 flex max-w-sm gap-2">
                                <TextInput
                                  placeholder="Add custom subject…"
                                  value={editForm.customSubject}
                                  onChange={(e) => setEditForm((c) => ({ ...c, customSubject: e.target.value }))}
                                />
                                <button type="button" className={financeSecondary} onClick={() => addCustomSubject('edit')}>Add</button>
                              </div>
                            </div>

                            <div className="grid gap-3 md:grid-cols-2">
                              <FormField label="Payment arrangement notes">
                                <TextInput
                                  placeholder="Billing schedule, bursary ref, or discount agreement"
                                  value={editForm.paymentArrangementNotes}
                                  onChange={(e) => setEditForm((c) => ({ ...c, paymentArrangementNotes: e.target.value }))}
                                />
                              </FormField>
                              <FormField label="Enrolment notes">
                                <TextInput
                                  placeholder="Learning goals, support plan, or schedule notes"
                                  value={editForm.enrolmentNotes}
                                  onChange={(e) => setEditForm((c) => ({ ...c, enrolmentNotes: e.target.value }))}
                                />
                              </FormField>
                              <FormField label="Fallback parent / emergency name">
                                <TextInput value={editForm.parentName} onChange={(e) => setEditForm((c) => ({ ...c, parentName: e.target.value }))} />
                              </FormField>
                              <FormField label="Fallback parent / emergency contact">
                                <TextInput value={editForm.parentContact} onChange={(e) => setEditForm((c) => ({ ...c, parentContact: e.target.value }))} />
                              </FormField>
                            </div>

                            <div className="flex justify-end">
                              <button type="submit" className={financePrimary} disabled={submitting}>
                                {submitting ? 'Saving…' : 'Save student profile'}
                              </button>
                            </div>
                          </form>

                          {/* Account access & temporary password recovery */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-academy-navy dark:text-white">
                              <KeyRound className="h-4 w-4" />
                              Student account sign-in &amp; recovery
                            </h3>
                            <div className="mt-3 flex flex-wrap items-end gap-3">
                              <button type="button" className={financeSecondary} disabled={submitting} onClick={() => void handleResendInvite()}>
                                Copy fresh student sign-in link
                              </button>
                              <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={(event) => void handleResetStudentPassword(event)}>
                                <div className="min-w-52 flex-1">
                                  <FormField label="Temporary password">
                                    <TextInput
                                      placeholder="Leave blank to auto-generate"
                                      value={resetPasswordInput}
                                      onChange={(e) => setResetPasswordInput(e.target.value)}
                                    />
                                  </FormField>
                                </div>
                                <button type="submit" className={financeSecondary} disabled={submitting}>
                                  Reset temporary password
                                </button>
                              </form>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {workspaceTab === 'guardians' ? (
                        <div className="space-y-5">
                          <div>
                            <h3 className="text-sm font-semibold text-academy-navy dark:text-white">
                              Linked guardians ({selectedStudentLinks.length})
                            </h3>
                            <p className="mt-0.5 text-xs text-academy-muted">
                              Each student can have multiple guardians and one designated billing recipient for invoices and payment notices.
                            </p>
                            {selectedStudentLinks.length > 0 ? (
                              <div className="mt-3 grid gap-3 md:grid-cols-2">
                                {selectedStudentLinks.map((link) => {
                                  const guardian = guardianById.get(link.guardian_id);
                                  return (
                                    <div key={link.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-white/10 dark:bg-white/5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <p className="font-semibold text-academy-navy dark:text-white">
                                            {guardian?.full_name || link.guardian_id}
                                          </p>
                                          <p className="text-xs text-academy-muted">
                                            {link.relationship_type}
                                            {guardian?.household_name ? ` · ${guardian.household_name}` : ''}
                                          </p>
                                          <p className="mt-1 text-xs text-academy-muted">
                                            {guardian?.email || 'No email'} · {guardian?.phone || 'No phone'}
                                          </p>
                                          {guardian?.billing_address ? (
                                            <p className="mt-0.5 text-xs text-academy-muted">Billing address: {guardian.billing_address}</p>
                                          ) : null}
                                        </div>
                                        <button
                                          type="button"
                                          className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                                          disabled={submitting}
                                          onClick={() => void handleDeactivateGuardianLink(link.id)}
                                        >
                                          Remove
                                        </button>
                                      </div>
                                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                        {link.is_primary ? (
                                          <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-academy-navy dark:bg-white/15 dark:text-white">
                                            Primary
                                          </span>
                                        ) : null}
                                        {link.is_billing_recipient ? (
                                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                                            <Receipt className="h-3 w-3" />
                                            Billing recipient
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            className="rounded border border-slate-300 px-2 py-0.5 text-xs font-medium text-academy-navy hover:bg-slate-100 dark:border-white/20 dark:text-slate-200"
                                            disabled={submitting}
                                            onClick={() => void handleSetBillingRecipient(link.id)}
                                          >
                                            Make billing recipient
                                          </button>
                                        )}
                                        {link.can_receive_reports ? (
                                          <span className="rounded bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                                            Can receive reports
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="mt-2 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                                No guardians linked to {selectedStudent.full_name} yet.
                              </p>
                            )}
                          </div>

                          <form className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10" onSubmit={(event) => void handleLinkGuardian(event)}>
                            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                              <Link2 className="h-4 w-4" />
                              Link existing guardian
                            </h3>
                            <div className="grid gap-3 md:grid-cols-2">
                              <FormField label="Guardian / household">
                                <select className={inputClassName} required value={guardianLinkForm.guardianId} onChange={(e) => setGuardianLinkForm((c) => ({ ...c, guardianId: e.target.value }))}>
                                  <option value="">Choose guardian</option>
                                  {activeGuardians.map((guardian) => (
                                    <option key={guardian.id} value={guardian.id}>
                                      {guardian.full_name}{guardian.household_name ? ` (${guardian.household_name})` : ''}{guardian.email ? ` — ${guardian.email}` : ''}
                                    </option>
                                  ))}
                                </select>
                              </FormField>
                              <FormField label="Relationship">
                                <TextInput value={guardianLinkForm.relationshipType} onChange={(e) => setGuardianLinkForm((c) => ({ ...c, relationshipType: e.target.value }))} />
                              </FormField>
                            </div>
                            <div className="flex flex-wrap gap-5 text-sm text-academy-navy dark:text-slate-200">
                              <label className="inline-flex items-center gap-2">
                                <input type="checkbox" checked={guardianLinkForm.isPrimary} onChange={(e) => setGuardianLinkForm((c) => ({ ...c, isPrimary: e.target.checked }))} />
                                Primary guardian
                              </label>
                              <label className="inline-flex items-center gap-2">
                                <input type="checkbox" checked={guardianLinkForm.isBillingRecipient} onChange={(e) => setGuardianLinkForm((c) => ({ ...c, isBillingRecipient: e.target.checked }))} />
                                Billing recipient
                              </label>
                              <label className="inline-flex items-center gap-2">
                                <input type="checkbox" checked={guardianLinkForm.canReceiveReports} onChange={(e) => setGuardianLinkForm((c) => ({ ...c, canReceiveReports: e.target.checked }))} />
                                Can receive reports
                              </label>
                            </div>
                            <div className="flex justify-end">
                              <button type="submit" className={financePrimary} disabled={submitting}>
                                {submitting ? 'Linking…' : 'Link guardian'}
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : null}

                      {workspaceTab === 'tutors' ? (
                        <div className="space-y-5">
                          {studentDetail.loading ? <LoadingState title="Loading tutor allocations" /> : null}
                          {studentDetail.error ? <ErrorState title="Allocations unavailable" description={studentDetail.error} onRetry={() => void studentDetail.reload()} /> : null}
                          {studentDetail.data ? (
                            <>
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-academy-navy dark:text-white">
                                  Tutor allocations ({studentDetail.data.allocations.length})
                                </h3>
                                <Link to="/dashboard/admin/allocations" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                                  Open allocations board &rarr;
                                </Link>
                              </div>
                              {studentDetail.data.allocations.length > 0 ? (
                                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                                  <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
                                    <thead className="bg-slate-50 dark:bg-white/5">
                                      <tr>
                                        <th className={th}>Tutor</th>
                                        <th className={th}>Subject</th>
                                        <th className={th}>Rate</th>
                                        <th className={th}>Window</th>
                                        <th className={th}>Status</th>
                                        <th className={th}>Action</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                                      {studentDetail.data.allocations.map((allocation) => (
                                        <tr key={allocation.id}>
                                          <td className={td}>
                                            <p className="font-medium text-academy-navy dark:text-white">{allocation.tutor_name || allocation.tutor_id}</p>
                                            <p className="text-xs text-academy-muted">{allocation.tutor_email || ''}</p>
                                          </td>
                                          <td className={`${td} text-academy-muted`}>{allocation.subject_name || 'General'}</td>
                                          <td className={`${td} tabular-nums`}>
                                            {allocation.rate_override != null
                                              ? `${formatZar(Number(allocation.rate_override))}/h (custom)`
                                              : allocation.tutor_default_rate != null
                                                ? `${formatZar(allocation.tutor_default_rate)}/h`
                                                : '—'}
                                          </td>
                                          <td className={`${td} text-xs text-academy-muted`}>
                                            {allocation.start_date} &rarr; {allocation.end_date || 'Ongoing'}
                                          </td>
                                          <td className={td}><StatusBadge value={allocation.status} /></td>
                                          <td className={td}>
                                            {allocation.status === 'active' ? (
                                              <button
                                                type="button"
                                                className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                                                disabled={submitting}
                                                onClick={() => void handleDeactivateAllocation(allocation.id)}
                                              >
                                                Deactivate
                                              </button>
                                            ) : (
                                              <span className="text-xs text-academy-muted">—</span>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                                  No tutors assigned to {selectedStudent.full_name} yet.
                                </p>
                              )}

                              <form className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10" onSubmit={(event) => void handleAssignTutor(event)}>
                                <h3 className="text-sm font-semibold text-academy-navy dark:text-white">Assign tutor</h3>
                                <div className="grid gap-3 md:grid-cols-4">
                                  <FormField label="Tutor">
                                    <select className={inputClassName} required value={allocationForm.tutorId} onChange={(e) => setAllocationForm((c) => ({ ...c, tutorId: e.target.value }))}>
                                      <option value="">Choose tutor</option>
                                      {studentDetail.data.tutors.map((tutor) => (
                                        <option key={tutor.id} value={tutor.id}>
                                          {tutor.full_name || tutor.id}{tutor.hourly_rate != null ? ` (R${tutor.hourly_rate}/h)` : ''}
                                        </option>
                                      ))}
                                    </select>
                                  </FormField>
                                  <FormField label="Subject (optional)">
                                    <select className={inputClassName} value={allocationForm.subjectId} onChange={(e) => setAllocationForm((c) => ({ ...c, subjectId: e.target.value }))}>
                                      <option value="">General</option>
                                      {data.subjects.map((subject) => (
                                        <option key={subject.id} value={subject.id}>{subject.name}</option>
                                      ))}
                                    </select>
                                  </FormField>
                                  <FormField label="Custom tutor rate (ZAR/h)">
                                    <TextInput
                                      type="number"
                                      inputMode="decimal"
                                      min="0"
                                      step="0.01"
                                      placeholder="Tutor default"
                                      value={allocationForm.hourlyRateOverride}
                                      onChange={(e) => setAllocationForm((c) => ({ ...c, hourlyRateOverride: e.target.value }))}
                                    />
                                  </FormField>
                                  <FormField label="Notes (optional)">
                                    <TextInput value={allocationForm.notes} onChange={(e) => setAllocationForm((c) => ({ ...c, notes: e.target.value }))} />
                                  </FormField>
                                </div>
                                <div className="flex justify-end">
                                  <button type="submit" className={financePrimary} disabled={submitting}>
                                    {submitting ? 'Assigning…' : 'Assign tutor'}
                                  </button>
                                </div>
                              </form>
                            </>
                          ) : null}
                        </div>
                      ) : null}

                      {workspaceTab === 'finance' ? (
                        studentDetail.loading ? (
                          <LoadingState title="Loading financial history" />
                        ) : studentDetail.error ? (
                          <ErrorState title="Financial history unavailable" description={studentDetail.error} onRetry={() => void studentDetail.reload()} />
                        ) : studentDetail.data ? (
                          <StudentFinanceHistoryPanel detail={studentDetail.data} />
                        ) : null
                      ) : null}

                      {workspaceTab === 'attendance' ? (
                        studentDetail.loading ? (
                          <LoadingState title="Loading attendance and academic history" />
                        ) : studentDetail.error ? (
                          <ErrorState title="History unavailable" description={studentDetail.error} onRetry={() => void studentDetail.reload()} />
                        ) : studentDetail.data ? (
                          <StudentAttendanceAcademicPanel detail={studentDetail.data} />
                        ) : null
                      ) : null}
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
