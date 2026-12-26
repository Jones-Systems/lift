// Paused: nothing is running and nobody is waiting. Carrying on is one tap; so is saying that something is not right.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { MESSAGE_LIMIT, movement, PAUSE_OPENERS, type MoveId } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, elapsedSeconds, isLogged, loggedCount, setText, type ChatEntry, type Session } from '../lab/model';
import { inWords, Plate, plural, Posed } from './art';
import { Lay, Primary, Quiet, SetLine, Txt } from './kit';
import { pause as s, pauseArt } from './pause.tokens';
import { SetLeaf } from './sprig';
import { c, font, type } from './tokens';
import { wk } from './workout.tokens';

export function Paused({ session }: { session: Session }) {
  const { state, act, openSheet } = useApp();
  const { short, top, bottom, width, large, textScale } = useDevice();
  const [said, setSaid] = useState('');
  const [focused, setFocused] = useState(false);
  // Only what is said during this pause belongs on this page; the rest lives with the coach.
  const [since] = useState(state.chat.length);
  const recent = state.chat.slice(since);
  const reply = [...recent].reverse().find((entry) => entry.who === 'coach');
  const mine = [...recent].reverse().find((entry) => entry.who === 'you');
  const { at } = session;
  const it = session.items[at.item];
  const m = movement(it.move);
  const logged = loggedCount(session);
  const scroller = useRef<ScrollView | null>(null);
  const boxY = useRef(0);
  const ask = (text: string) => { if (!text.trim() || state.asking) return; act({ type: 'ask', text }); setSaid(''); };
  // The page itself says what changed, so no second message needs to cover the links below.
  const [first] = useState(it.key);
  const swapped = it.key !== first;
  const plate = short ? pauseArt.plateShort : pauseArt.plate;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.page, { marginTop: -top, paddingTop: top }]} testID="t1-paused">
      <View pointerEvents="none" aria-hidden style={s.low}><Svg width={width} height={pauseArt.hill} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d="M0 38 C22 4 44 18 62 30 C80 42 90 30 100 18 V100 H0 Z" fill={pauseArt.hillFar} /><Path d="M0 66 C26 42 52 60 72 62 C86 63 94 52 100 48 V100 H0 Z" fill={pauseArt.hillTone} /></Svg></View>
      <ScrollView ref={scroller} style={s.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.grow}>
        <View style={s.head}>
          <View style={s.headWords}>
            <SetLine><Txt kind={short ? 'title' : 'cover'} accessibilityRole="header">Take your time.</Txt></SetLine>
            <SetLine key={it.key} order={1}><Txt kind="aside" tone={c.soft} accessibilityLiveRegion="polite">{swapped ? `${m.name} it is. Carry on when you like.` : `Paused at ${clock(elapsedSeconds(session, session.pausedAt ?? 0))}.`}</Txt></SetLine>
          </View>
          {large ? null : (
            <Lay order={1} tilt={5}><Plate key={it.key} tone={wk.plates[(at.item + 1) % wk.plates.length]} cut="egg" style={[s.plate, { width: plate, height: plate }]}><Posed move={it.move} width={plate * 0.82} height={plate * 0.76} weight={session.draft.kg > 0} /></Plate></Lay>
          )}
        </View>

        <View style={s.coach}>
          {reply || state.asking ? (
            <>
              {mine ? <SetLine key={`you-${mine.id}`} style={s.mine}><Txt kind="aside" tone={c.clayInk}>{`“${mine.text}”`}</Txt></SetLine> : null}
              {state.asking ? <Thinking /> : reply ? <Reply key={reply.id} entry={reply} /> : null}
            </>
          ) : (
            <>
              <Txt kind="strong">Something not right? Tell the coach.</Txt>
              <View style={s.openers}>
                {PAUSE_OPENERS.map((opener, i) => (
                  <Lay key={opener.id} order={i + 1} tilt={i ? 2 : -2}>
                    <Pressable accessibilityRole="button" accessibilityLabel={opener.label} testID={`t1-pause-${opener.id}`} onPress={() => ask(opener.label)} style={({ pressed }) => [s.opener, i > 0 && !large && s.openerSecond, pressed && s.openerPressed]}><Txt kind="strong" tone={c.greenDeep}>{opener.label}</Txt></Pressable>
                  </Lay>
                ))}
              </View>
            </>
          )}
          <View style={[s.box, focused && s.boxOn]} onLayout={(event) => { boxY.current = event.nativeEvent.layout.y; }}>
            <TextInput testID="t1-pause-text" accessibilityLabel="Write to the coach" placeholder={reply ? 'Say a little more' : 'Or say it your way'} placeholderTextColor={c.soft} value={said} onChangeText={setSaid} maxLength={MESSAGE_LIMIT} multiline={large} submitBehavior="submit" returnKeyType="send"
              onSubmitEditing={() => ask(said)} onFocus={() => { setFocused(true); scroller.current?.scrollTo({ y: Math.max(0, boxY.current - 40), animated: true }); }} onBlur={() => setFocused(false)} style={[s.input, { fontFamily: font.body, fontSize: type.body.fontSize * textScale, color: c.ink }]} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send to the coach" aria-disabled={!said.trim()} disabled={!said.trim() || !!state.asking} testID="t1-pause-send" onPress={() => ask(said)} style={[s.send, !said.trim() && s.sendOff]}><Icon name="send" size={22} color={said.trim() ? c.onGreen : c.greenDeep} /></Pressable>
          </View>
        </View>

        <View style={s.others}>
          <Other icon="repeat" label="Swap this movement" testID="t1-pause-swap" onPress={() => openSheet({ title: 'Swap a movement', body: <SwapSheet /> })} />
          {logged ? <Other icon="check" label="Finish early and save" testID="t1-pause-finish" onPress={() => act({ type: 'finish', now: Date.now() })} /> : null}
          <Other icon="log-out" label="Leave without saving" testID="t1-pause-leave" onPress={() => (logged ? openSheet({ title: 'Leave without saving?', body: <LeaveSheet /> }) : act({ type: 'leave' }))} />
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: bottom + (short ? 6 : 8) }]}><Primary label="Carry on" icon="play" hint={`Back to ${m.name}, set ${at.set + 1} of ${it.sets.length}`} testID="t1-carry-on" onPress={() => act({ type: 'resume', now: Date.now() })} /></View>
    </KeyboardAvoidingView>
  );
}

