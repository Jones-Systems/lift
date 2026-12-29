// 7. Refined. Meet once, in person. The app notices a movement you keep leaving out and suggests an hour with someone in the
// same room. The whole visit is one page: before it is the plan for the morning, on the day the phone goes quiet, and afterwards
// the same page holds what they wrote down for you.
// Learned from the visit summary a good clinic hands you: what will happen, then what was said, on one sheet.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { change, example, MOVE, trainerOf, useAsk, WAYS, type Ask, type Piece, type Trainer } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Icon, Later, Line, Lnk, Screen, Shares, Sheet, T, Tag, Top, Undo, useNav, V } from './kit';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['plan', 'where', 'who', 'page', 'booked', 'day', 'off', 'after', 'later', 'hurts'] as const;
type At = (typeof states)[number];
type Place = 'gym' | 'studio' | 'park' | 'home';
const PLACES: readonly { id: Place; name: string; what: string; who: readonly Trainer[] }[] = [
  { id: 'gym', name: 'At your gym', what: 'You know the bars, and other people are around', who: ['a', 'c'] },
  { id: 'studio', name: 'At their studio', what: 'Quiet, with a front desk. About 15 minutes away', who: ['c'] },
  { id: 'park', name: 'Outside, in a park', what: 'Bands instead of a bar. Moves if it rains', who: ['b'] },
  { id: 'home', name: 'At your home', what: 'From the second visit on', who: [] },
];
const QUESTIONS = ['Is my back flat?', 'How far down for me?', 'Which weight to start with?', 'What can I do at home instead?'];
const begin = (at?: string): Partial<Ask> => ({ way: 'visit', need: 'depth', slot: 'sat', shares: ['note', 'sets'], ...(at && ['page', 'booked', 'day', 'off', 'after', 'later'].includes(at) ? { who: 'c' as const } : {}), ...(at === 'booked' || at === 'day' || at === 'off' ? { agreed: 45, status: 'booked' as const } : at === 'after' ? { agreed: 45, status: 'answered' as const } : at === 'later' ? { agreed: 45, status: 'answered' as const, kept: ['cue', 'kg'] as const } : {}) });

