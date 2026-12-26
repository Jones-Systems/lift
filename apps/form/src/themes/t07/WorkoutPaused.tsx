// Paused: the lights go down on the movement's colour, the weight is put on the floor and the figure comes to stand still.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { keyPoints } from '../core/figure';
import { EXERCISES, type ExerciseId } from '../core/library';
import { currentItem, setsDone, toldToStop, workoutSets, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Glyph, Pill, Squash, Txt, useShell, type GlyphName } from './kit';
import { c, fade, hueOf, radius, share, sp, type Hue } from './tokens';
import { BENT, Posed, STANDING } from './WorkoutFigure';

export function WorkoutPaused({ app, session, onSwap }: { app: FormApp; session: Session; onSwap: () => void }) {
  const { act, state } = app;
  const { bottom } = useShell();
  const { large } = useThemeText();
  const { height } = useWindowDimensions();
  // On a short screen the figure stands beside the words instead of under them.
  const short = height < 740 && !large;
  const { exerciseId } = currentItem(session);
  const tone = hueOf(exerciseId);
  const done = setsDone(session);
  const now = () => Date.now();
  // After advice to stop, stopping is the big button and carrying on is the quiet one.
  const stop = toldToStop(state);
  const resume = () => act({ type: 'resume', now: now() });
  const finish = () => act({ type: 'finish', now: now() });
  const kept = done ? `${done} of ${workoutSets(session.items)} sets done. ${done === 1 ? 'It goes' : 'They go'} in your history.` : 'No sets logged yet, so there is nothing to save.';
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingBottom: bottom - sp[72] }]} showsVerticalScrollIndicator={false}>
      <View style={[s.top, short && s.topShort]}>
        <View style={[s.words, short && s.wordsShort]}>
          <Txt role="title" color={c.white} header>Paused</Txt>
          <Txt role="lead" color={c.white}>{stop ? 'Rest first. Your sets are safe, and you can stop here.' : 'Your place is saved. Take all the time you need.'}</Txt>
        </View>
        {large ? null : <Still short={short} id={exerciseId} tone={tone} fresh={session.pausedAt !== null && now() - session.pausedAt < 900} />}
      </View>
      {stop ? <Pill wide tone="white" icon="check" label="Finish here" hint={kept} onPress={finish} />
        : <Pill wide tone="white" icon="play" label="Resume" onPress={resume} testID="t07-resume" />}
      <View style={s.group}>
        <View style={[s.help, large && s.helpLarge]}>
          <Help icon="heart" tone={tone} label="I’m not feeling well" onPress={() => act({ type: 'ask', reason: 'unwell', now: now() })} />
          <Help icon="chat" tone={tone} label="This isn’t working for me" onPress={() => act({ type: 'ask', reason: 'stuck', now: now() })} />
        </View>
        <Quiet label="Swap this movement" onPress={onSwap} />
      </View>
      <View style={[s.end, large && s.helpLarge]}>
        <Txt role="body" color={c.white} style={large ? undefined : s.fill}>{stop ? 'Only carry on once you feel well again.' : kept}</Txt>
        {stop ? <Quiet label="Carry on" onPress={resume} testID="t07-resume" /> : <Quiet label="Finish here" onPress={finish} />}
      </View>
    </ScrollView>
  );
}

/** How long the figure takes to bend and to stand up again. */
const MOVE_MS = 560;
/** Puts the weight down and stands. Just paused, it is seen doing so; coming back later it is already standing. */
function Still({ id, tone, fresh, short }: { id: ExerciseId; tone: Hue; fresh: boolean; short: boolean }) {
  const { held } = EXERCISES[id];
  const [start] = useState(() => (fresh ? keyPoints(id) : STANDING));
  const [bending, setBending] = useState(fresh && held !== 'none');
  const [size, setSize] = useState<number>(sp[180]);
  useEffect(() => {
    if (!bending) return undefined;
    const timer = setTimeout(() => setBending(false), MOVE_MS + 60);
    return () => clearTimeout(timer);
  }, [bending]);
  return (
    <View style={[s.still, short && s.stillShort]} onLayout={(e) => setSize(Math.min(sp[300], e.nativeEvent.layout.height * 1.06))}>
      <View style={[s.figure, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 240 240" style={s.behind} aria-hidden><Path d="M22 233A98 98 0 0 1 218 233Z" fill={tone.base} fillOpacity={0.5} /></Svg>
        <Posed pose={bending ? BENT : STANDING} start={start} load={held} down={!bending} size={size} ms={MOVE_MS} look={{ body: c.white, shirt: tone.tint, behind: tone.deep, plate: c.white, echo: tone.tint }} />
      </View>
    </View>
  );
}

/** A choice that does not compete: only a paler patch of the field. */
function Quiet({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return <Squash label={label} onPress={onPress} testID={testID} style={s.quiet}><View style={s.patch} /><Txt role="strong" color={c.white} align="center">{label}</Txt></Squash>;
}

function Help({ icon, label, tone, onPress }: { icon: GlyphName; label: string; tone: Hue; onPress: () => void }) {
  const { large } = useThemeText();
  return (
    <View style={large ? null : s.fill}>
      <Squash label={label} hint="Opens your coach" onPress={onPress} style={[s.card, { backgroundColor: tone.tint }]}>
        <Glyph name={icon} size={26} />
        <Txt role="strong">{label}</Txt>
      </Squash>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingHorizontal: sp[20], paddingTop: sp[8], gap: sp[14] },
  top: { flexGrow: 1, minHeight: sp[180] },
  topShort: { minHeight: sp[132] },
  words: { paddingHorizontal: sp[4], gap: sp[4] },
  wordsShort: { maxWidth: share.words },
  still: { flex: 1, minHeight: sp[112], justifyContent: 'flex-end', alignItems: 'center' },
  stillShort: { ...StyleSheet.absoluteFill, alignItems: 'flex-end' },
  figure: { position: 'absolute', bottom: 0 },
  behind: { position: 'absolute' },
  group: { gap: sp[10] },
  help: { flexDirection: 'row', gap: sp[10] },
  helpLarge: { flexDirection: 'column', alignItems: 'stretch' },
  card: { minHeight: sp[88], justifyContent: 'space-between', gap: sp[8], paddingHorizontal: sp[18], paddingVertical: sp[14], borderRadius: radius.chip },
  quiet: { minHeight: sp[52], justifyContent: 'center', paddingHorizontal: sp[20], paddingVertical: sp[10] },
  patch: { ...StyleSheet.absoluteFill, borderRadius: radius.chip, backgroundColor: c.white, opacity: fade.faint },
  /** Ending is not one of the choices above it: a rule and its own line of words keep it apart. */
  end: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingTop: sp[14], paddingLeft: sp[4], borderTopWidth: sp[2], borderTopColor: c.scrim },
});
