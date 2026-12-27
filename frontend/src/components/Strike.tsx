import { useEffect, type CSSProperties } from 'react';

/** `waiting`: the verdict lies under a folded strip. `falling`: the hammer is on its way or has just struck. */
export type StrikePhase = 'waiting' | 'falling';

/** One strike, from the first glimpse of the hammer to cold letters. The styles in strike.css keep within it. */
const strikeMs = 1700;

/** How far the burning edge bites into the strip, in px, from top to bottom. */
const bites = [6.4, 8.5, 7.6, 7.5, 9.8, 7.8, 9.1, 9.8, 9.8, 4.4, 5.1, 4.2, 8.1, 6.3, 7, 6.5, 5.7, 4.5, 5.7, 7.8, 6.7, 2.9, 4.9, 6, 7.1, 6, 5.3, 6, 6.9, 6, 6.5, 7.4, 7.6, 7.4, 6, 5.4, 5.6, 4, 3.7, 1.4, 4.4, 6, 4.3, 4.3, 4.3, 6.1, 6, 5.4, 5.2, 8.7, 6.8, 5.7, 7.9, 7.6, 8, 8.5, 7.6, 7, 7.4, 4.9];
const down = (i: number) => (i * 100) / (bites.length - 1);
/** The strip ends where the ember runs: both are cut along the same bites. */
const cut = { clipPath: `polygon(0 -20%, calc(100% - ${bites[0]}px) -20%, ${bites.map((bite, i) => `calc(100% - ${bite}px) ${down(i).toFixed(1)}%`).join(', ')}, calc(100% - ${bites.at(-1)}px) 120%, 0 120%)` } as CSSProperties;
const emberLine = `M${bites.map((bite, i) => `${20 - bite} ${down(i).toFixed(1)}`).join('L')}`;

/* Thrown up around the blow: [sideways, up, size, late]. */
const embers = [[-74, -58, 3, 0], [-46, -92, 2, 40], [-23, -66, 3, 10], [-9, -112, 2, 70], [14, -80, 3, 0], [33, -106, 2, 50], [58, -62, 3, 20], [84, -84, 2, 30], [-96, -30, 2, 20], [100, -34, 2, 0]] as const;
const smoke = [[-34, -70, 70, 0], [6, -96, 90, 60], [40, -64, 64, 120]] as const;
const thrown = ([x, y, size, late]: readonly [number, number, number, number]) => ({ '--x': `${x}px`, '--y': `${y}px`, '--size': `${size}px`, '--late': `${late}ms` }) as CSSProperties;

/**
 * What lies over a verdict until the hammer has struck, and the strike. It knows only the phase:
 * neither the verdict nor the judge can reach it, so every strike is the same.
 */
export function Strike({ phase, onEnd }: { phase: StrikePhase; onEnd: () => void }) {
  useEffect(() => {
    if (phase !== 'falling') return;
    const timer = setTimeout(onEnd, strikeMs);
    return () => clearTimeout(timer);
  }, [phase, onEnd]);

  return (
    <span className="strike" data-strike={phase} aria-hidden="true">
      <span className="strike-stage">
        <i className="strike-heat" />
        <span className="folded">
          <i className="fold-shadow" />
          {['before', 'after'].map((side) => (
            <span key={side} className={`burn ${side}`}>
              <span className="burn-window" style={cut}><span className="burn-still"><span className="fold"><span className="fold-cast"><i className="fold-flap" /></span></span></span></span>
              <span className="burn-front">
                <svg viewBox="0 0 20 100" preserveAspectRatio="none">
                  <path className="burn-char" d={emberLine} /><path className="burn-ember" d={emberLine} /><path className="burn-white" d={emberLine} />
                </svg>
              </span>
            </span>
          ))}
        </span>
        <span className="strike-debris">
          {smoke.map((puff) => <i key={puff.join()} className="smoke" style={thrown(puff)} />)}
          {embers.map((ember) => <i key={ember.join()} className="ember" style={thrown(ember)} />)}
        </span>
        <span className="strike-hammer" />
      </span>
    </span>
  );
}
