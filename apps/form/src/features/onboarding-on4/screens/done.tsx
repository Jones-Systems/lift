// The small win. The stripe comes round once behind the person in the bands she made, a light runs along it, she has a
// tall stretch and a breath out (seated, if that is how it was done), and then it is calm. The first and easiest
// question lies on the hill. One tap answers it, the stripe answers back, and it leads on.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cancelAnimation, ReduceMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { WhyMovement } from '../help';
import { minuteMoves, type Answers, type Feel } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { openingShape } from '../shapes/opening';
import { edge, field, round, sp, state, stripe, white } from '../tokens';
import { Button, Pop, softEase, Tap, Txt, useUi, Why } from '../ui';
import { Glint, Out, Scene, Settle, Sweep, SWEEP } from './openingScene';
import { card } from './opening.tokens';

const FEELS: readonly { id: Feel; title: string; reply: string; swell: number; band: keyof typeof stripe }[] = [
  { id: 'easy', title: 'Easy', reply: 'A bit more', swell: 5, band: 'lagoon' },
  { id: 'right', title: 'Just right', reply: 'Start here', swell: 14, band: 'gold' },
  { id: 'hard', title: 'Hard work', reply: 'More rest', swell: 26, band: 'ember' },
];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five'] as const;
const several = (n: number, one: string, many: string) => `${NUMBERS[n] ?? n} ${n === 1 ? one : many}`;

/** Only what really happened, warmly, and once what the stripe is. */
function words(a: Answers): { title: string; lead: string } {
  if (a.reps < 1) return { title: 'Good that you tried', lead: 'The minute will be here another day. A few short questions next.' };
  const reaches = a.reaches ?? (a.move === 'reach' ? a.reps : 0), stands = a.reps - reaches;
  const did = [stands ? several(stands, 'stand', 'stands') : '', reaches ? several(reaches, 'reach', 'reaches') : ''].filter(Boolean).join(' and ');
  const each = stands && reaches ? 'one' : stands ? 'stand' : 'reach';
  return { title: `${did[0].toUpperCase()}${did.slice(1)}. That counts.`, lead: `Each ${each} added a band. Your answers shape the rest.` };
}
/** When the sweep begins, once the minute's stripe has dropped away, and how long the stripe answers a tap, in ms. */
const BEGIN = 420, ANSWER = 340;

