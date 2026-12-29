// 1. One question under the person. The person stands in the middle and the ground they stand on is the answer: three places,
// always the same three, always in the same spot. The visit, the exercises, the plan and the date all use that one ground.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  answered, count, doseOf, extraSide, laterOf, LATER, minutesOf, MOVES, moveOf, movesOf, PARTS, placeOf, PLACES, SCENES, stanceOf, TODAY, WHY, WHY_SHORT, wordsOf, EVEN_NOTE, isOff, list, type MoveId, type PartId,
} from '../model';
import { Person } from '../person/Person';
import type { Crop, PersonProps } from '../person/types';
import { Arrive, H, Main, Press, Quiet, SeeLink, T, Undo, useRoom } from '../ui';

type Place3 = Readonly<{ id: string; label: string; on: boolean; onPress: () => void }>;
/** The ground: one long strip with room for three words. */
function Ground({ places, label }: { places: readonly Place3[]; label: string }) {
  const { skin, scale } = useRoom(), down = scale > 1.35;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[g.ground, { backgroundColor: skin.page2, borderRadius: 34, flexDirection: down ? 'column' : 'row' }]}>
      {places.map((x) => (
        <Press key={x.id} role="radio" on={x.on} label={x.label} onPress={x.onPress} testID={`ly2-place-${x.id}`} style={[g.place, places.length > 3 && g.many, down && g.placeDown, { borderRadius: 30, backgroundColor: x.on ? skin.deep : 'transparent' }]}>
          <T k="label" size={17} most={2} center color={x.on ? skin.onDeep : skin.ink}>{x.label}</T>
        </Press>
      ))}
    </View>
  );
}

/** Words above, the person in the middle, the ground and one button below. Nothing in it moves from screen to screen. With `tuck`,
 * larger text sends the ground up to scroll with the words, so more of them can be read at once. */
export function Standing({ id, over, title, note, person, ground, foot, big, tuck }: { id: string; over?: string; title: string; note?: ReactNode; person: Omit<PersonProps, 'look' | 'calm' | 'style'>; ground?: ReactNode; foot: ReactNode; big?: boolean; tuck?: boolean }) {
  const { skin, calm, top, bottom, small, scale } = useRoom(), large = scale > 1.35;
  const words = (
    <Arrive id={id} style={[g.words, { paddingTop: large ? 0 : top + (small ? 16 : 30) }]}>
      {over ? <T k="small" color={skin.soft}>{over}</T> : null}
      <H k={big && !small ? 'huge' : 'title'} size={small && !big ? 28 : undefined}>{title}</H>
      {typeof note === 'string' ? <T k="body" color={skin.soft}>{note}</T> : note}
    </Arrive>
  );
  return (
    <View style={g.fill}>
      {large ? <ScrollView style={[g.fill, { marginTop: top + 8 }]} contentContainerStyle={{ paddingTop: 16, paddingBottom: 12 }}>{words}<Person {...person} look={skin.look} calm={calm} style={g.short} />{tuck && ground ? <View style={g.tucked}>{ground}</View> : null}</ScrollView>
        : <>{words}<Person {...person} look={skin.look} calm={calm} style={g.fill} /></>}
      <View style={[g.base, { paddingBottom: bottom + (small ? 10 : 20) }]}>{tuck && large ? null : ground}{foot}</View>
    </View>
  );
}

const GUIDES: Record<PartId, readonly ('shoulders' | 'hips' | 'feet' | 'plumb')[]> = { shoulders: ['shoulders'], hips: ['hips'], feet: ['feet'], balance: ['hips'], head: ['plumb'] };

/** How near the camera comes to each exercise in the close-up dress. */
const NEAR: Record<MoveId, Crop> = { head: 'head', blades: 'tall', hip: 'hips', heels: 'feet' };

