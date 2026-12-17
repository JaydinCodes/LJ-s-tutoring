import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { markE2ESubmission, submitE2EAssignment } from '../../lib/e2e/mockRoleData';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import { requireSupabase } from '../../lib/supabase/client';
import { assignmentDocuments, assignmentDocumentType, type AssignmentDocument } from './assignmentDocuments';
import { SUBMISSION_ANSWER_LIMIT, validateSubmissionFiles } from './submissionFiles';
import type { Assignment, AssignmentStatus, AssignmentSubmission, AssignmentSubmissionPage, Profile, Student, Subject } from '../../types/lms';

export interface CreateAssignmentInput {
  title: string;
  description?: string;
  subjectName: string;
  grade: string;
  curriculum?: string;
  dueDate?: string;
  attachment?: File | null;
  memorandum?: File | null;
  totalMarks?: number;
  allowResubmissions?: boolean;
  allowLateSubmissions?: boolean;
  rubricJson?: string;
  organizationId?: string;
  studentIds?: string[];
  publish?: boolean;
}

export interface SubmitAssignmentInput {
  assignmentId: string;
  submissionId: string;
  textAnswer?: string;
  file?: File | null;
  files?: File[];
}

export interface SubmitAssignmentResult {
  submissionId: string;
  recovered?: boolean;
}

export type SubmissionRecoveryResult =
  | { status: 'none' }
  | { status: 'pending'; submissionId: string; originalFilename: string | null }
  | { status: 'confirmed'; submissionId: string };

export interface UpdateAssignmentInput {
  assignmentId: string;
  expectedRevision: number;
  title: string;
  description?: string;
  subjectName?: string;
  grade?: string;
  curriculum?: string;
  dueDate?: string;
  status: AssignmentStatus;
  attachment?: File | null;
  memorandum?: File | null;
  removeMemorandum?: boolean;
  totalMarks?: number;
  allowResubmissions?: boolean;
  allowLateSubmissions?: boolean;
  studentIds?: string[];
  rubricJson?: string;
}

export interface MarkSubmissionInput {
  submissionId: string;
  expectedRevision: number;
  marksAwarded?: string;
  feedback?: string;
  status: 'submitted' | 'marked' | 'returned';
  rubricScoresJson?: string;
  marksReleased?: boolean;
  feedbackReleased?: boolean;
}

type SubmitAssignmentRpcResult = {
  submission_id: string;
};

type SubmissionAttemptRpcArgs = {
  p_assignment_id: string;
  p_submission_id: string;
  p_storage_key: string | null;
  p_file_url: string | null;
  p_original_filename: string | null;
  p_mime_type: string | null;
  p_size_bytes: number | null;
  p_text_answer: string | null;
};

type SubmissionAttemptLedgerEntry = {
  version: 1;
  assignmentId: string;
  studentId: string;
  submissionId: string;
  storageKey: string | null;
  originalFilename: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  contentSha256: string | null;
  textAnswerSha256: string | null;
  additionalFiles?: AssignmentSubmissionPage[];
  createdAt: string;
};

type AssignmentCreateAttemptLedgerEntry = {
  version: 1;
  profileId: string;
  requestId: string;
  payloadFingerprint: string;
  createdAt: string;
};

type ConfirmSubmissionAttemptDigestRpcArgs = {
  p_assignment_id: string;
  p_submission_id: string;
  p_content_sha256: string | null;
  p_text_answer_sha256: string | null;
};

type BeginSubmissionAttemptRpcArgs = {
  p_assignment_id: string;
  p_submission_id: string;
  p_storage_key: string | null;
  p_original_filename: string | null;
  p_mime_type: string | null;
  p_size_bytes: number | null;
  p_content_sha256: string | null;
  p_text_answer: string | null;
  p_text_answer_sha256: string | null;
  p_additional_files?: AssignmentSubmissionPage[];
};

const SUBMISSION_ATTEMPT_LEDGER_PREFIX = 'odysseus:submission-attempt:v1';
const ASSIGNMENT_CREATE_ATTEMPT_LEDGER_PREFIX = 'odysseus:assignment-create-attempt:v1';

function submissionAttemptLedgerKey(studentId: string, assignmentId: string) {
  return `${SUBMISSION_ATTEMPT_LEDGER_PREFIX}:${studentId}:${assignmentId}`;
}

function assignmentCreateAttemptLedgerKey(profileId: string) {
  return `${ASSIGNMENT_CREATE_ATTEMPT_LEDGER_PREFIX}:${profileId}`;
}

function browserStorage() {
  try {
    return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
  } catch {
    return null;
  }
}

function readSubmissionAttemptLedger(studentId: string, assignmentId: string): SubmissionAttemptLedgerEntry | null {
  const storage = browserStorage();
  if (!storage) return null;
  const key = submissionAttemptLedgerKey(studentId, assignmentId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<SubmissionAttemptLedgerEntry>;
    if (
      entry.version !== 1
      || entry.assignmentId !== assignmentId
      || entry.studentId !== studentId
      || typeof entry.submissionId !== 'string'
      || typeof entry.createdAt !== 'string'
    ) {
      storage.removeItem(key);
      return null;
    }
    return entry as SubmissionAttemptLedgerEntry;
  } catch {
    storage.removeItem(key);
    return null;
  }
}

