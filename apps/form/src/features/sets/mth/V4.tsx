// 4. Standard. Coach knows when to stop. The app's coach says what it can't do, writes a handover note you can edit, and steps
// out. While a person answers, the whole screen changes tone and the coach stays quiet until you ask it back.
// Learned from a shift change in a ward: a short written handover, so nobody has to tell their story twice.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ADVICE, change, example, trainerOf, useAsk, wayOf, WAYS, type Ask, type Piece, type Trainer } from './data';
import { AppMark, Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Icon, Later, Line, Lnk, Screen, T, Top, Undo, useNav, V } from './kit';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['chat', 'offer', 'note', 'how', 'agree', 'person', 'reply', 'back', 'unfit', 'late', 'hurts'] as const;
type At = (typeof states)[number];
type Talk = { from: 'you' | 'app' | Trainer; text: string };
const FIRST: readonly Talk[] = [{ from: 'app', text: 'Today has a movement you haven’t done before: the Romanian deadlift. Want to go through it?' }];
const EXPLAINED: readonly Talk[] = [...FIRST, { from: 'you', text: 'I don’t get how to bend.' }, { from: 'app', text: 'Push your hips back and let the bar slide down your thighs. Your knees stay almost still.' }];
const STUCK: readonly Talk[] = [...EXPLAINED, { from: 'you', text: 'I tried. My back goes round.' }, { from: 'app', text: 'I can explain this again, but I’m an app and I can’t see you move. A trainer can. Shall I bring one in?' }];
const LINES = [{ id: 'who', text: 'Coming back after a few years off' }, { id: 'what', text: 'Romanian deadlift, first time today, 30 kg' }, { id: 'tried', text: 'Tried “hips back”. Back still rounds near the floor' }, { id: 'like', text: 'Prefers short explanations' }] as const;
const begin = (at?: string): Partial<Ask> => ({ need: 'back', who: 'a', ...(at === 'person' || at === 'late' ? { agreed: 6, status: 'booked' as const } : at === 'reply' || at === 'unfit' ? { agreed: 6, status: 'answered' as const } : at === 'back' ? { agreed: 6, status: 'answered' as const, kept: ['cue', 'kg'] as const } : {}) });

