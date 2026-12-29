// 5. Refined. One person who follows along. You finish one sentence about yourself, meet one trainer who fits it, and from then
// on they read your week and write to you every Sunday. No chat to keep up with. Changes sit inside the note, where they are said.
// Learned from a teacher's written comments on homework: regular, considered, and in the place they are about.
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { example, planNow, SHARES, trainerOf, useAsk, WAYS, type Ask, type Piece, type Share, type Trainer } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Later, Line, Lnk, Screen, Sheet, Switch, T, Tag, Top, Undo, useNav, V } from './kit';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['today', 'sentence', 'meet', 'terms', 'started', 'note', 'late', 'sundays', 'hurts'] as const;
type At = (typeof states)[number];
const MONTH = 40;
const BLANKS = {
  back: { options: ['a few months', 'a few years', 'a very long time'], ask: 'How long have you been away from it?' },
  where: { options: ['at home', 'in a gym', 'in both'], ask: 'Where do you train?' },
  want: { options: ['learn the new movements', 'know I’m doing it right', 'keep going this time'], ask: 'What would you like help with?' },
  how: { options: ['gently', 'plainly', 'in detail'], ask: 'How should they write to you?' },
} as const;
type Blank = keyof typeof BLANKS;
/** One person is suggested, and the reason is always something you said. */
const FIT: Record<string, Trainer> = { 'a few months': 'b', 'a few years': 'a', 'a very long time': 'c' };
const begin = (at?: string): Partial<Ask> => ({ need: 'feel', shares: ['sets', 'plan'], ...(at && !['today', 'sentence', 'hurts'].includes(at) ? { who: 'a' as const } : {}), ...(at === 'started' || at === 'late' ? { agreed: MONTH, status: 'booked' as const } : at === 'note' ? { agreed: MONTH, status: 'answered' as const } : at === 'sundays' ? { agreed: MONTH, status: 'answered' as const, kept: ['cue', 'kg'] as const } : {}) });

