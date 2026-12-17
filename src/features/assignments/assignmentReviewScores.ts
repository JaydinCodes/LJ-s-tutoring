export interface ReviewScoreLimit {
  id: string;
  maxMarks: number;
}

export function calculateReviewScores(questions: ReviewScoreLimit[], edits: Record<string, string>) {
  let earned = 0;
  let available = 0;
  let missing = false;
  let invalid = false;
  const scores = Object.fromEntries(questions.map(({ id, maxMarks }) => {
    available += Math.round(maxMarks * 100);
    const text = edits[id]?.trim() ?? '';
    if (!text) {
      missing = true;
      return [id, null];
    }
    const value = Number(text);
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text) || !Number.isFinite(value) || value > maxMarks) {
      invalid = true;
      return [id, null];
    }
    earned += Math.round(value * 100);
    return [id, value];
  })) as Record<string, number | null>;
  return { scores, earned: earned / 100, available: available / 100, percentage: available ? Math.round(earned * 10_000 / available) / 100 : 0, missing, invalid };
}