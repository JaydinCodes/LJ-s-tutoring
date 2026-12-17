export const mathFlags = ['unreadable', 'ambiguous', 'uncertain', 'missing_working'] as const;
export const awardKinds = ['method', 'accuracy', 'answer'] as const;

type Flag = typeof mathFlags[number];
type AwardKind = typeof awardKinds[number];
type EvidenceSource = { text: string } | { singlePage: boolean };

type Award = {
  kind: AwardKind;
  marks: number;
  source: string;
  page: number;
  working: string;
  reason: string;
};

const object = (value: unknown) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
};

function invalid(): never {
  throw new Error('math_response_invalid');
}

function text(value: unknown, max: number, allowEmpty = false) {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) invalid();
  return value.trim();
}

function units(value: unknown, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) invalid();
  const scaled = Math.round(value * 100);
  if (scaled / 100 !== value) invalid();
  return scaled;
}

function entries(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max) invalid();
  return value as unknown[];
}

const normalizeWorking = (value: string) => value.replace(/\s+/g, ' ').trim();
const tokenChar = (value: string | undefined) => /[\p{L}\p{N}_]/u.test(value ?? '');
const digit = (value: string | undefined) => /[0-9]/.test(value ?? '');

function containsWorking(source: string, working: string) {
  const quote = normalizeWorking(working);
  for (let start = source.indexOf(quote); start !== -1; start = source.indexOf(quote, start + 1)) {
    const end = start + quote.length;
    const before = tokenChar(source[start - 1]) || (digit(quote[0]) && source[start - 1] === '.');
    const after = tokenChar(source[end]) || (digit(quote.at(-1)) && source[end] === '.' && digit(source[end + 1]));
    if ((!tokenChar(quote[0]) || !before) && (!tokenChar(quote.at(-1)) || !after)) return true;
  }
  return false;
}

export function scoreMathDraft(raw: unknown, expectedTotal: number, sources: ReadonlyMap<string, EvidenceSource>) {
  const draft = object(raw);
  const expectedUnits = units(expectedTotal, 1000);
  if (expectedUnits === 0 || draft.referencesAligned !== true) invalid();

  const sourceText = new Map([...sources].flatMap(([label, source]) => 'text' in source ? [[label, normalizeWorking(source.text)] as const] : []));
  const seen = new Set<string>();
  let totalEarned = 0;
  let totalMaximum = 0;
  const questions = entries(draft.questions, 100).map((value) => {
    const item = object(value);
    const question = text(item.question, 12);
    const subquestion = text(item.subquestion, 30, true).toLowerCase();
    if (!/^[1-9]\d*$/.test(question) || (subquestion && !/^[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(subquestion))) invalid();
    const id = subquestion ? `${question}.${subquestion}` : question;
    if (seen.has(id)) invalid();
    seen.add(id);

    const maximum = units(item.maxMarks, expectedTotal);
    if (maximum === 0) invalid();
    const flags = entries(item.flags, mathFlags.length).map((flag) => {
      if (!mathFlags.includes(flag as Flag)) invalid();
      return flag as Flag;
    });
    if (new Set(flags).size !== flags.length) invalid();
    const withheld = flags.some((flag) => flag !== 'missing_working');
    const alternative = item.alternative;
    if (typeof alternative !== 'boolean') invalid();

    let earned = 0;
    const awards: Award[] = entries(item.awards, 30).map((entry) => {
      const award = object(entry);
      const kind = award.kind as AwardKind;
      const marks = units(award.marks, maximum / 100);
      const source = text(award.source, 40);
      const evidence = sources.get(source);
      const page = award.page;
      const working = text(award.working, 500);
      const reason = text(award.reason, 300);
      if (!awardKinds.includes(kind) || marks === 0 || withheld || !evidence ||
        typeof page !== 'number' || !Number.isInteger(page) || page < 1 ||
        (('text' in evidence || evidence.singlePage) && page !== 1)) invalid();
      const transcript = sourceText.get(source);
      if (transcript !== undefined && !containsWorking(transcript, working)) invalid();
      earned += marks;
      return { kind, marks: marks / 100, source, page, working, reason };
    });
    if (earned > maximum) invalid();
    totalEarned += earned;
    totalMaximum += maximum;
    return {
      id, question, subquestion, maxMarks: maximum / 100, marksAwarded: earned / 100,
      awards, flags, alternative,
      reasoningIssue: text(item.reasoningIssue, 300, true),
      feedback: text(item.feedback, 300),
    };
  });

  if (totalMaximum !== expectedUnits || [...seen].some((id) => {
    const parts = id.split('.');
    return parts.some((_, index) => index > 0 && seen.has(parts.slice(0, index).join('.')));
  })) invalid();

  return {
    version: 1,
    provisional: true,
    questions,
    marksAwarded: totalEarned / 100,
    maxMarks: totalMaximum / 100,
    percentage: Math.round(totalEarned * 10_000 / totalMaximum) / 100,
    confidence: units(draft.confidence, 100) / 100,
    feedback: text(draft.feedback, 600),
    requiresAttention: questions.some((question) => question.flags.length > 0),
  };
}