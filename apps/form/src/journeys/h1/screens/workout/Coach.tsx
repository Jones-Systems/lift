// Pausing offers help. Three ways to start, a text box that is always there, and two ways out: carry on, or finish and keep what is done.
// The replies are written into the app and say so. Nothing here is a person or a live service.
import React, { useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { clock, MOVES, setCount } from '../../data';
import { Arrive } from '../../motion';
import { elapsed, key, nextOpen, tally, useForm } from '../../store';
import { useLight } from '../../theme';
import { border, size, space, type as lettering } from '../../tokens';
import { Button, Press, quiet, Round, Screen, T, useSay } from '../../ui';
import { said } from './parts';
import { bubble } from './tokens';

type About = 'unwell' | 'change' | 'heavy' | 'rest' | 'how' | 'other' | 'open';
type Turn = { me?: string; about?: About; text?: string; settled?: boolean };
/** Anything that sounds like pain or feeling unwell always gets the answer that says stop. */
const ILL = /pain|aches?\b|aching|hurt|dizz|light.?head|wooz|unwell|sick|vomit|faint|numb|chest|heart|breath|nause|\bill\b|weak|bleed|injur|(not|n.t) (feel(ing)? )?(well|good|right|ok)|\bsore|pulled|strain|sprain|tweak|twinge|cramp|spasm|\btight|stiff|sharp|stab|killing|exhaust|tired|fatigue|swell|swollen|popped|tingl|throb/i;
const BODY = /\b(knees?|back|shoulders?|necks?|hips?|ankles?|wrists?|elbows?|hamstrings?|cal(f|ves)|quads?|groin|foot|feet|arms?|legs?|glutes?|ribs?|spine|head|stomach)\b/i, NAMES = new RegExp(Object.values(MOVES).map(m => m.name).join('|'), 'gi');
/** Anything about a part of the body that is not a question about doing it right is treated as a reason to stop, not as a lifting question. */
export const topic = (words: string): About => { const t = words.replace(NAMES, ''); return ILL.test(t) ? 'unwell' : /too heavy|heavy for|lighter/i.test(t) ? 'heavy' : /not working|swap|instead|change|hate|boring|too hard/i.test(t) ? 'change' : BODY.test(t) && !/^\s*(how|am i|should|is my|are my|what|where|do i|does)\b/i.test(t) ? 'unwell' : /heavy|weight|much/i.test(t) ? 'heavy' : /rest|long|time/i.test(t) ? 'rest' : /how|form|right|should|where/i.test(t) || BODY.test(t) ? 'how' : 'other'; };

export function Coach() {
  const { s, act, workout } = useForm(), l = useLight(), say = useSay(), live = s.live, [thread, setThread] = useState<Turn[]>([]), [text, setText] = useState(''), list = useRef<ScrollView>(null), box = useRef<TextInput>(null);
  const w = live && workout(live.workout), at = live?.at, it = w && at ? w.items[at.item] : null, m = MOVES[it?.move ?? s.move], sum = live ? tally(live) : null;
  const add = (...t: Turn[]) => setThread(o => [...o, ...t]);
  const ask = (words: string, about = topic(words)) => { if (!words.trim()) return; add({ me: words.trim() }, { about, text: replies[about] }); setText(''); if (about === 'open') box.current?.focus(); };
  const settle = (words: string) => setThread(o => [...o.map(x => ({ ...x, settled: true })), { text: words, settled: true }]);
  // Back to where the pause was pressed. A rest keeps the time it had left.
  const carryOn = () => { if (!live) { act({ do: 'back' }); return; } act({ do: 'resume' }); act({ do: 'go', screen: s.from[s.from.length - 1] === 'rest' ? 'rest' : 'set', replace: true }); };
  const now = live && w ? said(live, w) : null, ahead = live && w && at ? nextOpen({ ...w, items: w.items }, { ...live.log, ...Object.fromEntries(it!.sets.map((_, set) => [key({ item: at.item, set }), it!.sets[0]])) }, at) : null;
  const lighter = now?.lb ? Math.max(5, Math.round(now.lb * 0.9 / 5) * 5 === now.lb ? now.lb - 5 : Math.round(now.lb * 0.9 / 5) * 5) : null;
  const chip = (label: string, onPress: () => void, main = false) => <Press key={label} label={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.page, paddingVertical: space.small, borderRadius: l.round.button, ...(main ? { backgroundColor: l.action } : quiet(l)) }}><T kind="label" color={main ? l.onAction : l.onActionSoft} center>{label}</T></Press>;
  const replies: Record<About, string> = {
    unwell: `${say('Thank you for saying so. ', '')}Stop here and rest. If it feels serious, or it does not pass, get medical help. ${live ? 'What you have done is kept.' : ''}`,
    change: live ? say(`No problem at all. What would make ${m.name.toLowerCase()} better today?`, `Change ${m.name.toLowerCase()}. A swap stays for every ${w!.name.toLowerCase()}.`) : 'You can swap any exercise in your plan.',
    heavy: say('Pick a weight you can move well for every rep, with a couple left at the end. If the last ones fall apart, go a little lighter.', 'Use a weight you control for every planned rep with about 2 left. If form slips, go lighter.'),
    rest: it ? `This one is planned with ${clock(it.rest)} of rest. You can add or take off 15 seconds, and it never hurries you.` : 'Each exercise has its own rest. You can change it while you rest.',
    how: `For ${m.name.toLowerCase()}, start with this: ${say(m.kindCues, m.cues)[s.cues[m.id] ?? 0].toLowerCase()}. The figure can be turned to see it from any side.`,
    other: say('I only have a few sample answers here. I can help you change this exercise, or take you to how it is done.', 'Only sample answers are built in. These are available:'),
    open: say('Of course. What’s on your mind? Type it below.', 'Type your question below.'),
  };
  /** One touch makes the set in front lighter. */
  const ease = live && at && lighter && now && !live.log[key(at)] ? [chip(`Make it ${lighter} lb`, () => { act({ do: 'draft', set: { ...now, lb: lighter } }); settle(`This set is ${lighter} lb now.`); })] : [];
  const offers = (about: About) => about === 'unwell' ? live ? [chip('Finish here and keep my sets', () => act({ do: 'finish' }), true), chip('Stay paused', () => settle('Paused. Take as long as you need.'))] : []
    : about === 'change' && live && at && it ? [
      <T key="swap" kind="note" soft style={{ width: '100%' }}>{say(`Swap it for, here and in every ${w!.name.toLowerCase()} to come`, 'Swap for')}</T>, ...m.swaps.map(id => chip(MOVES[id].name, () => { act({ do: 'swap', workout: live.workout, item: at.item, move: id }); settle(`${MOVES[id].name} is in from now on, with ${it.sets.length} ${it.sets.length === 1 ? 'set' : 'sets'}. Carry on when you are ready.`); })),
      <T key="or" kind="note" soft style={{ width: '100%' }}>{lighter ? 'Or keep it, or move on' : 'Or move on'}</T>, ...ease,
      ...(ahead && w ? [chip(`Skip to ${MOVES[w.items[ahead.item].move].name.toLowerCase()}`, () => { act({ do: 'resume' }); act({ do: 'spot', at: ahead }); })] : [])]
    : about === 'heavy' ? ease : about === 'change' ? [chip('Open the plan', () => act({ do: 'go', screen: 'plan' }))]
    : about === 'how' || about === 'other' ? [chip(`See ${m.name.toLowerCase()}`, () => act({ do: 'go', screen: 'movement', move: m.id })), ...(live ? [chip('Change this exercise', () => ask('Change this exercise', 'change'))] : [])] : [];
  // After "I don’t feel well", stopping is the easy choice, not carrying on.
  const rest = thread[thread.length - 1]?.about === 'unwell';
  const openers: [string, About][] = live ? [['I don’t feel well', 'unwell'], ['This isn’t working for me', 'change'], ['Ask the coach', 'open']] : [['I don’t feel well', 'unwell'], ['How heavy should I go?', 'heavy'], ['How long should I rest?', 'rest']];
  const small: [string, About][] = live ? [['How heavy?', 'heavy'], ['How long to rest?', 'rest'], ['Am I doing this right?', 'how']] : [['Am I doing this right?', 'how']];
  return <Screen title={live ? 'Paused' : 'Coach'} back={live ? undefined : () => act({ do: 'back' })} tabs={!live} scroll={false} foot={<View style={{ gap: space.small }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small, borderRadius: l.round.plate, backgroundColor: l.plate, borderWidth: border.thin, borderColor: l.edge, paddingLeft: space.page, paddingRight: space.tight, paddingVertical: space.tight }}>
      <TextInput ref={box} testID="coach-text" accessibilityLabel="Write to the coach" placeholder={say('What’s going on?', 'Type a question')} placeholderTextColor={l.soft} value={text} onChangeText={setText} onSubmitEditing={() => ask(text)} returnKeyType="send" style={[{ flex: 1, minWidth: 0, minHeight: size.touch, color: l.ink, fontFamily: l.font.text, fontSize: lettering.body.fontSize * (s.large ? 1.22 : 1) }, Platform.OS === 'web' && { outlineStyle: 'none' } as never]} />
      <Round icon="up" label="Send" tone={text.trim() ? 'main' : 'soft'} onPress={() => ask(text)} />
    </View>
    {live && <View style={{ flexDirection: 'row', gap: space.small }}><Button testID="finish-here" tone={rest ? 'main' : 'soft'} label="Finish here" onPress={() => act({ do: 'finish' })} style={{ flex: 1, paddingHorizontal: space.small }} /><Button testID="carry-on" tone={rest ? 'soft' : 'main'} icon="play" label="Carry on" onPress={carryOn} style={{ flex: 1.2, paddingHorizontal: space.small }} /></View>}
  </View>}>
    <ScrollView ref={list} onContentSizeChange={() => { if (thread.length) list.current?.scrollToEnd({ animated: true }); }} style={{ flex: 1 }} contentContainerStyle={{ gap: space.medium, paddingBottom: space.medium }} showsVerticalScrollIndicator={false}>
      <View style={{ gap: space.tight }}><T kind="hero">{live ? say('Take all the time you need.', clock(elapsed(live))) : say('What can I help with?', 'Ask the coach')}</T>
        {live && w && sum && <T soft>{say(`${!sum.sets ? 'Nothing is logged yet.' : sum.sets === 1 ? 'Your first set is kept.' : `Your ${sum.sets} sets are kept.`} Next: ${m.name.toLowerCase()}, set ${at!.set + 1}.`, `${sum.sets} of ${setCount(w)} sets kept. Next: ${m.name}, set ${at!.set + 1}.`)}</T>}</View>
      {!thread.length && <View style={{ gap: space.small }}>{openers.map(([label, about], n) => <Arrive key={label} order={n}><Press testID={`open-${about}`} label={label} onPress={() => ask(label, about)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.medium, minHeight: size.row, paddingHorizontal: space.roomy, paddingVertical: space.medium, borderRadius: l.round.plate, backgroundColor: l.plate }}><T kind="button" style={{ flex: 1 }}>{label}</T><Icon name="next" color={l.soft} size={20} /></Press></Arrive>)}</View>}
      {thread.map((x, n) => x.me ? <View key={n} style={{ alignSelf: 'flex-end', maxWidth: bubble, borderRadius: l.round.inner, paddingHorizontal: space.page, paddingVertical: space.cosy, backgroundColor: l.action }}><T color={l.onAction}>{x.me}</T></View>
        : <Arrive key={n} style={{ alignSelf: 'stretch' }}><View style={{ borderRadius: l.round.plate, padding: space.page, gap: space.medium, backgroundColor: l.plate }}><T kind="small" soft>Sample reply, not a live coach</T><T>{x.text}</T>{x.about && !x.settled && n === thread.length - 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>{offers(x.about)}</View>}</View></Arrive>)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>{small.map(([label, about]) => chip(label, () => ask(label, about)))}</View>
      {live && <Press testID="leave" onPress={() => act({ do: 'go', screen: 'today' })} style={{ justifyContent: 'center' }}><T kind="label" color={l.action}>Leave it paused and go to Today</T></Press>}
    </ScrollView>
  </Screen>;
}
