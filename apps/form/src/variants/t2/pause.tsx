// Pause: the lights go down, the ring waits in the corner, and there is someone to talk to. Carrying on is always the
// easiest thing to do; leaving is possible, never pushed.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { MESSAGE_LIMIT, movement, PAUSE_OPENERS } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, elapsedSeconds, isLogged, loggedCount, setText, type Session } from '../lab/model';
import { Figure } from './figure';
import { Give, Primary, Quiet, Swing, Txt } from './kit';
import { pause, pauseColors } from './pause.tokens';
import { c, font, type } from './tokens';

export function Pause({ session }: { session: Session }) {
  const { state, act, openSheet } = useApp();
  const { bottom, large, short } = useDevice();
  // Only what is said during this pause belongs here; the rest of the conversation is in Coach.
  const [since] = useState(state.chat.length);
  const said = state.chat.slice(since);
  const mine = [...said].reverse().find((entry) => entry.who === 'you');
  const reply = state.asking ? undefined : [...said].reverse().find((entry) => entry.who === 'coach');
  const resume = () => act({ type: 'resume', now: Date.now() });
  const sets = loggedCount(session);
  const here = session.at.item;
  const move = session.items[here].move;
  const begun = session.items[here].sets.some((_, set) => isLogged(session, { item: here, set }));

  const page = useRef<ScrollView | null>(null);
  const boxAt = useRef(0);
  // Once the keyboard has taken its room, the box and what it answers are brought into what is left.
  const clearKeyboard = () => { setTimeout(() => page.current?.scrollTo({ y: Math.max(0, boxAt.current - pauseColors.clearOf), animated: true }), pauseColors.keyboardMs); };

  const leave = () => {
    if (sets === 0) { act({ type: 'leave' }); return; }
    openSheet({ title: 'Leave without saving?', body: <LeaveSheet sets={sets} />, testID: 't2-leave-sheet' });
  };
  return (
    <KeyboardAvoidingView behavior="padding" style={pause.fill}>
      <ScrollView ref={page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={pause.fill} contentContainerStyle={short ? pause.bodyShort : pause.body}>
        <Swing from="left" style={large ? pause.headLarge : short ? pause.headShort : [pause.head, mine && pause.headTalking]}>
          <Txt kind="title" accessibilityRole="header">Take your time.</Txt>
          <Txt tone={c.soft}>Holding still at {clock(elapsedSeconds(session, session.pausedAt ?? 0))}.</Txt>
        </Swing>
        {mine ? (
          <View style={pause.talk} accessibilityLiveRegion="polite">
            <Swing key={`m${mine.id}`} from="right" style={pause.mine}><Txt>{mine.text}</Txt></Swing>
            {reply ? (
              <Swing key={`r${reply.id}`} from="left" style={pause.theirs}>
                <Txt>{reply.text}</Txt>
                {reply.offer && !reply.outcome ? (
                  <Give label={reply.offer.label} testID="t2-offer" onPress={() => reply.offer && act({ type: 'offer', id: reply.offer.id, chat: reply.id, now: Date.now() })} style={pause.offer}>
                    <Txt kind="strong" tone={c.night}>{reply.offer.label}</Txt>
                  </Give>
                ) : null}
                {reply.outcome ? <View style={pause.outcome}><View style={pause.outcomeMark}><Icon name="check" size={16} color={c.night} /></View><Txt kind="strong" style={pause.otherText}>{reply.outcome}</Txt></View> : null}
              </Swing>
            ) : <View style={pause.theirs}><Thinking /></View>}
          </View>
        ) : (
          <View style={pause.openers}>
            <Txt kind="heading">What would help?</Txt>
            {PAUSE_OPENERS.map((opener, i) => (
              <Swing key={opener.id} order={i + 1} from={i % 2 ? 'left' : 'right'} style={!large && i % 2 ? pause.openerSecond : undefined}>
                <Give label={opener.label} testID={`t2-ask-${opener.id}`} onPress={() => act({ type: 'ask', text: opener.label })} style={pause.opener}><Txt kind="strong" tone={c.aqua}>{opener.label}</Txt></Give>
              </Swing>
            ))}
          </View>
        )}
        <View onLayout={(event) => { boxAt.current = event.nativeEvent.layout.y; }}><Ask onFocus={clearKeyboard} /></View>
        {short || mine ? <View style={pause.room} /> : null}
        <Swing from="below" order={2} style={large ? pause.othersLarge : pause.others}>
          <Other icon="repeat" label="Swap this movement" testID="t2-swap" onPress={() => openSheet({ title: begun ? 'This one is under way' : `Instead of ${movement(move).name.toLowerCase()}`, body: <SwapSheet item={here} />, testID: 't2-swap-sheet' })} />
          {sets > 0 ? <Other icon="flag" label="Finish early and save" testID="t2-finish-early" onPress={() => act({ type: 'finish', now: Date.now() })} /> : null}
          <Other icon="log-out" label={sets > 0 ? 'Leave, don’t save' : 'Stop for today'} testID="t2-leave-workout" onPress={leave} />
        </Swing>
      </ScrollView>
      <View style={[pause.foot, { paddingBottom: bottom + 6 }]}>
        <Primary label="Carry on" icon="play" testID="t2-resume" onPress={resume} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Other({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  const { large } = useDevice();
  return (
    <Give label={label} testID={testID} onPress={onPress} style={large ? pause.otherLarge : pause.other}>
      <View style={pause.otherIcon}><Icon name={icon} size={22} color={c.ink} /></View>
      <Txt kind="small" tone={c.soft} center={!large} style={large ? pause.otherText : undefined}>{label}</Txt>
    </Give>
  );
}

/** Always a box to write in. */
function Ask({ onFocus }: { onFocus: () => void }) {
  const { state, act } = useApp();
  const { textScale, large } = useDevice();
  const [text, setText_] = useState('');
  const ready = text.trim().length > 0 && !state.asking;
  const send = () => { if (!ready) return; act({ type: 'ask', text }); setText_(''); };
  return (
    <View style={pause.field}>
      <TextInput value={text} onChangeText={setText_} onSubmitEditing={send} onFocus={onFocus} returnKeyType="send" maxLength={MESSAGE_LIMIT} placeholder={large ? 'Tell the coach' : 'Tell the coach anything'} placeholderTextColor={pauseColors.placeholder}
        selectionColor={pauseColors.cursor} accessibilityLabel="Message to the coach" testID="t2-ask-box" style={[pause.input, { fontFamily: font.regular, fontSize: type.body.fontSize * Math.min(textScale, 1.6) }]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Send" aria-disabled={!ready} disabled={!ready} testID="t2-ask-send" onPress={send} style={[pause.send, ready && pause.sendOn]}>
        <Icon name="send" size={20} color={ready ? c.night : c.soft} />
      </Pressable>
    </View>
  );
}

function Thinking() {
  return <View accessible accessibilityLabel="The coach is writing" style={pause.dots}>{[0, 1, 2].map((i) => <ThinkingDot key={i} order={i} />)}</View>;
}
function ThinkingDot({ order }: { order: number }) {
  const { reduceMotion } = useApp();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const beat = { duration: pauseColors.dotBeat, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never };
    y.value = withDelay(order * 120, withRepeat(withSequence(withTiming(1, beat), withTiming(0, beat)), -1, false));
    return () => cancelAnimation(y);
  }, [reduceMotion, order, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * 7 }] }));
  return <Reanimated.View style={[pause.dot, style]} />;
}

