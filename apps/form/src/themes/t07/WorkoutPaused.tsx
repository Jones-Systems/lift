// Paused: the movements roll to a stop, and help is one tap away.
import { useEffect } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { currentItem, setsDone, workoutSets, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Glyph, MoveBall, Pill, Squash, Txt, useCalm, useShell, type GlyphName } from './kit';
import { c, fade, hueOf, radius, sp, time, type Hue } from './tokens';

export function WorkoutPaused({ app, session, onSwap }: { app: FormApp; session: Session; onSwap: () => void }) {
  const { act } = app;
  const { bottom } = useShell();
  const { large } = useThemeText();
  const { width, height } = useWindowDimensions();
  const tone = hueOf(currentItem(session).exerciseId);
  const done = setsDone(session);
  const now = () => Date.now();
  // Big on a tall phone, smaller when the screen is short, and never wider than the screen when a swap has added a movement.
  const row = session.items.reduce((sum, _, n) => sum + SIZES[n % SIZES.length] + sp[4], 0);
  const fit = Math.min(height > 740 ? 1.12 : 0.84, (Math.min(width, 402) - sp[60]) / row);
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingBottom: bottom - sp[64] }]} showsVerticalScrollIndicator={false}>
      <View style={s.words}>
        <Txt role="title" color={tone.on} header>Paused</Txt>
        <Txt role="lead" color={tone.on}>Your place is saved. Take all the time you need.</Txt>
      </View>
      <View style={s.settled} aria-hidden>
        {session.items.map((item, n) => <Settling key={item.key} order={n} size={Math.round(SIZES[n % SIZES.length] * fit)} id={item.exerciseId} />)}
        <View style={[s.ground, { backgroundColor: tone.on }]} />
      </View>
      <Pill wide tone={tone.on === c.white ? 'white' : 'ink'} icon="play" label="Resume" onPress={() => act({ type: 'resume', now: now() })} testID="t07-resume" />
      <View style={[s.help, large && s.helpLarge]}>
        <Help icon="heart" tone={tone} label="I’m not feeling well" onPress={() => act({ type: 'ask', reason: 'unwell', now: now() })} />
        <Help icon="chat" tone={tone} label="This isn’t working for me" onPress={() => act({ type: 'ask', reason: 'stuck', now: now() })} />
      </View>
      <View style={[s.help, s.wrap, large && s.helpLarge]}>
        <Quiet label="Swap this movement" ink={tone.on} onPress={onSwap} />
        <Quiet label="Finish here" ink={tone.on} onPress={() => act({ type: 'finish', now: now() })} />
      </View>
      <Txt role="body" color={tone.on} align="center">
        {done ? `If you finish here, ${done === 1 ? 'the set' : `the ${done} sets`} you’ve done ${done === 1 ? 'goes' : 'go'} in your history. That’s ${done} of ${workoutSets(session.items)}.` : 'No sets are logged yet, so finishing here won’t save anything.'}
      </Txt>
    </ScrollView>
  );
}

/** A choice that does not compete: only a paler patch of the field. */
function Quiet({ label, ink, onPress }: { label: string; ink: string; onPress: () => void }) {
  return (
    <View style={s.share}>
      <Squash label={label} onPress={onPress} style={s.quiet}><View style={s.patch} /><Txt role="strong" color={ink} align="center">{label}</Txt></Squash>
    </View>
  );
}

function Help({ icon, label, tone, onPress }: { icon: GlyphName; label: string; tone: Hue; onPress: () => void }) {
  return (
    <View style={s.fill}>
      <Squash label={label} hint="Opens your coach" onPress={onPress} style={[s.card, { backgroundColor: tone.tint }]}>
        <Glyph name={icon} size={28} />
        <Txt role="lead">{label}</Txt>
      </Squash>
    </View>
  );
}

const SIZES = [sp[76], sp[56], sp[68], sp[52], sp[60]] as const;
/** Rolls in, turning as it goes, and settles with one soft nudge. */
function Settling({ id, order, size }: { id: Parameters<typeof hueOf>[0]; order: number; size: number }) {
  const calm = useCalm();
  const away = useSharedValue(calm ? 0 : 1);
  useEffect(() => { away.value = calm ? 0 : withDelay(order * time.stagger, withSpring(0, { stiffness: 90, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never })); }, [away, calm, order]);
  const from = order % 2 ? 1 : -1;
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: away.value * sp[120] * from }, { rotate: `${away.value * 160 * from}deg` }] }));
  return <Reanimated.View style={[s.ball, { borderRadius: size }, roll]}><MoveBall id={id} size={size} /></Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'space-evenly', paddingHorizontal: sp[20], paddingTop: sp[8], gap: sp[12] },
  words: { paddingHorizontal: sp[4], gap: sp[4] },
  settled: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', paddingBottom: sp[6], marginVertical: sp[4] },
  ground: { position: 'absolute', left: sp[12], right: sp[12], bottom: 0, height: sp[6], borderRadius: radius.pill, opacity: fade.faint },
  ball: { marginHorizontal: -sp[2], borderWidth: sp[4], borderColor: c.white },
  help: { flexDirection: 'row', gap: sp[10] },
  wrap: { flexWrap: 'wrap' },
  helpLarge: { flexDirection: 'column' },
  card: { minHeight: sp[104], justifyContent: 'space-between', gap: sp[8], padding: sp[18], borderRadius: radius.card },
  share: { flexGrow: 1 },
  quiet: { minHeight: sp[52], justifyContent: 'center', paddingHorizontal: sp[12], paddingVertical: sp[10] },
  patch: { ...StyleSheet.absoluteFill, borderRadius: radius.card, backgroundColor: c.white, opacity: fade.faint },
});
