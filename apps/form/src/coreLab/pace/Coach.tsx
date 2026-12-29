import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { usePace } from './app';
import { Button, p, Round, Txt, useLarge } from './kit';
import type { PacePlan, Sore } from './model';
import { PaceScroll, Stride, Tap, useStill } from './motion';
import { previewText } from './textSize';
import { Writing } from './coachFace';
import { Answer, Opener, Suggestion, Theirs, Yours, type Message, type When } from './coachTalk';
import { changeRest, putBack, replan } from './coachSession';
import { answer, gather, openers, type Around, type Guard, type Offer } from './coachWords';
import { c } from './coach.tokens';

/** The conversation outlives a visit to another tab. It starts afresh in a new walkthrough, and when asked from inside a workout. */
const kept: { from: number; workout: boolean; messages: Message[]; /** What the person said is sore. It holds in and out of a workout. */ sore: readonly Sore[] } = { from: 0, workout: false, messages: [], sore: [] };

/** Someone to talk to. The text box is always there, and suggestions follow the conversation. */
export function Coach() {
  const app = usePace();
  const { profile, plan, active, focus, now } = app;
  const still = useStill();
  const large = useLarge();
  const { top } = useSafeAreaInsets();
  const inWorkout = focus === 'workout';
  const [messages, setMessages] = useState<Message[]>(() => kept.from === now && kept.workout === inWorkout ? kept.messages.map(message => ({ ...message, waiting: false })) : []);
  const [sore, setSore] = useState<readonly Sore[]>(() => kept.from === now ? kept.sore : []);
  const scroll = useRef<ScrollView>(null);
  const newest = useRef({ id: -1, y: 0, high: 0 });
  const room = useRef(0);
  useEffect(() => { kept.from = now; kept.workout = inWorkout; kept.messages = messages; kept.sore = sore; }, [inWorkout, messages, now, sore]);

  const around: Around = { profile, plan, active, inWorkout, canMove: !!app.reschedule && !inWorkout, week: app.week, sore };
  const guard: Guard = { profile, sore };
  const waiting = messages.some(message => message.waiting);
  const arrive = () => setMessages(old => old.map(message => message.waiting ? { ...message, waiting: false } : message));
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(arrive, 1000);
    return () => clearTimeout(timer);
  }, [waiting]);

  const send = (text: string) => {
    const words = text.trim();
    if (!words) return;
    haptic('selection');
    const id = messages.length;
    const reply = answer(words, around);
    const { sore: area, eased } = reply;
    if (area || eased) setSore(old => [...old.filter(item => item !== area && item !== eased), ...area ? [area] : []]);
    setMessages(old => [...old.map(message => ({ ...message, waiting: false })), { id, you: { text: words } }, { id: id + 1, reply, waiting: !still }]);
  };
  const change = (id: number, used: NonNullable<Message['used']>) => setMessages(old => old.map(message => message.id === id ? { ...message, used: { ...message.used, ...used } } : message));
  const use = (id: number, offer: Offer, when: When) => {
    if (when === 'now') {
      if (!active) return;
      const after = changeRest(active, offer, guard);
      app.change(replan(active, after, offer.words));
      change(id, { now: { before: active.plan as PacePlan, after, at: active.entries.length } });
    } else {
      const after = offer.make(plan, guard);
      app.setPlan(after);
      change(id, { next: { before: plan, after } });
    }
    haptic('success');
  };
  const undo = ({ id, used }: Message, when: When) => {
    const made = used?.[when];
    if (!made) return;
    if (when === 'next') app.setPlan(made.before); else if (active) app.change(putBack(active, made.before, profile.unit));
    change(id, { [when]: { ...made, undone: true } });
    haptic('selection');
  };
  const startOver = () => { setMessages([]); setSore([]); };
  /** Follows the talk to its newest line. A new answer taller than the page is shown from its first line instead. */
  const follow = (animated: boolean) => requestAnimationFrame(() => {
    if (!messages.length) return;
    const { id, y, high } = newest.current;
    if (id === last?.id && !last.used && high > room.current - p.space.m) scroll.current?.scrollTo({ y: Math.max(0, y - p.space.s), animated });
    else scroll.current?.scrollToEnd({ animated });
  });
  const last = messages.at(-1);
  // Making a change or taking it back alters the last card, and its new words stay in view.
  const settled = last?.used && [last.used.now, last.used.next].map(made => made ? made.undone ? 'undone' : 'done' : '').join();
  useEffect(() => {
    if (settled) requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: !still }));
  }, [settled, still]);
  const watching = messages.findLast(message => message.reply?.show)?.id;
  const next = last?.reply?.next ?? [];

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={top}>
      {(inWorkout || !!messages.length) && (
        <View style={s.head}>
          {inWorkout && <Round icon="chevron-left" label="Back to my workout" onPress={app.back} testID="coach-back" />}
          {messages.length ? <>
            <View style={s.titles}><Txt role="title">Coach</Txt></View>
            {large ? <Round icon="refresh-ccw" label="Start over" onPress={startOver} />
              : <Button kind="plain" compact label="Start over" onPress={startOver} style={s.over} />}
          </> : <Txt role="strong" style={s.titles}>Your workout is waiting for you</Txt>}
        </View>
      )}
      <PaceScroll testID="studio-coach" scrollRef={scroll} style={s.fill} contentContainerStyle={s.content}
        onContentSizeChange={() => { follow(!still); }}
        onLayout={event => { room.current = event.nativeEvent.layout.height; follow(false); }}>
        {messages.length ? <Sample /> : <Hello around={around} send={send} />}
        {messages.map(message => message.you ? <Yours key={message.id} {...message.you} /> : message.waiting ? (
          <Tap key={`wait-${message.id}`} label="The coach is writing. Tap to skip ahead" onPress={arrive} give={1}><Theirs><Writing /></Theirs></Tap>
        ) : message.reply && (
          <Answer key={message.id} reply={message.reply} used={message.used} guard={guard} playing={message.id === watching}
            onPlace={message === last ? (y, high) => { newest.current = { id: message.id, y, high }; follow(!still); } : undefined}
            use={(offer, when) => use(message.id, offer, when)} undo={when => undo(message, when)} go={to => { if (to === 'move') app.reschedule?.(); else app.go(to); }} />
        ))}
      </PaceScroll>
      {!!next.length && !waiting && (
        <ScrollView key={last?.id} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.strip} contentContainerStyle={s.chips}>
          {next.map((text, i) => <Stride key={text} index={i} from="right" far={16}><Suggestion text={text} onPress={() => send(text)} /></Stride>)}
        </ScrollView>
      )}
      <Box send={send} />
    </KeyboardAvoidingView>
  );
}

