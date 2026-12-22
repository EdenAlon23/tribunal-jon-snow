import type { MouseEvent } from 'react';
import { Link } from 'react-router';
import { ScriptedTag } from './Notices';
import { neighbours, stops, tourPath, type Halt } from '../utils/halts';

/** The road in short: seven stops, where you are, and the way on. */
export function GuideBar({ at, scripted, onTravel }: { at: Halt; scripted: boolean; onTravel: (halt: Halt) => void }) {
  const { previous, next } = neighbours(at.slug);
  const go = (halt: Halt) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onTravel(halt);
  };
  return (
    <nav className="guide-bar" aria-label="Tour stops">
      {scripted && <ScriptedTag />}
      {previous
        ? <Link className="guide-back" to={tourPath(previous.slug)} onClick={go(previous)} aria-label={`Back to ${previous.name}`}>Back</Link>
        : <span className="guide-back" />}
      <ol>
        {stops.map((stop) => (
          <li key={stop.slug} className={stop.stop < at.stop ? 'passed' : undefined}>
            <Link to={tourPath(stop.slug)} onClick={go(stop)} aria-current={stop.stop === at.stop ? 'step' : undefined}>
              <span className="station" aria-hidden="true" />
              <span className="station-name">{stop.name}</span>
            </Link>
          </li>
        ))}
      </ol>
      {next
        ? <Link className="guide-next" to={tourPath(next.slug)} onClick={go(next)} aria-label={`Next: ${next.name}`}>Next<span>: {next.name}</span></Link>
        : <Link className="guide-next" to="/trials">All trials</Link>}
    </nav>
  );
}
