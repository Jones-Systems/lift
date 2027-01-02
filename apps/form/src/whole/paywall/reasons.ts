// The real-life reasons a person can pick when they start. Onboarding offers them and the paywall leads with the ones they
// picked, so both read this one list. Order is the order shown; the first one picked leads.
export type ReasonId = 'travel' | 'grandkids' | 'everyday' | 'sport' | 'stronger' | 'unsure';

export type Reason = Readonly<{ id: ReasonId; /** What they tap. */ title: string; detail: string; /** Fits after "for": "a plan for long days out". */ echo: string }>;

export const REASONS: readonly Reason[] = [
  { id: 'travel', title: 'Travel and long days out', detail: 'Walk all day and still enjoy the evening', echo: 'long days out' },
  { id: 'grandkids', title: 'Keep up with kids and grandkids', detail: 'Get down to play, lift them, run after them', echo: 'keeping up with the kids' },
  { id: 'everyday', title: 'Make everyday things easier', detail: 'Stairs, heavy bags, getting up from a chair', echo: 'easier everyday things' },
  { id: 'sport', title: 'A sport or hobby I love', detail: 'Golf, tennis, hiking, gardening', echo: 'the things you love' },
  { id: 'stronger', title: 'Get stronger', detail: 'Build muscle and keep it', echo: 'getting stronger' },
  // Stands alone: picking it clears the others, and picking another clears it.
  { id: 'unsure', title: 'Not sure yet', detail: 'Start with a bit of everything', echo: 'a good start' },
];

export const reasonOf = (id: ReasonId) => REASONS.find((reason) => reason.id === id)!;

/** Reads a list such as "travel,grandkids" from an address. Unknown and repeated ones are dropped; nothing left means "not sure yet". */
export function readReasons(text: string | null | undefined): ReasonId[] {
  const known = (text ?? '').split(',').map((part) => part.trim()).filter((part): part is ReasonId => REASONS.some((reason) => reason.id === part));
  const picked = [...new Set(known)].filter((id) => id !== 'unsure');
  return picked.length ? picked : ['unsure'];
}