const Sample = () => <Txt role="small" color={p.theme.muted}>Sample replies in this preview</Txt>;

/** Before anything is said: a hello, and things people often say, gathered by what they are about. */
function Hello({ around, send }: { around: Around; send(text: string): void }) {
  const name = around.profile.name.trim();
  const roomy = useWindowDimensions().height >= c.short;
  const all = openers(around);
  const groups = roomy ? gather(all) : [{ title: '', items: all.slice(0, 5) }];
  return (
    <>
      <View style={s.greeting}>
        <Txt role="display">{around.inWorkout ? 'What do you need?' : `Hi${name ? ` ${name}` : ''}, how’s it going?`}</Txt>
        <Sample />
      </View>
      {groups.map(({ title, items }, g) => (
        <Stride key={title} index={g} from="below" far={12}>
          <View style={s.group}>
            {!!title && <Txt role="detail" color={p.theme.muted}>{title}</Txt>}
            <View style={s.list}>{items.map(text => <Opener key={text} text={text} onPress={() => send(text)} />)}</View>
          </View>
        </Stride>
      ))}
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
  page: { flex: 1, minHeight: 0 },
  fill: { flex: 1, minHeight: 0 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.s, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  titles: { flex: 1 },
  over: { paddingHorizontal: p.space.xs },
  content: { flexGrow: 1, paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.m, gap: p.space.ml },
  greeting: { gap: p.space.xs, paddingTop: p.space.s },
  group: { gap: p.space.s },
  list: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, paddingVertical: p.space.xs },
  strip: { flexGrow: 0 },
  chips: { paddingHorizontal: p.space.l, paddingVertical: p.space.xs, gap: p.space.s },
  dock: { flexDirection: 'row', alignItems: 'flex-end', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  input: {
    flex: 1, color: p.theme.ink, fontFamily: p.theme.body, backgroundColor: p.theme.card, borderRadius: c.say.bend, borderWidth: c.box.rim,
    paddingHorizontal: p.space.ml, paddingVertical: p.space.sm, textAlignVertical: 'center', outlineWidth: 0,
  },
});
