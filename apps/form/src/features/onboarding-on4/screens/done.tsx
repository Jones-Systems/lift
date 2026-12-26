// The small win. The stripe swings once around the person, she throws her arms up, pieces of it fly, and then it is
// calm. The first and easiest question lies on the hill: how did that feel? One tap answers it and leads on.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cancelAnimation, ReduceMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { WhyMovement } from '../help';
import type { Answers, Feel } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { wonColors } from '../shapes/opening';
import { edge, round, sp, state, stripe, white } from '../tokens';
import { Pop, softEase, Tap, Txt, useUi, Why } from '../ui';
import { Burst, disc, Hop, Out, Scene } from './openingScene';
import { card } from './opening.tokens';

const FEELS: readonly { id: Feel; title: string; reply: string; swell: number; band: keyof typeof stripe }[] = [
  { id: 'easy', title: 'Easy', reply: 'A bit more', swell: 5, band: 'lagoon' },
  { id: 'right', title: 'Just right', reply: 'Start here', swell: 14, band: 'gold' },
  { id: 'hard', title: 'Hard work', reply: 'More rest', swell: 26, band: 'ember' },
];
const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five'] as const;

/** Only what really happened, warmly. */
function words(a: Answers): { title: string; lead: string } {
  const thing = a.move === 'stand' ? 'stand' : 'reach';
  if (a.reps < 1) return { title: 'You gave it a go!', lead: 'Good on you for trying. A few short questions next.' };
  const count = `${NUMBERS[a.reps] ?? a.reps} ${thing}${a.reps === 1 ? '' : thing === 'reach' ? 'es' : 's'}`;
  return a.minute === 'done'
    ? { title: `${count}. That counts!`, lead: 'That’s an exercise snack.' }
    : { title: `${count}. That counts!`, lead: 'And you stopped when it suited you. That’s how it works here.' };
}

export function DoneScreen({ answers, set, next, go, drive, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const { title, lead } = words(answers);
  const moved = answers.reps > 0;
  const medal = ui.short && !ui.large ? card.medalSmall : card.medal * Math.min(1.2, ui.scale);
  const arms = useSharedValue(0);
  useEffect(() => {
    if (ui.reduce) { drive.value = 1; arms.value = moved ? 1 : 0; return undefined; }
    const quick = { duration: 300, easing: softEase, reduceMotion: ReduceMotion.Never } as const;
    drive.value = withDelay(120, withSpring(1, { mass: 1, stiffness: 95, damping: 9, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    if (moved) arms.value = withDelay(240, withSequence(withTiming(1, { ...quick, duration: 460 }), withTiming(0.62, quick), withTiming(1, quick), withTiming(0.62, quick), withTiming(1, quick), withDelay(1500, withTiming(0, { ...quick, duration: 1100 }), ReduceMotion.Never)), ReduceMotion.Never);
    return () => { cancelAnimation(drive); cancelAnimation(arms); };
  }, [arms, drive, moved, ui.reduce]);
  // Someone who came back for the minute after the questions goes straight to the plan it changes.
  const lead_on = (feel: Feel | null) => { if (answers.start) { set({ feel }); go('plan'); } else next({ feel }); };
  return (
    <Scene setStage={setStage} scrollY={scrollY} late fit={0.76}
      top={(
        <>
          <Txt role="hero" accessibilityRole="header">{title}</Txt>
          <View style={s.lead}>
            <Txt role="lead" style={s.fill}>{lead}</Txt>
            <Why label="What is an exercise snack?" title="Small moves count here"><Txt>An exercise snack is a minute or so of movement tucked into your day. No kit, no changing clothes. In form it counts, just like a longer workout.</Txt><WhyMovement /></Why>
          </View>
        </>
      )}
      figure={(size) => <Person move={answers.move === 'reach' ? 'reach' : 'cheer'} size={size} t={arms} reduce={ui.reduce} bands={moved ? answers.reps : 3} happy={moved} label={moved ? 'The person cheers with both arms up' : 'The person smiles'} />}
      over={(w, h) => (moved ? (
        <>
          <Burst x={w * 0.5} y={h * 0.46} reach={Math.min(w * 0.56, h * 0.74)} colors={wonColors(answers.reps)} count={26} reduce={ui.reduce} />
          <Hop delay={420} style={[s.medal, disc, { borderColor: ui.ink, minWidth: medal, minHeight: medal }, ui.large ? s.left : s.right]}><CountUp to={answers.seconds} /></Hop>
        </>
      ) : null)}>
      <Txt role="title" align="center">How did it feel?</Txt>
      <View style={[s.row, ui.large && s.stack]}>
        {FEELS.map((f, i) => (
          <Pop key={f.id} index={i + 3} style={ui.large ? undefined : s.fill}>
            <Tap label={`${f.title}. ${f.reply}`} onPress={() => lead_on(f.id)} testID={`on4-feel-${f.id}`} style={[s.feel, ui.short && s.slim, { borderColor: ui.easier ? ui.ink : state.line }]}>
              <Svg width={72} height={card.swell} viewBox="0 0 72 34"><Path d={`M4 30C18 30 22 ${30 - f.swell} 36 ${30 - f.swell}S54 30 68 30`} stroke={stripe[f.band]} strokeWidth={7} strokeLinecap="round" fill="none" /></Svg>
              <Txt role="strong" align="center">{f.title}</Txt>
              <Txt role="meta" tone="soft" align="center">{f.reply}</Txt>
            </Tap>
          </Pop>
        ))}
      </View>
      <View style={s.center}><Out label="Not sure yet" onPress={() => lead_on(null)} testID="on4-feel-skip" /></View>
    </Scene>
  );
}

/** Counts the seconds that were really spent, then says it in words. */
function CountUp({ to }: { to: number }) {
  const { reduce } = useUi();
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const began = Date.now() + 420;
    const timer = setInterval(() => {
      const k = Math.max(0, Math.min(1, (Date.now() - began) / 1100));
      setN(Math.round(to * (1 - (1 - k) * (1 - k))));
      if (k >= 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [to, reduce]);
  const whole = n >= 60;
  return (
    <View accessible accessibilityLabel={to >= 60 ? 'One minute' : `${to} seconds`}>
      <Txt role="title" align="center">{whole ? '1' : String(n)}</Txt>
      <Txt role="meta" align="center">{whole ? 'minute' : 'seconds'}</Txt>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: sp.s4 },
  row: { flexDirection: 'row', gap: sp.s8, alignItems: 'stretch' },
  stack: { flexDirection: 'column' },
  feel: { flexGrow: 1, backgroundColor: white, borderRadius: round.l, borderWidth: edge.thin, minHeight: sp.s88, alignItems: 'center', justifyContent: 'center', padding: sp.s8, gap: sp.s2 },
  slim: { paddingVertical: sp.s4, paddingHorizontal: sp.s2, gap: 0 },
  left: { left: sp.s12 },
  right: { right: sp.s12 },
  medal: { position: 'absolute', top: 0, borderRadius: round.pill, borderWidth: edge.bold, padding: sp.s8 },
  center: { alignItems: 'center' },
});
