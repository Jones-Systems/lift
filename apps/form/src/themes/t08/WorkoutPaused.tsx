// A bookmark across the page: the place is kept, and help comes in the words people would use themselves.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EXERCISES } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { currentItem, elapsedClock, elapsedMs, setsDone, workoutSets } from '../core/model';
import { areaColor, areaPaint, Blot, BrushButton, c, Doodle, jitter, Page, paint, PaperCard, Reveal, Sketch, smooth, sp, Tap, time, Txt, useMotion, type DoodleName, type PaintName } from './kit';
import { Trail } from './Trail';
import { landing } from './ease';
import { useRoom, useWide, type Live } from './WorkoutParts';
import { countWord } from './words';

export default function WorkoutPaused({ app, session, onSwap }: Live & { onSwap: () => void }) {
  const { act } = app;
  const { large } = useThemeText();
  const wide = useWide();
  const { compact } = useRoom(0, 0);
  const item = currentItem(session);
  const exercise = EXERCISES[item.exerciseId];
  const done = setsDone(session);
  const art = Math.round(Math.min(sp[200], wide * 0.52));
  return (
    <Page name="paused" scroll={false} style={compact ? styles.page : styles.roomy}>
      <View style={styles.head}>
        <View style={[styles.words, large ? null : { paddingRight: sp[72] }]}>
          <View style={styles.back}>
            <BrushButton variant="icon" icon="back" label="Back to the notebook" accessibilityHint="Your place is saved" onPress={() => act({ type: 'tab', to: 'today' })} />
            <Txt role="hand" color={c.pencil}>Paused at {elapsedClock(elapsedMs(session, app.now))}</Txt>
          </View>
          <Txt role="title" heading>Your place is saved.</Txt>
          <Txt style={styles.gap}>
            {done ? `${countWord(done, true)} of ${workoutSets(session.items)} sets done. ` : ''}You were on set {session.at.set + 1} of {item.sets.length},{' '}
            <Txt role="bodyStrong" color={areaColor(item.exerciseId).deep}>{exercise.name.toLowerCase()}</Txt>.
          </Txt>
        </View>
        {large ? null : <Bookmark h={compact ? sp[180] : sp[240]} />}
      </View>
      {compact || large ? null : <View style={styles.trail}><Trail session={session} /></View>}
      <View style={styles.carry}>
        {compact || large ? null : (
          <View style={styles.held}>
            <Blot w={art} h={sp[140]} tone={areaPaint(item.exerciseId)} seed={item.exerciseId.length} strength={0.8} splash={false} style={styles.wash} />
            <Sketch exerciseId={item.exerciseId} size={art} maxHeight={sp[160]} />
          </View>
        )}
        <BrushButton label="Carry on" icon="play" onPress={() => act({ type: 'resume', now: Date.now() })} style={styles.grow} />
      </View>
      <View style={styles.help}>
        <Txt role="heading" heading>Something not right?</Txt>
        <Help index={0} icon="heart" tone="coral" title="I’m not feeling well" text="Sit down first. Then tell the coach." onPress={() => act({ type: 'ask', reason: 'unwell', now: Date.now() })} />
        <Help index={1} icon="chat" tone="sky" title="This isn’t working for me" text="We’ll find a way that suits you." onPress={() => act({ type: 'ask', reason: 'stuck', now: Date.now() })} />
      </View>
      <View style={styles.others}>
        <BrushButton variant="quiet" icon="swap" iconSize={22} label="Swap this exercise" onPress={onSwap} />
        <BrushButton variant="quiet" icon="check" iconSize={22} label="Finish here" accessibilityHint={done ? 'Saves the sets you have done' : 'Nothing is written down yet, so this just closes the workout'} onPress={() => act({ type: 'finish', now: Date.now() })} />
      </View>
    </Page>
  );
}

function Help({ index, icon, tone, title, text, onPress }: { index: number; icon: DoodleName; tone: PaintName; title: string; text: string; onPress: () => void }) {
  return (
    <Reveal index={index + 1} tilt={index ? -2 : 2} style={index ? styles.slipRight : styles.slipLeft}>
      <PaperCard seed={index * 5 + 8} tilt={index ? 0.7 : -0.8} tone={tone} rough={2.2}>
        <Tap accessibilityLabel={title} accessibilityHint={text} onPress={onPress} style={styles.slip}>
          <Doodle name={icon} size={34} color={paint[tone].deep} />
          <View style={styles.slipWords}><Txt role="button">{title}</Txt><Txt role="small" color={c.inkSoft}>{text}</Txt></View>
          <Doodle name="forward" size={20} color={paint[tone].deep} />
        </Tap>
      </PaperCard>
    </Reveal>
  );
}

/** A ribbon that drops out of the top of the page and comes to rest. */
function Bookmark({ h }: { h: number }) {
  const { reduceMotion } = useMotion();
  const down = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { down.value = reduceMotion ? 1 : withTiming(1, { duration: time.draw, easing: landing }); }, [down, reduceMotion]);
  const fall = useAnimatedStyle(() => ({ transform: [{ translateY: (down.value - 1) * 90 }, { rotate: `${(1 - down.value) * -7}deg` }] }));
  const w = sp[44];
  const ribbon = `M2 0C4 ${h * 0.3} 0.6 ${h * 0.62} 3 ${h - 2}C9 ${h - 9} 15 ${h - 15} ${w / 2} ${h - 22}C28 ${h - 15} 36 ${h - 8} ${w - 3} ${h - 3}C${w - 0.6} ${h * 0.64} ${w - 4} ${h * 0.3} ${w - 2} 0Z`;
  const weave = [0.26, 0.4, 0.6, 0.78].map((k, i) => smooth([0, 0.3, 0.6, 0.86].map((y) => [w * k + jitter(i + 2, y * 10), h * y] as const)));
  return (
    <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.ribbon, fall]}>
      <Svg width={w + 8} height={h + 8} viewBox={`-2 0 ${w + 8} ${h + 8}`}>
        <Path d={ribbon} fill={c.shade} transform="translate(3 5)" />
        <Path d={ribbon} fill={paint.coral.mid} fillOpacity={0.94} />
        {weave.map((d, i) => <Path key={i} d={d} fill="none" stroke={i % 2 ? c.card : paint.coral.deep} strokeWidth={i % 2 ? 4 : 1.2} strokeOpacity={i % 2 ? 0.18 : 0.35} strokeLinecap="round" />)}
        <Path d={ribbon} fill="none" stroke={c.ink} strokeWidth={1.7} strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[14] },
  roomy: { gap: sp[24] },
  trail: { marginRight: sp[64] },
  head: { zIndex: 1 },
  words: { gap: sp[2] },
  back: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -sp[14] },
  gap: { marginTop: sp[4] },
  ribbon: { position: 'absolute', right: sp[4], top: -sp[10] },
  carry: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  held: { minHeight: sp[160], justifyContent: 'center' },
  wash: { position: 'absolute' },
  grow: { flexGrow: 1 },
  help: { gap: sp[12] },
  slipLeft: { marginRight: sp[14] },
  slipRight: { marginLeft: sp[14] },
  slip: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[16], paddingVertical: sp[12] },
  slipWords: { flex: 1 },
  others: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -sp[8] },
});
