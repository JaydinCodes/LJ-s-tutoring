'use strict';

const { buildBank } = require('./grade9-term2-assessment-content.cjs');

const feedbackCodes = new Set([
  'Q.G9.T2F.ALG-EXPR.TOPIC-BASELINE.5',
  'Q.G9.T2F.ALG-EXPR.ENDLINE.9',
  'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.9',
  'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.9',
]);
const promptCodes = new Set([
  'Q.G9.T2F.ALG-EXPR.ENDLINE.11',
  'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.11',
  'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.11',
]);

function buildCorrectedBank() {
  let correctedFeedback = 0;
  let correctedPrompts = 0;
  const bank = buildBank().map((question) => {
    if (feedbackCodes.has(question.code)) {
      const distractorExplanations = Object.fromEntries(Object.entries(question.distractorExplanations).map(([key, text]) => {
        if (!/does not divide.*evenly as written here/.test(text)) return [key, text];
        correctedFeedback += 1;
        return [key, 'Expanding doubles the constant inside the brackets, so it no longer matches the original expression.'];
      }));
      return { ...question, distractorExplanations };
    }
    if (promptCodes.has(question.code)) {
      if (!question.prompt.startsWith('Factorise completely:')) throw new Error(`Unexpected prompt for ${question.code}`);
      correctedPrompts += 1;
      return { ...question, prompt: question.prompt.replace('Factorise completely:', 'Factorise by taking out the common bracket:') };
    }
    return question;
  });
  if (correctedFeedback !== feedbackCodes.size || correctedPrompts !== promptCodes.size) throw new Error('Term 2 correction targets do not match the historical bank.');
  return bank;
}

module.exports = { buildCorrectedBank };