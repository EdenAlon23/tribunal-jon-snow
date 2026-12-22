import { createContext, Fragment, use, useRef, useState, type ReactNode } from 'react';
import type { ChargeSheet, FactId } from '../models/contract';

const FactContext = createContext<(id: FactId) => void>(() => undefined);

/** Lets any citation below it open the agreed fact it cites, without leaving the page. */
export function FactProvider({ sheet, children }: { sheet: ChargeSheet; children: ReactNode }) {
  const [shown, setShown] = useState<FactId | null>(null);
  const popover = useRef<HTMLDivElement>(null);
  const fact = sheet.facts.find((f) => f.id === shown);
  const open = (id: FactId) => {
    setShown(id);
    popover.current?.showPopover?.();
  };
  return (
    <FactContext value={open}>
      {children}
      <div ref={popover} popover="auto" className="fact-popover" role="status">
        {fact && <p><strong>Agreed fact {fact.id}.</strong> {fact.text}</p>}
      </div>
    </FactContext>
  );
}

export function FactRefs({ ids, lead = 'Rests on' }: { ids: FactId[]; lead?: string }) {
  const open = use(FactContext);
  if (ids.length === 0) return null;
  return (
    <span className="fact-refs">
      {lead}{' '}
      {ids.map((id) => (
        <Fragment key={id}>
          <button type="button" className="fact-ref" aria-label={`Show agreed fact ${id}`} onClick={() => open(id)}>{id}</button>
          <wbr />
        </Fragment>
      ))}
    </span>
  );
}
