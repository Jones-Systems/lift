// Doing a set. The movement plays large in its own colour with its cue beside it; under it the sets, the numbers and Log.
import { useState, type RefObject } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { keyPoints } from '../core/figure';
import { EXERCISES, type ExerciseId } from '../core/library';
import { canStep, currentItem, currentSet, nextOpen, type Session } from '../core/model';
import type { FormApp } from '../core/useFormApp';
import { Mover, Pill, Round, Swing, Txt, useShell } from './kit';
import { c, hueOf, radius, share, sp, type Hue } from './tokens';
import type { Launch } from './Track';
import { Dials } from './WorkoutDials';
import { boundsOf } from './WorkoutFigure';
import { SetBalls } from './WorkoutSets';

export function WorkoutActive({ app, session, launch, large, onSwap }: { app: FormApp; session: Session; launch: RefObject<Launch | null>; large: boolean; onSwap: () => void }) {
  const { act } = app;
  const { bottom } = useShell();
  const { width } = useWindowDimensions();
  const across = Math.min(width, 402);
  const item = currentItem(session);
  const set = currentSet(session);
  const tone = hueOf(item.exerciseId);
  const { item: n, set: m } = session.at;
  const open = nextOpen(session, session.at);
  return (
    <>
      <ScrollView style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <Stage key={item.key} id={item.exerciseId} tone={tone} across={across} large={large} onSwap={onSwap} />
        <SetBalls key={`${item.key}-sets`} session={session} tone={tone} across={across} large={large} launch={launch} onGo={(to) => act({ type: 'go-to', at: { item: n, set: to } })} onUndo={() => act({ type: 'undo-set', at: session.at })} />
        <Dials key={`${item.key}-dials`} item={item} set={set} tone={tone} large={large} onChange={(field, direction) => act({ type: 'nudge', field, direction })} />
      </ScrollView>
      <View style={[s.foot, { paddingBottom: bottom - sp[72] }]}>
        <Round icon="back" label="Previous set" size={sp[56]} fill={c.white} disabled={!canStep(session, -1)} onPress={() => act({ type: 'step', direction: -1 })} />
        <View style={s.fill}>
          {set.done && open
            ? <Pill wide tone="white" label="Carry on" hint={`Goes to set ${open.set + 1} of ${EXERCISES[session.items[open.item].exerciseId].name}`} onPress={() => act({ type: 'go-to', at: open })} />
            : <Pill wide tone={tone.on === c.white ? 'white' : 'ink'} icon={large || width < 350 ? undefined : 'check'} label={`Log set ${m + 1}`} onPress={() => act({ type: 'log-set', now: Date.now() })} testID="t07-log" />}
        </View>
        <Round icon="forward" label="Next set" size={sp[56]} fill={c.white} disabled={!canStep(session, 1)} onPress={() => act({ type: 'step', direction: 1 })} />
      </View>
    </>
  );
}

/** What the poster and its words measured last time, so the next movement starts at its full size instead of growing into it. */
let lastRoom = 0;
let lastWords: number = sp[112];
/** "Wall push-up" goes to its second line whole. */
const broken = (name: string) => name.replace(/ (\S+-\S+)$/, '\n$1');
/** A standing figure keeps to the right of this, where the words and the two buttons end, and hangs over the edge by this share. */
const LINE = sp[220];
const OVER = 0.2;
/** The least height a figure is ever given; the page scrolls before it gets smaller. */
const LEAST = sp[88];
/** Clear space between the words and anything that moves under them. */
const AIR = sp[12];

