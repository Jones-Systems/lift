// The first plan, with every part of it pointing back to something they said.
import { ScrollView, View } from 'react-native';
import { Button, IconButton, Note, Rows, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { LONG_DAY, SHORT_DAY, DAY_KEYS, list, lower, soreName, waiting, type Known } from './model';
import { Clock, Part, Yours } from './parts';
import type { Because, Plan, PlanMove } from './plan';
import { z } from './tokens';

/** Their words, marked, and then what follows from them. */
export const Why = ({ because }: { because: Because }) => <Txt tone="soft">{because.said ? <>{'You said '}<Yours>{because.said}</Yours>{`. ${because.line}`}</> : because.line}</Txt>;

/** A movement: what it is, how much, and why it is theirs. */
export function PlanRow({ move }: { move: PlanMove }) {
  const s = useStyles(), { roomy } = useLook();
  return <View testID={`on20-plan-${move.id}`} accessible accessibilityLabel={`${move.name}, ${move.sets} sets of ${move.amount}. ${move.why.said ? `You said: ${move.why.said}. ` : ''}${move.why.line}${move.instead ? ` Instead of: ${move.instead}.` : ''}`} style={[s.move, roomy && s.stack]}>
    <Pic id={move.id} />
    <View style={roomy ? undefined : s.fill}><Txt role="bodyStrong">{move.name}</Txt><Txt role="meta" tone="soft" digits>{`${move.sets} sets, ${move.amount}${move.sitting ? ', sitting down' : ''}`}</Txt>
      <View style={s.why}><Why because={move.why} />{move.instead ? <Txt role="meta" tone="action">{`Instead of ${lower(move.instead)}`}</Txt> : null}</View></View>
  </View>;
}

export function PlanMade({ plan, known, top, bottom, onBack, onAbout, onStart }: { plan: Plan; known: Known; top: number; bottom: number; onBack: () => void; onAbout: () => void; onStart: () => void }) {
  const s = useStyles(), { roomy } = useLook(), weighted = [...plan.moves, ...(plan.second ?? [])].some((m) => m.weighted);
  return <View style={s.page} testID="on20-plan">
    <ScrollView style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
      <View style={[s.top, { paddingTop: top + space.s4 }]}>
        <View style={s.head}><IconButton icon="chevron-left" label="Back to check what I know" onPress={onBack} testID="on20-plan-back" /><Button small kind="plain" label="About you" onPress={onAbout} testID="on20-plan-about" /></View>
        <Txt role="meta" tone="soft">{known.wants.length ? 'Your first plan. You want to' : 'Your first plan'}</Txt>
        <Txt role="display" accessibilityRole="header" testID="on20-plan-title">{known.wants.length ? `“${lower(known.wants[0].said)}”` : 'A steady start'}</Txt>
        {known.wants.length > 1 ? <Txt tone="soft">{`and ${list(known.wants.slice(1, 3).map((w) => `“${lower(w.said)}”`))}`}</Txt> : null}
        <View style={s.week} accessible accessibilityLabel={`Your days: ${list(plan.days.map((d) => LONG_DAY[d]))}`}>{DAY_KEYS.map((d) => <View key={d} style={s.day}><View style={[s.disc, plan.days.includes(d) && s.discOn]}><Txt role="caption" tone={plan.days.includes(d) ? 'onAction' : 'soft'} maxFontSizeMultiplier={1}>{SHORT_DAY[d].slice(0, roomy ? 1 : 2)}</Txt></View></View>)}</View>
      </View>
      <View style={s.body}>
        {plan.hold === 'clear' ? <View testID="on20-hold" style={s.gap}><Note kind="care" icon="shield-check" title="Waiting for your doctor or nurse">Show them this plan, and ask if it’s right for you. You can start as soon as they’ve agreed.</Note></View> : null}
        {plan.hold === 'check' ? <View testID="on20-hold" style={s.gap}><Note kind="care" icon="shield-check" title={`Get your ${list(waiting(known).map(soreName))} checked`}>Everything that would load it is left out for now. The rest is yours to start.</Note></View> : null}
        <View style={s.facts}><Why because={plan.week} /><Why because={plan.time} /><Why because={plan.pace} />{plan.sit ? <Why because={plan.sit} /> : null}</View>
        {plan.moves.length ? <Part title={plan.second ? 'Legs and balance' : 'What you’ll do'} aside={plan.second ? 'First, then every other time' : undefined}><Rows>{plan.moves.map((m) => <PlanRow key={m.id} move={m} />)}</Rows></Part> : null}
        {plan.second ? <Part title="Upper body" aside="The times in between"><Rows>{plan.second.map((m) => <PlanRow key={m.id} move={m} />)}</Rows></Part> : null}
        {weighted ? <Txt tone="soft" style={s.gap}>We’ll find your weights in the first workout. You start light.</Txt> : null}
        {plan.left.length ? <Part title="Left out, for you"><Rows>{plan.left.map((l) => <View key={l.what} style={s.left}><Txt role="bodyStrong">{l.what}</Txt><Why because={l.why} /></View>)}</Rows></Part> : null}
        {plan.gaps.length ? <Part title="Good to know"><View style={s.gaps}>{plan.gaps.map((g) => <Txt key={g} tone="soft">{g}</Txt>)}</View></Part> : null}
      </View>
    </ScrollView><Clock top={top} stage />
    <View style={[s.foot, { paddingBottom: bottom + space.s8 }]}><Button label={plan.hold === 'clear' ? 'Keep this plan' : 'Looks good'} onPress={onStart} testID="on20-start" /><Txt role="meta" tone="soft" style={s.centre}>{plan.hold === 'clear' ? 'Nothing starts until they’ve agreed.' : 'You can change any of it later.'}</Txt></View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, fill: { flex: 1, minWidth: 0 }, scroll: { paddingBottom: space.s24 }, centre: { textAlign: 'center' }, gap: { marginTop: space.s20 }, gaps: { gap: space.s12 },
  top: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s20, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, gap: space.s4 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.s8 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.s16 }, day: { alignItems: 'center' }, disc: { ...z.day, alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel }, discOn: { backgroundColor: c.action },
  body: { paddingHorizontal: size.gutter }, facts: { marginTop: space.s20, gap: space.s8 }, move: { flexDirection: 'row', gap: space.s12, padding: space.s16 }, stack: { flexDirection: 'column' }, why: { marginTop: space.s8, gap: space.s4 }, left: { padding: space.s16, gap: space.s4 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s8, borderTopWidth: size.line, borderTopColor: c.line, backgroundColor: c.page },
}));
