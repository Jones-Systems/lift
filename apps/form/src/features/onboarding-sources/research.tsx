// The research side between questions. Each page answers one thing a thoughtful person would ask, and each one is
// worked by tapping, so there is always something to do rather than something to sit through.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { ChartView, Field } from './charts';
import { LIMITS, sourceOf, SOURCES, type SourceId } from './evidence';
import { DAY_NAMES, type Answers } from './model';
import type { StepProps } from './questions';
import { R, S, SIZE } from './tokens';
import { Label, Open, PageMark, Settle, SourceLink, Tabs, Txt, useGrow, useLook, useOpenSource } from './ui';

export function Welcome({ height }: { height: number }) {
  const { palette: c, large } = useLook(), open = useOpenSource(), art = Math.max(150, Math.min(SIZE.art, height * (large ? 0.2 : 0.34)));
  return (
    <View style={s.welcome}>
      <Pressable testID="sources-welcome-field" accessibilityRole="button" accessibilityLabel="137 marks, one for each review behind the first study. Open it" onPress={() => open('currier')}>
        <Field count={137} height={art} />
      </Pressable>
      <SourceLinkText id="currier" text="137 research reviews, one mark each" color={c.mark} />
      <Settle order={1}><Txt role="hero" accessibilityRole="header">Strength training that shows its sources</Txt></Settle>
      <Settle order={2}><Txt role="lead" tone="soft">A few questions, then a plan for your week. Wherever you see a page like the one above, you can open the study behind it.</Txt></Settle>
    </View>
  );
}
function SourceLinkText({ id, text, color }: { id: SourceId; text: string; color: string }) {
  const open = useOpenSource();
  return <Pressable testID="sources-welcome-link" accessibilityRole="button" onPress={() => open(id)} style={s.fieldLink}><PageMark color={color} /><Label role="metaStrong" color={color} style={s.underline}>{text}</Label></Pressable>;
}

type Stage = 'first' | 'months' | 'year';
const STAGES: Record<Stage, { title: string; life: string; honest: string; source: SourceId }> = {
  first: { title: 'You learn the movements, and they feel light.', life: 'You practice things you already do, such as rising from a chair without using your hands.', honest: 'A day or two of mild soreness is common, and it passes. If something hurts sharply, stop and choose another movement.', source: 'niemeijer' },
  months: { title: 'It begins to feel like part of your week.', life: 'Stairs, shopping bags and the walk home are good places to notice a change. We cannot tell you which week.', honest: 'New habits took about two months to settle in studies, and anywhere from 18 to 254 days.', source: 'habit' },
  year: { title: 'Strength keeps building.', life: 'Jobs you used to hand over, such as moving a table or lifting a suitcase, may be worth trying again.', honest: 'In gym records, people built roughly 30 to 50% more strength in their first year. Yours will be your own.', source: 'steele' },
};
export function Ahead() {
  const [stage, setStage] = useState<Stage>('first'), { palette: c } = useLook(), x = STAGES[stage];
  return (
    <>
      <Txt role="title" accessibilityRole="header">How it tends to go</Txt>
      <Tabs label="When" testID="sources-stage" value={stage} options={[{ id: 'first', title: 'First weeks' }, { id: 'months', title: 'First months' }, { id: 'year', title: 'First year' }]} onChange={setStage} />
      <Climb at={stage === 'first' ? 0 : stage === 'months' ? 1 : 2} />
      <View key={stage} style={s.stack}>
        <Settle><Txt role="heading">{x.title}</Txt></Settle>
        <Settle order={1}><Txt role="lead" tone="soft">{x.life}</Txt></Settle>
        <Settle order={2} style={[s.honest, { backgroundColor: c.raised }]}><Txt>{x.honest}</Txt><SourceLink id={x.source} /></Settle>
      </View>
      <Txt role="meta" tone="soft">These are findings from studies, not a promise from Form. People differ a lot.</Txt>
    </>
  );
}

/** A widening path rather than a line: the further ahead, the more people differ. */
function Climb({ at }: { at: number }) {
  const { palette: c } = useLook(), t = useGrow(at, 800);
  return (
    <View style={s.climb} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 24 }, (_, i) => {
        const x = i / 23, reach = (at + t) / 3, lit = x <= reach, base = 10 + x * 34, spread = 6 + x * x * 58;
        return <View key={i} style={[s.climbBar, { height: spread, marginBottom: base, backgroundColor: lit ? c.mark : c.ghost }]} />;
      })}
    </View>
  );
}

