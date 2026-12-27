import { Torch } from './Fire';

/** The stone hall behind the page. It takes nothing in, so it cannot say anything about a page or a trial. */
export function Hall() {
  return (
    <div className="stone-hall" aria-hidden="true">
      <div className="hall-side"><Torch /></div>
      <div className="hall-side"><Torch /></div>
    </div>
  );
}
