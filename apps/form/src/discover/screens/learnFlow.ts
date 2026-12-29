/**
 * Where on the screen a title was when it was pressed, so the article can carry it to the top of its own page.
 * It only counts for a moment: reaching an article some other way opens it plainly.
 */
export type From = { y: number; size: number };
let from: (From & { slug: string; when: number }) | null = null;
export function leaveFrom(slug: string, place: From) { from = { ...place, slug, when: Date.now() }; }
export const arrive = (slug: string): From | null => from && from.slug === slug && Date.now() - from.when < 1000 ? from : null;

/** Someone pressed "Carry on", so the article opens where they stopped instead of offering it. */
let resume: { slug: string; when: number } | null = null;
export function carryOn(slug: string) { resume = { slug, when: Date.now() }; }
export const carrying = (slug: string) => !!resume && resume.slug === slug && Date.now() - resume.when < 1000;