/** Real alternatives, each shown by its own figure. A movement with logged sets stays as it is. */
function SwapSheet({ item }: { item: number }) {
  const { state, act, closeSheet } = useApp();
  const { large } = useDevice();
  const { session } = state;
  if (!session?.items[item]) return null;
  const move = session.items[item].move;
  const begun = session.items[item].sets.some((_, set) => isLogged(session, { item, set }));
  if (begun) {
    const next = session.items.findIndex((it, i) => i > item && it.sets.every((_, set) => !isLogged(session, { item: i, set })));
    return (
      <View style={pause.sheet}>
        <Txt>You’ve already logged part of {movement(move).name.toLowerCase()}, so it keeps its place. You can make it lighter, skip ahead, or swap the next one.</Txt>
        {next >= 0 ? <Alternatives item={next} heading={`Instead of ${movement(session.items[next].move).name.toLowerCase()}`} /> : null}
        <Quiet label="Leave it as it is" onPress={closeSheet} />
      </View>
    );
  }
  return <View style={pause.sheet}><Alternatives item={item} />{large ? null : <Txt tone={c.soft}>Your sets stay the same number. You can change reps and weight as you go.</Txt>}<Quiet label="Keep it" onPress={() => { closeSheet(); act({ type: 'dismiss-notice' }); }} /></View>;
}
function Alternatives({ item, heading }: { item: number; heading?: string }) {
  const { state, act, closeSheet } = useApp();
  const { large } = useDevice();
  const current = state.session?.items[item];
  if (!current) return null;
  return (
    <>
      {heading ? <Txt kind="heading" accessibilityRole="header">{heading}</Txt> : null}
      {movement(current.move).swaps.map((id, i) => {
        const m = movement(id);
        return (
          <Give key={id} label={`Swap to ${m.name}. ${setText(id, m.start)}. ${m.why}`} testID={`t2-swap-${id}`} onPress={() => { act({ type: 'swap', item, move: id }); closeSheet(); }} style={[pause.swap, !large && i % 2 === 1 && pause.swapEven]}>
            <View aria-hidden style={pause.swapSpot}><Figure move={id} size={88} mode="still" weight={m.start.kg > 0} /></View>
            <View style={pause.swapText}><Txt kind="heading">{m.name}</Txt><Txt kind="small" tone={c.soft}>{setText(id, m.start)}</Txt><Txt kind="small" tone={c.soft}>{m.why}</Txt></View>
          </Give>
        );
      })}
    </>
  );
}

/** The gentle second question before anything logged is let go. */
function LeaveSheet({ sets }: { sets: number }) {
  const { act, closeSheet } = useApp();
  const one = sets === 1;
  return (
    <View style={pause.sheet}>
      <Txt>You’ve logged {sets} {one ? 'set' : 'sets'}. If you leave now, {one ? 'it won’t' : 'they won’t'} be in your history. Saving takes one tap, and every set counts.</Txt>
      <Primary label="Save what I did" testID="t2-save-instead" onPress={() => { closeSheet(); act({ type: 'finish', now: Date.now() }); }} />
      <Quiet label="Leave without saving" testID="t2-leave-confirm" onPress={() => { closeSheet(); act({ type: 'leave' }); }} />
    </View>
  );
}