/** The poster: name and cue on the left, the figure moving on the right. "How to" turns it into the three steps in place. */
function Stage({ id, tone, across, large, onSwap }: { id: ExerciseId; tone: Hue; across: number; large: boolean; onSwap: () => void }) {
  const [steps, setSteps] = useState(false);
  const { height } = useWindowDimensions();
  const [room, setRoom] = useState(lastRoom || Math.max(sp[210], height - sp[440]));
  const [words, setWords] = useState(lastWords);
  const exercise = EXERCISES[id];
  // A lying figure is wide and low, so it takes the full width under the words, with the buttons in the empty corner; a
  // standing one stands beside them.
  const lying = wideOf(id);
  const beside = lying && !large && !steps;
  // As tall as what is left under the words, or under the track, measured to the highest point it or its weights reach.
  const free = room - (lying ? Math.max(words, beside ? sp[112] : 0) + AIR : sp[4]);
  const { top, left } = boundsOf(id);
  const size = Math.min(across * (lying ? 1.02 : 0.96), Math.max(LEAST, free) / (1 - top / 240), lying ? Infinity : (across - sp[24] - LINE) / (1 - OVER - left / 240));
  const actions = (
    <View style={[s.actions, beside && s.actionsBeside]}>
      <Pill small wide={beside} tone="white" label={steps ? 'Hide steps' : 'How to'} onPress={() => setSteps(!steps)} />
      {steps ? null : <Pill small wide={beside} tone="white" label="Swap" hint="Shows other movements" onPress={onSwap} />}
    </View>
  );
  if (steps || large) {
    return (
      <View style={s.stage}>
        {large ? <Txt role="title" color={tone.on} header>{exercise.name}</Txt> : null}
        <View style={s.top}>
          <View style={s.fill}>
            {large ? null : <Txt role="title" color={tone.on} header>{exercise.name}</Txt>}
            <Txt role="lead" color={tone.on} style={s.cue}>{exercise.cue}</Txt>
          </View>
          <Mover id={id} hue={tone} size={sp[120]} playing fit floor={false} />
        </View>
        {steps ? (
          <View style={s.steps}>
            {exercise.steps.map((step, i) => (
              <Swing key={step} from={i % 2 ? 'right' : 'left'} order={i}>
                <View style={s.step}>
                  <View style={[s.number, { backgroundColor: tone.on }]}><Txt role="strong" color={tone.on === c.white ? c.ink : c.white}>{i + 1}</Txt></View>
                  <Txt role="body" color={tone.on} style={s.fill}>{step}</Txt>
                </View>
              </Swing>
            ))}
            <Txt role="strong" color={tone.on}>{exercise.why}</Txt>
          </View>
        ) : null}
        {actions}
      </View>
    );
  }
  return (
    <View style={[s.stage, lying && { minHeight: Math.max(sp[210], words + AIR + LEAST) }]} onLayout={(e) => { lastRoom = e.nativeEvent.layout.height; setRoom(lastRoom); }}>
      <View pointerEvents="none" style={[s.figure, { width: size, height: size, right: lying ? (across - size) / 2 - sp[24] : -size * OVER - sp[24] }]}>
        <Sunrise size={size} />
        <Swing from="right" distance={sp[96]}><Mover id={id} hue={tone} size={size} playing /></Swing>
      </View>
      <Swing from="left" distance={sp[18]} style={s.words}>
        <View onLayout={(e) => { lastWords = e.nativeEvent.layout.height + sp[8]; setWords(lastWords); }}>
          <Txt role="title" color={tone.on} header>{broken(exercise.name)}</Txt>
          <Txt role="lead" color={tone.on} style={s.cue}>{exercise.cue}</Txt>
        </View>
      </Swing>
      {actions}
    </View>
  );
}

/** Two pale half-discs standing on the figure's floor line. */
function Sunrise({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" style={s.sunrise}>
      <Path d="M12 233A108 108 0 0 1 228 233Z" fill={c.white} fillOpacity={0.12} /><Path d="M48 233A72 72 0 0 1 192 233Z" fill={c.white} fillOpacity={0.14} />
    </Svg>
  );
}
function wideOf(id: ExerciseId): boolean {
  const points = keyPoints(id);
  const span = (from: number) => { const values = points.filter((_, i) => i % 2 === from); return Math.max(...values) - Math.min(...values); };
  return span(0) > span(1) * 1.3;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  /** The room at the foot is for the keyboard's ring round the lowest key. */
  page: { flexGrow: 1, paddingHorizontal: sp[24], paddingBottom: sp[6], gap: sp[10] },
  stage: { flexGrow: 1, minHeight: sp[210], paddingTop: sp[8], gap: sp[8] },
  words: { maxWidth: share.words },
  cue: { marginTop: sp[6] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[4] },
  actionsBeside: { position: 'absolute', right: 0, top: sp[8], flexDirection: 'column', marginTop: 0 },
  figure: { position: 'absolute', bottom: 0 },
  sunrise: { position: 'absolute' },
  top: { flexDirection: 'row', gap: sp[8] },
  steps: { gap: sp[8] },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  number: { width: sp[32], height: sp[32], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  /** Over the sheet of colour that slides away, so Log is there throughout. */
  foot: { zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingHorizontal: sp[16], paddingTop: sp[10] },
});
