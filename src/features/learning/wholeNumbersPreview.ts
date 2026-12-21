export const wholeNumbersPreviewEnabled = (import.meta.env.DEV || import.meta.env.MODE === 'staging')
  && import.meta.env.VITE_WHOLE_NUMBERS_PATHWAY === 'true';
