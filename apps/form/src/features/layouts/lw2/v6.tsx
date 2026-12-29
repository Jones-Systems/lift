// 6. Sets as pages, side by side. You turn from what you did last time, through each set, to the exercise that follows.
// The numbers lie along a ruler you slide with one finger, always at the same place at the foot.
// Added feature: Last time, and a note to yourself. Monday's result and your own words wait on the page before set one.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { capital, clock, current, isOver, logged, moveOf, planned, setNumber, setsLeft, weight, word, WORKOUT } from './data';
import { Figure } from './Figure';
import { T, useCalm, useGrow } from './text';
import { c, type, z } from './tokens';
import { Finish, Gap, joined, Listing, Main, restWord, Round, Sheet, Soft, UndoLine, useApi, useBig, useOpen } from './ui';

const CELL = 58;
/** Numbers in a row. The one in the middle is chosen, by sliding or by a tap. */
function Ruler({ what }: { what: 'reps' | 'kg' }) {
  const { s, act, width } = useApi(), m = moveOf(current(s).move), kg = what === 'kg', now = kg ? s.draft.kg : s.draft.reps, ref = useRef<ScrollView | null>(null), calm = useCalm(), settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const by = kg ? m.step : 1, list = Array.from({ length: kg ? 41 : 30 }, (_, n) => (kg ? n * by : n + 1)), at = now === null ? 0 : Math.max(0, list.indexOf(now)), room = width - 48, pad = Math.max(0, (room - CELL) / 2), mine = useRef(at);
  useEffect(() => { if (mine.current !== at) { mine.current = at; ref.current?.scrollTo({ x: at * CELL, animated: !calm }); } }, [at, calm]);
  useEffect(() => { const id = setTimeout(() => ref.current?.scrollTo({ x: mine.current * CELL, animated: false }), 0); return () => clearTimeout(id); }, [m.id]);
  if (now === null) return <View style={{ minHeight: z.n62, justifyContent: 'center', alignItems: 'center' }}><T k="strong">Bodyweight</T></View>;
  const pick = (n: number) => { const k = Math.min(list.length - 1, Math.max(0, n)); act(kg ? { type: 'kg', to: list[k] } : { type: 'reps', to: list[k] }); };
  return (
    <View accessible={false} style={{ height: z.n62 }}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={CELL} decelerationRate="fast" scrollEventThrottle={32} testID={`lw2-${what}`} contentOffset={{ x: at * CELL, y: 0 }} contentContainerStyle={{ paddingHorizontal: pad }}
        onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / CELL); if (settle.current) clearTimeout(settle.current); settle.current = setTimeout(() => { if (n !== mine.current) { mine.current = n; pick(n); } }, 140); }}>
        {list.map((n, k) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} ${kg ? 'kg' : 'reps'}`} accessibilityState={{ selected: k === at }} onPress={() => pick(k)} testID={k === at + 1 ? `lw2-${what}-more` : k === at - 1 ? `lw2-${what}-less` : undefined} style={{ width: CELL, height: z.n62, alignItems: 'center', justifyContent: 'center' }}><T k={k === at ? 'number' : 'cue'} color={k === at ? c.ink : c.soft} style={{ fontVariant: ['tabular-nums'], opacity: k === at ? 1 : Math.max(0.35, 0.8 - Math.abs(k - at) * 0.14) }}>{n}</T></Pressable>)}
      </ScrollView>
    </View>
  );
}

export function V6() {
  const { s, act, top, bottom, short, width } = useApi(), { open, pause } = useOpen(), pages = useRef<ScrollView | null>(null), calm = useCalm(), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', page = width - 72, now = i.done.length + 1, big = useBig(), grow = Math.min(useGrow(), 1.6), [at, setAt] = useState(now);
  const to = (n: number, soft = !calm) => pages.current?.scrollTo({ x: n * page, animated: soft });
  useEffect(() => { const id = setTimeout(() => to(now), 40), sure = setTimeout(() => to(now, false), 900); return () => { clearTimeout(id); clearTimeout(sure); }; /* Turns to the set that is next. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, i.move, page, s.phase === 'start']);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  if (s.phase === 'start') {
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: z.n26, paddingTop: short ? 8 : 20 }}><T k="display" accessibilityRole="header">{WORKOUT.name}</T><T k="cue" quiet style={{ marginTop: z.n6 }}>{`You last did this on Monday. Today is the same ten sets, in about ${WORKOUT.minutes} minutes.`}</T><Gap h={short ? 8 : 18} /><Listing figures size={short ? 62 : 82} /></ScrollView>
        <View style={{ paddingHorizontal: z.n26, paddingBottom: bottom + 12 }}><Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" /></View>
      </View>
    );
  }
  const ahead = s.items.find((x, n) => n !== s.at && !isOver(x)), sheet = { width: page - 16, marginRight: z.n16, borderRadius: z.n30, paddingHorizontal: z.n22, paddingVertical: short ? 12 : 20 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: z.n26, paddingRight: z.n12, minHeight: z.n56 }}><T k="title" accessibilityRole="header" style={{ flex: 1 }}>{m.name}</T><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></View>
      <ScrollView ref={pages} horizontal showsHorizontalScrollIndicator={false} snapToInterval={page} decelerationRate="fast" scrollEventThrottle={32} onScroll={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / page))} style={{ flex: 1, marginTop: z.n4 }} contentContainerStyle={{ paddingLeft: z.n26, paddingRight: z.n30 }} testID="lw2-pages">
        <View style={[sheet, { backgroundColor: c.deep }]}><T k="head">Last time</T><T style={{ marginTop: z.n6 }}>{`On ${m.last.day} you did ${joined(m.last.reps)} reps, ${weight(m.kg, m.each)}.`}</T><Gap h={18} /><T k="note" quiet>A note to yourself</T><TextInput accessibilityLabel="A note to yourself" multiline value={s.notes[i.move] ?? ''} onChangeText={(t) => act({ type: 'note', text: t })} placeholder="Write anything you want to remember." placeholderTextColor={c.soft} allowFontScaling={false} testID="lw2-note" style={[{ marginTop: z.n6, minHeight: z.n96, color: c.ink, fontFamily: type.italic.fontFamily, fontSize: type.italic.fontSize * grow, lineHeight: type.italic.lineHeight * grow }, { outlineStyle: 'none' } as object]} /></View>
        {Array.from({ length: i.sets }, (_, n) => { const did = i.done[n], here = n === i.done.length; return (
          <View key={`${i.move}-${n}`} style={[sheet, { backgroundColor: here ? c.white : did ? c.wash : c.deep }]}>
            <T k="head">{`Set ${word(n + 1)}`}</T>
            {did ? <><T k="cue" style={{ marginTop: z.n8 }}>{`You did ${logged(did, m.each)}.`}</T></>
              : !here ? <T style={{ marginTop: z.n6 }} quiet>{`${i.reps} reps, ${weight(s.draft.kg, m.each)}.`}</T>
              : resting ? <><T k="cue" style={{ marginTop: z.n8 }}>{restWord(s.rest)}</T><T k="number" style={{ fontVariant: ['tabular-nums'] }}>{clock(s.rest)}</T><Gap h={8} />{big ? null : <Figure move={i.move} ground={c.white} at={0} style={{ flex: 1, minHeight: z.n80 }} />}<Soft bare left label="Thirty seconds more" onPress={() => act({ type: 'more-rest' })} testID="lw2-more" /></>
              : <>{big ? null : <Figure move={i.move} ground={c.white} auto zoom={1.05} testID="lw2-figure" style={{ flex: 1, minHeight: z.n90, marginHorizontal: -z.n10 }} />}<ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: short ? 4 : 8 }} showsVerticalScrollIndicator={false}>{m.cues.map((q) => <T key={q} k={short ? 'note' : 'body'}>{q}</T>)}</ScrollView></>}
          </View>
        ); })}
        <View style={[sheet, { backgroundColor: c.deep }]}><T k="head">{ahead ? `Then, ${moveOf(ahead.move).name.toLowerCase()}` : 'Then you are done'}</T>{ahead ? <T style={{ marginTop: z.n6 }} quiet>{capital(planned(ahead))}</T> : null}<Gap h={12} /><Soft bare left label="Use another exercise" icon="repeat" onPress={() => open('swap')} testID="lw2-swap" /><Soft bare left label={setsLeft(s)} icon="list" onPress={() => open('plan')} testID="lw2-plan" /></View>
      </ScrollView>
      <View style={{ paddingHorizontal: z.n24, paddingBottom: bottom + 10 }}>
        <UndoLine where={['log', 'exercise', 'weight']} rest={<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Soft bare label="Last time" icon="chevron-left" onPress={() => to(0)} testID="lw2-last" /><Soft bare label={at === now ? (big ? 'Swap' : 'Another exercise') : `Back to set ${now}`} onPress={() => (at === now ? open('swap') : to(now))} testID="lw2-now" /></View>} />
        <T k="note" quiet center>reps</T><Ruler what="reps" /><T k="note" quiet center>{m.each ? 'kg in each hand' : m.kg === null ? 'weight' : 'kg'}</T><Ruler what="kg" /><Gap h={8} />
        {resting ? <Main label={i.done.length ? `Start set ${setNumber(s)}` : `Start ${m.name.toLowerCase()}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label="Save this set" icon="check" onPress={() => act({ type: 'log' })} testID="lw2-log" />}
      </View>
      <Sheet />
    </View>
  );
}
