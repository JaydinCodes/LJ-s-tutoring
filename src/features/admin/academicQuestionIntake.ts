import type { Json } from '../../../supabase/types/public.generated';

export type LocalExtraction = {
  id: string;
  prompt: string;
  raw: string;
  confidence: string;
  skill: string;
  flags: string[];
  assets: string[];
  sourceAnswer: string | null;
  calculated: string | null;
  candidate: boolean;
  locations: Json[];
};

export type LocalProvenance = { path: string; sha256: string; assets: string[] };

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function parseExtractionReview(value: unknown): LocalExtraction[] {
  if (!Array.isArray(value) || !value.length || value.length > 20000) {
    throw new Error('Select a Packet 01 questions.json file with up to 20,000 records.');
  }
  return value.map((entry) => {
    const row = asRecord(entry);
    if (!row || !text(row.record_id) || typeof row.text !== 'string' || !Array.isArray(row.flags)) {
      throw new Error('This file does not match the Packet 01 question review format.');
    }
    const answers = asRecord(row.answers);
    return {
      id: text(row.record_id), prompt: row.text, raw: text(row.raw), confidence: text(row.confidence) || 'unknown',
      skill: text(asRecord(row.classification)?.skill_code), flags: strings(row.flags), assets: strings(row.assets),
      sourceAnswer: text(asRecord(answers?.source_answer)?.text) || null,
      calculated: text(asRecord(answers?.calculated_answer)?.value) || null,
      candidate: row.import_candidate === true, locations: Array.isArray(row.locations) ? row.locations as Json[] : [],
    };
  });
}

export function parseDraftBatch(input: string): Json[] {
  const value: unknown = JSON.parse(input);
  if (!Array.isArray(value) || !value.length || value.length > 100) {
    throw new Error('A draft batch must contain 1–100 records. The Packet 01 pilot batch is empty.');
  }
  return value.map((entry) => {
    const row = asRecord(entry);
    if (!row || !text(row.itemCode) || !text(row.skillCode) || !asRecord(row.answerConfig)) {
      throw new Error('Each draft needs an item code, skill code and structured answer configuration.');
    }
    if (row.source || !text(row.itemCode).startsWith('Q.INGEST.')) return row as Json;
    // Packet 01 draft exports include source path and checksum in sourceNotes.
    // Additional evidence and warnings can be supplied in a structured source object.
    const notes = /^(.+) \| SHA-256 ([a-f0-9]{64}) \| (.+)$/.exec(text(row.sourceNotes));
    if (!notes) return row as Json;
    return { ...row, source: { path: notes[1], sha256: notes[2], note: 'Source question ' + notes[3] } } as Json;
  });
}

export function parseLocalProvenance(value: unknown): Map<string, LocalProvenance> {
  if (!Array.isArray(value) || !value.length || value.length > 20000) {
    throw new Error('Select a Packet 01 provenance.json file with up to 20,000 records.');
  }
  const entries = new Map<string, LocalProvenance>();
  for (const entry of value) {
    const row = asRecord(entry);
    const id = text(row?.id);
    const path = text(row?.path);
    const sha256 = text(row?.sha256);
    if (!id || !path || !/^[a-f0-9]{64}$/.test(sha256)) {
      throw new Error('This file does not match the Packet 01 provenance format.');
    }
    entries.set(id, { path, sha256, assets: strings(row?.assets) });
  }
  return entries;
}

export function parseLocalReview(value: unknown) {
  if (Array.isArray(value)) return { rows: parseExtractionReview(value), provenance: null };

  const packet = asRecord(value);
  if (packet?.schema !== 'odysseus.source-review.v1' || !Array.isArray(packet.provenance)) {
    throw new Error('Select a review packet or a questions.json file.');
  }
  const rows = parseExtractionReview(packet.questions);
  const provenance = parseLocalProvenance(packet.provenance);
  const ids = new Set(rows.map((row) => row.id));
  if (ids.size !== rows.length || ids.size !== provenance.size ||
      provenance.size !== packet.provenance.length || rows.some((row) => !provenance.has(row.id))) {
    throw new Error('The packet must contain matching, unique question and source records.');
  }
  return { rows: rows.map((row) => ({ ...row, candidate: false })), provenance };
}

export function academicMessage(error: unknown): string {
  if (error instanceof SyntaxError) return 'The selected file contains invalid JSON.';
  const message = error instanceof Error ? error.message : text(asRecord(error)?.message);
  return message || 'The question bank request could not be completed.';
}

export function humanise(value: string): string {
  return value.replaceAll('_', ' ').toLowerCase().replace(/^./, (character) => character.toUpperCase());
}