export function V1({ big = false, close = false }: { big?: boolean; close?: boolean }) {
  const { state, act, skin, small } = useRoom(), { step, at, answers } = state, [back, setBack] = useState(false);
  const chosen = movesOf(state), safe = Math.min(at, Math.max(0, chosen.length - 1)), look = useLast(state.asks);
  const stance = stanceOf(answers);

  if (step === 'check') {
    const part = PARTS[at], a = answers[part.id], last = at === PARTS.length - 1, words = wordsOf(part.id, a);
    const next = () => { if (back) { setBack(false); act({ type: 'go', step: 'noticed', at: Math.max(0, PARTS.filter((x) => isOff(answers[x.id])).findIndex((x) => x.id === part.id)), keep: true }); } else act(last ? { type: 'go', step: 'noticed' } : { type: 'go', step: 'check', at: at + 1 }); };
    return (
      <Standing id={part.id} big={big} over={`${at + 1} of ${PARTS.length}. ${part.how}`} title={part.ask}
        person={{ label: a ? words.said : `A person standing, seen from the ${part.view}`, stance: part.view === 'side' ? { head: a ? stance.head : 0.55 } : { shoulder: stance.shoulder, hips: stance.hips, weight: stance.weight }, turn: part.view === 'side' ? 90 : 0, guides: GUIDES[part.id], crop: close && !a ? part.crop : 'full', pose: part.id === 'balance' && (a === 'left' || a === 'right') ? 'hip' : 'stand', flip: part.id === 'balance' && a === 'right' }}
        ground={<Ground label={part.ask} places={part.answers.map((x) => ({ id: x.id, label: x.label, on: a === x.id, onPress: () => act({ type: 'answer', part: part.id, answer: x.id, change: back }) }))} />}
        foot={(
          <View style={g.foot}>
            <Quiet label="Back" onPress={() => { setBack(false); act(back ? { type: 'go', step: 'noticed' } : at ? { type: 'go', step: 'check', at: at - 1 } : { type: 'go', step: 'start' }); }} testID="ly2-back" />
            {a ? <Main label={back ? 'Keep this' : last ? 'Read what you noticed' : 'Next'} onPress={next} style={g.grow} />
              : <Quiet label="It is hard to tell" onPress={() => { act({ type: 'answer', part: part.id, answer: 'unsure' }); next(); }} testID="ly2-unsure" style={g.end} />}
          </View>
        )} />
    );
  }
  if (step === 'noticed') {
    const off = PARTS.filter((x) => isOff(answers[x.id])), rest = PARTS.filter((x) => !isOff(answers[x.id]) && answers[x.id]);
    const change = (id: PartId) => { setBack(true); act({ type: 'go', step: 'check', at: PARTS.findIndex((x) => x.id === id) }); };
    // Close up, what was noticed is read one part at a time, with the camera on that part.
    if (close && off.length > 1) {
      const part = off[Math.min(at, off.length - 1)], from = part.view === 'side';
      return (
        <Standing id={`n-${part.id}`} big over="What you noticed" title={wordsOf(part.id, answers[part.id]).said} note={<View><T k="body" color={skin.soft}>{EVEN_NOTE} {WHY_SHORT}</T><Undo where="*" /></View>}
          person={{ label: wordsOf(part.id, answers[part.id]).said, stance: from ? { head: stance.head } : { shoulder: stance.shoulder, hips: stance.hips, weight: stance.weight }, turn: from ? 90 : part.id === 'balance' ? 24 : 0, guides: GUIDES[part.id], crop: part.id === 'balance' ? 'hips' : part.crop, pose: part.id === 'balance' ? 'hip' : 'stand', flip: part.id === 'balance' && answers.balance === 'right' }}
          ground={<Ground label="What you noticed" places={off.map((x, i) => ({ id: x.id, label: x.name, on: x.id === part.id, onPress: () => act({ type: 'go', step: 'noticed', at: i }) }))} />}
          foot={<><Main label={`See ${count(chosen.length, 'small exercise').toLowerCase()}`} onPress={() => act({ type: 'go', step: 'practice' })} /><View style={g.foot}><Quiet label="Change this" onPress={() => change(part.id)} testID={`ly2-change-${part.id}`} /><SeeLink /></View></>} />
      );
    }
    return <Reading title={off.length ? 'What you noticed' : 'All about even'} foot={<Main label={`See ${count(chosen.length, 'small exercise').toLowerCase()}`} onPress={() => act({ type: 'go', step: 'practice' })} />}>
      <View>
        {off.map((x) => <Press key={x.id} onPress={() => change(x.id)} label={`${wordsOf(x.id, answers[x.id]).said} Change`} style={g.line} testID={`ly2-change-${x.id}`}><T k="lead" size={big ? 25 : 23}>{wordsOf(x.id, answers[x.id]).said}</T></Press>)}
        {rest.map((x) => <Press key={x.id} onPress={() => change(x.id)} label={`${wordsOf(x.id, answers[x.id]).said} Change`} style={g.line} testID={`ly2-change-${x.id}`}><T k="body" color={skin.soft}>{wordsOf(x.id, answers[x.id]).said}</T></Press>)}
        <T k="small" color={skin.soft} style={{ marginTop: 6 }}>Tap a sentence to change it.</T><Undo where="*" />
      </View>
      <View style={g.why}><T k="body">{EVEN_NOTE} {WHY}</T><SeeLink /></View>
    </Reading>;
  }
  if (step === 'practice' && chosen.length) {
    const m = moveOf(chosen[safe]), spare = MOVES.find((x) => !chosen.includes(x.id));
    return (
      <Standing tuck id={`p-${m.id}`} big={big && !small} over={`${doseOf(state, m.id)}, about ${m.minutes === 1 ? 'a minute' : `${m.minutes} minutes`}`} title={m.name}
        note={<View><T k="body">{m.how}</T><Undo where="*" /></View>}
        person={{ label: `${m.name}. ${m.how}`, pose: m.pose, turn: m.turn, crop: close ? NEAR[m.id] : m.crop, marks: m.marks, reps: 2, ask: look, flip: m.sided && extraSide(state) === 'right' }}
        ground={<Ground label="Your exercises" places={chosen.map((id, i) => ({ id, label: moveOf(id).name, on: i === safe, onPress: () => act({ type: 'go', step: 'practice', at: i }) }))} />}
        foot={(
          <>
            <Main label="Put these in my plan" onPress={() => act({ type: 'go', step: 'plan' })} />
            <View style={g.foot}><Quiet label="Show me again" onPress={() => act({ type: 'ask' })} testID="ly2-again" />{spare ? <Quiet label="Try another" onPress={() => act({ type: 'swap', from: m.id, to: spare.id })} testID="ly2-swap" a11y={`Use ${spare.name} instead of ${m.name}`} /> : null}</View>
          </>
        )} />
    );
  }
  if (step === 'plan') {
    const where = state.place ? placeOf(state.place) : null, short: Record<string, string> = { warmup: 'Workouts', snack: 'Afternoons', kettle: 'The kettle' };
    return (
      <Standing id="plan" big={big} over={`${count(chosen.length, 'small exercise')}, about ${minutesOf(state)} minutes`} title="Where do they fit best?" note={where ? <Arrive id={where.id} from={4}><T k="body">{where.name}. {where.more}</T></Arrive> : 'Pick a place in your week. You can move them later.'}
        person={{ label: 'A person standing at ease', stance: {}, turn: -24, marks: chosen.flatMap((id) => moveOf(id).marks) }}
        ground={<Ground label="Where do they fit best?" places={PLACES.map((x) => ({ id: x.id, label: short[x.id], on: state.place === x.id, onPress: () => act({ type: 'place', place: x.id }) }))} />}
        foot={<View style={g.foot}><Quiet label="Back" onPress={() => act({ type: 'go', step: 'practice' })} testID="ly2-back" />{state.place ? <Main label="Next" onPress={() => act({ type: 'go', step: 'saved' })} style={g.grow} /> : null}</View>} />
    );
  }
  if (step === 'saved') {
    return (
      <Standing id="saved" big={big} over="In your plan" title="When shall we look again?" note={<Arrive id={state.weeks} from={4}><T k="body">{laterOf(state.weeks).date}. The same five questions, and you will see today’s answers beside the new ones.</T></Arrive>}
        person={{ label: 'A person standing at ease', stance: {}, turn: 0, guides: ['shoulders', 'hips'] }}
        ground={<Ground label="When shall we look again?" places={LATER.map((x) => ({ id: String(x.weeks), label: `${x.weeks} weeks`, on: state.weeks === x.weeks, onPress: () => act({ type: 'weeks', weeks: x.weeks }) }))} />}
        foot={<View style={g.foot}><Quiet label="Back" onPress={() => act({ type: 'go', step: 'plan' })} testID="ly2-back" /><Main label="Save the date" onPress={() => act({ type: 'go', step: 'later' })} style={g.grow} /></View>} />
    );
  }
  if (step === 'later') {
    return <Standing id="later" big over="Saved" title={`See you on ${laterOf(state.weeks).date.split(', ')[1].replace(' ', '\u00a0')}`} person={{ label: 'A person standing at ease', stance: {}, turn: -24, marks: chosen.flatMap((id) => moveOf(id).marks) }}
      note={<><T k="body">{list(chosen.map((id, i) => (i ? moveOf(id).name.toLowerCase() : moveOf(id).name)))}, {placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}. If one of them hurts, stop and leave it out.</T><SeeLink /></>}
      foot={<><Main label={`Try them now, ${minutesOf(state)} minutes`} onPress={() => act({ type: 'go', step: 'do' })} /><Quiet center label="Not now" onPress={() => act({ type: 'again' })} testID="ly2-close" /></>} />;
  }
  if (step === 'do' && chosen.length) {
    const m = moveOf(chosen[safe]), last = safe === chosen.length - 1;
    const go = (done: boolean) => { if (done) act({ type: 'done', move: m.id }); act(last ? { type: 'go', step: 'finished' } : { type: 'go', step: 'do', at: safe + 1 }); };
    return (
      <Standing id={`do-${m.id}`} big={big && !small} over={`${last ? 'Last' : ['First', 'Second', 'Third'][safe]}. ${doseOf(state, m.id)}`} title={m.name} note={<T k="lead">{m.cues.join('. ')}.</T>}
        person={{ label: `${m.name}. ${m.how}`, pose: m.pose, turn: m.turn, crop: close ? NEAR[m.id] : m.crop, marks: m.marks, reps: 3, ask: look, flip: m.sided && extraSide(state) === 'right' }}
        foot={<><Main label={last ? 'Done, that was the last one' : 'Done, next one'} onPress={() => go(true)} /><View style={g.foot}><Quiet label="Show me again" onPress={() => act({ type: 'ask' })} testID="ly2-again" /><Quiet label="Skip this one" onPress={() => go(false)} testID="ly2-skip" /></View></>} />
    );
  }
  if (step === 'finished') {
    return <Standing id="finished" big title="That is your practice for today" person={{ label: 'A person standing at ease', stance: {}, turn: -24 }}
      note={<T k="body">{state.done.length ? `You did ${list(state.done.map((id: MoveId) => moveOf(id).name.toLowerCase()))}.` : 'Nothing done today, and that is fine.'} They stay in your plan, {placeOf(state.place ?? 'warmup').said.replace('my ', 'your ')}.</T>}
      foot={<Main label="Close" onPress={() => act({ type: 'again' })} />} />;
  }
  return (
    <Standing id="start" big over={TODAY} title="How do you stand?" note="Five things to look at, about three minutes. You need a mirror, a wall and a counter to hold."
      person={{ label: 'A person standing at ease', turn: 0 }}
      foot={<><Main label={answered(state) ? 'Carry on' : 'Begin'} onPress={() => act({ type: 'go', step: 'check' })} testID="ly2-begin" /><SeeLink center /></>} />
  );
}
/** Counts only the asks made since this screen opened, so a new screen does not replay by itself. */
function useLast(n: number): number { const [first] = useState(n); useEffect(() => undefined, [n]); return n - first; }