export function V7({ start }: { start?: string }) {
  const nav = useNav<At>('plan', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin();
  const [place, setPlace] = useState<Place>('gym'), [asks, setAsks] = useState<readonly string[]>([QUESTIONS[0], QUESTIONS[1]]), [sheet, setSheet] = useState<'other' | 'change' | null>(null), [late, setLate] = useState(false), [again, setAgain] = useState<string | null>(null);
  const who = trainerOf(a.who), spot = PLACES.find((p) => p.id === place) ?? PLACES[0], hour = a.slot === 'fri' ? ['7:20', '7:30', '7:40', '8:10', '8:15'] : ['9:50', '10:00', '10:10', '10:40', '10:45'], date = a.slot === 'fri' ? 'Friday' : 'Saturday';
  const step = (time: string, title: string, body?: ReactNode) => <H g={4} top style={s.step}><T k="strong" c="go" style={s.time}>{time}</T><View style={s.grow}><T k="strong">{title}</T>{typeof body === 'string' ? <T c="soft">{body}</T> : body}</View></H>;
  const morning = (
    <V g={5}>
      {step(hour[0], 'Arrive', place === 'park' ? 'At the main gate. Clothes you can bend in.' : 'At the front desk. Clothes you can bend in.')}
      {step(hour[1], 'Talk first', 'What you’ve done before, and what you’d like.')}
      {step(hour[2], 'The deadlift, slowly', 'Without a bar, then with one. They ask before they touch your shoulder or hip, and you can say no.')}
      {step(hour[3], 'Your questions', <V g={2} style={s.asks}>{asks.map((x) => <T key={x} c="soft">{x}</T>)}</V>)}
      {step(hour[4], 'Done', 'They write down what to remember. You decide what goes into your plan.')}
    </V>
  );
  const waysSheet = <Sheet open={sheet === 'other'} onClose={() => setSheet(null)} title="Without meeting">{WAYS.filter((w) => w.id !== 'visit').map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} onPress={() => { act({ type: 'set', patch: { way: w.id, who: a.who ?? 'a' } }); setSheet(null); nav.go('page'); }} id={`way-${w.id}`} />)}</Sheet>;

  switch (nav.at) {
    case 'plan': case 'later': {
      const later = nav.at === 'later';
      return (
        <Screen name={nav.at} tabs="plan">
          <V g={7} style={s.first}>
            <V g={2}><T k="title" head>{later ? 'Monday' : 'This week'}</T><T c="soft">{later ? 'Full-body strength, 35 minutes' : 'Three workouts. One done, two to go.'}</T></V>
            {later ? (
              <V g={4}><Line title={MOVE.name} detail={`${change(a, 'cue').after} ${a.kept.includes('kg') ? change(a, 'kg').after : change(a, 'kg').before}`} right={<Disc who={who.id} size={px.discSmall} />} /><Undo api={api} /><T c="soft">{`The cue and weight come from ${who.name}, on Saturday. Form’s coach, the app, reminds you of them while you train.`}</T>
                <V><Lnk label="Open the page from Saturday" onPress={() => nav.go('after')} id="reopen" />{again === 'yes' ? <T k="small" c="soft">{`We’ll suggest ${who.name} again in four weeks. Nothing is booked.`}</T> : null}</V></V>
            ) : (
              <V g={4}><V g={1}><Line title="Back squat, bench press, row" detail="As planned" /><Line title={MOVE.name} detail="Left out on Monday, last Friday and last Wednesday" /></V>
                <V g={3} style={[s.notice, { backgroundColor: skin.person, borderRadius: skin.radius }]}><T k="head" head>Some movements are easier to learn with someone in the room.</T><T>One visit of 45 minutes is often enough to stop guessing.</T><Btn label="Meet a trainer once" onPress={() => nav.go('where')} id="meet" /></V>
                {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('booked')} /> : null}
                <V><Lnk label="Swap it for something I know" onPress={() => setSheet('change')} id="swap-move" /><Lnk label="Something hurts" onPress={() => nav.go('hurts')} /></V></V>
            )}
          </V>
          <Sheet open={sheet === 'change'} onClose={() => setSheet(null)} title="Instead of the deadlift"><Line title="Back squat, one more set" detail="You know it, and it also works your thighs and glutes" onPress={() => setSheet(null)} id="extra-squat" /><Line title="Keep the deadlift" onPress={() => setSheet(null)} id="keep-move" /></Sheet>
        </Screen>
      );
    }
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('plan')))()} /></Screen>;
    case 'where': return (
      <Screen name="where" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />}>
        <V g={6}><T k="title" head>Where would you feel at ease?</T>
          <V g={2}>{PLACES.map((p) => p.id === 'home' ? <Line key={p.id} title={p.name} detail={`${p.what}. First visits are where others are around`} /> : <Line key={p.id} title={p.name} detail={p.what} onPress={() => { setPlace(p.id); act({ type: 'set', patch: { who: null } }); nav.go('who'); }} id={`place-${p.id}`} />)}</V>
          <Lnk label="I’d rather not meet" onPress={() => setSheet('other')} id="not-meet" /></V>{waysSheet}
      </Screen>
    );
    case 'who': return (
      <Screen name="who" top={<Top onBack={nav.back ?? (() => nav.land('where'))} />}>
        <V g={6}><V g={1}><T k="title" head>{spot.who.length > 1 ? 'Two people teach there.' : 'One person teaches there.'}</T><T c="soft">Sample trainers. A real page would hold their own words.</T></V>
          {spot.who.map((id) => { const x = trainerOf(id); return <V key={id} g={3}><By who={id} /><T>{`${x.works}. ${x.style}.`}</T><H g={2} wrap>{(['fri', 'sat'] as const).map((d) => <Chip key={d} role="button" label={d === 'fri' ? 'Friday, 7:30 am' : 'Saturday, 10:00 am'} onPress={() => { act({ type: 'set', patch: { who: id, slot: d } }); nav.go('page'); }} id={`time-${id}-${d}`} />)}</H></V>; })}
          <Fold label="How they are checked"><Checks version={7} /></Fold></V>
      </Screen>
    );
    case 'page': return (
      <Screen name="page" top={<Top onBack={nav.back ?? (() => nav.land('who'))} />} foot={<Btn label={`Book it for ${example(45)}`} onPress={() => { act({ type: 'set', patch: { way: 'visit' } }); act({ type: 'agree', price: 45 }); act({ type: 'book' }); nav.land('booked'); }} id="book" />}>
        <V g={6}><V g={2}><T k="title" head>{`${date} with ${who.name}`}</T><T c="soft">{`${spot.name}. ${example(45)}, paid after the visit. Free to change until ${a.slot === 'fri' ? 'Thursday evening' : 'Friday noon'}.`}</T></V>
          {morning}
          <V g={3}><T k="head" head>What do you want to ask?</T><H g={2} wrap>{QUESTIONS.map((x) => <Chip key={x} role="button" label={x} on={asks.includes(x)} onPress={() => setAsks(asks.includes(x) ? asks.filter((y) => y !== x) : [...asks, x])} />)}</H><Field placeholder="Something else" onSend={(x) => setAsks([...asks, x])} /></V>
          <V><T k="head" head>{`What ${who.name} may read before`}</T><Shares api={api} ids={['note', 'sets', 'history']} /></V></V>
      </Screen>
    );
    case 'booked': return (
      <Screen name="booked" tabs="plan" foot={<Later label={`${date} morning`} onPress={() => nav.land('day')} />}>
        <V g={6} style={s.first}><V g={2}><T k="title" head>{`${date} with ${who.name}`}</T><T c="soft">{`${spot.name}. Booked, ${example(45)} after the visit.`}</T></V>
          {a.undo ? <Undo api={api} /> : null}{morning}
          <V><Lnk label="Change the day" onPress={() => { act({ type: 'move', slot: a.slot === 'sat' ? 'fri' : 'sat' }); }} id="move" /><Lnk label="Cancel the visit" onPress={() => { act({ type: 'cancel' }); nav.land('plan'); }} id="cancel" /></V></V>
      </Screen>
    );
    case 'day': return (
      <Screen name="day" room={skin.person} foot={<Later label="the visit is over" onPress={() => { act({ type: 'answer' }); nav.land('after'); }} />}>
        <V g={6} style={s.calm}>
          <V g={3}><Disc who={who.id} size={px.discBig} /><T k="title" head>{`You’re with ${who.name} until ${hour[4]}.`}</T><T>Form stays quiet until then. No timers, nothing to log.</T></V>
          <V g={2}><T k="small" c="soft">You wanted to ask</T>{asks.map((x) => <T key={x} k="lead">{x}</T>)}</V>
          {late ? <Enter><H g={2}><Icon name="circle-check" size={px.icon} color={skin.go} /><T style={s.grow}>{`${who.name} knows you’re 10 minutes late.`}</T><Lnk label="Undo" onPress={() => setLate(false)} id="undo-late" /></H></Enter> : <Lnk label="I’m running late" onPress={() => setLate(true)} id="late" />}
          <Lnk label="Something isn’t right" onPress={() => nav.go('off')} id="not-right" />
        </V>
      </Screen>
    );
    case 'off': return (
      <Screen name="off" top={<Top onBack={nav.back ?? (() => nav.land('day'))} />}>
        <V g={6}><T k="title" head>You can leave at any time.</T><T>You don’t owe an explanation, and you won’t pay for this visit.</T>
          <V><Line title="They didn’t come" detail="We look for someone else for today, or cancel" onPress={() => { act({ type: 'cancel' }); nav.land('plan'); }} id="no-show" /><Line title="I felt uncomfortable" detail="Goes to a person at Form today. This trainer won’t see it" onPress={() => { act({ type: 'cancel' }); nav.land('plan'); }} id="uncomfortable" /><Line title="Something hurts" detail="Stop, and see who can help" onPress={() => nav.go('hurts')} /></V></V>
      </Screen>
    );
    case 'after': {
      const pieces: readonly Piece[] = ['cue', 'kg'];
      return (
        <Screen name="after" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />} foot={<Btn label="Close the page" onPress={() => { act({ type: 'clear-undo' }); nav.land('later'); }} id="close-page" />}>
          <V g={6}><V g={3}><T k="title" head>{`What ${who.name} wrote down`}</T><By who={who.id} note="A person. Saturday, 45 minutes" right={<Tag>Sample</Tag>} /></V>
            <T k="lead">You bend well when you don’t think about the bar. Your lowest point is just below the knee. That is far enough.</T>
            {pieces.map((id) => { const c = change(a, id), on = a.kept.includes(id); return <V key={id} g={1}><T k="small" c="soft">{c.name}</T><T k="head">{c.after}</T>{on ? <H between><T k="small" c="soft">In your plan from Monday</T><Lnk label="Undo" onPress={() => act({ type: 'leave', id })} id={`undo-${id}`} /></H> : <H g={5}><Lnk label="Put it in my plan" onPress={() => act({ type: 'keep', id })} id={`use-${id}`} /><T k="small" c="soft">{`Now: ${c.before}`}</T></H>}</V>; })}
            <V g={3}><T k="head" head>Would you see them again?</T><H g={2} wrap><Chip label="Yes, in a few weeks" on={again === 'yes'} onPress={() => setAgain('yes')} id="again-yes" /><Chip label="Once was enough" on={again === 'once'} onPress={() => setAgain('once')} id="again-once" /><Chip label="Someone else next time" on={again === 'other'} onPress={() => setAgain('other')} id="again-other" /></H>
              {again === 'other' ? <Enter><T>{`Noted, only for you. ${who.name} won’t be suggested again.`}</T></Enter> : null}</V></V>
        </Screen>
      );
    }
  }
}
const s = StyleSheet.create({ first: { paddingTop: sp(5) }, grow: { flex: 1 }, step: { alignItems: 'flex-start' }, time: { width: px.target + sp(2) }, asks: { paddingTop: sp(1) }, notice: { padding: sp(5) }, calm: { paddingTop: sp(12) } });
