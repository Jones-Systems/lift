// The first plan, with every part of it pointing back to something they said.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t, tabular } from '../../variants/a/theme';
import type { MoveId as FigureMove } from '../../variants/d/moves';
import { k, skin, worldPalette, type WorldId } from '../../variants/d/tokens';
import { Credit, Figurine, Hill, Link, Pebble, Push, Rise, RoundButton, Txt, useRoomy } from '../../variants/d/ui';
import { LONG_DAY, SHORT_DAY, DAY_KEYS, list, lower, soreName, upper, waiting, type Known } from './model';
import { Part } from './parts';
import type { Because, Pattern, Plan, PlanMove } from './plan';
import { c, hue } from './tokens';

const WORLD: Readonly<Record<Pattern, WorldId>> = { legs: 'aqua', hips: 'leaf', push: 'coral', pull: 'sky', shoulders: 'sun', steady: 'aqua', middle: 'leaf', carry: 'sky', floor: 'leaf' };
/** Their words, marked, and then what follows from them. */
export const Why = ({ because }: { because: Because }) => <Txt role="body" style={s.soft}>{because.said ? <>{'You said '}<Txt role="body" style={s.yours}>{`“${because.said}”`}</Txt>{`. ${because.line}`}</> : because.line}</Txt>;

/** An exercise: what it is, how much, and why it is yours. The 3D person stands in the list only for exercises it can really show. */
export function PlanRow({ move, order }: { move: PlanMove; order: number }) {
  const [open, setOpen] = useState(false), roomy = useRoomy();
  return (
    <Rise order={Math.min(order, 4)}>
      <Pressable testID={`on20-plan-${move.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}, ${move.sets} ${move.sets === 1 ? 'set' : 'sets'} of ${move.amount}. ${move.why.said ? `You said: ${move.why.said}. ` : ''}${move.why.line}${move.instead ? ` Instead of: ${move.instead}.` : ''}`} accessibilityHint="Shows how to do it" onPress={() => setOpen(!open)} style={({ pressed }) => [s.move, pressed && s.faded]}>
        {roomy ? null : move.figure ? <Figurine move={move.figure as FigureMove} seed={order} size={c.thumb} art={c.thumbArt} /> : <View style={s.number}><Pebble size={c.thumb} seed={order} color={worldPalette[WORLD[move.pattern]].sky[0]}><Txt role="bodyStrong" maxFontSizeMultiplier={1}>{String(order + 1)}</Txt></Pebble></View>}
        <View style={s.fill}>
          <View style={s.moveHead}><Txt role="bodyStrong" style={s.shrink}>{move.name}</Txt><Txt role="meta" style={[tabular, s.soft]}>{move.sets === 1 ? move.amount : `${move.sets} × ${move.amount}`}</Txt></View>
          <Why because={move.why} />
          {move.instead ? <Txt role="meta" style={s.swap}>{`In place of: ${lower(move.instead)}`}</Txt> : null}
          {open ? <Txt role="body" style={s.how}>{move.how}</Txt> : null}
        </View>
      </Pressable>
    </Rise>
  );
}

