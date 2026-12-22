import type { AgentId, Side } from '../models/contract';

/** An opening in a wall. The data attributes tell the road where it is. */
export function Door({ wall, ...marks }: {
  wall: 'top' | 'bottom' | 'side';
  'data-door'?: AgentId;
  'data-side'?: Side;
  'data-judge-door'?: AgentId;
  'data-exit'?: AgentId;
  'data-niche'?: AgentId;
}) {
  return <span className={`door door-${wall}`} aria-hidden="true" {...marks} />;
}

/** The empty aisle that the road runs through. */
export const Aisle = ({ name }: { name: string }) => <span className="aisle" aria-hidden="true"><i data-rail={name} /></span>;