export function DoneScreen({ answers, set, next, go, drive, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const { title, lead } = words(answers);
  const moved = answers.reps > 0;
  const [landed, setLanded] = useState(ui.reduce || !moved);
  const [feel, setFeel] = useState<Feel | null>(null);
  const leave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shape] = useState(() => openingShape('done', { ...answers, feel: null }, answers.reps, ui)!);
  const arms = useSharedValue(0);
  useEffect(() => {
    if (ui.reduce || !moved) { drive.value = 1; arms.value = moved ? 1 : 0; return undefined; }
    drive.value = 0;
    // The sweep is drawn here; as it ends, the stripe behind takes its place exactly.
    const timer = setTimeout(() => { drive.value = 1; setLanded(true); }, BEGIN + SWEEP + 60);
    const arm = (to: number, duration: number) => withTiming(to, { duration, easing: softEase, reduceMotion: ReduceMotion.Never });
    arms.value = withDelay(BEGIN + 260, withSequence(arm(1, 1500), withDelay(900, arm(0, 2200), ReduceMotion.Never)), ReduceMotion.Never);
    return () => { clearTimeout(timer); cancelAnimation(drive); cancelAnimation(arms); };
  }, [arms, drive, moved, ui.reduce]);
  useEffect(() => () => { if (leave.current) clearTimeout(leave.current); }, []);
  // Someone who came back for the minute after the questions goes straight to the plan it changes.
  const onward = (picked: Feel | null) => { if (answers.start) { set({ feel: picked }); go('plan'); } else next({ feel: picked }); };
  const answer = (picked: Feel) => {
    if (ui.reduce) { onward(picked); return; }
    if (leave.current) clearTimeout(leave.current);
    setFeel(picked);
    set({ feel: picked });
    leave.current = setTimeout(() => onward(picked), ANSWER);
  };
  return (
    <Scene setStage={setStage} scrollY={scrollY} late fit={0.72} shift={-0.04}
      top={(
        <>
          <Txt role="hero" accessibilityRole="header">{title}</Txt>
          <View style={s.lead}>
            <Txt role="lead" style={s.fill}>{lead}</Txt>
            <Why label="What is an exercise snack?" title="Small moves count here"><Txt>An exercise snack is a minute or so of movement tucked into your day. No kit, no changing clothes. In form it counts, just like a longer workout.</Txt><WhyMovement /></Why>
          </View>
        </>
      )}
      under={(w, h) => (!moved || ui.reduce ? null : (
        <>
          {landed ? null : <Sweep shape={shape} width={w} height={h} wait={BEGIN} />}
          <Glint shape={shape} lifted width={w} height={h} wait={BEGIN + SWEEP - 250} />
        </>
      ))}
      figure={(size) => <Person move={moved && answers.move === 'stand' ? 'cheer' : 'reach'} size={size} t={arms} reduce={ui.reduce} bands={answers.reps} happy={moved} label={moved ? 'The person has a tall stretch with both arms up' : 'The person sits comfortably'} />}
      over={() => (moved && !ui.large ? <Settle delay={BEGIN + 700} style={s.time}><CountUp to={answers.seconds} /></Settle> : null)}>
      {moved ? (
        <>
          {ui.large ? <CountUp to={answers.seconds} /> : null}
          <Txt role="title" align="center">How did it feel?</Txt>
          <View style={[s.row, ui.large && s.stack]}>
            {FEELS.map((f, i) => (
              <Pop key={f.id} index={i + 3} style={ui.large ? undefined : s.fill}>
                <Tap label={`${f.title}. ${f.reply}`} onPress={() => answer(f.id)} testID={`on4-feel-${f.id}`} style={[s.feel, ui.short && s.slim, ui.easier && !ui.large && s.taller, { borderColor: ui.easier || feel === f.id ? ui.ink : state.line, backgroundColor: feel === f.id ? field.marigold : white }]}>
                  <Svg width={72} height={card.swell} viewBox="0 0 72 34"><Path d={`M4 30C18 30 22 ${30 - f.swell} 36 ${30 - f.swell}S54 30 68 30`} stroke={stripe[f.band]} strokeWidth={7} strokeLinecap="round" fill="none" /></Svg>
                  <Txt role="strong" align="center">{f.title}</Txt>
                  <Txt role="meta" tone="soft" align="center">{f.reply}</Txt>
                </Tap>
              </Pop>
            ))}
          </View>
          <View style={s.center}><Out label="Not sure yet" onPress={() => onward(null)} testID="on4-feel-skip" /></View>
        </>
      ) : (
        <>
          <Button label="On to the questions" icon="arrow-right" onPress={() => onward(null)} testID="on4-done-next" />
          {minuteMoves(answers).length ? <View style={s.center}><Out label="Have another try" onPress={() => go('hello')} testID="on4-again" /></View> : null}
        </>
      )}
    </Scene>
  );
}

/** Counts the seconds that were really spent, then says it in words. */
function CountUp({ to }: { to: number }) {
  const { reduce } = useUi();
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const began = Date.now() + BEGIN + 500;
    const timer = setInterval(() => {
      const k = Math.max(0, Math.min(1, (Date.now() - began) / 1300));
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
  feel: { flexGrow: 1, borderRadius: round.l, borderWidth: edge.thin, minHeight: sp.s88, alignItems: 'center', justifyContent: 'center', padding: sp.s8, gap: sp.s2 },
  taller: { minHeight: card.feel },
  slim: { paddingVertical: sp.s4, paddingHorizontal: sp.s2, gap: 0 },
  time: { position: 'absolute', right: sp.s20, top: 0 },
  center: { alignItems: 'center' },
});