function writeSubmissionAttemptLedger(entry: SubmissionAttemptLedgerEntry) {
  const storage = browserStorage();
  if (!storage) {
    throw new Error('This browser cannot safely remember a submission retry. Enable site storage and try again.');
  }
  storage.setItem(submissionAttemptLedgerKey(entry.studentId, entry.assignmentId), JSON.stringify(entry));
}

function clearSubmissionAttemptLedger(entry: SubmissionAttemptLedgerEntry) {
  const storage = browserStorage();
  if (!storage) return;
  const key = submissionAttemptLedgerKey(entry.studentId, entry.assignmentId);
  const current = readSubmissionAttemptLedger(entry.studentId, entry.assignmentId);
  if (current?.submissionId === entry.submissionId) {
    storage.removeItem(key);
  }
}

function readAssignmentCreateAttemptLedger(profileId: string): AssignmentCreateAttemptLedgerEntry | null {
  const storage = browserStorage();
  if (!storage) return null;
  const key = assignmentCreateAttemptLedgerKey(profileId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<AssignmentCreateAttemptLedgerEntry>;
    if (
      entry.version !== 1
      || entry.profileId !== profileId
      || typeof entry.requestId !== 'string'
      || typeof entry.payloadFingerprint !== 'string'
      || typeof entry.createdAt !== 'string'
    ) {
      storage.removeItem(key);
      return null;
    }
    return entry as AssignmentCreateAttemptLedgerEntry;
  } catch {
    storage.removeItem(key);
    return null;
  }
}

function writeAssignmentCreateAttemptLedger(entry: AssignmentCreateAttemptLedgerEntry) {
  const storage = browserStorage();
  if (!storage) {
    throw new Error('This browser cannot safely remember an assignment creation retry. Enable site storage and try again.');
  }
  storage.setItem(assignmentCreateAttemptLedgerKey(entry.profileId), JSON.stringify(entry));
}

function clearAssignmentCreateAttemptLedger(entry: AssignmentCreateAttemptLedgerEntry) {
  const storage = browserStorage();
  if (!storage) return;
  const key = assignmentCreateAttemptLedgerKey(entry.profileId);
  const current = readAssignmentCreateAttemptLedger(entry.profileId);
  if (current?.requestId === entry.requestId) {
    storage.removeItem(key);
  }
}

async function sha256Hex(value: Blob | string) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This browser cannot verify submission integrity. Update your browser and try again.');
  }
  const bytes = typeof value === 'string'
    ? new TextEncoder().encode(value)
    : new Uint8Array(await value.arrayBuffer());
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function getAssignmentCreateAttempt(
  profileId: string,
  payload: Record<string, unknown>,
): Promise<AssignmentCreateAttemptLedgerEntry> {
  const payloadFingerprint = await sha256Hex(canonicalJson(payload));
  const existing = readAssignmentCreateAttemptLedger(profileId);
  if (existing?.payloadFingerprint === payloadFingerprint) {
    return existing;
  }

  const entry: AssignmentCreateAttemptLedgerEntry = {
    version: 1,
    profileId,
    requestId: createSubmissionAttemptId(),
    payloadFingerprint,
    createdAt: new Date().toISOString(),
  };
  writeAssignmentCreateAttemptLedger(entry);
  return entry;
}

function sameSubmissionPayload(left: SubmissionAttemptLedgerEntry, right: SubmissionAttemptLedgerEntry) {
  const leftPages = left.additionalFiles ?? [];
  const rightPages = right.additionalFiles ?? [];
  return left.contentSha256 === right.contentSha256
    && left.textAnswerSha256 === right.textAnswerSha256
    && left.originalFilename === right.originalFilename
    && left.mimeType === right.mimeType
    && left.sizeBytes === right.sizeBytes
    && leftPages.length === rightPages.length
    && leftPages.every((page, index) => {
      const next = rightPages[index];
      return page.storage_key.split('/').slice(-2).join('/') === next.storage_key.split('/').slice(-2).join('/')
        && page.original_filename === next.original_filename
        && page.mime_type === next.mime_type
        && page.size_bytes === next.size_bytes;
    });
}

function submissionAttemptRpcArgs(entry: SubmissionAttemptLedgerEntry, textAnswer: string | null): SubmissionAttemptRpcArgs {
  return {
    p_assignment_id: entry.assignmentId,
    p_submission_id: entry.submissionId,
    p_storage_key: entry.storageKey,
    p_file_url: entry.storageKey,
    p_original_filename: entry.originalFilename,
    p_mime_type: entry.mimeType,
    p_size_bytes: entry.sizeBytes,
    p_text_answer: textAnswer,
  };
}

