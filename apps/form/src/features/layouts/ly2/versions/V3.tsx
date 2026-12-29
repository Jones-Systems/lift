// 3. A page you finish writing. There is no form: one page of prose about how you stand, and every underlined phrase opens.
// The check, the exercises, the days and the date are all phrases on the same page. The person appears only while a phrase is open.
// Something extra: take the page with you, to send or print for a physical therapist or trainer.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { answered, BEFORE_DATE, doseOf, LATER, laterOf, minutesOf, MOVES, moveOf, movesOf, nextPart, partOf, PARTS, PLACES, placeOf, stanceOf, TODAY, wordsOf, type MoveId, type PartId } from '../model';
import { Person } from '../person/Person';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

type Open = PartId | `move:${MoveId}` | 'place' | 'weeks' | 'share' | null;
/** How each sentence leads up to its phrase, and what stands there until it is answered. */
const LEAD: Record<PartId, readonly [lead: string, blank: string]> = {
  shoulders: ['In the mirror, ', 'my shoulders\u00a0are\u00a0…'], hips: ['With my hands on my hips, I find ', 'that my hips\u00a0are\u00a0…'], feet: ['When I close my eyes, ', 'my weight\u00a0is\u00a0…'],
  balance: ['On one foot at a time, ', 'I feel steadier\u00a0on\u00a0…'], head: ['And with my back against a wall, ', 'my\u00a0head\u00a0…'],
};
const LOW: Record<MoveId, string> = { head: 'head back', blades: 'the wall slide', hip: 'the one-foot stand', heels: 'the slow heel raise' };

