import type { ReactNode } from 'react';

export type PathwayVisualSlot =
  | {
      kind: 'image';
      src: string;
      alt: string;
      caption?: string;
    }
  | {
      kind: 'component';
      render: () => ReactNode;
    };

/**
 * Optional artwork / mock-design slots keyed by pathway section ID (e.g. 'T1-INT-01').
 * Drop local optimised .webp/.avif assets into `assets/learning-studio/<topic>/`
 * and register them here to display custom visuals alongside interactive maths widgets
 * without modifying lesson routing, formula cards, or progress tracking.
 */
export const PATHWAY_VISUAL_SLOTS: Readonly<Partial<Record<string, PathwayVisualSlot>>> = {};
