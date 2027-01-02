import type { Panel } from '../models/contract';

/** A server from before the field leaves it out. Then every panel needs the code. */
const needsCode = (panel: Panel) => panel.needsCode !== false;
const isStandIn = (panel: Panel) => panel.seats.some((s) => s.provider === 'scripted');

/** The panel that anyone may start with one press: the first that can run and needs no code. */
export const openPanel = (panels: Panel[]): Panel | undefined => panels.find((p) => p.usable && !needsCode(p));

/** The panels that can run with the access code. The stand-in calls no model, so it is offered last. */
export function panelsWithCode(panels: Panel[]): Panel[] {
  const all = panels.filter((p) => p.usable && needsCode(p));
  return [...all.filter((p) => !isStandIn(p)), ...all.filter(isStandIn)];
}
