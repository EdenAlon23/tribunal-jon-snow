import { Fire } from './Fire';

/** The outer gate, shut, with a torch on either side. */
export function GateStone() {
  return (
    <div className="gate-stone" aria-hidden="true">
      <div className="gate-picture">
        {['left', 'right'].map((side) => <span key={side} className={`gate-torch ${side}`}><Fire sparks={4} /><i className="gate-basket" /></span>)}
      </div>
    </div>
  );
}
