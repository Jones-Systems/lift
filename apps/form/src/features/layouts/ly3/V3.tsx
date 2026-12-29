// 3. Finish the sentence: a page you read like a letter to yourself. Marked words open their choices right under the line
// they are in. New here: the page is also a note to take with you, for a doctor, a physical therapist or a class.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePath, useSmall } from './flow';
import { CARE, cap, changeLine, checkOf, compare, describe, describeMove, figureSide, findings, focusIn, FOCUS_NAME, HURTS, minutes, MOVES, note, optionOf, picksIn, PLACES, postureOf, spare, TODAY, TODAY_SHORT, UNSURE, weekOf, WEEKS, type CheckId, type FocusId, type PlaceId } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { Arrive, canCopy, Care, Choice, Link, Main, Page, s, Soft, T, Tint, TONES, Undo, useRoom } from './ui';
import { cameraFor } from './V1';

type Open = CheckId | 'focus' | 'place' | 'weeks' | MoveId | null;
type Step = 'page' | 'doing' | 'note';
const SAY: Record<CheckId, Record<string, string>> = {
  shoulders: { left: 'my left shoulder is a little higher', even: 'my shoulders are about level', right: 'my right shoulder is a little higher' }, weight: { left: 'on my left foot', even: 'even on both feet', right: 'on my right foot' },
  knees: { left: 'my left knee drifts in', even: 'both knees stay put', right: 'my right knee drifts in' }, head: { over: 'over my shoulders', little: 'a little forward', more: 'further forward' },
};