export function PlanPage({ plan, known, top, bottom, onBack, onAbout, onStart }: { plan: Plan; known: Known; top: number; bottom: number; onBack: () => void; onAbout: () => void; onStart: () => void }) {
  const weighted = [...plan.moves, ...(plan.second ?? [])].some((m) => m.weighted), first = plan.days[0];
  return (
    <View style={s.fill} testID="on20-plan">
      <ScrollView style={s.fill} showsVerticalScrollIndicator={false}>
        <View style={[s.hero, { paddingTop: top + t.space.s4 }]}>
          <View style={s.head}><RoundButton icon="chevron-left" label="Back to check what I know" onPress={onBack} testID="on20-plan-back" /><Link label="About you" onPress={onAbout} testID="on20-plan-about" /></View>
          <Txt role="meta" style={s.soft}>Your first plan</Txt>
          <Txt role="pageTitle" accessibilityRole="header" testID="on20-plan-title">{known.wants.length ? upper(known.wants[0].said) : 'A steady start'}</Txt>
          {known.wants.length > 1 ? <Txt role="body" style={s.heroLine}>{`And ${list(known.wants.slice(1, 3).map((w) => lower(w.said)))}.`}</Txt> : null}
        </View>
        <Hill />
        <View style={s.page}>
          {plan.hold === 'clear' ? <View style={s.heed} testID="on20-hold"><Txt role="bodyStrong">This plan is waiting for your doctor or nurse</Txt><Txt role="body">Show it to them, and ask if it’s right for you. You can start as soon as they’ve agreed.</Txt></View> : null}
          {plan.hold === 'check' ? <View style={s.heed} testID="on20-hold"><Txt role="bodyStrong">{`Get your ${list(waiting(known).map(soreName))} checked`}</Txt><Txt role="body">Everything that would load it is left out for now. The rest is yours to start.</Txt></View> : null}
          <View style={s.week} accessible accessibilityLabel={`Your days: ${list(plan.days.map((d) => LONG_DAY[d]))}`}>{DAY_KEYS.map((d, i) => { const on = plan.days.includes(d); return <View key={d} style={s.day}><Txt role="caption" maxFontSizeMultiplier={1.15} style={on ? null : s.soft}>{SHORT_DAY[d]}</Txt><Pebble size={k.week} seed={i} color={on ? skin.action : skin.cream} /></View>; })}</View>
          <View style={s.facts}><Why because={plan.week} /><Why because={plan.time} /><Why because={plan.pace} /></View>
          <Part title={plan.second ? 'Legs and balance' : 'What you’ll do'} aside={plan.second ? 'First, then every other time' : undefined}>{plan.moves.map((m, i) => <PlanRow key={m.id} move={m} order={i} />)}</Part>
          {plan.second ? <Part title="Upper body" aside="The times in between">{plan.second.map((m, i) => <PlanRow key={m.id} move={m} order={i} />)}</Part> : null}
          {weighted ? <View style={s.note}><Txt role="bodyStrong">Your weights</Txt><Txt role="body" style={s.soft}>We find them together in your first workout. Start light, and I’ll tell you when to go up.</Txt></View> : null}
          {plan.left.length ? <Part title="Left out, for you">{plan.left.map((l) => <View key={l.what} style={s.left}><Txt role="bodyStrong">{l.what}</Txt><Why because={l.why} /></View>)}</Part> : null}
          {plan.gaps.length ? <Part title="Where I’m less sure">{plan.gaps.map((g) => <View key={g} style={s.left}><Txt role="body" style={s.soft}>{g}</Txt></View>)}<Link label="Tell me more" onPress={onAbout} /></Part> : null}
          <Txt role="meta" style={[s.soft, s.note]}>It’s a first try. Tell me what’s too hard, too easy or not for you, and I’ll change it.</Txt>
        </View>
        <Credit />
      </ScrollView>
      <View style={[s.foot, { paddingBottom: bottom + t.space.s8 }]}><Push label={plan.hold === 'clear' ? 'Keep this plan' : 'Looks good'} onPress={onStart} testID="on20-start" /><Txt role="meta" style={[s.soft, s.centre]}>{plan.hold === 'clear' ? 'Nothing starts until they’ve agreed.' : `Your first workout is on ${LONG_DAY[first]}. You can start sooner.`}</Txt></View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, soft: { color: skin.soft }, faded: { opacity: k.faded }, centre: { textAlign: 'center' }, yours: { backgroundColor: hue.yours, color: skin.ink },
  hero: { backgroundColor: worldPalette.sun.sky[0], paddingHorizontal: k.gutter, paddingBottom: k.hill + t.space.s16 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: t.space.s8, marginLeft: -t.space.s8 }, heroLine: { marginTop: t.space.s4 }, page: { paddingHorizontal: k.gutter, backgroundColor: skin.panel },
  heed: { backgroundColor: hue.heed, borderRadius: k.blob, padding: t.space.s16, gap: t.space.s4, marginBottom: t.space.s16 }, week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: t.space.s4 }, facts: { marginTop: t.space.s14, gap: t.space.s4 },
  move: { flexDirection: 'row', gap: t.space.s14, paddingVertical: t.space.s12, borderBottomWidth: c.rule, borderBottomColor: skin.line }, number: { width: c.thumbArt, alignItems: 'center' }, moveHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: t.space.s8 }, swap: { color: skin.action, marginTop: t.space.s4 }, how: { marginTop: t.space.s8 },
  note: { marginTop: t.space.s20 }, left: { paddingVertical: t.space.s12, borderBottomWidth: c.rule, borderBottomColor: skin.line }, foot: { paddingHorizontal: k.gutter, paddingTop: t.space.s8, gap: t.space.s4, borderTopWidth: c.rule, borderTopColor: skin.line, backgroundColor: skin.panel },
});
