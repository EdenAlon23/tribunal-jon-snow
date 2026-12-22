import { findHalt, type Halt, type HaltSlug } from '../utils/halts';

const key = 'tribunal.tour.halt';

export function rememberHalt(slug: HaltSlug): void {
  try {
    localStorage.setItem(key, slug);
  } catch {
    // Storage can be switched off. The address still says where the visitor is.
  }
}

/** Where the visitor left the tour, or nothing when they never got past the gate. */
export function lastHalt(): Halt | undefined {
  try {
    const halt = findHalt(localStorage.getItem(key) ?? undefined);
    return halt && halt.stop > 1 ? halt : undefined;
  } catch {
    return undefined;
  }
}