function mutationError(error: unknown, fallback: string) {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error
      ? String(error.message)
      : '';
  if (message.includes('assignment_resubmissions_disabled')) return new Error('This assignment accepts one submission only.');
  if (message.includes('assignment_not_open_for_submission')) return new Error('This assignment no longer accepts submissions.');
  if (message.includes('submission_file_not_found')) return new Error('Some files did not finish uploading. Retry with the same files.');
  if (message.includes('submission_attempt_expired')) return new Error('This upload expired. Select your files again to start a new submission.');
  if (message.includes('submission_revision_conflict') || message.includes('submission_revision_required')) {
    return new Error('This submission changed while you were editing. Reload it before saving your review.');
  }
  if (message.includes('assignment_revision_conflict') || message.includes('assignment_revision_required')) {
    return new Error('This assignment changed while you were editing. Reload it before saving again.');
  }
  if (message.includes('assignment_create_retry_payload_mismatch')) {
    return new Error('This retry does not match the original assignment creation. Start a new assignment instead.');
  }
  if (message.includes('assignment_create_request_id_required')) {
    return new Error('Assignment creation needs the latest app version. Reload and try again.');
  }
  const assignmentErrors = new Map([
    ['assignment_target_not_allocated_to_tutor', 'One or more learners are no longer allocated to you. Reopen the assignment and review its recipients.'],
    ['assignment_target_organization_forbidden', 'All recipients must belong to the assignment’s organisation.'],
    ['assignment_target_grade_mismatch', 'All recipients must be in the assignment’s grade.'],
    ['assignment_recipients_required_for_grade_change', 'Choose recipients in the new grade before saving.'],
    ['assignment_recipients_required', 'Choose at least one recipient before publishing.'],
    ['assignment_recipients_invalid', 'Choose up to 250 active learners.'],
    ['assignment_publication_details_required', 'Add a subject, instructions, deadline and total marks before publishing.'],
    ['assignment_deadline_must_be_future', 'Choose a deadline in the future.'],
    ['assignment_rubric_total_mismatch', 'Total marks must match the existing rubric.'],
  ]);
  for (const [code, description] of assignmentErrors) {
    if (message.includes(code)) return new Error(description);
  }
  if (message) {
    return error instanceof Error ? error : new Error(message);
  }
  return new Error(fallback);
}

function captureAssignmentError(action: string, error: unknown, metadata: Record<string, unknown> = {}) {
  captureAppError(error, {
    featureArea: 'assignments',
    action,
    metadata,
  });
}

// Queue durable background work only, then kick the worker without waiting
// for the AI result. The submission transaction has already been confirmed,
// so grading can finish in the background without blocking the learner.
async function triggerAiGrading(client: ReturnType<typeof requireSupabase>, submissionId: string) {
  const queued = await (client as unknown as {
    rpc: (name: 'enqueue_ai_grading', args: { p_submission_id: string }) => Promise<{ error: Error | null }>;
  }).rpc('enqueue_ai_grading', { p_submission_id: submissionId });
  if (queued.error) {
    captureAssignmentError('assignment_submission.ai_grading_queue_failed', queued.error, { submission_id: submissionId });
    return;
  }

  void (client as unknown as {
    functions: {
      invoke: (
        name: 'grade-submission',
        options: { body: { submissionId: string } },
      ) => Promise<{ error: Error | null }>;
    };
  }).functions.invoke('grade-submission', { body: { submissionId } }).then(
    ({ error }) => {
      if (error) {
        captureAssignmentError('assignment_submission.ai_grading_invoke_failed', error, {
          submission_id: submissionId,
        });
      }
    },
    (error) => {
      captureAssignmentError('assignment_submission.ai_grading_invoke_failed', error, {
        submission_id: submissionId,
      });
    },
  );
}

async function confirmSubmissionAttempt(
  client: ReturnType<typeof requireSupabase>,
  entry: SubmissionAttemptLedgerEntry,
): Promise<boolean> {
  const args: ConfirmSubmissionAttemptDigestRpcArgs = {
    p_assignment_id: entry.assignmentId,
    p_submission_id: entry.submissionId,
    p_content_sha256: entry.contentSha256,
    p_text_answer_sha256: entry.textAnswerSha256,
  };
  const confirmed = await (client as unknown as {
    rpc: (
      name: 'confirm_assignment_submission_attempt_digest',
      rpcArgs: ConfirmSubmissionAttemptDigestRpcArgs,
    ) => Promise<{ data: SubmitAssignmentRpcResult[] | SubmitAssignmentRpcResult | null; error: Error | null }>;
  }).rpc('confirm_assignment_submission_attempt_digest', args);

  if (confirmed.error) {
    throw mutationError(confirmed.error, 'Could not confirm the previous submission attempt.');
  }

  const row = Array.isArray(confirmed.data) ? confirmed.data[0] : confirmed.data;
  if (!row) {
    return false;
  }
  if (!row.submission_id || row.submission_id.toLowerCase() !== entry.submissionId) {
    throw new Error('Submission confirmation did not match this attempt.');
  }
  return true;
}