export function V4({ start }: { start?: string }) {
  const nav = useNav<At>('chat', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin();
  const [talk, setTalk] = useState<readonly Talk[]>(nav.at === 'chat' ? FIRST : STUCK), [off, setOff] = useState<readonly string[]>([]), [mine, setMine] = useState<readonly string[]>([]), [asked, setAsked] = useState<readonly string[]>([]), [ready, setReady] = useState(false);
  const who = trainerOf(a.who), way = wayOf(a.way), advice = ADVICE.back, human = ['person', 'reply', 'late', 'unfit'].includes(nav.at);
  const say = (text: string) => { if (talk.length <= 1) setTalk(EXPLAINED); else { setTalk([...talk, { from: 'you', text }, STUCK[STUCK.length - 1]]); nav.go('offer'); } };

  /** Back with the app: the cue and weight as they are now, and whose they are. */
  const settled = (): Talk => { const c = a.kept.includes('cue') ? `Your cue is “${change(a, 'cue').after.replace(/\.$/, '')}”, from ${who.name}` : `Your cue is “${change(a, 'cue').before.replace(/\.$/, '')}”, from me`; return { from: 'app', text: `${c}, at ${a.kept.includes('kg') ? change(a, 'kg').after : change(a, 'kg').before}. I’ll remind you while you train.` }; };
  const ask = (text: string) => { setReady(true); setTalk([...(ready ? talk : [settled()]), { from: 'you', text }, { from: 'app', text: 'I can go through the cue with you. If you want eyes on your movement, a person is better.' }]); nav.land('chat'); };
  const bubble = (m: Talk, i: number) => {
    const you = m.from === 'you', person = m.from !== 'you' && m.from !== 'app';
    return (
      <Enter key={`${i}-${m.text.slice(0, 12)}`} style={you ? s.you : s.them}>
        <H g={2.5} top style={you ? s.end : null}>
          {you ? null : person ? <Disc who={m.from as Trainer} size={px.discSmall} /> : <AppMark size={px.discSmall} />}
          <View style={[s.bubble, { backgroundColor: you ? skin.ink : person ? skin.raised : skin.quiet }]}><T c={you ? 'on' : 'ink'}>{m.text}</T></View>
        </H>
      </Enter>
    );
  };
  if (nav.at === 'hurts') return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('offer')))()} /></Screen>;

  if (human) return (
    <Screen name={nav.at} room={skin.person}
      top={<V g={2} style={[s.head, { paddingHorizontal: skin.gutter }]}><By who={who.id} note={nav.at === 'person' ? 'A person. Reading your note' : nav.at === 'late' ? 'A person. Not here yet' : 'A person, writing to you'} right={<Lnk label="Leave" onPress={() => nav.go('unfit')} id="leave" />} /><H g={2}><AppMark size={px.icon} /><T k="small" c="soft">Form’s coach has stepped out and isn’t answering.</T></H></V>}
      foot={nav.at === 'reply' ? <><H g={2} wrap><Chip fill={skin.raised} label="That helps. I’m done" role="button" onPress={() => { act({ type: 'keep-all' }); act({ type: 'clear-undo' }); nav.land('back'); }} id="done" /><Chip fill={skin.raised} label="Say it another way" role="button" onPress={() => setAsked([...asked, 'Can you say it another way?'])} id="another" /></H><Field placeholder={`Write to ${who.name}`} onSend={(x) => setAsked([...asked, x])} /></>
        : nav.at === 'person' ? <Later label="the reply arrives" onPress={() => { act({ type: 'answer' }); nav.land('reply'); }} /> : undefined}>
      <V g={3}>
        {nav.at === 'person' ? (
          <V g={3} style={s.gap}><T k="title" head>{`${who.name} has your note`}</T><T>{`${way.when}. You can close the app. It will be here and on Today.`}</T><V g={1}>{[...LINES.filter((l) => !off.includes(l.id)).map((l) => l.text), ...mine].map((x) => <T key={x} k="small" c="soft">{x}</T>)}</V>
            <H wrap g={4}><Lnk label="Cancel, nothing to pay" onPress={() => { act({ type: 'cancel' }); nav.land('offer'); }} id="cancel" /><Lnk label="If nobody answers" onPress={() => nav.go('late')} id="to-late" /></H></V>
        ) : null}
        {nav.at === 'late' ? (
          <V g={3} style={s.gap}><T k="title" head>No answer today</T><T>{`${who.name} hasn’t replied by the evening, so you don’t pay. Your note is still written.`}</T>
            <Btn label="Pass my note to Trainer B, free" onPress={() => { act({ type: 'swap', who: 'b' }); act({ type: 'agree', price: 0 }); act({ type: 'book' }); nav.land('person'); }} id="pass-on" /><Btn kind="quiet" label="Go back to the app’s coach" onPress={() => { act({ type: 'cancel' }); nav.land('offer'); }} id="to-app" /></V>
        ) : null}
        {nav.at === 'reply' ? (
          <V g={3} style={s.gap}>
            {bubble({ from: who.id, text: 'Hello. I read your note, so no need to explain again.' }, 0)}{bubble({ from: who.id, text: advice.say }, 1)}{bubble({ from: who.id, text: `I’d also go down to ${advice.kg} kg for two weeks. ${advice.why}` }, 2)}
            {asked.map((x, i) => <V key={`${i}${x}`} g={3}>{bubble({ from: 'you', text: x }, i + 3)}{bubble({ from: who.id, text: 'Sample reply: put your hands on your hips and bow, like greeting someone. Stop when your back would have to help. That is your lowest point.' }, i + 30)}</V>)}
          </V>
        ) : null}
        {nav.at === 'unfit' ? (
          <V g={2} style={s.gap}><T k="title" head>Not the right person?</T><T>That happens. They aren’t told why, only that you moved on.</T>
            <Line title="Pass my note to someone else" detail="Free. You don’t start over" onPress={() => { act({ type: 'swap', who: 'c' }); act({ type: 'agree', price: 0 }); act({ type: 'book' }); nav.land('person'); }} id="someone-else" />
            <Line title="Try a live call instead" detail={`${example(12)} more. You move, they watch`} onPress={() => { act({ type: 'set', patch: { way: 'call' } }); nav.land('agree'); }} id="to-call" />
            <Line title="Stop and get my money back" detail="The app’s coach comes back" onPress={() => { act({ type: 'cancel' }); nav.land('offer'); }} id="refund" />
            <Lnk label="Stay with this conversation" onPress={() => nav.land(a.status === 'answered' ? 'reply' : 'person')} id="stay" /></V>
        ) : null}
      </V>
    </Screen>
  );

  const pieces: readonly Piece[] = ['cue', 'kg', 'pace'];
  return (
    <Screen name={nav.at === 'chat' || nav.at === 'offer' ? 'talk' : nav.at} tabs="coach" end={nav.at === 'chat' || nav.at === 'offer'}
      top={<View style={[s.head, { paddingHorizontal: skin.gutter }]}><By who="app" /></View>}
      foot={nav.at === 'chat' && ready ? <><H g={2} wrap><Chip role="button" label={`Read ${who.name} again`} onPress={() => nav.go('reply')} id="read-again" /><Chip role="button" label="I’m still unsure" onPress={() => { setReady(false); setTalk([...talk, { from: 'you', text: 'I’m still unsure.' }, STUCK[STUCK.length - 1]]); nav.go('offer'); }} id="still-unsure" /></H><Field placeholder="Ask about this workout" onSend={ask} /></>
        : nav.at === 'chat' ? <><H g={2} wrap>{talk.length <= 1 ? <Chip role="button" label="I don’t get how to bend" onPress={() => setTalk(EXPLAINED)} id="say-1" /> : <><Chip role="button" label="My back goes round" onPress={() => say('I tried. My back goes round.')} id="say-2" /><Chip role="button" label="Got it" onPress={() => setTalk([...talk, { from: 'you', text: 'Got it.' }, { from: 'app', text: 'Good. The cue is on your set screen.' }])} id="got-it" /></>}</H><Field placeholder="Ask about this workout" onSend={say} /></>
        : nav.at === 'offer' ? <><H g={2} wrap><Chip role="button" label="Bring in a person" onPress={() => nav.go('note')} id="bring" /><Chip role="button" label="Explain it once more" onPress={() => setTalk([...talk, { from: 'you', text: 'Explain it once more.' }, { from: 'app', text: 'Stand a hand’s width from a wall, facing away. Reach back with your hips until they touch it. That is the whole movement.' }])} id="once-more" /><Chip role="button" label="It hurts" onPress={() => nav.go('hurts')} id="hurts-chip" /></H><Field placeholder="Or tell me more" onSend={(x) => setTalk([...talk, { from: 'you', text: x }, { from: 'app', text: 'I’ve added that to the note for the trainer.' }])} /></>
        : nav.at === 'note' ? <Btn label="This is right" onPress={() => nav.go('how')} id="note-ok" /> : nav.at === 'agree' ? <Btn label={`Bring in ${who.name} for ${example(way.price)}`} onPress={() => { act({ type: 'agree' }); act({ type: 'book' }); nav.land('person'); }} id="book" />
        : nav.at === 'back' ? <Field placeholder="Ask about this workout" onSend={ask} /> : undefined}>
      <V g={3} style={s.gap}>
        {nav.at === 'chat' || nav.at === 'offer' ? <>{talk.map(bubble)}{a.undo && a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('person')} /> : null}</> : null}
        {nav.at === 'note' ? (
          <V g={3}>
            <V g={1}><T k="title" head>What I’ll pass on</T><T c="soft">So you don’t have to explain it again. Take out anything you like.</T></V>
            <V>{LINES.map((l) => { const gone = off.includes(l.id); return (
              <Pressable key={l.id} testID={`line-${l.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: !gone }} onPress={() => setOff(gone ? off.filter((x) => x !== l.id) : [...off, l.id])} style={s.note}>
                <T c={gone ? 'soft' : 'ink'} style={[s.grow, gone && s.struck]}>{l.text}</T><T k="strong" c="go">{gone ? 'Put back' : 'Take out'}</T>
              </Pressable>); })}{mine.map((x) => <T key={x} style={s.note}>{x}</T>)}</V>
            <Field placeholder="Add something in your own words" onSend={(x) => setMine([...mine, x])} />
            <T k="small" c="soft">They see this note and nothing else: no body details, no other workouts, no name.</T>
          </V>
        ) : null}
        {nav.at === 'how' ? (
          <V g={2}>{bubble({ from: 'app', text: 'How would you like to talk to them?' }, 0)}
            <V>{WAYS.map((w) => <Line key={w.id} title={w.name} detail={`${w.what}. ${w.when}`} right={<T k="strong">{example(w.price)}</T>} onPress={() => { act({ type: 'set', patch: { way: w.id } }); nav.go('agree'); }} id={`way-${w.id}`} />)}</V></V>
        ) : null}
        {nav.at === 'agree' ? (
          <V g={4}>
            {bubble({ from: 'app', text: a.who === 'a' ? `${who.name} fits your note best. ${who.works}.` : `${who.name} could help too. ${who.works}.` }, 0)}
            <V g={3} style={[s.terms, { backgroundColor: skin.person, borderRadius: skin.radius }]}>
              <By who={who.id} right={<Lnk label="Someone else" onPress={() => act({ type: 'swap' })} id="swap" />} /><T>{who.style}.</T>
              <H between top><T k="strong">{way.name}</T><T k="small" style={s.right}>{way.when}</T></H><H between><T k="strong">Price</T><T k="strong">{example(way.price)}</T></H><H between top><T k="strong">Cancelling</T><T k="small" style={s.right}>{way.cancel}</T></H>
              <Fold label="How trainers are checked"><Checks version={4} /></Fold>
            </V>
            <Lnk label="Choose another way" onPress={() => nav.go('how')} id="ways" />
          </V>
        ) : null}
        {nav.at === 'back' ? (
          <V g={3}>
            {bubble({ from: 'app', text: `I’m back. ${who.name} has left, and I’ll use their words from now on. This is what changed:` }, 0)}
            <V>{pieces.map((id) => { const c = change(a, id), on = a.kept.includes(id); return <Line key={id} title={on ? c.after : c.before} detail={`${c.name} · ${on ? `from ${who.name}` : 'as before'}`} right={<Lnk label={on ? 'Undo' : 'Use it'} onPress={() => act({ type: on ? 'leave' : 'keep', id })} id={`toggle-${id}`} />} />; })}</V>
            <Btn kind="quiet" label="Use these today" onPress={() => { setReady(true); setTalk([settled()]); nav.land('chat'); }} id="to-move" />
            <Pressable testID="reread" accessibilityRole="button" onPress={() => nav.go('reply')} style={s.note}><Disc who={who.id} size={px.discSmall} /><T k="strong" c="go" style={s.grow}>{`Read ${who.name}’s messages again`}</T><Icon name="chevron-right" size={px.iconSmall} color={skin.go} /></Pressable>
          </V>
        ) : null}
      </V>
    </Screen>
  );
}
const s = StyleSheet.create({
  head: { paddingVertical: sp(2) }, gap: { paddingTop: sp(3) }, grow: { flex: 1 }, you: { alignSelf: 'flex-end', maxWidth: px.most }, them: { alignSelf: 'flex-start', maxWidth: px.nearly }, end: { justifyContent: 'flex-end' }, bubble: { flexShrink: 1, borderRadius: px.cornerIn, paddingHorizontal: sp(4), paddingVertical: sp(3) },
  note: { minHeight: px.target, flexDirection: 'row', alignItems: 'center', gap: sp(3), paddingVertical: sp(2) }, struck: { textDecorationLine: 'line-through' }, terms: { padding: sp(5) }, right: { flexShrink: 1, textAlign: 'right' },
});
