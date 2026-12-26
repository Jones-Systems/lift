// What the pages of a workout share: the row at the top, the room left for the picture, and the choices for a swap.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { EXERCISES, loadText, repsText, type ExerciseId } from '../core/library';
import { elapsedClock, elapsedMs, type Session } from '../core/model';
import { areaPaint, Blot, BrushButton, c, Doodle, PaperCard, size, Sketch, sp, Tap, Txt, useBox, useShell, type ScreenProps } from './kit';

export type Live = ScreenProps & { session: Session };

/** How long the pen takes to write a set into its slip; the stamp and the turned page wait for it, the controls never do. */
export const WRITE_MS = 340;
/** Below this many points of page, everything draws itself a size smaller. */
const SHORT_PAGE = 660;
const PICTURE_MIN = 150;
/** Logging and resting keep their controls the same height, so the slips above them stay where they are. */
export const NUMBERS_TALL = sp[240];
/** Widest a page's drawing gets on a large screen. */
const WIDEST = sp[360] + sp[80];

export function Top({ app, session }: Live) {
  const { act, now } = app;
  const spent = elapsedClock(elapsedMs(session, now));
  return (
    <View style={styles.top}>
      <BrushButton variant="icon" icon="back" label="Back to the notebook" accessibilityHint="Your workout keeps going" onPress={() => act({ type: 'tab', to: 'today' })} />
      <View accessible accessibilityRole="timer" accessibilityLabel={`${spent} so far`} style={styles.clock}>
        <Doodle name="clock" size={22} color={c.pencil} />
        <Txt role="hand" style={styles.time}>{spent}</Txt>
      </View>
      <BrushButton variant="icon" icon="pause" label="Pause" accessibilityHint="Stops the clock, and helps if something isn’t right" onPress={() => act({ type: 'pause', now: Date.now() })} />
    </View>
  );
}

/** The width a drawing may use inside the page's margins. */
export function useWide(): number {
  const { width } = useWindowDimensions();
  return Math.min(width, WIDEST) - size.page * 2;
}

/** The height left for the picture once the words and controls above and below it have taken theirs. Attach `onTail`, and `onHead` if there is one, to them. */
export function useRoom(gaps: number, guess: number) {
  const { height } = useWindowDimensions();
  const { top, bottom } = useShell();
  const [head, onHead] = useBox();
  const [tail, onTail] = useBox();
  const page = height - top - bottom - sp[16];
  const taken = tail.h ? head.h + tail.h : guess;
  return { room: Math.max(PICTURE_MIN, Math.floor(page - taken - gaps)), compact: page < SHORT_PAGE, onHead, onTail };
}

/** True while a part of the page is really on screen, so its drawing can hold still when it is not. */
export function useShowing(watch: boolean) {
  const ref = useRef<View | null>(null);
  const { height } = useWindowDimensions();
  const [showing, setShowing] = useState(true);
  useEffect(() => {
    if (!watch) return undefined;
    const id = setInterval(() => ref.current?.measureInWindow((_x, y, _w, h) => { if (Number.isFinite(y)) setShowing(y < height && y + h > 0); }), 700);
    return () => clearInterval(id);
  }, [watch, height]);
  return { ref, showing };
}

/** Other ways to work the same muscles, each one drawn. */
export function SwapChoices({ from, onPick, onKeep }: { from: ExerciseId; onPick: (id: ExerciseId) => void; onKeep: () => void }) {
  return (
    <View style={styles.swaps}>
      <Txt color={c.inkSoft}>These work the same muscles as the {EXERCISES[from].name.toLowerCase()}.</Txt>
      {EXERCISES[from].swaps.map((id, i) => {
        const exercise = EXERCISES[id];
        return (
          <PaperCard key={id} seed={i + 4} tilt={i % 2 ? 0.7 : -0.6} style={i % 2 ? styles.swapRight : styles.swapLeft}>
            <Tap accessibilityLabel={`Swap to ${exercise.name}. ${exercise.why}`} onPress={() => onPick(id)} style={styles.swap}>
              <View>
                <Blot w={sp[112]} h={sp[96]} tone={areaPaint(id)} seed={i + 5} style={styles.under} />
                <Sketch exerciseId={id} size={sp[112]} square playing />
              </View>
              <View style={styles.swapWords}>
                <Txt role="bodyStrong">{exercise.name}</Txt>
                <Txt role="small" color={c.inkSoft}>{repsText(id, exercise.reps)}, {loadText(id, exercise.kg)}</Txt>
                <Txt role="small" color={c.inkSoft}>{exercise.why}</Txt>
              </View>
            </Tap>
          </PaperCard>
        );
      })}
      <BrushButton variant="quiet" label="Keep this one" onPress={onKeep} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -sp[12] },
  clock: { flexDirection: 'row', alignItems: 'center', gap: sp[6] },
  time: { minWidth: sp[64] },
  swaps: { gap: sp[16] },
  swapLeft: { marginRight: sp[16] },
  swapRight: { marginLeft: sp[16] },
  swap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[12], padding: sp[12] },
  swapWords: { flex: 1, minWidth: sp[140], gap: sp[2] },
  under: { position: 'absolute', top: sp[8] },
});
