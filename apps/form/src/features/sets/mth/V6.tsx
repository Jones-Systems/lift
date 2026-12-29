// 6. Refined. Choose the answer, then the person. Three trainers have already written how they explain this movement. You read
// them one at a time without names, keep the one that makes sense, and only then see who wrote it and how to go on with them.
// Learned from choosing a translation of a book by reading the same page in each.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { example, MOVE, trainerOf, useAsk, WAYS, wayOf, whenOf, type Ask, type Trainer } from './data';
import { Btn, By, Checks, Disc, Enter, Field, Fold, Grow, H, Hurts, Later, Line, Lnk, Screen, Shares, T, Tag, Top, Undo, useNav, usePhone, useRoomy, V } from './kit';
import { Person } from './Person';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['move', 'question', 'read', 'who', 'agree', 'waiting', 'reply', 'none', 'kept', 'hurts'] as const;
type At = (typeof states)[number];
type Q = 'back' | 'feel' | 'start';
const ASKS: readonly { id: Q; label: string }[] = [{ id: 'start', label: 'How do I even begin?' }, { id: 'back', label: 'How do I keep my back flat?' }, { id: 'feel', label: 'What should I feel?' }];
/** The same question, explained three ways. All of it is sample text. */
const ANSWERS: Record<Q, readonly { who: Trainer; text: string; cue: string }[]> = {
  start: [{ who: 'c', text: 'Put your hands on your hips and bow, slowly, as if greeting someone. That is the whole movement. The bar only comes along.', cue: 'Bow from the hips.' }, { who: 'a', text: 'Stand with your back to a wall, one hand’s width away. Reach back with your hips until they touch it. Stand up. Now do it with the bar.', cue: 'Reach back for the wall.' }, { who: 'b', text: 'Soft knees first. Then hips back. Then, and only then, the bar slides down your thighs. Three steps, in that order.', cue: 'Knees, hips, bar.' }],
  back: [{ who: 'b', text: 'Don’t think about your back at all. Think about the bar staying in touch with your legs. If it drifts away from you, you have gone too far.', cue: 'Keep the bar on your legs.' }, { who: 'c', text: 'Go down only as far as you can with a long back. That may be your knees. It may be less. That is your movement, not a smaller version of someone else’s.', cue: 'Only as far as your back stays long.' }, { who: 'a', text: 'Before you bend, breathe in and make your middle firm, as if someone were about to nudge you. Keep that until you are standing again.', cue: 'Firm middle, then bend.' }],
  feel: [{ who: 'a', text: 'A stretch at the back of your thighs that grows as you go down. When it stops growing, you are low enough.', cue: 'Stop when the stretch stops growing.' }, { who: 'b', text: 'Your weight in the middle of your feet, a stretch behind your legs, and quiet arms. Your arms are only ropes.', cue: 'Arms like ropes.' }, { who: 'c', text: 'On the way up, feel your seat do the work. If your lower back is tired first, use less weight and go less deep.', cue: 'Stand up with your seat.' }],
};
const begin = (at?: string): Partial<Ask> => ({ need: 'back', shares: ['note'], ...(at && ['who', 'agree'].includes(at) ? { who: 'c' as const } : at === 'waiting' ? { who: 'c' as const, agreed: 6, status: 'booked' as const } : at === 'reply' ? { who: 'c' as const, agreed: 6, status: 'answered' as const } : at === 'kept' ? { who: 'c' as const, kept: ['cue'] as const } : {}) });

