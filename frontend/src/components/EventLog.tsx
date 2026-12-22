import type { TrialEvent } from '../models/contract';
import { formatClock } from '../utils/format';

export function EventLog({ events }: { events: TrialEvent[] }) {
  return (
    <div role="log" aria-label="What is happening in the trial"><ol className="event-log">
      {events.map((event) => (
        <li key={event.seq} className={event.type === 'round.started' ? 'round' : undefined}>
          <span className="clock">{formatClock(event.atMs)}</span>
          <span>{event.message}</span>
        </li>
      ))}
    </ol></div>
  );
}
