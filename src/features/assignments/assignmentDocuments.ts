const markingTypes: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  txt: 'text/plain',
};

const paperTypes: Record<string, string> = {
  ...markingTypes,
  gif: 'image/gif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  odt: 'application/vnd.oasis.opendocument.text',
  rtf: 'application/rtf',
};

export const assignmentDocuments = {
  paper: {
    bucket: 'assignment-files',
    prefix: 'attachment',
    label: 'Question paper',
    types: paperTypes,
    maxMegabytes: 20,
  },
  marking: {
    bucket: 'assignment-memos',
    prefix: 'ai-memo',
    label: 'Memorandum or rubric',
    types: markingTypes,
    maxMegabytes: 5,
  },
} as const;

export type AssignmentDocument = keyof typeof assignmentDocuments;

export function assignmentDocumentType(file: File, kind: AssignmentDocument) {
  const document = assignmentDocuments[kind];
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const contentType = document.types[extension];
  if (!Object.hasOwn(document.types, extension)) {
    throw new Error(`${document.label} must be a supported file type.`);
  }
  if (!file.size || file.size > document.maxMegabytes * 1024 * 1024) {
    throw new Error(`${document.label} must be non-empty and no larger than ${document.maxMegabytes} MB.`);
  }
  return contentType;
}

export function assignmentDocumentAccept(kind: AssignmentDocument) {
  return Object.keys(assignmentDocuments[kind].types).map((extension) => `.${extension}`).join(',');
}