function Other({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID} onPress={onPress} style={({ pressed }) => [s.other, pressed && s.pressed]}><Icon name={icon} size={20} color={c.green} /><Txt kind="strong" tone={c.green} style={s.otherWords}>{label}</Txt></Pressable>;
}

/** Three leaves open, one after another, while an answer is on its way. */
function Thinking() {
  return (
    <View style={s.wait} accessibilityLiveRegion="polite">
      <View aria-hidden style={s.dots}>{[0, 1, 2].map((i) => <SetLeaf key={i} x={12 + i * 18} y={25} turn={i % 2 ? 20 : -14} size={22} bud={0} tone={i % 2 ? c.leafLight : c.leaf} open from={0} delay={i * 200} />)}</View>
      <Txt kind="aside" tone={c.soft}>The coach is thinking.</Txt>
    </View>
  );
}

function Reply({ entry }: { entry: ChatEntry }) {
  const { act } = useApp();
  const { offer } = entry;
  return (
    <Lay tilt={-1.5}>
      <Plate tone={c.page} cut="slab" style={s.reply}>
        <Txt kind="lead" accessibilityLiveRegion="polite" testID="t1-pause-reply">{entry.text}</Txt>
        {entry.outcome ? (
          <View style={s.outcome} accessibilityLiveRegion="polite" testID="t1-pause-outcome">
            <View aria-hidden style={s.outcomeLeaf}><SetLeaf x={11} y={25} turn={18} size={23} bud={0} tone={c.leaf} open from={0} /></View>
            <SetLine style={s.outcomeWords}><Txt kind="strong" tone={c.greenDeep}>{entry.outcome}</Txt></SetLine>
          </View>
        ) : offer ? <Quiet label={offer.label} testID="t1-pause-offer" onPress={() => act({ type: 'offer', id: offer.id, chat: entry.id, now: Date.now() })} /> : null}
      </Plate>
    </Lay>
  );
}

