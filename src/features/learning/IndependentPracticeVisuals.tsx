const conceptArt: Record<string, { file: string; alt: string; caption: string }> = {
  'ALGEBRAIC-EXPRESSIONS': {
    file: 'algebra-tiles.webp',
    alt: 'Odie beside groups of square and rectangular algebra tiles',
    caption: 'Algebra tiles give you a way to picture terms and factors as parts of an area.',
  },
  INTEGERS: {
    file: 'integer-temperature.webp',
    alt: 'A learner beside a thermometer and a frosted window',
    caption: 'Think of zero as a reference point. Temperatures can move up or down from it.',
  },
  'LINEAR-GRAPHS': {
    file: 'graph-cape-trail.webp',
    alt: 'A coastal hiking trail with a graph beside it',
    caption: 'A graph can track how a trail changes as you move along it.',
  },
};

export function PracticeConceptArt({ topicCode }: { topicCode: string }) {
  const art = conceptArt[topicCode];
  if (!art) return null;
  return <details className="learning-lesson-resources">
    <summary className="flex items-center gap-2">
      Picture the idea
    </summary>
    <figure className="mt-3 max-w-lg">
      <img className="h-auto w-full rounded-xl" alt={art.alt} width={900} height={600}
        src={'/images/studio/practice/' + art.file} loading="lazy" decoding="async" />
      <figcaption className="mt-2 text-sm leading-6">{art.caption}</figcaption>
    </figure>
  </details>;
}

export function PracticeQuestionFigure({ figure }: { figure: unknown }) {
  if (!figure || typeof figure !== 'object' || !('kind' in figure) || figure.kind !== 'line_segment') return null;
  const coordinate = (field: 'x1' | 'y1' | 'x2' | 'y2') => {
    const candidate = (figure as Record<string, unknown>)[field];
    return typeof candidate === 'number' && Number.isInteger(candidate) && Math.abs(candidate) <= 10 ? candidate : null;
  };
  const x1 = coordinate('x1');
  const y1 = coordinate('y1');
  const x2 = coordinate('x2');
  const y2 = coordinate('y2');
  if (x1 === null || y1 === null || x2 === null || y2 === null) return null;
  const extent = Math.max(2, Math.abs(x1), Math.abs(y1), Math.abs(x2), Math.abs(y2));
  const ticks = Array.from({ length: extent * 2 + 1 }, (_, index) => index - extent);
  const x = (value: number) => 140 + (value * 112) / extent;
  const y = (value: number) => 140 - (value * 112) / extent;
  return <figure className="my-4 w-full max-w-xs">
    <svg viewBox="0 0 280 280" className="w-full" role="img"
      aria-label={`Coordinate grid with segment AB from A (${x1}, ${y1}) to B (${x2}, ${y2})`}>
      {ticks.map((tick) => <g key={tick} stroke="currentColor" strokeOpacity={tick === 0 ? 0.9 : 0.18}>
        <path d={`M ${x(tick)} 23 V 257 M 23 ${y(tick)} H 257`} />
      </g>)}
      <text x={260} y={136} fill="currentColor" fontSize={13}>x</text>
      <text x={145} y={18} fill="currentColor" fontSize={13}>y</text>
      <text x={145} y={153} fill="currentColor" fontSize={12}>0</text>
      <text x={x(extent)} y={154} textAnchor="middle" fill="currentColor" fontSize={12}>{extent}</text>
      <text x={146} y={y(extent) - 3} fill="currentColor" fontSize={12}>{extent}</text>
      <line x1={x(x1)} y1={y(y1)} x2={x(x2)} y2={y(y2)} stroke="currentColor" strokeWidth={3} />
      <circle cx={x(x1)} cy={y(y1)} r={4} fill="currentColor" />
      <circle cx={x(x2)} cy={y(y2)} r={4} fill="currentColor" />
      <text x={x(x1) + 7} y={y(y1) - 6} fill="currentColor" fontSize={14}>A</text>
      <text x={x(x2) + 7} y={y(y2) - 6} fill="currentColor" fontSize={14}>B</text>
    </svg>
    <figcaption className="text-sm">Each grid step is one unit.</figcaption>
  </figure>;
}
