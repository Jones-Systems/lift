// What form review adds to the normal workout screen: one button beside "Log set", the camera in the middle while it films, and one card
// during the rest. Filming never asks for anything more: someone who only wants to film simply carries on.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { cuesFor, logSet, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Live } from '../../core/types';
import { Button, Icon, Row, Rows, Section, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { CameraView, useFilming } from './Camera';
import { addFilm, filmOf, filmsOn, justDone, keptOf, leftOf, RENEWS, SAMPLE_MOVE, useAsk, useKept, useLooking, withKept, type Film } from './keep';
import { things } from './judge';
import { Mark } from './Mark';
import { shortDate } from '../../core/dates';

/** Filming one set of the workout. When it ends, the set is logged, the film is kept and the rest begins, all with one Undo. */
export function useFilmSet(live: Live, can: boolean) {
  const { s, set, go, change } = useForm(), [k] = useKept(), slot = `${live.at}-${live.set}`, [at, setAt] = useState(''), on = can && at === slot, m = live.moves[Math.min(live.at, live.moves.length - 1)], n = live.set + 1;
  const film = useFilming(on, n % 2 ? 1 : 2, () => { setAt(''); change(`Set ${n} is logged, and its film is kept.`, (f) => { const now = keptOf(f); return logSet(withKept(f, addFilm(now, m.id, n, m.sets.length).patch), Date.now()); }); });
  // The camera was just allowed, or someone asked for another film from a review.
  const { begin } = k; useEffect(() => { if (!begin || !can || s.nav.sheet) return; set((f) => withKept(f, { begin: undefined })); setAt(slot); }, [begin, can, slot, set, s.nav.sheet]);
  const trying = k.trying?.move === m.id ? things[k.trying.what] : undefined, off = useRef(setAt); off.current = setAt;
  return { on, film, trying, start: () => (k.agreed ? setAt(slot) : go('film-first')), cancel: () => setAt(''),
    view: on ? <CameraView film={film} cue={trying?.short ?? cuesFor(s, m.id).find((x) => !x.hidden)?.text} sample={m.id !== SAMPLE_MOVE} /> : null };
}
/** The film of the set just done. */
export function useFilmed(live: Live) { const [k] = useKept(), just = justDone(live); return just ? filmOf(k, just.move, just.set) : undefined; }
/** During a rest: the set that was just filmed. Doing nothing keeps it for later. */
export function FilmedCard({ live }: { live: Live }) {
  const { go } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), [k] = useKept(), ask = useAsk(), film = useFilmed(live); useLooking(); if (!film) return null;
  const again = k.trying?.from === film.id ? things[k.trying.what] : undefined, earlier = k.trying?.move === film.move && !again && film.is === 'new', left = leftOf(k), price = `1 credit, ${left} left`, see = () => go('form-review', { id: film.id });
  const [title, words, label, act]: [string, string, string, () => void] = film.is === 'new' ? [`Set ${film.set} is filmed`, left ? 'Look now, or any time later' : `No credits until ${shortDate(RENEWS)}. Your film is kept`, left ? (earlier ? 'Did it help?' : 'Check my form') : 'Add credits', () => { if (ask(film.id)) see(); }]
    : film.is === 'looking' ? ['Looking at your set', 'A few seconds', 'Open', see] : film.is === 'no' ? ['We couldn’t see enough of you', 'It was free. See what helps', 'Open', see] : again ? [`Next set: ${again.short.toLowerCase()}`, 'From your form review', 'See again', see] : ['Your form review is ready', `Set ${film.set}, 4 reps`, 'See it', see];
  return <View testID="filmed" style={[styles.card, roomy && styles.tall]}><View style={styles.words}>{narrow && !roomy ? null : <View style={styles.sign}><Icon name={film.is === 'new' ? 'camera' : film.is === 'looking' ? 'hourglass' : film.is === 'no' ? 'eye-off' : again ? 'target' : 'circle-check'} tone="action" /></View>}<View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{short ? null : <Txt role="meta" tone="soft" digits>{roomy && film.is === 'new' && left ? price : words}</Txt>}</View></View>
    <View style={styles.end}><Button small testID="filmed-go" kind={film.is === 'new' || (film.is === 'ready' && !again) ? 'main' : 'quiet'} label={label} onPress={act} />{film.is === 'new' && left && !(roomy && !short) ? <Txt role="caption" tone="soft" digits style={styles.center}>{price}</Txt> : null}</View></View>;
}
/** What someone is working on, above the cues of the next set. */
export function TryLine({ id }: { id: string }) {
  const [k] = useKept(), styles = useStyles(), { go } = useForm(); if (k.trying?.move !== id) return null;
  return <Tap testID="trying" label={`You are trying: ${things[k.trying.what].short}. See the review it came from`} onPress={() => go('form-review', { id: k.trying!.from })} style={styles.try}><Icon name="target" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action" style={styles.shrink}>{things[k.trying.what].short}</Txt></Tap>;
}
/** Filmed sets of one day, on the finish and on a past workout. */
export function FilmedSets({ date, moves, title = 'Sets you filmed' }: { date: string; moves: readonly string[]; title?: string }) {
  const [k] = useKept(), list = filmsOn(k, date, moves); useLooking(); if (!list.length) return null;
  return <Section title={title} testID="filmed-sets"><Rows>{list.map((x) => <FilmRow key={x.id} film={x} />)}</Rows></Section>;
}
export const sayState = (x: Film) => ({ new: 'Not looked at yet', looking: 'Looking at it now', ready: 'Form review', no: 'We couldn’t see enough of you' })[x.is];
export function FilmRow({ film, sub }: { film: Film; sub?: string }) {
  const { go } = useForm();
  return <Row testID={`film-row-${film.id}`} left={film.is === 'ready' ? <Mark look="good" /> : <Icon name={film.is === 'no' ? 'eye-off' : 'camera'} tone="action" />} title={`${nameOf(film.move)}, set ${film.set}`} sub={[sub, sayState(film)].filter(Boolean).join('. ')} onPress={() => go('form-review', { id: film.id })} />;
}
const useStyles = makeStyles(({ c, short }) => ({
  card: { marginHorizontal: size.gutter, marginBottom: short ? space.s4 : space.s12, backgroundColor: c.panel, borderRadius: size.card, padding: short ? space.s8 : space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, tall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s8 }, words: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, sign: { width: size.icon, alignItems: 'center' }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, end: { gap: space.s2 }, center: { textAlign: 'center' as const },
  try: { minHeight: size.buttonSmall, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s12, borderRadius: size.chip, backgroundColor: c.panel, marginBottom: space.s4 },
}));
