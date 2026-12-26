// The minute between sets: a landscape that changes with it, the time by hand, notes that turn like pages, and no hurry.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EXERCISES } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { clock, currentItem, restMsLeft, restNotes, type Session } from '../core/model';
import { BrushButton, c, PageTurn, PaperCard, Sketch, sp, time, Txt, useBox, useGrow, useMotion } from './kit';
import { landing } from './ease';
import { NUMBERS_TALL, useSteady, useWide, type Live } from './WorkoutParts';
import { RestScene } from './WorkoutScene';

export function RestPicture({ app, session, room, compact }: Live & { room: number; compact: boolean }) {
  const wide = useWide() + sp[16];
  const { large } = useThemeText();
  const left = restMsLeft(session, app.now);
  const over = left <= 0;
  const height = large ? Math.max(room, sp[360]) : room;
  const seconds = Math.ceil(left / 1000);
  const [words, onWords] = useBox();
  return (
    <View style={[styles.window, { minHeight: height }]}>
      <RestScene w={wide} h={height} spent={1 - left / session.restTotalMs} clear={sp[20] + words.w} />
      <View pointerEvents="none" onLayout={onWords} style={[styles.time, { top: height * (large ? 0.05 : 0.1), maxWidth: wide * 0.7 }]}>
        <View accessible accessibilityRole="timer" accessibilityLabel={over ? 'Ready when you are' : `${seconds} ${seconds === 1 ? 'second' : 'seconds'} of rest left`}>
          <HandClock text={over ? 'Ready' : clock(left)} small={compact} />
        </View>
        <Txt role={compact ? 'smallStrong' : 'label'}>{over ? 'when you are.' : 'Take your time.'}</Txt>
      </View>
    </View>
  );
}

/** Large time by hand. Each figure keeps its own place on the page and is written again only when it changes. */
function HandClock({ text, small }: { text: string; small: boolean }) {
  const grow = useGrow(1.25);
  const tall = (small ? sp[60] : sp[96]) * grow;
  const word = !text.includes(':');
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.digits}>
      {word ? <Figure text={text} tall={tall * 0.86} line={tall} /> : text.split('').map((one, i) => <Figure key={i} text={one} tall={tall} line={tall} across={tall * (one === ':' ? 0.24 : 0.46)} />)}
    </View>
  );
}
function Figure({ text, tall, line, across }: { text: string; tall: number; line: number; across?: number }) {
  const { reduceMotion } = useMotion();
  const written = useSharedValue(1);
  const last = useRef(text);
  useEffect(() => {
    if (last.current === text) return;
    last.current = text;
    if (reduceMotion) return;
    written.value = 0;
    written.value = withTiming(1, { duration: time.press * 2, easing: landing });
  }, [text, reduceMotion, written]);
  const pen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - written.value) * -5 }, { rotate: `${(1 - written.value) * -9}deg` }] }));
  return <Reanimated.View style={[{ width: across }, pen]}><Txt role="handHuge" align="center" style={{ fontSize: tall, lineHeight: line * 1.02 }}>{text}</Txt></Reanimated.View>;
}

/** Short notes about the coming movement leave room to show it. */
const SHOWN = ['next', 'cue'];

export function RestNumbers({ app, session, compact }: Live & { compact: boolean }) {
  const { act } = app;
  const { last } = session;
  const start = useSteady(() => act({ type: 'end-rest' }));
  const { large } = useThemeText();
  return (
    <View style={compact ? styles.controls : [styles.controls, styles.roomy]}>
      <View style={styles.between}>
        {last ? <BrushButton variant="quiet" icon="back" iconSize={18} label={`Back to set ${last.set + 1}`} accessibilityHint={`Look at or change the ${EXERCISES[session.items[last.item].exerciseId].name.toLowerCase()} set you just did`} onPress={() => act({ type: 'go-to', at: last })} /> : null}
        <BrushButton variant="quiet" icon="plus" iconSize={18} label="15 seconds more" onPress={() => act({ type: 'more-rest', ms: 15000, now: Date.now() })} />
      </View>
      <Notes session={session} compact={compact} />
      <BrushButton label="Start the next set" icon={large ? undefined : 'play'} onPress={start} style={large ? [styles.next, styles.wide] : styles.next} />
    </View>
  );
}

function Notes({ session, compact }: { session: Session; compact: boolean }) {
  const { large } = useThemeText();
  const notes = restNotes(session);
  const [at, setAt] = useState(0);
  const way = useRef<1 | -1>(1);
  const note = notes[at % notes.length];
  const turn = (by: 1 | -1) => { way.current = by; setAt((value) => (value + by + notes.length) % notes.length); };
  const page = `${at + 1} of ${notes.length}`;
  return (
    <View style={styles.notes}>
      <BrushButton variant="icon" icon="back" label={`Previous note, now on ${page}`} onPress={() => turn(-1)} />
      <PageTurn id={note.id} direction={way.current} style={styles.fill}>
        <PaperCard seed={at + 2} tilt={at % 2 ? 0.7 : -0.6} style={[styles.note, compact ? styles.noteShort : null]}>
          <Txt role="bodyStrong">{note.title}</Txt>
          <View style={styles.noteBody}>
            <Txt role={compact ? 'small' : 'body'} color={c.inkSoft} accessibilityLiveRegion="polite" style={styles.fill}>{note.text}</Txt>
            {SHOWN.includes(note.id) && !large ? <Sketch exerciseId={currentItem(session).exerciseId} size={compact ? sp[72] : sp[96]} maxHeight={compact ? sp[52] : sp[64]} playing /> : null}
          </View>
        </PaperCard>
      </PageTurn>
      <BrushButton variant="icon" icon="forward" label={`Next note, now on ${page}`} onPress={() => turn(1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { marginHorizontal: -sp[8] },
  time: { position: 'absolute', left: sp[20], alignItems: 'flex-start' },
  digits: { flexDirection: 'row', alignItems: 'flex-end' },
  controls: { gap: sp[2] },
  roomy: { minHeight: NUMBERS_TALL, justifyContent: 'space-between' },
  next: { marginTop: sp[6] },
  wide: { paddingHorizontal: sp[32] },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  notes: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -sp[12], marginTop: sp[2] },
  fill: { flex: 1 },
  note: { paddingHorizontal: sp[14], paddingVertical: sp[12], gap: sp[4], minHeight: sp[96] },
  noteShort: { paddingVertical: sp[6], minHeight: sp[72] },
  noteBody: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
});