export function V6({ start }: { start?: string }) {
  const nav = useNav<At>('move', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { width, calm, tall } = usePhone(), roomy = useRoomy();
  const [q, setQ] = useState<Q>('back'), [page, setPage] = useState(0), [mine, setMine] = useState<string | null>(null), [sent, setSent] = useState<string | null>(null), pager = useRef<ScrollView | null>(null);
  const set = ANSWERS[q], chosen = set.find((x) => x.who === a.who) ?? set[1], who = trainerOf(chosen.who), way = wayOf(a.way), kept = a.kept.includes('cue'), wide = Math.min(width, px.wide);
  const turn = (to: number) => { setPage(to); pager.current?.scrollTo({ x: to * wide, animated: !calm }); };

  switch (nav.at) {
    case 'move': case 'kept': return (
      <Screen name={nav.at} pad={false} crown={skin.quiet} tabs="workout" foot={nav.at === 'move' && !kept ? <Btn label="Read three explanations" onPress={() => nav.go('question')} id="read-three" /> : undefined}>
        <Person room={skin.quiet} label="A 3D person at the low point of a Romanian deadlift" at={0.45} style={[s.hero, { height: tall && !roomy ? px.clip : px.stageLeast }]} />
        <V g={4} style={[s.under, { paddingHorizontal: skin.gutter }]}>
          <V g={1}><T k="title" head>{MOVE.name}</T><T c="soft">{MOVE.plain}.</T></V>
          {kept ? (
            <V g={3}><T k="lead" testID="cue">{`“${chosen.cue}”`}</T><By who={chosen.who} note="A person. Their words, now your cue" size={px.discSmall} /><Undo api={api} onUndo={() => nav.land('who')} />
              <T k="small" c="soft">You’ll see it on your set screen in place of the app’s cue.</T>
              <H wrap g={5}><Lnk label={`Ask ${who.name} something`} onPress={() => nav.go('who')} id="ask-them" /><Lnk label="Read the others again" onPress={() => { setPage(0); nav.go('read'); }} id="reread" /></H></V>
          ) : <V g={2}><By who="app" note="The app’s own cue" size={px.discSmall} /><T k="lead">{MOVE.appCue}</T><T>If that doesn’t say much to you, that is common. People need different words.</T></V>}
        </V>
      </Screen>
    );
    case 'question': return (
      <Screen name="question" top={<Top onBack={nav.back ?? (() => nav.land('move'))} />}>
        <V g={6}><T k="title" head>What would you like explained?</T>
          <V g={2}>{ASKS.map((x) => <Line key={x.id} title={x.label} onPress={() => { setQ(x.id); setPage(0); nav.go('read'); }} id={`ask-${x.id}`} />)}<Line title="Something hurts" onPress={() => nav.go('hurts')} /></V>
          <T k="small" c="soft">Reading is free. The answers were written by people, not by the app.</T></V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('question')))()} /></Screen>;
    case 'read': return (
      <Screen name="read" still pad={false} room={skin.person} top={<Top onBack={nav.back ?? (() => nav.land('question'))} title={`${page + 1} of 3`} />}
        foot={<><Btn label="This one makes sense to me" onPress={() => { act({ type: 'set', patch: { who: set[page].who } }); nav.go('who'); }} id="choose" /><H between>{page ? <Lnk label="The one before" onPress={() => turn(page - 1)} id="prev" /> : <View />}<Lnk label={page < 2 ? 'Read another' : 'None of these'} onPress={() => (page < 2 ? turn(page + 1) : nav.go('none'))} id="next" /></H></>}>
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: page * wide, y: 0 }} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / wide))} scrollEventThrottle={64} onScroll={(e) => { const at = Math.round(e.nativeEvent.contentOffset.x / wide); if (at !== page && Math.abs(e.nativeEvent.contentOffset.x - at * wide) < 2) setPage(at); }} style={s.fill}>
          {set.map((x, i) => (
            <ScrollView key={x.who} style={{ width: wide }} contentContainerStyle={[s.page, { paddingHorizontal: skin.gutter }]} accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
              <T k="small" c="soft">{ASKS.find((y) => y.id === q)?.label}</T><T k="title" testID={`answer-${i}`}>{x.text}</T><T k="small" c="soft">Written by a trainer, a person. You see who after you choose. Sample text.</T>
            </ScrollView>
          ))}
        </ScrollView>
      </Screen>
    );
    case 'none': return (
      <Screen name="none" top={<Top onBack={nav.back ?? (() => nav.land('read'))} />}>
        <V g={5}><T k="title" head>None of them said it your way.</T><T>Tell us what is still unclear. All three will see it, and whoever can explain it writes back.</T>
          {mine ? <V g={4}><T k="lead">{`“${mine}”`}</T><T c="soft">Sent. This costs nothing, and you’ll find new answers here in a day or two.</T><H g={5} wrap><Lnk label="Take it back" onPress={() => setMine(null)} id="take-back" /><Lnk label="Back to the movement" onPress={() => nav.land('move')} id="to-move" /></H></V>
            : <V g={3}><Field placeholder="What I still don’t get is…" onSend={setMine} /><V g={2} style={s.start}><Lnk label="I need to see it, not read it" onPress={() => { act({ type: 'set', patch: { way: 'call', who: 'b' } }); nav.go('agree'); }} id="see-it" /><Fold label="Go through it with Form’s coach, the app" id="to-app"><V g={3}><By who="app" note="The app, not a person. Free" size={px.discSmall} /><T>Stand a hand’s width from a wall, facing away. Reach back with your hips until they touch it. That is the whole bend.</T><Lnk label="Back to the movement" onPress={() => nav.land('move')} id="app-done" /></V></Fold></V></V>}</V>
      </Screen>
    );
    case 'who': return (
      <Screen name="who" top={<Top onBack={nav.back ?? (() => nav.land('read'))} />} foot={kept ? undefined : <Btn label="Keep these words as my cue" onPress={() => { act({ type: 'keep', id: 'cue' }); nav.land('kept'); }} id="keep" />}>
        <V g={5}>
          <Enter><V g={3}><H between><Disc who={chosen.who} size={px.discBig} /><Tag>Sample trainer</Tag></H><T k="title" head>{`${who.name} wrote that.`}</T><T>{`Mostly teaches ${who.works.toLowerCase()}. ${who.style}.`}</T></V></Enter>
          {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('waiting')} /> : null}
          <T c="soft">Keeping their words is free. If you’d like more of their time, choose how.</T>
          <V>{WAYS.map((w) => <Line key={w.id} title={w.name} detail={`${w.what}. ${w.when}`} right={<T k="small">{example(w.price)}</T>} onPress={() => { act({ type: 'set', patch: { way: w.id } }); nav.go('agree'); }} id={`way-${w.id}`} />)}</V>
          <Fold label="How answers and trainers are checked"><Checks version={6} /></Fold>
        </V>
      </Screen>
    );
    case 'agree': return (
      <Screen name="agree" top={<Top onBack={nav.back ?? (() => nav.land('who'))} />} foot={<Btn label={`Yes, ${example(way.price)}`} onPress={() => { act({ type: 'agree' }); act({ type: 'book' }); nav.land('waiting'); }} id="book" />}>
        <V g={6}><T k="title" head>{`${way.name} with ${who.name}`}</T>
          <V g={3}><T k="lead">{`${way.what}. ${way.when}, ${way.long}.`}</T><T k="lead">{`${example(way.price)}, and you pay when it has happened.`}</T><T k="lead">{`${way.cancel}.`}</T></V>
          <V><T k="head" head>They will know</T><T>Which explanation you chose, and the question you picked.</T><Shares api={api} ids={['sets', 'note']} /></V></V>
      </Screen>
    );
    case 'waiting': return (
      <Screen name="waiting" room={skin.person} foot={<Later label={`${who.name} answers`} onPress={() => { act({ type: 'answer' }); nav.land('reply'); }} />}>
        <V g={5} style={s.calm}><Disc who={chosen.who} size={px.discBig} /><T k="title" head>{`${whenOf(a)}, with ${who.name}.`}</T>
          {way.id === 'message' ? sent ? <T k="lead">{`“${sent}”`}</T> : <Field placeholder="Write your question" onSend={setSent} /> : <T>We’ll remind you an hour before.</T>}
          {a.undo ? <Undo api={api} /> : null}
          <V>{way.id === 'call' || way.id === 'visit' ? <Lnk label="Choose another time" onPress={() => act({ type: 'move', slot: a.slot === 'fri' ? 'sat' : 'fri' })} id="move" /> : null}<Lnk label="Cancel" onPress={() => { act({ type: 'cancel' }); nav.land('who'); }} id="cancel" /></V></V>
      </Screen>
    );
    case 'reply': return (
      <Screen name="reply" top={<Top onBack={nav.back ?? (() => nav.land('move'))} />} foot={<Btn label="Keep this as my cue" onPress={() => { act({ type: 'keep', id: 'cue' }); nav.land('kept'); }} id="keep" />}>
        <V g={5}><By who={chosen.who} right={<Tag>Sample</Tag>} /><T k="lead">{chosen.text}</T><T k="lead">Try it three times without the bar first. If it feels the same with the bar, you have it.</T><Grow />
          <Field placeholder={`Ask ${who.name} once more, free`} onSend={(x) => { setSent(x); nav.land('waiting'); }} />
          <Lnk label="Not what I hoped for" onPress={() => { act({ type: 'swap', who: set.find((x) => x.who !== chosen.who)?.who }); setPage(0); nav.go('read'); }} id="not-good" /><T k="small" c="soft">You get the price back and can choose one of the other two.</T></V>
      </Screen>
    );
  }
}
const s = StyleSheet.create({ fill: { flex: 1 }, hero: { borderBottomLeftRadius: px.corner, borderBottomRightRadius: px.corner }, under: { paddingTop: sp(5) }, page: { flexGrow: 1, justifyContent: 'center', gap: sp(5), paddingVertical: sp(4) }, start: { alignItems: 'flex-start' }, calm: { paddingTop: sp(12) } });