export function V3() {
  const { state, act, skin, calm, small, top, bottom, scale, tall } = useRoom(), { answers, step } = state, page = useRef<ScrollView | null>(null);
  const [open, setOpen] = useState<Open>(step === 'check' ? PARTS[Math.max(0, nextPart(state))].id : step === 'practice' ? `move:${movesOf(state)[0]}` : step === 'plan' ? 'place' : null), [kept, setKept] = useState(step === 'saved' || step === 'later'), [sent, setSent] = useState<string | null>(null);
  const all = answered(state) === PARTS.length, chosen = movesOf(state), size = small ? 21 : 23;
  const show = (o: Open) => { setSent(null); setOpen(o); };
  /** The end of the page is where the last thing was written, so it stays in view. */
  const toEnd = (after: number) => { setTimeout(() => page.current?.scrollToEnd({ animated: !calm }), after); };
  const late = step !== 'start' && step !== 'check' && step !== 'noticed';
  useEffect(() => { if (!late) return undefined; const id = setTimeout(() => page.current?.scrollToEnd({ animated: false }), 60); return () => clearTimeout(id); }, [late]);
  const answer = (part: PartId, a: Parameters<typeof wordsOf>[1]) => {
    const first = !answers[part]; act({ type: 'answer', part, answer: a!, change: !first });
    if (!first) { setOpen(null); return; }
    const next = PARTS.find((x) => x.id !== part && !answers[x.id]);
    setOpen(next ? next.id : null);
    if (!next) toEnd(450);
  };
  const phrase = (id: Exclude<Open, null>, words: string, blank?: boolean) => (
    <T key={id} k="lead" size={size} color={open === id ? skin.onDeep : blank ? skin.soft : skin.link} onPress={() => show(id)} accessibilityRole="link" testID={`ly2-phrase-${id.replace(':', '-')}`} suppressHighlighting
      style={[w.phrase, { lineHeight: undefined }, open === id && { backgroundColor: skin.deep, textDecorationLine: 'none' }, blank && { textDecorationStyle: 'dotted' }]}>{words}</T>
  );
  const prose = (children: ReactNode) => <T k="lead" size={size} style={{ lineHeight: Math.round(size * Math.min(scale, 2.4) * 1.62) }}>{children}</T>;

  return (
    <View style={w.fill}>
      <ScrollView ref={page} style={[w.fill, { marginTop: top + 8 }]} contentContainerStyle={{ paddingHorizontal: 28, paddingTop: small ? 22 : 44, paddingBottom: 30, gap: small ? 16 : 22 }}>
        <View style={{ gap: 4 }}><T k="italic" color={skin.soft}>{TODAY}</T><H k={small ? 'title' : 'huge'} size={small ? 33 : 42}>How I stand</H></View>
        {prose(PARTS.map((x, i) => { const [lead, blank] = LEAD[x.id], a = answers[x.id]; return [i ? ' ' : '', a === 'unsure' ? '' : lead, phrase(x.id, a ? (a === 'unsure' ? `I found it hard to judge my ${x.name.toLowerCase()}` : wordsOf(x.id, a).phrase) : blank, !a), a ? '.' : '']; }))}
        <Undo where={PARTS.map((x) => x.id)} />
        {all ? (
          <Arrive id="rest" style={{ gap: small ? 14 : 20 }}>
            {prose('None of this is a fault. The small muscles that hold me in place simply like regular practice.')}
            {prose([chosen.length ? 'So I will practice ' : 'I have not chosen anything to practice yet. ', ...chosen.flatMap((id, i) => [i === 0 ? '' : i === chosen.length - 1 ? ' and ' : ', ', phrase(`move:${id}`, LOW[id])]), chosen.length ? `, about ${minutesOf(state)} minutes in all, ` : '', phrase('place', state.place ? placeOf(state.place).said : 'some time in the\u00a0week\u00a0…', !state.place), state.place ? '.' : ''])}
            <Undo where={[...MOVES.map((m) => m.id), 'place']} />
            {prose(['I will look again on ', phrase('weeks', laterOf(state.weeks).date), '.'])}
            <SeeLink />
          </Arrive>
        ) : null}
      </ScrollView>
      {open ? <Tray key={open} tall={tall}>{tray()}</Tray> : (
        <View style={[w.base, { paddingBottom: bottom + (small ? 10 : 20) }]}>
          {kept ? <T k="body" center>Kept with your page from {BEFORE_DATE}.</T> : null}
          {!all ? <Main label={answered(state) ? 'Go on writing' : 'Begin the page'} testID="ly2-begin" onPress={() => show(PARTS[Math.max(0, nextPart(state))].id)} />
            : !state.place ? <Main label="Choose when to practice" onPress={() => show('place')} /> : kept ? <Main label="Take it with me" testID="ly2-share" onPress={() => show('share')} />
            : <View style={w.two}><Quiet label="Take it with me" testID="ly2-share" onPress={() => show('share')} /><Main label="Keep this page" onPress={() => { setKept(true); act({ type: 'go', step: 'saved' }); }} style={w.grow} /></View>}
        </View>
      )}
    </View>
  );

  function tray(): ReactNode {
    const close = <Quiet label="Close" onPress={() => show(null)} testID="ly2-close" />;
    if (open === 'share') return <>
      <T k="head">{sent ? `Ready for ${sent}` : 'Who would you like to show it to?'}</T>
      {sent ? <T k="body">Your page opens in your own mail or messages. Nothing leaves this phone until you press send there.</T>
        : ['my physical therapist', 'my trainer', 'the printer'].map((x) => <Choice key={x} label={x[0].toUpperCase() + x.slice(1)} on={false} onPress={() => setSent(x)} />)}
      {sent ? <View style={w.two}><Quiet label="Someone else" onPress={() => setSent(null)} testID="ly2-back" /><Main label="Done" onPress={() => show(null)} style={w.grow} /></View> : close}
    </>;
    if (open === 'place') return <><T k="head">When will you practice?</T>{PLACES.map((x) => <Choice key={x.id} label={x.name} more={x.when} on={state.place === x.id} onPress={() => { act({ type: 'place', place: x.id }); show(null); toEnd(80); }} id={x.id} />)}{close}</>;
    if (open === 'weeks') return <><T k="head">When will you look again?</T>{LATER.map((x) => <Choice key={x.weeks} label={x.date} more={x.name} on={state.weeks === x.weeks} onPress={() => { act({ type: 'weeks', weeks: x.weeks }); show(null); }} id={String(x.weeks)} />)}{close}</>;
    if (open?.startsWith('move:')) {
      const id = open.slice(5) as MoveId, m = moveOf(id), spare = MOVES.filter((x) => !chosen.includes(x.id));
      return <View style={w.look}>
        <Person look={skin.look} calm={calm} label={m.how} pose={m.pose} turn={m.turn} crop={m.crop} marks={m.marks} reps={2} ask={state.asks} style={w.person} />
        <View style={w.words}>
          <T k="head">{m.name}</T><T k="body">{m.how}</T><T k="small" color={skin.soft}>{doseOf(state, id)}. It wakes {m.wakes}.</T>
          <View style={w.wrap}><Quiet label="Show me again" onPress={() => act({ type: 'ask' })} testID="ly2-again" />{spare[0] ? <Quiet label={`Use ${LOW[spare[0].id]}`} onPress={() => { act({ type: 'swap', from: id, to: spare[0].id }); show(null); }} testID="ly2-swap" /> : null}{chosen.length > 1 ? <Quiet label="Leave it out" onPress={() => { act({ type: 'drop', move: id }); show(null); }} testID="ly2-drop" /> : null}{close}</View>
        </View>
      </View>;
    }
    const part = partOf(open as PartId), a = answers[part.id], stance = stanceOf(answers);
    return <View style={w.look}>
      <Person look={skin.look} calm={calm} label={part.ask} crop={part.crop === 'full' ? 'hips' : part.crop} turn={part.view === 'side' ? 90 : 0} guides={part.guide === 'plumb' ? ['plumb'] : [part.guide]} stance={part.view === 'side' ? { head: a ? stance.head : 0.55 } : { ...stance, head: 0 }} style={w.person} />
      <View style={w.words}>
        <T k="body" color={skin.soft}>{part.how}</T>
        <T k="head" size={22}>{part.ask}</T>
        {part.answers.map((x) => <Choice key={x.id} label={x.label} on={a === x.id} onPress={() => answer(part.id, x.id)} id={x.id} tight />)}
        <View style={w.wrap}><Quiet label="Hard to tell" onPress={() => answer(part.id, 'unsure')} testID="ly2-unsure" />{close}</View>
      </View>
    </View>;
  }
}
/** Rises over the foot of the page; the page stays in view above it. */
function Tray({ children, tall }: { children: ReactNode; tall: number }) {
  const { skin, bottom, scale } = useRoom();
  return <Arrive id="tray" from={28} style={[w.tray, { backgroundColor: skin.page2, maxHeight: tall * (scale > 1.35 ? 0.66 : 0.56) }]}><ScrollView contentContainerStyle={{ padding: 22, paddingBottom: bottom + 16, gap: 8 }}>{children}</ScrollView></Arrive>;
}
function Choice({ label, more, on, onPress, id, tight }: { label: string; more?: string; on: boolean; onPress: () => void; id?: string; tight?: boolean }) {
  const { skin } = useRoom();
  return <Press role="radio" on={on} onPress={onPress} label={more ? `${label}, ${more}` : label} testID={id ? `ly2-place-${id}` : undefined} style={[w.choice, { backgroundColor: on ? skin.deep : skin.lift, minHeight: tight ? 50 : 62 }]}><T k="label" color={on ? skin.onDeep : skin.ink}>{label}</T>{more ? <T k="small" color={on ? skin.onDeep : skin.soft}>{more}</T> : null}</Press>;
}
const w = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1 }, phrase: { textDecorationLine: 'underline', textDecorationColor: '#b4ab97' }, base: { paddingHorizontal: 22, paddingTop: 8, gap: 10 }, two: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  tray: { borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' }, look: { flexDirection: 'row', gap: 14 }, person: { width: 116, alignSelf: 'stretch', minHeight: 250, marginLeft: -8 }, words: { flex: 1, gap: 7 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 },
  choice: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 16 },
});