async function beginSubmissionAttempt(
  client: ReturnType<typeof requireSupabase>,
  entry: SubmissionAttemptLedgerEntry,
  textAnswer: string | null,
) {
  const args: BeginSubmissionAttemptRpcArgs = {
    p_assignment_id: entry.assignmentId,
    p_submission_id: entry.submissionId,
    p_storage_key: entry.storageKey,
    p_original_filename: entry.originalFilename,
    p_mime_type: entry.mimeType,
    p_size_bytes: entry.sizeBytes,
    p_content_sha256: entry.contentSha256,
    p_text_answer: textAnswer,
    p_text_answer_sha256: entry.textAnswerSha256,
    p_additional_files: entry.additionalFiles,
  };
  const begun = await (client as unknown as {
    rpc: (
      name: 'begin_assignment_submission_pages',
      rpcArgs: BeginSubmissionAttemptRpcArgs,
    ) => Promise<{ data: SubmitAssignmentRpcResult[] | SubmitAssignmentRpcResult | null; error: Error | null }>;
  }).rpc('begin_assignment_submission_pages', args);
  if (begun.error) {
    throw mutationError(begun.error, 'Could not reserve this submission attempt.');
  }
  const row = Array.isArray(begun.data) ? begun.data[0] : begun.data;
  if (!row?.submission_id || row.submission_id.toLowerCase() !== entry.submissionId) {
    throw new Error('Submission reservation did not match this attempt.');
  }
}

export async function recoverPendingAssignmentSubmission(assignmentId: string): Promise<SubmissionRecoveryResult> {
  if (isE2EAuthMockEnabled()) return { status: 'none' };

  const client = requireSupabase();
  const profile = await getCurrentProfile();
  if (profile.role !== 'student') return { status: 'none' };
  const student = await getCurrentStudent(profile.id);
  const entry = readSubmissionAttemptLedger(student.id, assignmentId);
  if (!entry) return { status: 'none' };

  if (await confirmSubmissionAttempt(client, entry)) {
    clearSubmissionAttemptLedger(entry);
    await triggerAiGrading(client, entry.submissionId);
    return { status: 'confirmed', submissionId: entry.submissionId };
  }
  return {
    status: 'pending',
    submissionId: entry.submissionId,
    originalFilename: entry.originalFilename,
  };
}

async function getCurrentProfile() {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) {
    throw authError;
  }
  const authUserId = auth.user?.id;
  if (!authUserId) {
    throw new Error('Sign in before using this workflow.');
  }

  const result = await client.from('profiles').select('*').eq('auth_user_id', authUserId).single();
  if (result.error) {
    throw result.error;
  }
  const profile = result.data as Profile | null;
  if (!profile) {
    throw new Error('No profile is linked to the current account.');
  }

  return profile;
}

async function getCurrentStudent(profileId: string) {
  const client = requireSupabase();
  const result = await client.from('students').select('*').eq('profile_id', profileId).single();
  if (result.error) {
    throw result.error;
  }
  const student = result.data as Student | null;
  if (!student) {
    throw new Error('No student record is linked to the current profile.');
  }

  return student;
}

async function findOrCreateSubject(input: { subjectName: string; grade: string; curriculum?: string }) {
  const client = requireSupabase();
  const subjectName = input.subjectName.trim();
  const grade = input.grade.trim();
  const curriculum = input.curriculum?.trim() || 'CAPS';

  const existing = await client
    .from('subjects')
    .select('*')
    .eq('name', subjectName)
    .eq('grade', grade)
    .eq('curriculum', curriculum)
    .maybeSingle();

  if (existing.error) {
    throw existing.error;
  }
  if (existing.data) {
    return existing.data as Subject;
  }

  const created = await (client.from('subjects') as unknown as {
    insert: (payload: { name: string; grade: string; curriculum: string }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  })
    .insert({ name: subjectName, grade, curriculum })
    .select('*')
    .single();

  if (created.error) {
    captureAssignmentError('assignment.subject_create_failed', created.error);
    throw created.error;
  }

  return created.data as Subject;
}

function safeFileName(file: File) {
  return file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
}

export function createSubmissionAttemptId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseJsonField(value: string | undefined, fallback: unknown, label: string) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return fallback;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new Error(`${label} must be valid JSON.`);
  }
}

type AssignmentFinalizePayload = {
  p_assignment_id: string;
  p_title: string;
  p_description: string | null;
  p_subject_id: string | null;
  p_grade: string | null;
  p_due_date: string | null;
  p_status: AssignmentStatus;
  p_attachment_url: string | null;
  p_memo_url: string | null;
  p_expected_revision: number;
  p_rubric_json: unknown;
  p_total_marks?: number;
  p_allow_resubmissions?: boolean;
  p_allow_late_submissions?: boolean;
  p_student_ids?: string[];
};

type AssignmentPublishClient = {
  rpc: (
    name: 'create_assignment_draft' | 'save_assignment_distribution',
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: Error | null }>;
};

function assignmentFromRpc(data: unknown, fallback: string) {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error(fallback);
  }
  return row as Assignment;
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function sameTimestamp(left: string | null | undefined, right: string | null): boolean {
  if (!left && !right) {
    return true;
  }
  if (!left || !right) {
    return false;
  }
  return Date.parse(left) === Date.parse(right);
}

type StagedAssignmentAsset = { kind: AssignmentDocument; path: string };

