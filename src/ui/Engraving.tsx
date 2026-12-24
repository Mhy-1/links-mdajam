import type { CSSProperties } from 'react';
import type { Cut, Engraving as Drawing } from '../../build/engraving.ts';

interface Props {
  className: string;
  drawing: Drawing;
  /** The lines in groups, so that the stylesheet can light one group at a time. */
  bands: Cut[][];
}

/** The MD mark in ruled lines. The stylesheet decides how far apart they are. */
export const Engraving = ({ className, drawing, bands }: Props) => (
  <svg
    className={className}
    viewBox={drawing.viewBox}
    style={{ '--wide': drawing.width, '--tall': drawing.height } as CSSProperties}
    fill="currentColor"
    aria-hidden="true"
  >
    {bands.map((cuts, band) => (
      <g key={band}>
        {cuts.map(({ line, path }) => (
          <path key={path} d={path} style={{ '--line': line } as CSSProperties} />
        ))}
      </g>
    ))}
  </svg>
);
