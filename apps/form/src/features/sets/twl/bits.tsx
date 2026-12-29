// Pieces more than one version uses: how the two devices agree again, the short list of what Form may show, and words for other days.
import { NEXT, WORKOUT, didText, loadText, type Row, type State } from './logic';
import { useSide, useTwl } from './store';
import { WristButton } from './shells';
import { Box, Changed, P, Switch, Tap, useLook, W } from './ui';

/** Numbers are covered on a locked phone, and on a lowered wrist, once someone asks for that. */
export const useCovered = (where: 'lock' | 'wrist') => { const { s, lowered } = useTwl(); return s.hide && (where === 'lock' || lowered); };
export const wordFor = (n: number) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);
export const upper = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** A movement's name inside a sentence. */
export const midway = (name: string) => (name.startsWith('Romanian') ? name : name.toLowerCase());
export const setsWord = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const targetText = (r: Row) => (r.plan.load ? `${r.plan.reps} at ${loadText(r.plan.load)}` : `${r.plan.reps} reps`);

/** On the watch: both numbers for a set the two devices disagree on. The watch's stands until the other is picked. */
export function WristClash({ lead = 'Two numbers for one set' }: { lead?: string }) {
  const { s, act } = useTwl(), look = useLook(), c = s.clash; if (!c) return null;
  return (
    <Box g={6}>
      <W s="cap2" soft lines={2}>{lead}</W>
      <Box row g={6}>{(['watch', 'phone'] as const).map((k) => <Tap key={k} id={`pick-${k}`} say={`Keep the ${k}’s ${didText(c[k])}`} as="radio" picked={c.kept === k} on={() => act({ t: 'pick', which: k })} f={1} minH={56} a="center" j="center" r={16} bg={look.faceQuiet} b={c.kept === k ? look.glow : 'transparent'} bw={2}><W s="title3" num>{c[k].reps}</W><W s="foot1" soft>{k === 'watch' ? 'Watch' : 'Phone'}</W></Tap>)}</Box>
    </Box>
  );
}
/** On the phone: the same choice, with the kept one named. */
export function PhoneClash() {
  const { s, act } = useTwl(), look = useLook(), c = s.clash; if (!c) return null;
  const row = s.phone.rows.find((r) => r.id === c.id);
  return (
    <Box g={10} p={18} r={look.corner} bg={look.quiet}>
      <P s="body" strong>{row ? `Set ${row.n}: your watch and phone had different numbers` : 'Two numbers for one set'}</P>
      <Box row g={10}>{(['watch', 'phone'] as const).map((k) => <Tap key={k} id={`pick-${k}`} say={`Keep the ${k}’s ${didText(c[k])}`} as="radio" picked={c.kept === k} on={() => act({ t: 'pick', which: k })} f={1} minH={64} a="center" j="center" r={18} bg={look.card} b={c.kept === k ? look.action : 'transparent'} bw={2}><P s="lead" strong>{didText(c[k])}</P><P s="small" soft>{k === 'watch' ? 'Watch' : 'Phone'}{c.kept === k ? ', kept' : ''}</P></Tap>)}</Box>
    </Box>
  );
}
/** One switch with its name and what it does. */
export function Row1({ name, about, on, change, id }: { name: string; about?: string; on: boolean; change: (on: boolean) => void; id?: string }) {
  return <Box row a="center" g={14} minH={56}><Box f={1}><P s="body" strong>{name}</P>{about ? <P s="small" soft>{about}</P> : null}</Box><Switch id={id} on={on} change={change} say={name} /></Box>;
}
/** What Form may show outside the app, and Undo where it was just changed. */
export function Places({ names, only }: { names?: Partial<Record<keyof State['parts'], [string, string?]>>; only?: (keyof State['parts'])[] }) {
  const { s, act } = useTwl(), base: Record<keyof State['parts'], [string, string?]> = { watch: ['On your watch', 'Sets, and a tap when rest is over'], lock: ['On the lock screen', 'Only during a workout'], home: ['On the home screen', 'What comes next'] };
  return (
    <Box g={6}>
      {(only ?? (['watch', 'lock', 'home'] as const)).map((k) => { const [name, about] = names?.[k] ?? base[k]; return <Row1 key={k} id={`part-${k}`} name={name} about={about} on={s.parts[k]} change={(x) => act({ t: 'parts', parts: { [k]: x } })} />; })}
      <Row1 id="part-hide" name="Cover reps and weights" about="On a locked phone and a lowered wrist" on={s.hide} change={(x) => act({ t: 'hide', on: x })} />
    </Box>
  );
}
export function useAll() {
  const { s, act } = useTwl(), any = s.parts.watch || s.parts.lock || s.parts.home;
  return { any, all: () => act({ t: 'parts', parts: { watch: true, lock: true, home: true } }), none: () => act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'Off everywhere outside Form' }) };
}
/** Undo for the last change on the phone, if it was one of these kinds. */
export function Noted({ kinds, tight, bg }: { kinds: readonly string[]; tight?: boolean; bg?: string }) {
  const { s, act } = useTwl(); return s.note && kinds.includes(s.note.kind) ? <Changed text={s.note.text} undo={() => act({ t: 'undo' })} tight={tight} bg={bg} /> : null;
}
/** What a widget has to say about today, in plain words. */
export function useDay() {
  const { s } = useTwl(), { t } = useSide('phone'), busy = s.day === 'today' && (t.phase === 'set' || t.phase === 'rest' || t.phase === 'over'), done = s.day === 'today' && t.phase === 'done';
  return { day: s.day, busy, done, ready: s.day === 'today' && t.phase === 'ready', next: s.next, when: `${s.next.day} at ${s.next.time}`, today: WORKOUT, then: NEXT };
}
/** A quiet way back from a small watch screen to the one before it. */
export function WristBack({ on, say = 'Back' }: { on: () => void; say?: string }) { return <WristButton say={say} on={on} quiet h={44} id="wrist-back" />; }
