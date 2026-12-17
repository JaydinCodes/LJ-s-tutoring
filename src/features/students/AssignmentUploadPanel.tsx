import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, FilePlus2 } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { FormField, TextArea } from '../../components/ui/FormField';
import { InlineFeedback } from '../../components/ui/State';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import type { Assignment, AssignmentSubmission } from '../../types/lms';
import { createSubmissionAttemptId } from '../assignments/assignmentMutations';
import { SUBMISSION_ANSWER_LIMIT, SUBMISSION_FILE_BYTES, submissionFileTypes, validateSubmissionFiles } from '../assignments/submissionFiles';
import { useRecoverPendingStudentAssignmentMutation, useSubmitStudentAssignmentMutation } from './studentQueries';

export function AssignmentUploadPanel({ assignment, submission, disabled }: {
  assignment: Assignment;
  submission?: AssignmentSubmission;
  disabled: boolean;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [textAnswer, setTextAnswer] = useState(submission?.text_answer ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const attemptId = useRef<string>();
  const cameraInput = useRef<HTMLInputElement>(null);
  const submit = useSubmitStudentAssignmentMutation();
  const recover = useRecoverPendingStudentAssignmentMutation();
  const recoverAttempt = recover.mutateAsync;
  const busy = submit.isPending || recover.isPending;

  useEffect(() => {
    let mounted = true;
    void recoverAttempt(assignment.id).then((result) => {
      if (!mounted) return;
      if (result.status === 'confirmed') setMessage('Your previous submission was confirmed.');
      if (result.status === 'pending') setMessage('An upload was interrupted. Select the same files or type your answer again to continue.');
    }).catch((failure: unknown) => {
      if (mounted && !disabled) setError(failure instanceof Error ? failure.message : 'Could not check the previous upload.');
    });
    return () => { mounted = false; };
  }, [assignment.id, disabled, recoverAttempt]);

  function resetAttempt() {
    attemptId.current = undefined;
    setError('');
    setMessage('');
  }

  function addFiles(added: File[]) {
    if (!added.length) return;
    const next = [...files, ...added];
    try {
      validateSubmissionFiles(next);
      resetAttempt();
      setFiles(next);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not add the file.');
    }
  }

  function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = '';
  }

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: submissionFileTypes,
    disabled: submit.isPending || disabled,
    maxSize: SUBMISSION_FILE_BYTES,
    multiple: true,
    noClick: true,
    noKeyboard: true,
    onDrop(added, rejected) {
      addFiles(added);
      if (rejected.length) {
        setError(rejected.some((item) => item.errors.some((reason) => reason.code === 'file-too-large'))
          ? 'Each file must be 5 MiB or less.'
          : 'Choose a PDF, JPG, PNG or WebP file.');
      }
    },
  });

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled || (submission && !confirmed)) return;
    if (!files.length && !textAnswer.trim()) {
      setError('Add a file or write your answer first.');
      return;
    }
    setError('');
    setMessage('');
    try {
      attemptId.current ??= createSubmissionAttemptId();
      const result = await submit.mutateAsync({ assignmentId: assignment.id, submissionId: attemptId.current, files, textAnswer });
      attemptId.current = undefined;
      setFiles([]);
      setConfirmed(false);
      setMessage(result.recovered ? 'Your previous submission was confirmed.' : submission ? 'Resubmission saved.' : 'Submission saved.');
    } catch (failure) {
      captureAppError(failure, { featureArea: 'students', action: 'assignment_upload.submit_failed', role: 'student' });
      setError(failure instanceof Error ? failure.message : 'Your work could not be submitted. Try again.');
    }
  }

  if (disabled && !message) return null;

  return (
    <form className="mt-3 space-y-3" onSubmit={(event) => void send(event)}>
      {!disabled ? <fieldset disabled={submit.isPending} className="min-w-0 space-y-3">
        <div {...getRootProps({ className: `rounded-xl border border-dashed p-2 ${isDragActive ? 'border-academy-aegean dark:border-academy-gold' : 'border-slate-300 dark:border-slate-600'}` })}>
          <input {...getInputProps({ 'aria-label': 'Choose submission files' })} />
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={addPhoto} className="hidden" aria-label="Take a photo" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button type="button" className="academy-btn academy-btn-outline" onClick={open}><FilePlus2 size={17} aria-hidden="true" /> Add files</button>
            <button type="button" className="academy-btn academy-btn-outline" onClick={() => cameraInput.current?.click()}><Camera size={17} aria-hidden="true" /> Take photo</button>
          </div>
          <p className="mt-2 text-xs text-academy-muted">Up to 8 PDFs or photos (JPG, PNG, WebP). 5 MiB per file, 8 MiB total. Add photos in page order.</p>
        </div>
        {files.length ? <ol className="grid gap-2 sm:grid-cols-2" aria-label="Selected files">
          {files.map((file, index) => <SubmissionFilePreview key={`${file.name}-${file.lastModified}-${index}`} file={file} page={index + 1} onRemove={() => {
            resetAttempt();
            setFiles((current) => current.filter((_, position) => position !== index));
          }} />)}
        </ol> : null}
        <FormField label="Typed answer (optional)">
          <TextArea value={textAnswer} maxLength={SUBMISSION_ANSWER_LIMIT} onChange={(event) => {
            resetAttempt();
            setTextAnswer(event.target.value);
          }} placeholder="Write your answer or add a note for your tutor" />
        </FormField>
        {submission ? <div>
          <p className="text-xs text-academy-muted">Attach every page you want included in the new version.</p>
          <label className="flex min-h-11 items-center gap-2 font-medium">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            I understand this will update my existing submission.
          </label>
        </div> : null}
        <button className="academy-btn academy-btn-primary w-full sm:w-auto" type="submit" disabled={busy || Boolean(submission && !confirmed)}>
          {submit.isPending ? 'Uploading…' : recover.isPending ? 'Checking previous upload…' : submission ? 'Update submission' : 'Upload submission'}
        </button>
      </fieldset> : null}
      {message ? <p role="status" className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{message}</p> : null}
      {error ? <InlineFeedback>Upload failed. {error}</InlineFeedback> : null}
    </form>
  );
}

function SubmissionFilePreview({ file, page, onRemove }: { file: File; page: number; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return (
    <li className="min-w-0 rounded-xl border border-slate-200 p-2 dark:border-slate-700">
      {url && file.type.startsWith('image/') ? <img className="h-36 w-full rounded-lg bg-slate-100 object-contain dark:bg-slate-800" src={url} alt={`Preview of ${file.name}`} /> : null}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="break-all font-medium">{page}. {file.name}</p>
          {url ? <a className="inline-flex min-h-9 items-center text-academy-aegean underline dark:text-academy-gold" href={url} target="_blank" rel="noreferrer">Open preview</a> : null}
        </div>
        <button className="min-h-11 shrink-0 px-2 text-sm font-semibold text-red-700 dark:text-red-300" type="button" onClick={onRemove} aria-label={`Remove ${file.name}`}>Remove</button>
      </div>
    </li>
  );
}
