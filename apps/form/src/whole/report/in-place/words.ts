// What is said about a report, in the app's own plain words.
import { L } from '../../../variants/a/theme';
import { plural } from '../../core/facts';
import type { Nav } from '../../core/types';
import { screens } from '../../areas';
import type { Details, Packet, Page, Report } from '../report';
import type { TextSize } from '../../look';
import { deviceName } from './page';

/** The screen on top, as people know it, and what shows behind it. */
export function nowShown(nav: Nav, first: boolean): { screen: string; title: string; under?: string } {
  if (first) return { screen: 'first', title: 'Getting started' };
  const under = (nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1))?.name ?? 'today', name = nav.coach ? 'coach' : nav.sheet?.name ?? under;
  return { screen: name, title: nav.coach ? 'Coach' : screens[name]?.title ?? 'This page', ...(name === under ? null : { under }) };
}
/** Pages about getting help, which are almost never where the problem is. */
export const HELPING = ['help', 'trouble', 'tell-us', 'get-help'];
export const marked = (p: Page) => p.whole || p.spots.length > 0;
export const anything = (r: Report) => r.pages.some(marked) || !!r.words.trim();
export const saidMarks = (p: Page) => (p.whole ? 'The whole page' : p.spots.length ? plural(p.spots.length, 'spot') : 'Nothing marked yet');
/** Words that sound like someone is hurt. Then the way to get help comes first. */
export const soundsHurt = (words: string) => /\b(hurt|hurts|pain|painful|faint|fainted|dizzy|chest|bleeding|can.t breathe|short of breath|numb|fell|injur\w*|unwell|ambulance|emergency)\b/i.test(words);

const SIZE: Record<TextSize, string> = { standard: 'Standard', medium: 'Medium', large: 'Large', largest: 'Largest' };
export const detailsNow = (width: number, height: number, text: TextSize, at: Date): Details => ({ version: 'Form 1.0, sample version', device: deviceName(), screenSize: `${Math.round(width || L.viewport.width)} by ${Math.round(height || 0)}`, textSize: SIZE[text], when: at.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) });
export const detailLines = (d: Details): [string, string][] => [['Version', d.version], ['Phone', d.device], ['Screen', d.screenSize], ['Text size', d.textSize], ['Time', d.when]];

const box = (b: { x: number; y: number; w: number; h: number }) => `${Math.round(b.x)} across, ${Math.round(b.y)} down, ${Math.round(b.w)} by ${Math.round(b.h)}`;
/** Every line that would go, and nothing that would not. Made from the packet itself, so it can't leave anything out. */
export function everyLine(packet: Packet): { title: string; lines: string[] }[] {
  return [
    { title: 'Your words', lines: [packet.words || 'None'] },
    ...packet.pages.map((p) => ({ title: p.title, lines: [`Page name: ${p.screen}`, ...(p.whole ? ['Marked: the whole page'] : p.spots.map((s, i) => `Mark ${i + 1}: ${s.label}${s.code ? ` (${s.code})` : ''}, ${box(s)}`)), p.picture ? 'The picture, as shown' : 'No picture'] })),
    { title: 'About your phone', lines: packet.details ? detailLines(packet.details).map(([a, b]) => `${a}: ${b}`) : ['Nothing'] },
  ];
}