type Example = 'days' | 'effort' | 'swap';
export function Method({ a }: StepProps) {
  const [example, setExample] = useState<Example>('days'), [limits, setLimits] = useState(false), { palette: c } = useLook();
  const days = [...a.days].sort((x, y) => x - y).map((d) => DAY_NAMES[d]), list = days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days[0] ?? 'Your days';
  const EXAMPLES: Record<Example, { id: SourceId; rule: string; plan: string }> = {
    days: { id: 'who', rule: 'Every session trains legs, hips, chest and back, so no muscle group waits a week.', plan: `${list}, the same full session each time.` },
    effort: { id: 'refalo', rule: 'A set ends with one or two good reps still in you.', plan: 'You stop before the movement turns into a strain.' },
    swap: { id: 'gjestvang', rule: 'If you dislike a movement, it changes. The muscles it trains do not.', plan: 'Every movement in your plan has an alternative one tap away.' },
  };
  const x = EXAMPLES[example];
  return (
    <>
      <Txt role="title" accessibilityRole="header">How a study becomes part of your plan</Txt>
      <Tabs label="Example" testID="sources-example" value={example} options={[{ id: 'days', title: 'Your days' }, { id: 'effort', title: 'Your effort' }, { id: 'swap', title: 'Your choices' }]} onChange={setExample} />
      <Trace key={example} rows={[{ head: 'What was published', text: sourceOf(x.id).finding, source: x.id }, { head: 'The rule we took from it', text: x.rule }, { head: 'What you will see', text: x.plan }]} />
      <Pressable testID="sources-limits" accessibilityRole="button" accessibilityState={{ expanded: limits }} onPress={() => setLimits((v) => !v)} style={[s.limits, { backgroundColor: c.raised }]}>
        <Txt role="strong" style={s.fill}>What Form does not know or do</Txt><Icon name={limits ? 'chevron-up' : 'chevron-down'} size="standard" color={c.ink} />
      </Pressable>
      <Open open={limits}><View style={s.limitList}>{LIMITS.map((line) => <View key={line} style={s.limit}><View style={[s.limitDot, { backgroundColor: c.mark }]} /><Txt style={s.fill}>{line}</Txt></View>)}</View></Open>
    </>
  );
}
function Trace({ rows }: { rows: readonly { head: string; text: string; source?: SourceId }[] }) {
  const { palette: c } = useLook(), t = useGrow('trace', 900);
  return (
    <View style={s.trace}>
      <View style={[s.traceLine, { backgroundColor: c.ghost }]}><View style={{ height: `${t * 100}%`, backgroundColor: c.mark }} /></View>
      {rows.map((row, i) => (
        <Settle key={row.head} order={i * 2} style={s.traceRow}>
          <View style={[s.traceDot, { backgroundColor: c.mark, borderColor: c.page }]} />
          <Label role="metaStrong" color={c.mark}>{row.head}</Label><Txt role={i === 2 ? 'heading' : 'body'}>{row.text}</Txt>{row.source ? <SourceLink id={row.source} /> : null}
        </Settle>
      ))}
    </View>
  );
}

type Missed = 'day' | 'break' | 'others';
const MISSED: Record<Missed, { title: string; text: string; id: SourceId }> = {
  day: { title: 'The plan moves with you', text: 'Missing one day did not set people back. A missed week is fine too. Nothing resets, and there is no streak to lose.', id: 'habit' },
  break: { title: 'You start a little lighter', text: 'After ten weeks off, people regained strength quickly. We bring you back in with easier sets.', id: 'halonen' },
  others: { title: 'You follow your own log', text: 'On one identical program, some people changed very little and others a great deal. So we never compare you with anyone.', id: 'hubal' },
};
export function MissedStep() {
  const [which, setWhich] = useState<Missed>('day'), x = MISSED[which];
  return (
    <>
      <Txt role="title" accessibilityRole="header">When life gets in the way</Txt>
      <Tabs label="What happens" testID="sources-missed" value={which} options={[{ id: 'day', title: 'I miss a day' }, { id: 'break', title: 'I stop a while' }, { id: 'others', title: 'I go slower' }]} onChange={setWhich} />
      <View key={which} style={s.stack}>
        <Settle><Txt role="heading">{x.title}</Txt></Settle>
        <Settle order={1}><Txt role="lead" tone="soft">{x.text}</Txt></Settle>
        <View style={s.missedChart}><ChartView chart={sourceOf(x.id).chart} run={which} /></View>
        <SourceLink id={x.id} />
      </View>
    </>
  );
}
export const sourceCount = SOURCES.length;
export type { Answers };

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: S.s10 }, underline: { textDecorationLine: 'underline', flexShrink: 1 }, welcome: { gap: S.s14, paddingTop: S.s8 }, fieldLink: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8 },
  honest: { borderRadius: R.block, paddingHorizontal: S.s20, paddingTop: S.s16, paddingBottom: S.s4, marginTop: S.s6 },
  climb: { height: SIZE.climb, flexDirection: 'row', alignItems: 'flex-end', gap: S.s4 }, climbBar: { flex: 1, borderRadius: R.full },
  trace: { gap: S.s16, paddingLeft: S.s28 }, traceLine: { position: 'absolute', left: S.s6, top: S.s10, bottom: S.s24, width: S.s2 }, traceRow: { gap: S.s2 }, traceDot: { position: 'absolute', left: -S.s28, top: S.s4, width: S.s14, height: S.s14, borderRadius: R.full, borderWidth: SIZE.stroke },
  limits: { minHeight: SIZE.day, borderRadius: R.block, paddingHorizontal: S.s20, flexDirection: 'row', alignItems: 'center', gap: S.s12 }, limitList: { gap: S.s12, paddingVertical: S.s8, paddingHorizontal: S.s4 }, limit: { flexDirection: 'row', gap: S.s12 }, limitDot: { width: S.s6, height: S.s6, borderRadius: R.full, marginTop: S.s10 },
  missedChart: { marginVertical: S.s8 },
});