async function stageAssignmentDocument(
  client: ReturnType<typeof requireSupabase>,
  assignmentId: string,
  kind: AssignmentDocument,
  file: File,
  staged: StagedAssignmentAsset[],
) {
  const document = assignmentDocuments[kind];
  const path = `${assignmentId}/staging/${createSubmissionAttemptId()}/${document.prefix}-${safeFileName(file)}`;
  // Remember the path before the request in case storage accepts the upload but the response is lost.
  staged.push({ kind, path });
  const uploaded = await client.storage.from(document.bucket).upload(path, file, {
    upsert: false,
    contentType: assignmentDocumentType(file, kind),
  });
  if (uploaded.error) throw uploaded.error;
  if (uploaded.data.path !== path) throw new Error('Upload returned an unexpected storage path.');
  return path;
}

async function discardStagedAssignmentAssets(
  client: ReturnType<typeof requireSupabase>,
  assignmentId: string,
  staged: StagedAssignmentAsset[],
) {
  await Promise.all(staged.map(async ({ kind, path }) => {
    try {
      // RLS allows removal only while the object has no assignment or grading reference.
      const { error } = await client.storage.from(assignmentDocuments[kind].bucket).remove([path]);
      if (error) throw error;
    } catch (error) {
      captureAssignmentError('assignment.staged_asset_cleanup_failed', error, { assignment_id: assignmentId });
    }
  }));
}

function validateAssignmentDocuments(input: Pick<CreateAssignmentInput, 'attachment' | 'memorandum' | 'totalMarks'>) {
  if (input.totalMarks != null && (!Number.isInteger(input.totalMarks) || input.totalMarks < 1 || input.totalMarks > 1000)) {
    throw new Error('Total marks must be a whole number between 1 and 1000.');
  }
  if (input.attachment) assignmentDocumentType(input.attachment, 'paper');
  if (input.memorandum) assignmentDocumentType(input.memorandum, 'marking');
}

async function confirmAssignmentFinalization(
  client: ReturnType<typeof requireSupabase>,
  payload: AssignmentFinalizePayload,
) {
  const confirmed = await client.rpc('get_assignment_distribution_library', { p_assignment_id: payload.p_assignment_id }).maybeSingle();
  if (confirmed.error || !confirmed.data) return null;
  const assignment = confirmed.data.assignment as Assignment;
  if (payload.p_student_ids && canonicalJson([...confirmed.data.student_ids].sort()) !== canonicalJson([...new Set(payload.p_student_ids)].sort())) {
    return null;
  }
  return (payload.p_total_marks === undefined || assignment.total_marks === payload.p_total_marks)
    && (payload.p_allow_resubmissions == null || assignment.allow_resubmissions === payload.p_allow_resubmissions)
    && (payload.p_allow_late_submissions == null || assignment.allow_late_submissions === payload.p_allow_late_submissions)
    && assignment.status === payload.p_status
    && assignment.attachment_url === payload.p_attachment_url
    && assignment.memo_url === payload.p_memo_url
    && assignment.title === payload.p_title
    && (assignment.description || null) === payload.p_description
    && (assignment.subject_id || null) === payload.p_subject_id
    && (assignment.grade || null) === payload.p_grade
    && sameTimestamp(assignment.due_date, payload.p_due_date)
    && canonicalJson(assignment.rubric_json || []) === canonicalJson(payload.p_rubric_json)
    && assignment.revision === payload.p_expected_revision + 1
    ? assignment
    : null;
}