function Reading({ title, children, foot }: { title: string; children: ReactNode; foot: ReactNode }) {
  const { top, bottom, small } = useRoom();
  return (
    <View style={g.fill}>
      <ScrollView style={[g.fill, { marginTop: top + 8 }]} contentContainerStyle={[g.reading, { paddingTop: small ? 18 : 40, gap: small ? 14 : 24 }]}><Arrive id={title} style={{ gap: small ? 14 : 24 }}><H k={small ? 'title' : 'huge'}>{title}</H>{children}</Arrive></ScrollView>
      <View style={[g.base, { paddingBottom: bottom + (small ? 10 : 20) }]}>{foot}</View>
    </View>
  );
}
export const SCENE_NAMES = SCENES;

const g = StyleSheet.create({
  fill: { flex: 1 }, words: { paddingHorizontal: 26, gap: 8, zIndex: 2 }, short: { height: 300 }, base: { paddingHorizontal: 20, gap: 10, paddingTop: 6 },
  ground: { padding: 5 }, place: { flex: 1, minHeight: 56, paddingHorizontal: 6, alignItems: 'center' }, many: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 9 }, placeDown: { flex: 0, flexBasis: 'auto', paddingVertical: 8 },
  tucked: { paddingHorizontal: 20, paddingTop: 10 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 18, minHeight: 61, paddingHorizontal: 6 }, grow: { flex: 1 }, end: { alignSelf: 'auto' },
  line: { minHeight: 46, paddingVertical: 5 }, why: { gap: 6 }, reading: { paddingHorizontal: 26, paddingBottom: 20 },
});