export function V5({ start }: { start?: string }) {
  const nav = useNav<At>('today', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { fontScale } = useTextScale();
  const [said, setSaid] = useState<Record<Blank, string | null>>(nav.at === 'today' || nav.at === 'sentence' ? { back: null, where: null, want: null, how: null } : { back: 'a few years', where: 'at home', want: 'know I’m doing it right', how: 'plainly' });
  const [open, setOpen] = useState<Blank | null>(nav.at === 'sentence' || nav.at === 'today' ? 'back' : null), [sheet, setSheet] = useState<'other' | 'write' | 'change' | null>(null), [wrote, setWrote] = useState<string | null>(null), [paused, setPaused] = useState(false);
  const who = trainerOf(a.who), full = Object.values(said).every(Boolean), plan = planNow(a), following = a.status === 'booked' || a.status === 'answered';
  const answer = (id: Blank, x: string) => { const next = { ...said, [id]: x }; setSaid(next); const left = (Object.keys(BLANKS) as Blank[]).find((k) => !next[k]); setOpen(left ?? null); if (id === 'back') act({ type: 'set', patch: { who: FIT[x] } }); };

  const lead = { fontFamily: skin.display, fontSize: skin.type.lead[0] * Math.min(fontScale, px.big), lineHeight: skin.type.lead[1] * 1.3 * Math.min(fontScale, px.big), color: skin.ink };
  const blank = (id: Blank) => <Text testID={`blank-${id}`} accessibilityRole="button" accessibilityLabel={said[id] ?? `Blank. ${BLANKS[id].ask}`} onPress={() => setOpen(id)} style={[{ color: said[id] ? skin.go : skin.soft, textDecorationLine: said[id] ? 'underline' : 'none' }, open === id && { backgroundColor: skin.person }]}>{said[id] ?? '_'.repeat(9)}</Text>;
  /** A change the trainer proposes, inside the sentence that explains it. */
  const offer = (id: Piece, words: string) => {
    const on = a.kept.includes(id), left = a.left.includes(id);
    return (
      <V g={1} style={[s.offer, { backgroundColor: skin.person, borderRadius: skin.radius }]}>
        <T k="strong">{words}</T>
        {on || left ? <H between><T k="small" c="soft">{on ? 'In your plan from Monday' : 'Left as it was'}</T><Lnk label="Undo" onPress={() => act({ type: 'reset', to: { ...a, kept: a.kept.filter((x) => x !== id), left: a.left.filter((x) => x !== id), undo: null } })} id={`undo-${id}`} /></H>
          : <H g={5}><Lnk label="Use this" onPress={() => { act({ type: 'keep', id }); }} id={`use-${id}`} /><Lnk label="Leave it" onPress={() => { act({ type: 'leave', id }); }} id={`leave-${id}`} /></H>}
      </V>
    );
  };

  switch (nav.at) {
    case 'today': return (
      <Screen name="today" tabs="today">
        <V g={8} style={s.first}>
          <V g={2}><T k="title" head>Good morning.</T><T c="soft">Wednesday. Full-body strength, 35 minutes, whenever you like.</T></V>
          <Btn label="See today’s workout" kind={following ? 'go' : 'quiet'} onPress={() => setSheet('other')} id="workout" />
          {following ? (
            <V g={2}><By who={who.id} note={a.status === 'booked' ? 'A person. Writes to you on Sunday' : 'A person. Wrote to you on Sunday'} /><Lnk label={a.status === 'booked' ? 'What happens until then' : 'Read it'} onPress={() => nav.go(a.status === 'booked' ? 'started' : 'note')} id="open-person" /></V>
          ) : (
            <V g={2}><T k="head" head>The Romanian deadlift is new this week.</T><T>If you’d rather not work it out alone, a trainer can follow along and write to you every Sunday.</T><Lnk label="Find someone to follow along" onPress={() => nav.go('sentence')} id="find" /></V>
          )}
          {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.go('sundays')} /> : null}
        </V>
        <Sheet open={sheet === 'other'} onClose={() => setSheet(null)} title="Today"><V g={1}><Line title="Back squat" detail="3 × 10 at 40 kg" /><Line title="Bent-over row" detail="3 × 12 at 30 kg" /><Line title="Romanian deadlift" detail={`3 × 10 at ${plan.kg} kg. ${plan.cue}`} /></V></Sheet>
      </Screen>
    );
    case 'sentence': return (
      <Screen name="sentence" top={<Top onBack={nav.back ?? (() => nav.land('today'))} />} foot={full ? <Btn label="Who would suit me?" onPress={() => nav.go('meet')} id="to-meet" /> : undefined}>
        <V g={6}>
          <T k="small" c="soft">Finish the sentence</T>
          <Text allowFontScaling={false} style={lead}>I’m coming back after {blank('back')}. I train {blank('where')}, I’d like to {blank('want')}, and I like it when people tell me things {blank('how')}.</Text>
          {open ? <Enter key={open}><V g={3}><T k="strong">{BLANKS[open].ask}</T><V g={2} style={s.start}>{BLANKS[open].options.map((x, i) => <Chip key={x} label={x} on={said[open] === x} onPress={() => answer(open, x)} id={`${open}-${i}`} />)}</V></V></Enter> : <T c="soft">Tap any answer to change it.</T>}
          <Lnk label="Something hurts" onPress={() => nav.go('hurts')} />
        </V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('sentence')))()} /></Screen>;
    case 'meet': return (
      <Screen name="meet" top={<Top onBack={nav.back ?? (() => nav.land('sentence'))} />} foot={<Btn label={`Go on with ${who.name}`} onPress={() => nav.go('terms')} id="to-terms" />}>
        <V g={5} key={who.id}>
          <Enter><V g={4}><H between><Disc who={who.id} size={px.discBig} /><Tag>Sample trainer</Tag></H><T k="title" head>{`We’d suggest ${who.name}.`}</T>
            <T>{`You said ${said.back ?? 'a few years'}. They mostly teach ${who.works.toLowerCase()}. You wanted it told ${said.how ?? 'plainly'}: ${who.style.toLowerCase()}.`}</T></V></Enter>
          <Fold label="Why you can trust them" start><Checks version={5} /></Fold>
          <V><Lnk label="Suggest someone else" onPress={() => act({ type: 'swap' })} id="swap" /><Lnk label="I only have one question" onPress={() => setSheet('other')} id="one-question" /></V>
        </V>
        <Sheet open={sheet === 'other'} onClose={() => setSheet(null)} title="Just this once"><T c="soft">{`${who.name} can also help a single time.`}</T>{WAYS.map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} onPress={() => { act({ type: 'set', patch: { way: w.id } }); act({ type: 'agree' }); act({ type: 'book' }); setSheet(null); nav.land('started'); }} id={`way-${w.id}`} />)}</Sheet>
      </Screen>
    );
    case 'terms': return (
      <Screen name="terms" top={<Top onBack={nav.back ?? (() => nav.land('meet'))} />} foot={<Btn label="Start with the first note" onPress={() => { act({ type: 'agree', price: MONTH }); act({ type: 'book' }); nav.land('started'); }} id="book" />}>
        <V g={6}>
          <T k="title" head>Before you say yes</T>
          <V g={3}><T k="lead">{`${who.name} reads your week and writes to you every Sunday.`}</T><T k="lead">The first note costs nothing. After that it is {example(MONTH)} a month.</T><T k="lead">You can stop on any day. There is nothing to send back or explain.</T></V>
          <V><T k="head" head>What they may read each week</T>{(['sets', 'plan', 'history', 'note'] as const).map((id: Share) => <Switch key={id} id={`share-${id}`} label={SHARES[id].label} on={a.shares.includes(id)} onPress={() => act({ type: 'share', id })} />)}</V>
        </V>
      </Screen>
    );
    case 'started': return (
      <Screen name="started" room={skin.person} foot={<><Later label="Sunday evening" onPress={() => { act({ type: 'answer' }); nav.go('note'); }} /><Btn kind="plain" label="Back to Today" onPress={() => nav.land('today')} id="to-today" /></>}>
        <V g={5} style={s.calm}>
          <Disc who={who.id} size={px.discBig} />
          <T k="title" head>{a.agreed === MONTH ? `${who.name} writes to you on Sunday.` : `${who.name} has your request.`}</T>
          <T>{wrote ? `They’ll also read what you wrote: “${wrote}”` : 'Train as usual until then. If a question comes up, write it down here and they will read it with your week.'}</T>
          {wrote ? <Lnk label="Take my note back" onPress={() => setWrote(null)} id="unwrite" /> : <Field placeholder="I wondered about…" onSend={setWrote} />}
          <T k="small" c="soft">For a quick question during a workout, Form’s coach, the app, is still there.</T>
          <Lnk label="What if Sunday passes?" onPress={() => nav.go('late')} id="to-late" />
        </V>
      </Screen>
    );
    case 'late': return (
      <Screen name="late" top={<Top onBack={nav.back ?? (() => nav.land('today'))} />} foot={<Btn label="Wait until Tuesday" onPress={() => nav.land('today')} id="wait" />}>
        <V g={5} style={s.first}><T k="title" head>No note came this Sunday.</T><T>{`${who.name} hasn’t written. This week is free, and we have let them know you are waiting.`}</T><T>Your plan stays the same, so you can train as usual.</T>
          <V><Lnk label="Ask someone else to step in" onPress={() => { act({ type: 'swap' }); nav.go('meet'); }} id="step-in" /><Lnk label="Stop here" onPress={() => { act({ type: 'cancel' }); nav.land('today'); }} id="stop" /></V></V>
      </Screen>
    );
    case 'note': return (
      <Screen name="note" top={<Top onBack={nav.back ?? (() => nav.land('today'))} />} foot={<Btn label="Done reading" onPress={() => { act({ type: 'clear-undo' }); nav.land('sundays'); }} id="done" />}>
        <V g={5}>
          <By who={who.id} note="A person. Sunday, 11 October" right={<Tag>Sample</Tag>} />
          <T k="lead">You did three workouts in your first full week. That is the part most people find hardest.</T>
          <T k="lead">On the Romanian deadlift your last set was slower than the first two. You wrote that you feel it in your lower back more than your legs.</T>
          <T k="lead">Think of the stretch down the back of your thighs. When it stops growing, you are low enough.</T>
          {offer('cue', 'New cue: “Feel the back of your thighs.”')}
          <T k="lead">I’d also take some weight off for two weeks, so the stretch is easier to notice.</T>
          {offer('kg', `From 30 kg to ${20} kg`)}
          <T k="lead">Leave everything else as it is. If your back starts to hurt, stop and see a doctor or physiotherapist first.</T>
          <T k="lead">Until next Sunday.</T>
          <Field placeholder={`Write back to ${who.name}`} onSend={(x) => { setWrote(x); nav.go('started'); }} />
        </V>
      </Screen>
    );
    case 'sundays': return (
      <Screen name="sundays" tabs="coach" onTab={(id) => { if (id === 'today') nav.go('today'); }} foot={<Btn kind="quiet" label={`Write to ${who.name}`} onPress={() => setSheet('write')} id="write" />}>
        <V g={6} style={s.first}>
          <V g={3}><T k="title" head>{`Sundays with ${who.name}`}</T><By who={who.id} note={paused ? 'A person. Paused, nothing to pay' : `A person. ${example(MONTH)} a month`} /></V>
          {a.undo ? <Undo api={api} /> : null}
          <V g={4}>
            {[['18 October', 'Comes this Sunday', false], ['11 October', a.kept.length ? `You took ${a.kept.length === 1 ? 'one change' : 'two changes'}: ${plan.cue}${a.kept.includes('kg') ? ` ${plan.kg} kg.` : ''}` : 'You left your plan as it was', true]].map(([when, what, can]) => (
              <Pressable key={String(when)} testID={`sunday-${String(when).slice(0, 2)}`} disabled={!can} accessibilityRole="button" onPress={() => nav.go('note')} style={s.sunday}><T k="head">{String(when)}</T><T c="soft">{String(what)}</T>{can ? <T k="strong" c="go">Read again</T> : null}</Pressable>
            ))}
          </V>
          <T k="small" c="soft">In between, Form’s coach uses the cues you accepted. It is the app and never writes in their name.</T>
          <Lnk label="Pause, change or stop" onPress={() => setSheet('change')} id="change" />
        </V>
        <Sheet open={sheet === 'write'} onClose={() => setSheet(null)} title={`To ${who.name}`}><V g={3}><T c="soft">They read it before Sunday’s note.</T><H g={2} wrap>{['It felt better this week', 'I skipped a workout', 'Too easy now'].map((x) => <Chip key={x} role="button" label={x} onPress={() => { setWrote(x); setSheet(null); nav.go('started'); }} />)}</H><Field placeholder="In your own words" onSend={(x) => { setWrote(x); setSheet(null); nav.go('started'); }} /></V></Sheet>
        <Sheet open={sheet === 'change'} onClose={() => setSheet(null)} title="Pause, change or stop"><V>
          <Line title={paused ? 'Start again' : 'Pause for a few weeks'} detail="No notes, nothing to pay" onPress={() => { setPaused(!paused); setSheet(null); }} id="pause" />
          <Line title="I’d like someone else" detail="They get your sentence, not the old notes" onPress={() => { act({ type: 'swap' }); setSheet(null); nav.go('meet'); }} id="other-person" />
          <Line title="Stop" detail="Your cue and weight stay in your plan" onPress={() => { act({ type: 'cancel' }); setSheet(null); nav.land('today'); }} id="end" />
        </V></Sheet>
      </Screen>
    );
  }
}
const s = StyleSheet.create({ first: { paddingTop: sp(6) }, start: { alignItems: 'flex-start' }, offer: { paddingHorizontal: sp(5), paddingTop: sp(4), paddingBottom: sp(1) }, calm: { paddingTop: sp(12) }, sunday: { gap: sp(1), minHeight: px.target } });
