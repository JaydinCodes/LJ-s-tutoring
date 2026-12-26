import type { ReactNode } from 'react';
import {
  Circle,
  Coordinates,
  Line,
  Mafs,
  MovablePoint,
  Plot,
  Point,
  Polygon,
  Polyline,
  Text,
  Theme,
  useMovablePoint,
  vec,
  Vector,
} from 'mafs';

export {
  Circle,
  Coordinates,
  Line,
  MovablePoint,
  Plot,
  Point,
  Polygon,
  Polyline,
  Text,
  Theme,
  useMovablePoint,
  vec,
  Vector,
};

export const ODYSSEY_GRAPH = {
  blue: Theme.blue,
  teal: Theme.green,
  coral: Theme.red,
  amber: Theme.orange,
  violet: Theme.violet,
  gold: Theme.yellow,
  ink: Theme.foreground,
} as const;

type MathBoardProps = {
  ariaLabel: string;
  caption?: string;
  height?: number;
  viewBox: { x: [number, number]; y: [number, number]; padding?: number };
  pan?: boolean;
  zoom?: boolean | { min: number; max: number };
  preserveAspectRatio?: 'contain' | false;
  children: ReactNode;
};

/**
 * Real interactive Desmos-style mathematical coordinate & dynamic geometry board
 * powered by Mafs. Adapts automatically to light and dark Odyssey themes.
 */
export function MathBoard({
  ariaLabel,
  caption,
  height = 285,
  viewBox,
  pan = false,
  zoom = false,
  preserveAspectRatio = 'contain',
  children,
}: MathBoardProps) {
  return (
    <figure className="od-math-board" role="figure" aria-label={ariaLabel}>
      <Mafs
        height={height}
        viewBox={viewBox}
        pan={pan}
        zoom={zoom}
        preserveAspectRatio={preserveAspectRatio}
      >
        {children}
      </Mafs>
      {caption ? <figcaption className="od-math-caption">{caption}</figcaption> : null}
    </figure>
  );
}

/**
 * Smooth mathematical angle arc drawn directly in coordinate space via Plot.Parametric.
 */
export function AngleArc({
  vertex,
  startRad,
  endRad,
  radius = 0.75,
  color = Theme.orange,
  weight = 2.5,
}: {
  vertex: vec.Vector2;
  startRad: number;
  endRad: number;
  radius?: number;
  color?: string;
  weight?: number;
}) {
  const [vx, vy] = vertex;
  const lo = Math.min(startRad, endRad);
  const hi = Math.max(startRad, endRad);
  if (hi - lo < 0.02) return null;
  return (
    <Plot.Parametric
      domain={[lo, hi]}
      xy={(t) => [vx + Math.cos(t) * radius, vy + Math.sin(t) * radius]}
      color={color}
      weight={weight}
    />
  );
}

/**
 * Exact 90-degree square marker drawn in coordinate space between two perpendicular unit directions.
 */
export function RightAngleMark({
  vertex,
  dirA,
  dirB,
  size = 0.45,
  color = Theme.orange,
}: {
  vertex: vec.Vector2;
  dirA: vec.Vector2;
  dirB: vec.Vector2;
  size?: number;
  color?: string;
}) {
  const u = vec.scale(vec.normalize(dirA), size);
  const v = vec.scale(vec.normalize(dirB), size);
  const p1 = vec.add(vertex, u);
  const p2 = vec.add(p1, v);
  const p3 = vec.add(vertex, v);
  return <Polyline points={[p1, p2, p3]} color={color} weight={2} />;
}
