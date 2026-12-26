import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { usePace } from './app';
import { Button, p, Round, Txt, useLarge } from './kit';
import { LapScroll, Stride, Tap, useStill } from './motion';
import { previewText } from './textSize';
import { Footfalls, Whistle } from './coachFace';
import { Answer, Suggestion, Theirs, Yours, type Message } from './coachTalk';
import { answer, openers, type Around, type Offer } from './coachWords';
import { c } from './coach.tokens';

/** The conversation outlives a visit to another tab. It starts afresh in a new walkthrough, and when asked from inside a workout. */
const kept: { from: number; workout: boolean; messages: Message[] } = { from: 0, workout: false, messages: [] };

/** A kind paper whistle to talk to. The text box is always there, and suggestions follow the conversation. */
export function Coach() {
  const app = usePace();
  const { profile, plan, active, focus, now } = app;
  const still = useStill();
  const large = useLarge();
  const { top } = useSafeAreaInsets();
  const inWorkout = focus === 'workout';
  const [messages, setMessages] = useState<Message[]>(() => kept.from === now && kept.workout === inWorkout ? kept.messages.map(message => ({ ...message, waiting: false })) : []);
  const scroll = useRef<ScrollView>(null);
  const newest = useRef({ id: -1, y: 0, high: 0 });
  const room = useRef(0);
  useEffect(() => { kept.from = now; kept.workout = inWorkout; kept.messages = messages; }, [inWorkout, messages, now]);

  const around: Around = { profile, plan, active, inWorkout, canMove: !!app.reschedule && !inWorkout, week: app.week };
  const waiting = messages.some(message => message.waiting);
  const arrive = () => setMessages(old => old.map(message => message.waiting ? { ...message, waiting: false } : message));
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(arrive, 1000);
    return () => clearTimeout(timer);
  }, [waiting]);

  const send = (text: string, tone = messages.length + 1) => {
    const words = text.trim();
    if (!words) return;
    haptic('selection');
    const id = messages.length;
    setMessages(old => [...old.map(message => ({ ...message, waiting: false })), { id, you: { text: words, tone } }, { id: id + 1, reply: answer(words, around), waiting: !still }]);
  };
  const change = (id: number, used: Message['used']) => setMessages(old => old.map(message => message.id === id ? { ...message, used } : message));
  const use = (id: number, offer: Offer) => {
    const after = offer.make(plan);
    app.setPlan(after);
    change(id, { before: plan, after });
    haptic('success');
  };
  const undo = (message: Message) => {
    if (!message.used) return;
    app.setPlan(message.used.before);
    change(message.id, { ...message.used, undone: true });
  };
  /** Follows the talk to its newest line. A new answer taller than the page is shown from its first line instead. */
  const follow = (animated: boolean) => requestAnimationFrame(() => {
    if (!messages.length) return;
    const { id, y, high } = newest.current;
    if (id === last?.id && !last.used && high > room.current - p.space.m) scroll.current?.scrollTo({ y: Math.max(0, y - p.space.s), animated });
    else scroll.current?.scrollToEnd({ animated });
  });
  const last = messages.at(-1);
  const watching = messages.findLast(message => message.reply?.show)?.id;
  const replies = messages.filter(message => message.reply && !message.waiting).length;
  const next = last?.reply?.next ?? [];

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={top}>
      {(inWorkout || !!messages.length) && (
        <View style={s.head}>
          {inWorkout && <Round icon="chevron-left" label="Back to my workout" onPress={app.back} testID="coach-back" />}
          {messages.length ? <>
            <Whistle size={c.whistle.small} beat={replies} />
            <View style={s.titles}><Txt role="title">Coach</Txt></View>
            {large ? <Round icon="refresh-ccw" label="Start over" onPress={() => setMessages([])} />
              : <Button kind="plain" compact label="Start over" onPress={() => setMessages([])} style={s.over} />}
          </> : <Txt role="strong" style={s.titles}>Your workout is waiting for you</Txt>}
        </View>
      )}
      <LapScroll testID="studio-coach" scrollRef={scroll} style={s.fill} contentContainerStyle={[s.content, !messages.length && s.first]}
        onContentSizeChange={() => { follow(!still); }}
        onLayout={event => { room.current = event.nativeEvent.layout.height; follow(false); }}>
        {messages.length ? <Sample center /> : <Hello around={around} send={send} />}
        {messages.map(message => message.you ? <Yours key={message.id} {...message.you} /> : message.waiting ? (
          <Tap key={`wait-${message.id}`} label="The coach is on the way. Tap to skip ahead" onPress={arrive} give={1}><Theirs><Footfalls /></Theirs></Tap>
        ) : message.reply && (
          <Answer key={message.id} reply={message.reply} used={message.used} playing={message.id === watching}
            onPlace={message === last ? (y, high) => { newest.current = { id: message.id, y, high }; follow(!still); } : undefined}
            use={offer => use(message.id, offer)} undo={() => undo(message)} go={to => { if (to === 'move') app.reschedule?.(); else app.go(to); }} />
        ))}
      </LapScroll>
      {!!next.length && !waiting && (
        <ScrollView key={last?.id} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.strip} contentContainerStyle={s.chips}>
          {next.map((text, i) => <Stride key={text} index={i} from="right" far={50}><Suggestion text={text} tone={messages.length + i + 1} onPress={() => send(text, messages.length + i + 1)} /></Stride>)}
        </ScrollView>
      )}
      <Box send={send} />
    </KeyboardAvoidingView>
  );
}

