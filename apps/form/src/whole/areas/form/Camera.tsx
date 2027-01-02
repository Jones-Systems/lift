// Filming a set. It counts in, counts the reps, and stops by itself, so nobody has to reach for the phone.
// The same picture is used inside the workout and on its own. The sample clip stands in for the camera.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { Icon, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { clock } from '../workout/parts';
import { Film, type Run } from './Film';
import { endOf, FPS, repsBy, REPS, startOf, type Part } from './judge';
import { onFilm, sizes, times } from './tokens';

export type Filming = { step: 'ready' | 'on'; /** Seconds until it begins. */ count: number; reps: number; secs: number; part: Part; run: Run | null; frame: number; onFrame: (frame: number) => void; onEnd: () => void };
/** One filming, from the count to the last rep. `onDone` is called once, by itself or when `stop` is pressed after the first rep. */
export function useFilming(on: boolean, part: Part, onDone: () => void): Filming & { stop: () => void } {
  const [count, setCount] = useState<number>(times.ready), [frame, setFrame] = useState(startOf(part)), [run, setRun] = useState<Run | null>(null), done = useRef(onDone), over = useRef(false); done.current = onDone;
  useEffect(() => { setCount(times.ready); setRun(null); setFrame(startOf(part)); over.current = false; }, [on, part]);
  useEffect(() => { if (!on || run || over.current) return undefined; const timer = setTimeout(() => { if (count > 1) setCount(count - 1); else { haptic('medium'); setCount(0); setRun({ from: startOf(part), to: endOf(part) }); } }, 1000); return () => clearTimeout(timer); }, [on, count, run, part]);
  const reps = run ? repsBy(part, frame) : 0, was = useRef(0); useEffect(() => { if (reps > was.current) haptic('light'); was.current = reps; }, [reps]);
  const finish = () => { if (over.current) return; over.current = true; haptic('success'); setRun(null); done.current(); };
  return { step: run || !count ? 'on' : 'ready', count, reps, secs: Math.max(0, Math.floor((frame - startOf(part)) / FPS)), part, run, frame, onFrame: setFrame, onEnd: finish, stop: finish };
}
/** What the camera sees on the left; the count and the one thing to think about on the right. */
export function CameraView({ film, cue, sample }: { film: Filming; /** What they are working on, or the first cue. */ cue?: string; /** The clip shows another movement. */ sample: boolean }) {
  const styles = useStyles(), { short, roomy, width } = useLook(), [room, setRoom] = useState(0), tall = Math.max(0, Math.min(room - space.s12, (width * (roomy ? sizes.mostRoomy : sizes.most)) / sizes.ratio)), on = film.step === 'on';
  return <View testID="camera" style={styles.room} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
    <View style={[styles.picture, { height: tall, width: tall * sizes.ratio }]}>{tall ? <Film frame={film.frame} run={film.run} onFrame={film.onFrame} onEnd={film.onEnd} label={on ? 'The camera is filming you' : 'What the camera sees'} /> : null}
      {on ? <View style={styles.pill}><View style={styles.dot} /><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2} style={styles.onShade}>{clock(film.secs * 1000)}</Txt></View> : <Corners />}</View>
    <View style={styles.side} accessibilityLiveRegion="polite">
      <View accessible accessibilityLabel={on ? `${film.reps} of ${REPS} reps` : `Starts in ${film.count}`} testID="film-count" style={styles.ring}><Txt role={short ? 'value' : 'stat'} digits maxFontSizeMultiplier={1}>{`${on ? film.reps : film.count}`}</Txt></View>
      <Txt role={short ? 'bodyStrong' : 'button'} digits>{on ? `of ${REPS} reps` : 'Get into place'}</Txt>
      {on ? <View aria-hidden style={styles.trail}>{Array.from({ length: REPS }, (_, i) => <View key={i} style={[styles.piece, i < film.reps && styles.pieceOn]} />)}</View> : <View style={styles.seen}><Icon name="check" tone="action" box={size.iconSmall} /><Txt role="meta" tone="action" style={styles.shrink}>We can see all of you</Txt></View>}
      {cue && !(short && roomy) ? <Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'} numberOfLines={short ? 3 : roomy ? 5 : 4}>{cue}</Txt> : null}
      {short || roomy ? null : <Txt role="caption" tone="soft">{sample ? 'Sample clip: a bodyweight squat.' : on ? 'Stops by itself after the last rep.' : 'No sound is recorded.'}</Txt>}
    </View>
  </View>;
}
/** Four corners: what has to be in view. */
export const Corners = () => { const styles = useStyles(); return <View pointerEvents="none" aria-hidden style={styles.corners}><View style={[styles.corner, styles.tl]} /><View style={[styles.corner, styles.tr]} /><View style={[styles.corner, styles.bl]} /><View style={[styles.corner, styles.br]} /></View>; };
const useStyles = makeStyles(({ c, short }) => ({
  room: { flex: 1, flexDirection: 'row', gap: short ? space.s12 : space.s16, paddingHorizontal: size.gutter, minHeight: sizes.personShort, alignItems: 'center' }, picture: { borderRadius: sizes.filmRadius, overflow: 'hidden', backgroundColor: c.stageDeep }, side: { flex: 1, minWidth: 0, gap: short ? space.s4 : space.s8, justifyContent: 'center', paddingBottom: space.s12 },
  pill: { position: 'absolute', top: space.s8, left: space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s12, paddingVertical: space.s4, borderRadius: size.chip, backgroundColor: onFilm.shade }, dot: { ...sizes.dot, backgroundColor: onFilm.record, borderWidth: size.line, borderColor: onFilm.words }, onShade: { color: onFilm.words },
  ring: { ...(short ? sizes.ringShort : sizes.ring), borderColor: c.action, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, trail: { flexDirection: 'row', gap: space.s4 }, piece: { flex: 1, ...sizes.trail, backgroundColor: c.stageDeep }, pieceOn: { backgroundColor: c.action }, seen: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, shrink: { flexShrink: 1 },
  corners: { position: 'absolute', top: space.s8, left: space.s8, right: space.s8, bottom: space.s8 }, corner: { position: 'absolute', width: sizes.corner, height: sizes.corner, borderColor: onFilm.words }, tl: { top: 0, left: 0, borderTopWidth: sizes.cornerLine, borderLeftWidth: sizes.cornerLine, borderTopLeftRadius: space.s12 }, tr: { top: 0, right: 0, borderTopWidth: sizes.cornerLine, borderRightWidth: sizes.cornerLine, borderTopRightRadius: space.s12 }, bl: { bottom: 0, left: 0, borderBottomWidth: sizes.cornerLine, borderLeftWidth: sizes.cornerLine, borderBottomLeftRadius: space.s12 }, br: { bottom: 0, right: 0, borderBottomWidth: sizes.cornerLine, borderRightWidth: sizes.cornerLine, borderBottomRightRadius: space.s12 },
}));