export async function createAssignment(input: CreateAssignmentInput) {
  const client = requireSupabase();
  const profile = await getCurrentProfile();
  if (profile.role !== 'admin' && profile.role !== 'tutor') {
    const error = new Error('Only admins or tutors can create assignments.');
    captureAssignmentError('assignment.create_permission_denied', error, { role: profile.role });
    throw error;
  }

  const title = input.title.trim();
  const grade = input.grade.trim();
  if (!title || !input.subjectName.trim() || !grade) {
    throw new Error('Enter the assignment title, subject and grade.');
  }
  validateAssignmentDocuments(input);
  const rubricJson = parseJsonField(input.rubricJson, [], 'Rubric');
  const subject = await findOrCreateSubject(input);
  const description = input.description?.trim() || null;
  const dueDate = input.dueDate ? new Date(input.dueDate).toISOString() : null;
  const status = input.publish === false ? 'draft' : 'published';
  const studentIds = input.studentIds === undefined ? undefined : [...new Set(input.studentIds)].sort();
  const [paperHash, memoHash] = await Promise.all([
    input.attachment ? sha256Hex(input.attachment) : null,
    input.memorandum ? sha256Hex(input.memorandum) : null,
  ]);
  const createAttempt = await getAssignmentCreateAttempt(profile.id, {
    organizationId: input.organizationId ?? null,
    title, description, subjectId: subject.id, grade, dueDate, rubricJson, status,
    totalMarks: input.totalMarks, studentIds, paperHash, memoHash,
    allowResubmissions: input.allowResubmissions, allowLateSubmissions: input.allowLateSubmissions,
  });
  const drafted = await (client as unknown as AssignmentPublishClient).rpc('create_assignment_draft', {
    p_organization_id: input.organizationId ?? null,
    p_title: title,
    p_description: description,
    p_subject_id: subject.id,
    p_grade: grade,
    p_due_date: dueDate,
    p_rubric_json: rubricJson,
    p_client_request_id: createAttempt.requestId,
  });
  if (drafted.error) {
    captureAssignmentError('assignment.draft_create_failed', drafted.error, { role: profile.role });
    throw mutationError(drafted.error, 'Could not create the assignment draft.');
  }
  const draft = assignmentFromRpc(drafted.data, 'Assignment draft creation did not return an assignment.');
  if (draft.status === 'published' || (draft.status === 'draft' && draft.revision > 1)) {
    clearAssignmentCreateAttemptLedger(createAttempt);
    return draft;
  }
  if (draft.status !== 'draft' || !Number.isInteger(draft.revision) || draft.revision < 1) {
    throw new Error('This assignment changed. Reopen it from the assignment library.');
  }

  const staged: StagedAssignmentAsset[] = [];
  try {
    const attachmentPath = input.attachment ? await stageAssignmentDocument(client, draft.id, 'paper', input.attachment, staged) : null;
    const memoPath = input.memorandum ? await stageAssignmentDocument(client, draft.id, 'marking', input.memorandum, staged) : null;
    const assignment = await finalizeDistribution(client, {
      p_assignment_id: draft.id,
      p_title: title,
      p_description: description,
      p_subject_id: subject.id,
      p_grade: grade,
      p_due_date: dueDate,
      p_status: status,
      p_attachment_url: attachmentPath,
      p_memo_url: memoPath,
      p_expected_revision: draft.revision,
      p_rubric_json: rubricJson,
      p_total_marks: input.totalMarks,
      p_allow_resubmissions: input.allowResubmissions,
      p_allow_late_submissions: input.allowLateSubmissions,
      p_student_ids: studentIds,
    });
    clearAssignmentCreateAttemptLedger(createAttempt);
    return assignment;
  } catch (error) {
    await discardStagedAssignmentAssets(client, draft.id, staged);
    captureAssignmentError('assignment.publish_failed', error, { assignment_id: draft.id });
    const failure = mutationError(error, 'Could not save the assignment.');
    throw new Error(`${failure.message} Your draft is in the assignment library.`);
  }
}

async function finalizeDistribution(client: ReturnType<typeof requireSupabase>, payload: AssignmentFinalizePayload) {
  const finalized = await (client as unknown as AssignmentPublishClient).rpc('save_assignment_distribution', payload);
  if (!finalized.error) return assignmentFromRpc(finalized.data, 'Assignment save did not return an assignment.');
  const confirmed = await confirmAssignmentFinalization(client, payload);
  if (confirmed) return confirmed;
  throw finalized.error;
}

export async function updateAssignment(input: UpdateAssignmentInput) {
  const client = requireSupabase();
  const profile = await getCurrentProfile();
  if (profile.role !== 'admin' && profile.role !== 'tutor') {
    const error = new Error('Only admins or tutors can update assignments.');
    captureAssignmentError('assignment.update_permission_denied', error, { role: profile.role });
    throw error;
  }
  const title = input.title.trim();
  if (!title) throw new Error('Assignment title is required.');
  if (!Number.isInteger(input.expectedRevision) || input.expectedRevision < 1) {
    throw new Error('Assignment revision is unavailable. Reload before saving.');
  }
  validateAssignmentDocuments(input);

  const existing = await client.from('assignments').select('*').eq('id', input.assignmentId).single();
  if (existing.error) {
    captureAssignmentError('assignment.load_for_update_failed', existing.error, { assignment_id: input.assignmentId });
    throw existing.error;
  }
  const current = existing.data as Assignment;
  if (current.revision !== input.expectedRevision) {
    throw new Error('This assignment changed while you were editing. Reopen it before saving again.');
  }
  if (profile.role === 'tutor' && current.created_by !== profile.id) {
    throw new Error('Tutors can only update assignments they created.');
  }

  const grade = input.grade?.trim() || current.grade || '';
  const subjectName = input.subjectName?.trim();
  const subjectId = subjectName
    ? (await findOrCreateSubject({ subjectName, grade, curriculum: input.curriculum })).id
    : current.subject_id ?? null;
  const rubricJson = parseJsonField(input.rubricJson, current.rubric_json || [], 'Rubric');
  const staged: StagedAssignmentAsset[] = [];
  try {
    const attachmentPath = input.attachment
      ? await stageAssignmentDocument(client, input.assignmentId, 'paper', input.attachment, staged)
      : current.attachment_url ?? null;
    const memoPath = input.memorandum
      ? await stageAssignmentDocument(client, input.assignmentId, 'marking', input.memorandum, staged)
      : input.removeMemorandum ? null : current.memo_url ?? null;
    const saved = await finalizeDistribution(client, {
      p_assignment_id: input.assignmentId,
      p_title: title,
      p_description: input.description?.trim() || null,
      p_subject_id: subjectId,
      p_grade: grade || null,
      p_due_date: input.dueDate ? new Date(input.dueDate).toISOString() : null,
      p_status: input.status,
      p_attachment_url: attachmentPath,
      p_memo_url: memoPath,
      p_expected_revision: input.expectedRevision,
      p_rubric_json: rubricJson,
      p_total_marks: input.totalMarks,
      p_allow_resubmissions: input.allowResubmissions,
      p_allow_late_submissions: input.allowLateSubmissions,
      p_student_ids: input.studentIds,
    });
    const replaced: StagedAssignmentAsset[] = [];
    if (current.attachment_url?.includes('/staging/') && current.attachment_url !== attachmentPath) {
      replaced.push({ kind: 'paper', path: current.attachment_url });
    }
    if (current.memo_url?.includes('/staging/') && current.memo_url !== memoPath) {
      replaced.push({ kind: 'marking', path: current.memo_url });
    }
    await discardStagedAssignmentAssets(client, input.assignmentId, replaced);
    return saved;
  } catch (error) {
    await discardStagedAssignmentAssets(client, input.assignmentId, staged);
    captureAssignmentError('assignment.update_failed', error, { assignment_id: input.assignmentId, status: input.status });
    throw mutationError(error, 'Could not update assignment.');
  }
}

