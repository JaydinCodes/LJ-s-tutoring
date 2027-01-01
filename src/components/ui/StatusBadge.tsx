import type { AssignmentLifecycleStatus } from '../../features/assignments/assignmentStatus';
import { getAssignmentStatusLabel, getAssignmentStatusVariant } from '../../features/assignments/assignmentStatus';

const assignmentStatuses = new Set<string>([
  'not_started',
  'due_soon',
  'submitted',
  'late_submitted',
  'under_review',
  'marked',
  'returned_for_correction',
  'missing',
  'closed',
  'draft',
  'archived',
]);

const communicationStatusMeta: Record<string, { label: string; variant: keyof typeof variantClass }> = {
  scheduled: { label: 'Scheduled', variant: 'info' },
  queued: { label: 'Queued', variant: 'info' },
  processing: { label: 'Attempting', variant: 'warning' },
  sent: { label: 'Provider accepted', variant: 'info' },
  delivered: { label: 'Delivered', variant: 'success' },
  read: { label: 'Read', variant: 'success' },
  dispatched: { label: 'Dispatched', variant: 'success' },
  failed: { label: 'Failed', variant: 'danger' },
  dead_lettered: { label: 'Retries exhausted', variant: 'danger' },
  unknown: { label: 'Outcome unknown', variant: 'warning' },
  blocked: { label: 'Blocked', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
};

const variantClass = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  info: 'bg-sky-50 text-sky-700 ring-sky-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-red-200',
};

export function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const isAssignmentStatus = assignmentStatuses.has(normalized);
  const communicationStatus = communicationStatusMeta[normalized];
  const label = isAssignmentStatus
    ? getAssignmentStatusLabel(normalized as AssignmentLifecycleStatus)
    : communicationStatus
      ? communicationStatus.label
      : value.replace(/_/g, ' ');
  const tone = isAssignmentStatus
    ? variantClass[getAssignmentStatusVariant(normalized as AssignmentLifecycleStatus)]
    : communicationStatus
      ? variantClass[communicationStatus.variant]
      : normalized.includes('partial') || normalized.includes('pending') || normalized.includes('draft') || normalized.includes('returned') || normalized === 'late'
        ? variantClass.warning
        : normalized === 'issued' || normalized === 'excused'
          ? variantClass.info
          : normalized.includes('paid') || normalized.includes('active') || normalized.includes('marked') || normalized === 'present' || normalized === 'approved'
            ? variantClass.success
            : normalized.includes('overdue') || normalized.includes('rejected') || normalized.includes('missing') || normalized === 'absent' || normalized === 'suspended'
              ? variantClass.danger
              : variantClass.neutral;

  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${tone}`}>{label}</span>;
}
