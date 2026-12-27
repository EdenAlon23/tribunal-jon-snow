import { Fire } from './Fire';

/** Three seats under three windows, at night. */
export function Courtroom() {
  return (
    <div className="courtroom" aria-hidden="true">
      <div className="court-picture">
        <Fire />
        <Fire />
        <span className="dust">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</span>
      </div>
    </div>
  );
}
