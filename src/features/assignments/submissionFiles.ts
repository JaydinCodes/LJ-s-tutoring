import type { AssignmentSubmission, AssignmentSubmissionPage } from '../../types/lms';

export const SUBMISSION_FILE_LIMIT = 8;
export const SUBMISSION_FILE_BYTES = 5 * 1024 * 1024;
export const SUBMISSION_TOTAL_BYTES = 8 * 1024 * 1024;
export const SUBMISSION_ANSWER_LIMIT = 20_000;
export const submissionFileTypes = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

export function validateSubmissionFiles(files: File[]) {
  if (files.length > SUBMISSION_FILE_LIMIT) throw new Error('Add up to 8 files per submission.');
  if (files.reduce((total, file) => total + file.size, 0) > SUBMISSION_TOTAL_BYTES) {
    throw new Error('Your files must total 8 MiB or less.');
  }
  for (const file of files) {
    const extensions = Object.entries(submissionFileTypes).find(([type]) => type === file.type)?.[1];
    if (!extensions?.some((extension) => file.name.toLowerCase().endsWith(extension))) {
      throw new Error('Choose a PDF, JPG, PNG or WebP file.');
    }
    if (!file.size || file.size > SUBMISSION_FILE_BYTES) throw new Error('Each file must be between 1 byte and 5 MiB.');
  }
}

export function submissionFileLinks(submission: AssignmentSubmission) {
  const first = submission.file_url ? [{ name: submission.original_filename || 'Submitted file', href: submission.file_url }] : [];
  return [...first, ...(submission.additional_files ?? []).flatMap((page) =>
    page.file_url ? [{ name: page.original_filename, href: page.file_url }] : [],
  )];
}

export function withSubmissionPages<T extends { additional_files: unknown }>(row: T) {
  const { additional_files, ...submission } = row;
  return {
    ...submission,
    additional_files: Array.isArray(additional_files) ? additional_files.filter(isSubmissionPage) : [],
  };
}

function isSubmissionPage(value: unknown): value is AssignmentSubmissionPage {
  return Boolean(value && typeof value === 'object'
    && 'storage_key' in value && typeof value.storage_key === 'string'
    && 'original_filename' in value && typeof value.original_filename === 'string'
    && 'mime_type' in value && typeof value.mime_type === 'string'
    && 'size_bytes' in value && typeof value.size_bytes === 'number');
}