export async function submitAssignment(input: SubmitAssignmentInput): Promise<SubmitAssignmentResult> {
  const proposedSubmissionId = input.submissionId.trim().toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(proposedSubmissionId)) {
    throw new Error('A valid submission attempt ID is required.');
  }

  const files = input.files ?? (input.file ? [input.file] : []);
  const textAnswer = input.textAnswer?.trim() || null;
  validateSubmissionFiles(files);
  if (!files.length && !textAnswer) throw new Error('Add a file or a written answer before submitting.');
  if (textAnswer && textAnswer.length > SUBMISSION_ANSWER_LIMIT) throw new Error('Keep your written answer under 20,000 characters.');
  if (isE2EAuthMockEnabled()) {
    return submitE2EAssignment({ ...input, file: files[0], files, submissionId: proposedSubmissionId });
  }

  const client = requireSupabase();
  const profile = await getCurrentProfile();
  if (profile.role !== 'student') {
    const error = new Error('Only students can submit assignments.');
    captureAssignmentError('assignment_submission.permission_denied', error, { role: profile.role });
    throw error;
  }

  const student = await getCurrentStudent(profile.id);
  const hashes: string[] = [];
  for (const file of files) hashes.push(await sha256Hex(file));
  if (new Set(hashes).size !== hashes.length) throw new Error('Remove duplicate files before submitting.');
  const textAnswerSha256 = textAnswer ? await sha256Hex(textAnswer) : null;

  const buildEntry = (submissionId: string): SubmissionAttemptLedgerEntry => {
    const [first, ...additionalFiles] = files.map((file, index): AssignmentSubmissionPage => ({
      storage_key: `${student.id}/${input.assignmentId}/${submissionId}/${hashes[index]}/submission.${file.name.split('.').at(-1)?.toLowerCase()}`,
      original_filename: safeFileName(file),
      mime_type: file.type,
      size_bytes: file.size,
    }));
    return {
      version: 1,
      assignmentId: input.assignmentId,
      studentId: student.id,
      submissionId,
      storageKey: first?.storage_key ?? null,
      originalFilename: first?.original_filename ?? null,
      mimeType: first?.mime_type ?? null,
      sizeBytes: first?.size_bytes ?? null,
      contentSha256: hashes[0] ?? null,
      additionalFiles,
      textAnswerSha256,
      createdAt: new Date().toISOString(),
    };
  };

  let entry = buildEntry(proposedSubmissionId);
  const pendingEntry = readSubmissionAttemptLedger(student.id, input.assignmentId);
  if (pendingEntry) {
    try {
      if (await confirmSubmissionAttempt(client, pendingEntry)) {
        clearSubmissionAttemptLedger(pendingEntry);
        await triggerAiGrading(client, pendingEntry.submissionId);
        return { submissionId: pendingEntry.submissionId, recovered: true };
      }
    } catch (confirmationError) {
      captureAssignmentError('assignment_submission.previous_attempt_confirm_failed', confirmationError, {
        assignment_id: input.assignmentId,
        submission_id: pendingEntry.submissionId,
      });
      throw confirmationError;
    }
    if (Date.now() - Date.parse(pendingEntry.createdAt) < 24 * 60 * 60 * 1000 && sameSubmissionPayload(pendingEntry, entry)) {
      entry = pendingEntry;
    } else {
      clearSubmissionAttemptLedger(pendingEntry);
    }
  }

  writeSubmissionAttemptLedger(entry);
  await beginSubmissionAttempt(client, entry, textAnswer);
  const rpcArgs = submissionAttemptRpcArgs(entry, textAnswer);

  // A previous submit may have committed even though its response was lost.
  // Confirm the durable attempt before any immutable upload. An absent commit
  // is the only state that proceeds.
  try {
    if (await confirmSubmissionAttempt(client, entry)) {
      clearSubmissionAttemptLedger(entry);
      await triggerAiGrading(client, entry.submissionId);
      return { submissionId: entry.submissionId, recovered: true };
    }
  } catch (confirmationError) {
    captureAssignmentError('assignment_submission.confirm_failed', confirmationError, {
      assignment_id: input.assignmentId,
      has_file: files.length > 0,
      has_text_answer: Boolean(textAnswer),
    });
    throw confirmationError;
  }

  // Upload in order and keep each path immutable. The final RPC verifies
  // every reserved object, including any already accepted during a retry.
  for (const [index, file] of files.entries()) {
    const path = index === 0 ? entry.storageKey! : entry.additionalFiles![index - 1].storage_key;
    const uploaded = await client.storage.from('assignment-submissions').upload(path, file, {
      upsert: false,
      contentType: file.type,
      metadata: { original_filename: safeFileName(file), sha256: hashes[index] },
    });
    if (uploaded.error) {
      captureAssignmentError('assignment_submission.upload_failed', uploaded.error, {
        assignment_id: input.assignmentId, upload_size_bytes: file.size, mime_type: file.type,
      });
    } else if (uploaded.data.path !== path) {
      throw new Error('Submission upload returned an unexpected storage path.');
    }
  }

  const submitted = await (client as unknown as {
    rpc: (
      name: 'submit_assignment_submission',
      args: SubmissionAttemptRpcArgs,
    ) => Promise<{ data: SubmitAssignmentRpcResult[] | SubmitAssignmentRpcResult | null; error: Error | null }>;
  }).rpc('submit_assignment_submission', rpcArgs);

  if (submitted.error) {
    captureAssignmentError('assignment_submission.rpc_failed', submitted.error, {
      assignment_id: input.assignmentId,
      has_file: files.length > 0,
      has_text_answer: Boolean(textAnswer),
    });

    // Recover immediately when only the submit response was lost. If this
    // confirmation also fails, the UI retains the same UUID for the next
    // click; no Storage object is removed or overwritten here.
    try {
      if (await confirmSubmissionAttempt(client, entry)) {
        clearSubmissionAttemptLedger(entry);
        await triggerAiGrading(client, entry.submissionId);
        return { submissionId: entry.submissionId, recovered: true };
      }
    } catch (confirmationError) {
      captureAssignmentError('assignment_submission.confirm_after_rpc_failed', confirmationError, {
        assignment_id: input.assignmentId,
      });
    }
    throw mutationError(submitted.error, 'Could not submit assignment.');
  }

  const row = Array.isArray(submitted.data) ? submitted.data[0] : submitted.data;
  if (!row?.submission_id || row.submission_id.toLowerCase() !== entry.submissionId) {
    throw new Error('Submission confirmation was incomplete. Retry safely with the same work.');
  }

  clearSubmissionAttemptLedger(entry);
  await triggerAiGrading(client, entry.submissionId);
  return { submissionId: entry.submissionId };
}