export function V3() {
  const { s: state, act, from, still, top, bottom, short } = useRoom(), path = usePath<Step>(from === 'doing' ? 'doing' : 'page', from === 'doing' ? ['page'] : []), { step, go } = path;
  const [open, setOpen] = useState<Open>(null), [care, setCare] = useState(false), [copied, setCopied] = useState(false), [ran, setRan] = useState(from === 'saved' || from === 'again');
  const small = useSmall(state, act, () => { setRan(true); path.back(); }), focus = focusIn(state), picks = picksIn(state), all = ['shoulders', 'weight', 'knees', 'head'].every((id) => state.answers[id as CheckId]), week = weekOf(state.weeks);
  const first = (['shoulders', 'weight', 'knees', 'head'] as CheckId[]).find((id) => !state.answers[id]), at = open ?? (all ? null : first ?? null);
  const word = (id: Open & string, text: string | null) => <T as="read" testID={`v3-word-${id}`} color={TONES.paper.main} onPress={() => setOpen(at === id ? null : id)} style={[v.word, at === id && v.wordOpen]}>{text ?? 'tap to say'}</T>;
  const check = (id: CheckId) => word(id, state.answers[id] === UNSURE ? 'I can’t tell' : optionOf(id, state.answers) ? SAY[id][state.answers[id]!] : null);
  const choices = (id: CheckId) => at === id ? <Arrive on={id} style={v.open}><T soft>{checkOf(id).how}</T><View style={s.wrap}>{checkOf(id).options.map((o) => <Choice key={o.id} testID={`v3-${id}-${o.id}`} label={cap(o.label)} chosen={state.answers[id] === o.id} onPress={() => { act({ type: 'answer', id, value: o.id }); setOpen(null); }} />)}<Choice testID={`v3-${id}-unsure`} label="I can’t tell" chosen={state.answers[id] === UNSURE} onPress={() => { act({ type: 'answer', id, value: UNSURE }); setOpen(null); }} /></View></Arrive> : <Undo at={id} />;

  if (step === 'doing') { const m = small.move ?? picks[0]; return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID="v3-doing"><Page style={[v.page, { paddingTop: top, paddingBottom: bottom }]}>
      <Link testID="v3-back" icon="chevron-left" label="My page" onPress={path.back} style={v.back} />
      <Arrive on={m} from="right" style={v.gap}><T as="title" heading>{MOVES[m].name}</T><T as="read">{MOVES[m].cue} {MOVES[m].feel}</T></Arrive>
      <View style={[v.picture, short && v.pictureShort]}><Person scene={{ move: m, side: figureSide(focus) }} camera={cameraFor(m)} look="paper" play={small.play} label={describeMove(m)} still={still} style={s.fill} /></View>
      <Undo at="sore" /><Main testID="v3-done" label={`Done: ${MOVES[m].short}`} onPress={small.done} />
      <View style={s.between}><Link testID="v3-skip" label="Skip" onPress={small.skip} /><Link testID="v3-show" label="Show again" onPress={small.show} /><Link testID="v3-hurts" label="This hurts" onPress={small.sore} /></View>
    </Page></View>); }

  if (step === 'note') return (
    <Tint tone="mist"><View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID="v3-note"><Page style={[v.page, { paddingTop: top, paddingBottom: bottom }]}>
      <Link testID="v3-back" icon="chevron-left" label="My page" onPress={path.back} style={v.back} />
      <T as="title" heading>A note to take with you</T><View style={v.gap}>{note(state).split('\n').map((line) => <T key={line} as="read">{line}</T>)}</View>
      <View style={s.fill} /><T as="note" soft live>{copied ? 'Copied. Paste it into a message or an email.' : 'Hand over your phone, or copy the text. Form sends it to nobody.'}</T>
      <Main testID="v3-copy" icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy the note'} onPress={() => { if (canCopy) void navigator.clipboard?.writeText(note(state)).catch(() => undefined); setCopied(true); }} />
    </Page></View></Tint>);

  return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID={`v3-page`}><Page style={[v.page, { paddingTop: top + 6, paddingBottom: bottom }]}>
      <View style={v.top}><View style={v.topWords}><T as="label" soft>{TODAY}</T><T as="title" heading>{state.before && all ? 'Three weeks on' : 'How I stand'}</T></View>
        <View style={[v.me, short && v.meShort]}><Person scene={{ posture: postureOf(state.answers, at && at in SAY ? at as CheckId : undefined) }} camera={at === 'head' || (!at && optionOf('head', state.answers) && findings(state.answers).length === 1) ? { yaw: -Math.PI / 2, y: 0.92, tall: 2.05 } : { yaw: -0.5, y: 0.92, tall: 2.05 }} look="paper" label={describe(state.answers)} still={still} style={s.fill} /></View></View>
      {state.before && all ? <Arrive on="again" style={v.para}><T as="read">{changeLine(state)}</T>{compare(state).map((x) => <T key={x.id} soft={x.same}>{x.same ? `${x.now}, as on ${TODAY_SHORT}.` : `${x.now}. On ${TODAY_SHORT}: ${x.then.toLowerCase()}.`}</T>)}</Arrive> : <>
        <View style={v.para}><T as="read">When I stand, {check('shoulders')} and more of my weight is {check('weight')}.</T>{choices(at === 'weight' || state.undo?.at === 'weight' ? 'weight' : 'shoulders')}</View>
        <View style={v.para}><T as="read">When I bend a little, {check('knees')}.</T>{choices('knees')}</View>
        <View style={v.para}><T as="read">With my back to a wall, my head sits {check('head')}.</T>{choices('head')}</View></>}
      {all ? <Arrive on="rest" style={v.rest}>
        <View style={v.para}><T as="read">What may help is {word('focus', `${focus.title[0].toLowerCase()}${focus.title.slice(1)}`.replace(/your/g, 'my'))}.</T>{at === 'focus' ? <Arrive on="focus" style={v.open}><T>{focus.why}</T><View style={s.wrap}>{(['hip', 'back', 'feet'] as FocusId[]).map((f) => <Choice key={f} testID={`v3-focus-${f}`} label={FOCUS_NAME[f]} chosen={focus.id === f} onPress={() => { act({ type: 'focus', id: f }); setOpen(null); }} />)}</View></Arrive> : <Undo at="focus" />}</View>
        <View style={v.para}><T as="read">So {word('place', state.place && state.place !== 'snack' ? PLACES[state.place].name.toLowerCase().replace('thursday’s', 'in Thursday’s') : 'today')} I’ll do {picks.map((m, i) => [i === 0 ? '' : i === picks.length - 1 ? ' and ' : ', ', <T key={m} as="read">{word(m, MOVES[m].name.toLowerCase())}</T>])}.</T>
          {at === 'place' ? <Arrive on="place" style={v.open}><View style={s.wrap}>{(['snack', 'warmup', 'kettle'] as PlaceId[]).map((p) => <Choice key={p} testID={`v3-place-${p}`} label={p === 'snack' ? 'Today' : PLACES[p].name} chosen={(state.place ?? 'snack') === p} onPress={() => { act({ type: 'place', place: p }); setOpen(null); }} />)}</View></Arrive>
            : at && picks.includes(at as MoveId) ? <Arrive on={at} style={v.open}><T>{MOVES[at as MoveId].cue}</T><T soft>{MOVES[at as MoveId].dose}</T><View style={s.wrap}><Choice testID="v3-swap" label={`Use ${MOVES[spare(picks, focus)].name.toLowerCase()} instead`} onPress={() => { act({ type: 'swap', move: at as MoveId }); setOpen(null); }} />{picks.length > 1 ? <Choice testID="v3-drop" label="Leave it out" onPress={() => { act({ type: 'drop', move: at as MoveId }); setOpen(null); }} /> : null}</View></Arrive> : <Undo at={[...picks, 'picks', 'place']} />}</View>
        <View style={v.para}><T as="read">I’ll look again on {word('weeks', week.day)}.</T>{at === 'weeks' ? <Arrive on="weeks" style={v.open}><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v3-weeks-${x.weeks}`} label={x.short} chosen={state.weeks === x.weeks} onPress={() => { act({ type: 'weeks', weeks: x.weeks }); setOpen(null); }} />)}</View></Arrive> : <Undo at="weeks" />}</View>
        {state.sore.length ? <T>{HURTS}</T> : null}{care ? <Care style={v.open} /> : null}
        <View style={s.fill} />
        <Main testID="v3-start" label={ran ? 'Check again now' : `Do them now, ${minutes(picks)} minutes`} onPress={() => { if (ran) { act({ type: 'again' }); setRan(false); setOpen(null); } else go('doing'); }} />
        <Soft testID="v3-note-open" icon="copy" label="A note to take with you" onPress={() => { setCopied(false); go('note'); }} />
      </Arrive> : <View style={s.fill} />}
      <Link testID="v3-care" label={care ? 'Close' : CARE.title} onPress={() => setCare(!care)} style={v.middle} />{care && !all ? <Care style={v.open} /> : null}
    </Page></View>);
}
const v = StyleSheet.create({
  page: { paddingHorizontal: 26, gap: 12 }, back: { marginLeft: -6 }, gap: { gap: 10 }, top: { flexDirection: 'row', justifyContent: 'space-between' }, topWords: { flex: 1, gap: 6, justifyContent: 'flex-end', paddingBottom: 14 }, me: { width: 128, height: 176, marginRight: -16, marginBottom: -4 }, meShort: { width: 92, height: 142 },
  para: { gap: 6 }, word: { textDecorationLine: 'underline', textDecorationColor: '#0b695766' }, wordOpen: { backgroundColor: TONES.mist.bg, textDecorationLine: 'none' }, open: { gap: 10, paddingTop: 4, paddingBottom: 8 }, rest: { gap: 12, flexGrow: 1 }, picture: { height: 380 }, pictureShort: { height: 250 }, middle: { alignSelf: 'center' },
});