/** Real alternatives, shown moving. Anything already begun stays as it is, and the sheet says so. */
function SwapSheet() {
  const { state, act, closeSheet } = useApp();
  const { session } = state;
  const open = (item: number) => !!session && !session.items[item].sets.some((_, set) => isLogged(session, { item, set }));
  const [item, setItem] = useState(() => (session && !open(session.at.item) ? null : session?.at.item ?? null));
  const close = useRef(closeSheet);
  close.current = closeSheet;
  useEffect(() => { if (!session) close.current(); }, [session]);
  if (!session) return null;
  const here = session.items[session.at.item];
  const free = session.items.map((_, i) => i).filter(open);
  if (item === null) {
    const did = here.sets.filter((_, set) => isLogged(session, { item: session.at.item, set })).length;
    return (
      <View style={s.sheet}>
        <Txt kind="lead">{`You’ve already written down ${plural(did, 'set')} of the ${movement(here.move).short.toLowerCase()}, so that one stays.`}</Txt>
        <Txt kind="body" tone={c.soft}>{free.length ? 'You can change any of these instead.' : 'Everything today has been started. The coach can make what’s left lighter.'}</Txt>
        {free.map((i) => <Choice key={session.items[i].key} index={i} move={session.items[i].move} line={`${plural(session.items[i].sets.length, 'set')} to come`.replace(/^./, (ch) => ch.toUpperCase())} loop={false} onPress={() => setItem(i)} testID={`t1-swap-from-${i}`} />)}
      </View>
    );
  }
  const from = movement(session.items[item].move);
  return (
    <View style={s.sheet}>
      <Txt kind="lead" tone={c.soft}>{`Instead of the ${from.name.toLowerCase()}, for the same muscles:`}</Txt>
      {from.swaps.map((id, i) => <Choice key={id} index={i} move={id} line={`${setText(id, movement(id).start)}. ${movement(id).why}`} loop={i < 2} onPress={() => { act({ type: 'swap', item, move: id }); act({ type: 'dismiss-notice' }); closeSheet(); }} testID={`t1-swap-${id}`} />)}
    </View>
  );
}
function Choice({ index, move, line, loop, onPress, testID }: { index: number; move: MoveId; line: string; loop: boolean; onPress: () => void; testID: string }) {
  const size = pauseArt.choice;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${movement(move).name}. ${line}`} testID={testID} onPress={onPress} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
      <Plate tone={wk.plates[index % wk.plates.length]} cut={index % 2 ? 'egg' : 'round'} style={[s.choiceArt, { width: size, height: size }]}><Posed move={move} width={size * 0.84} height={size * 0.74} mode={loop ? 'loop' : 'still'} weight={movement(move).start.kg > 0} /></Plate>
      <View style={s.choiceWords}><Txt kind="heading">{movement(move).name}</Txt><Txt kind="small" tone={c.soft}>{line}</Txt></View>
    </Pressable>
  );
}

function LeaveSheet() {
  const { state, act, closeSheet } = useApp();
  const sets = state.session ? loggedCount(state.session) : 0;
  return (
    <View style={s.sheet}>
      <Txt kind="lead">{`You’ve done ${plural(sets, 'set')}, and ${sets === 1 ? 'it counts' : 'they count'}. If you leave now, ${sets === 1 ? 'it won’t' : 'they won’t'} be in your history.`}</Txt>
      <Primary label={`Save ${sets === 1 ? 'it' : `all ${inWords(sets)}`} and finish`} testID="t1-leave-save" onPress={() => { closeSheet(); act({ type: 'finish', now: Date.now() }); }} />
      <Quiet label="Leave without saving" testID="t1-leave-confirm" onPress={() => { closeSheet(); act({ type: 'leave' }); }} />
    </View>
  );
}