export async function markSubmission(input: MarkSubmissionInput) {
  if (isE2EAuthMockEnabled()) {
    return markE2ESubmission(input);
  }

  const client = requireSupabase();
  const profile = await getCurrentProfile();
  if (profile.role !== 'admin' && profile.role !== 'tutor') {
    const error = new Error('Only admins or tutors can mark submissions.');
    captureAssignmentError('submission_marking.permission_denied', error, { role: profile.role });
    throw error;
  }
  if (!Number.isInteger(input.expectedRevision) || input.expectedRevision < 1) {
    throw new Error('Submission revision is unavailable. Reload before saving your review.');
  }

  const marks = input.marksAwarded?.trim() ? Number(input.marksAwarded) : null;
  if (marks !== null && (!Number.isFinite(marks) || marks < 0 || marks > 100)) {
    throw new Error('Marks must be a number between 0 and 100.');
  }

  const saved = await (client as unknown as {
    rpc: (
      name: 'mark_assignment_submission',
      args: {
        p_submission_id: string;
        p_expected_revision: number;
        p_marks_awarded: number | null;
        p_feedback: string | null;
        p_status: 'submitted' | 'marked' | 'returned';
        p_rubric_scores: unknown;
        p_marks_released: boolean;
        p_feedback_released: boolean;
      }
    ) => Promise<{ data: AssignmentSubmission[] | AssignmentSubmission | null; error: Error | null }>;
  }).rpc('mark_assignment_submission', {
    p_submission_id: input.submissionId,
    p_expected_revision: input.expectedRevision,
    p_marks_awarded: marks,
    p_feedback: input.feedback?.trim() || null,
    p_status: input.status,
    p_rubric_scores: parseJsonField(input.rubricScoresJson, {}, 'Rubric scores'),
    p_marks_released: Boolean(input.marksReleased),
    p_feedback_released: Boolean(input.feedbackReleased),
  });

  if (saved.error) {
    captureAssignmentError('submission_marking.rpc_failed', saved.error, {
      submission_id: input.submissionId,
      status: input.status,
      marks_released: Boolean(input.marksReleased),
      feedback_released: Boolean(input.feedbackReleased),
    });
    throw mutationError(saved.error, 'Could not mark submission.');
  }

  const submission = Array.isArray(saved.data) ? saved.data[0] : saved.data;
  if (!submission) {
    throw new Error('Submission was updated, but the marked record could not be loaded.');
  }

  return submission;
}
