/** Where the tour can stop. Stop three is walked one advocate at a time, so it has four halts. */
export const halts = [
  { slug: 'the-gate', stop: 1, name: 'The gate' },
  { slug: 'the-record', stop: 2, name: 'The record' },
  { slug: 'four-rooms', stop: 3, name: 'Four rooms' },
  { slug: 'daenerys-targaryen', stop: 3, name: 'Daenerys Targaryen' },
  { slug: 'tyrion-lannister', stop: 3, name: 'Tyrion Lannister' },
  { slug: 'grey-worm', stop: 3, name: 'Grey Worm' },
  { slug: 'the-passage', stop: 4, name: 'The passage' },
  { slug: 'three-chambers', stop: 5, name: 'Three chambers' },
  { slug: 'the-hall', stop: 6, name: 'The hall' },
  { slug: 'the-ledger', stop: 7, name: 'The ledger' },
] as const;

export type Halt = (typeof halts)[number];
export type HaltSlug = Halt['slug'];

export const stops = halts.filter((halt, i) => halts[i - 1]?.stop !== halt.stop);
export const tourPath = (slug: HaltSlug) => `/tour/${slug}`;
export const findHalt = (slug: string | undefined): Halt | undefined => halts.find((h) => h.slug === slug);

export function neighbours(slug: HaltSlug): { previous: Halt | undefined; next: Halt | undefined } {
  const at = halts.findIndex((h) => h.slug === slug);
  return { previous: halts[at - 1], next: halts[at + 1] };
}
