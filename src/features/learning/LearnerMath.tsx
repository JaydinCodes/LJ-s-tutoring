import { lazy, Suspense } from 'react';

const RenderedEquation = lazy(() => import('./RenderedEquation'));

export function MathEquation({ value, display = false }: { value: string; display?: boolean }) {
  return <Suspense fallback={<span role="status">Loading equation…</span>}>
    <RenderedEquation value={value} display={display} />
  </Suspense>;
}

// Explicit delimiters leave currency and older plain-text content intact.
export function MathText({ value }: { value: string }) {
  const parts = value.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g);
  return <>{parts.map((part, index) => index % 2 === 0 ? part
    : <MathEquation key={index} value={part.slice(2, -2)} display={part.startsWith('\\[')} />)}</>;
}
