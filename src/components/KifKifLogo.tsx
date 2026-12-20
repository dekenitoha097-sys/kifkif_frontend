import type { CSSProperties } from 'react';
import './kifkif-logo.css';

/**
 * Logo KifKif — « chacun sa part ».
 *
 * variant : 'mark' (pièce seule) | 'lockup' (pièce + nom KifKif)
 * theme   : 'auto' (suit le thème de l'appli : [data-theme] sur <html>, sinon la préférence système)
 *           | 'light' | 'dark' (force une variante)
 *           | 'mono' (une seule couleur : currentColor)
 * size    : hauteur en px (la largeur suit les proportions)
 */
export type KifKifLogoProps = {
  variant?: 'mark' | 'lockup';
  theme?: 'auto' | 'light' | 'dark' | 'mono';
  size?: number;
  title?: string;
  className?: string;
  style?: CSSProperties;
};

const SHARES = [
  'M16 16L16 4.039A13 13 0 0 0 4.039 16Z',
  'M16 18L4.039 18A13 13 0 0 0 16 29.961Z',
  'M18 18L18 29.961A13 13 0 0 0 29.961 18Z',
];
const SELECTED = 'M18.6 15.4V1.2A14.2 14.2 0 0 1 32.8 15.4Z';
const WORD_SCALE = 0.02107;
const WORD_X = 41.300;
const WORD_BASELINE = 23.270;
const WORD = [
    ['0.0', 'M562 0 310 341H209L515 730H703L428 381L426 452L760 0ZM82 0V730H246V0Z'],
    ['742.0', 'M99 0V548H259V0ZM26 430V548H259V430ZM161 602Q116 602 94.5 625.5Q73 649 73 685Q73 722 94.5 745.5Q116 769 161 769Q206 769 227.5 745.5Q249 722 249 685Q249 649 227.5 625.5Q206 602 161 602Z'],
    ['1066.0', 'M85 0V553Q85 648 139.0 694.0Q193 740 298 740H368V620H291Q264 620 249.0 605.0Q234 590 234 563V0ZM20 420V537H376V420Z'],
    ['1438.0', 'M562 0 310 341H209L515 730H703L428 381L426 452L760 0ZM82 0V730H246V0Z'],
    ['2180.0', 'M99 0V548H259V0ZM26 430V548H259V430ZM161 602Q116 602 94.5 625.5Q73 649 73 685Q73 722 94.5 745.5Q116 769 161 769Q206 769 227.5 745.5Q249 722 249 685Q249 649 227.5 625.5Q206 602 161 602Z'],
    ['2504.0', 'M85 0V553Q85 648 139.0 694.0Q193 740 298 740H368V620H291Q264 620 249.0 605.0Q234 590 234 563V0ZM20 420V537H376V420Z'],
];

export function KifKifLogo({ variant = 'mark', theme = 'auto', size = 32, title = 'KifKif', className, style }: KifKifLogoProps) {
  const lockup = variant === 'lockup';
  const viewBox = lockup ? '3.04 0.20 98.94 30.76' : '3.04 0.2 30.76 30.76';
  const ratio = lockup ? 3.2164 : 1;
  return (
    <svg
      viewBox={viewBox}
      width={Math.round(size * ratio)}
      height={size}
      role="img"
      aria-label={title}
      className={['kk-logo', `kk-logo--${theme}`, className].filter(Boolean).join(' ')}
      style={style}
    >
      {SHARES.map((d) => <path key={d} className="kk-logo__share" d={d} />)}
      <path className="kk-logo__selected" d={SELECTED} />
      {lockup && (
        <g className="kk-logo__word" transform={`translate(${WORD_X} ${WORD_BASELINE}) scale(${WORD_SCALE} ${-WORD_SCALE})`}>
          {WORD.map(([x, d]) => <path key={x} transform={`translate(${x} 0)`} d={d} />)}
        </g>
      )}
    </svg>
  );
}

export default KifKifLogo;