const Sample = ({ center }: { center?: boolean }) => <Txt role="small" center={center} color={p.theme.muted}>Sample replies in this preview</Txt>;

/** Before anything is said: a hello, and things people often say, each on its own lane. */
function Hello({ around, send }: { around: Around; send(text: string, tone: number): void }) {
  const large = useLarge();
  const name = around.profile.name.trim();
  const roomy = useWindowDimensions().height >= c.short;
  return (
    <>
      <View style={[s.hello, large && s.stack]}>
        <Whistle size={roomy ? c.whistle.big : c.whistle.middle} />
        <View style={s.greeting}>
          <Txt role="display">{around.inWorkout ? 'What do you need?' : `Hi${name ? ` ${name}` : ''}, how’s it going?`}</Txt>
          <Sample />
        </View>
      </View>
      <View style={s.lanes}>
        {openers(around).slice(0, roomy ? 6 : 5).map((text, i) => (
          <Stride key={text} index={i} from="right" far={80} style={{ marginLeft: i * c.open.step }}>
            <Suggestion lane text={text} tone={i} onPress={() => send(text, i)} />
          </Stride>
        ))}
      </View>
    </>
  );
}

/** The text box. It grows with what is typed, and Enter sends. */
function Box({ send }: { send(text: string): void }) {
  const [text, setText] = useState('');
  const [tall, setTall] = useState(0);
  const [focused, setFocused] = useState(false);
  const submit = () => { if (!text.trim()) return; send(text); setText(''); setTall(0); };
  const [size, line] = p.type.body;
  return (
    <View style={s.dock}>
      <TextInput testID="coach-input" value={text} onChangeText={next => { setText(next); if (!next) setTall(0); }} multiline maxLength={400}
        placeholder="Tell me anything" placeholderTextColor={p.theme.muted} accessibilityLabel="Message to the coach"
        submitBehavior="submit" returnKeyType="send" onSubmitEditing={submit}
        onKeyPress={event => {
          const key = event.nativeEvent as { key: string; shiftKey?: boolean };
          if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey) { event.preventDefault(); submit(); }
        }}
        onContentSizeChange={event => setTall(event.nativeEvent.contentSize.height)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[s.input, { fontSize: size * previewText, lineHeight: line * previewText, borderColor: focused ? p.theme.action : p.theme.line,
          height: Math.max(c.box.least * previewText, Math.min(c.box.most * previewText, tall)) }]} />
      <Round icon="send" label="Send" size={c.box.least} fill={p.theme.action} ink={p.theme.onAction} disabled={!text.trim()} onPress={submit} testID="coach-send" />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: p.theme.paper },
  fill: { flex: 1, minHeight: 0 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.s, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  titles: { flex: 1 },
  over: { paddingHorizontal: p.space.xs },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.m, gap: p.space.ml },
  first: { justifyContent: 'center' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml, marginBottom: p.space.s },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  greeting: { flex: 1, gap: p.space.xs },
  lanes: { gap: p.space.s },
  strip: { flexGrow: 0 },
  chips: { paddingHorizontal: p.space.l, paddingVertical: p.space.xs, gap: p.space.s },
  dock: { flexDirection: 'row', alignItems: 'flex-end', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  input: {
    flex: 1, color: p.theme.ink, fontFamily: p.theme.body, backgroundColor: p.theme.card, borderRadius: c.say.bend, borderWidth: c.box.rim,
    paddingHorizontal: p.space.ml, paddingVertical: p.space.sm, textAlignVertical: 'center', outlineWidth: 0,
  },
});
