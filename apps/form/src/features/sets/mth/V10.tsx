// 10. Clinical. Bring the trainer you already know. No marketplace: you make a guest pass for one movement, watch what they will
// see change as you switch things on, and hand them a code. The pass runs out by itself and shows every time it was used.
// Learned from guest keys for a building: narrow, dated, logged, and easy to take back.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { change, example, MOVE, planNow, SHARES, useAsk, WAYS, wayOf, type Ask, type Piece, type Share, type Way } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Icon, Later, Line, Lnk, Pair, Screen, Sheet, T, Tag, Top, Undo, useNav, V } from './kit';
import { useSkin } from './skin';
import { Thumb } from './Still';
import { px, sp } from './tokens';

export const states = ['move', 'pass', 'terms', 'code', 'active', 'strange', 'ended', 'none', 'hurts'] as const;
type At = (typeof states)[number];
const DAYS = [2, 7, 30] as const;
const PRICES = [{ id: 'free', label: 'Nothing' }, { id: '20', label: '$20' }, { id: '40', label: '$40' }] as const;
const begin = (at?: string): Partial<Ask> => ({ need: 'depth', who: 'd', way: 'visit', shares: ['sets', 'note'], ...(at === 'code' || at === 'strange' ? { agreed: 20, status: 'booked' as const } : at === 'active' ? { agreed: 20, status: 'answered' as const } : at === 'ended' ? { agreed: 20, status: 'answered' as const, kept: ['cue', 'kg'] as const } : {}) });

export function V10({ start }: { start?: string }) {
  const nav = useNav<At>('move', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin();
  const [days, setDays] = useState<number>(7), [price, setPrice] = useState<string>('20'), [copied, setCopied] = useState(false), [sheet, setSheet] = useState<'end' | 'edit' | null>(null), [unfit, setUnfit] = useState(false), [both, setBoth] = useState(false), [ask, setAsk] = useState<Way | null>(null), [asked, setAsked] = useState(false), [last, setLast] = useState(false);
  const plan = planNow(a), way = wayOf(a.way), has = (id: Share) => a.shares.includes(id), cost = price === 'free' ? 'no charge' : `$${price}`;

  /** The trainer's side of the pass, drawn as they will see it. It changes as you switch things on and off. */
  const theirs = (
    <V g={2} style={[s.theirs, { backgroundColor: skin.raised, borderRadius: skin.radius, borderColor: skin.line }]} testID="their-view">
      <H between><T k="tag" c="soft">What they see</T><T k="tag" c="soft">{`${days} days`}</T></H>
      <H g={3}><Thumb move="romanian-deadlift" size={px.thumbSmall} /><View style={s.grow}><T k="strong">{MOVE.name}</T><T k="small" c="soft">{plan.cue}</T></View></H>
      <H g={5} wrap>
        {has('sets') ? <Enter><T k="number">3 × 10</T><T k="tag" c="soft">at 30 kg</T></Enter> : null}
        {has('history') ? <Enter><T k="number">9</T><T k="tag" c="soft">workouts in 4 weeks</T></Enter> : null}
        {has('plan') ? <Enter><T k="number">3</T><T k="tag" c="soft">workouts this week</T></Enter> : null}
      </H>
      {has('note') ? <Enter><T k="small">{SHARES.note.detail}</T></Enter> : null}
      {!a.shares.length ? <T k="small" c="soft">Only the name of the movement.</T> : null}
      <T k="small" c="soft">Never: your name, body details, food, or anything about pain.</T>
    </V>
  );
  const toggles = <H g={2} wrap>{(['sets', 'history', 'plan', 'note'] as const).map((id) => { const on = has(id), label = { sets: 'Last sets', history: 'Last 4 weeks', plan: 'This week', note: 'My note' }[id]; return (
    <Pressable key={id} testID={`share-${id}`} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={SHARES[id].label} onPress={() => act({ type: 'share', id })} style={[s.toggle, { backgroundColor: on ? skin.tint : 'transparent', borderColor: on ? skin.go : skin.deep }]}><Icon name={on ? 'eye' : 'eye-off'} size={px.iconSmall} color={on ? skin.go : skin.soft} /><T k="strong" c={on ? 'ink' : 'soft'}>{label}</T></Pressable>); })}</H>;

  switch (nav.at) {
    case 'move': return (
      <Screen name="move" tabs="workout">
        <V g={5} style={s.first}>
          <H g={3}><Thumb move="romanian-deadlift" /><View style={s.grow}><T k="title" head>{MOVE.name}</T><T k="small" c="soft">3 × 10 · 30 kg · new this week</T></View></H>
          <V g={1}><T k="small" c="soft">Cue from the app</T><T k="head">{MOVE.appCue}</T></V>
          <V g={2}><T k="head" head>Get help with it</T>
            <Line title="Ask the app’s coach" detail="Explains it now. An app, not a person" left={<Icon name="message-circle" size={px.icon} color={skin.ink} />} onPress={() => { setAsk(null); nav.go('none'); }} id="app-coach" />
            <Line title="Bring your own trainer" detail="Someone at your gym, or a friend who teaches" left={<Icon name="key-round" size={px.icon} color={skin.ink} />} onPress={() => nav.go('pass')} id="own" />
            <Line title="I don’t know a trainer" detail="See who works with Form" left={<Icon name="users-round" size={px.icon} color={skin.ink} />} onPress={() => nav.go('none')} id="no-trainer" />
            <Line title="Something hurts" left={<Icon name="circle-alert" size={px.icon} color={skin.ink} />} onPress={() => nav.go('hurts')} /></V>
          {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('active')} /> : null}
        </V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('move')))()} /></Screen>;
    case 'none': return (
      <Screen name="none" top={<Top onBack={nav.back ?? (() => nav.land('move'))} title="No trainer yet" />} foot={ask && !asked ? <Btn label={`Ask Trainer A for ${example(wayOf(ask).price)}`} onPress={() => setAsked(true)} id="ask-form" /> : undefined}>
        <V g={5}><V g={2}><By who="app" note="The app. Free, now" /><T>Stand a hand’s width from a wall, facing away. Reach back with your hips until they touch it. That is the bend this lift needs.</T></V>
          <V g={1}><T k="head" head>Or a trainer who works with Form</T>{asked && ask ? <Enter><V g={2}><By who="a" note={`A person. ${wayOf(ask).when}`} right={<Lnk label="Undo" onPress={() => setAsked(false)} id="undo-ask" />} /><T>{`They have your question. ${example(wayOf(ask).price)}, paid once they have helped.`}</T></V></Enter>
            : WAYS.map((w) => <Line key={w.id} title={w.name} detail={w.what} right={<T k="small">{example(w.price)}</T>} on={ask === w.id} onPress={() => setAsk(w.id)} id={`form-${w.id}`} />)}<T k="small" c="soft">Form has seen their ID and teaching certificate. A sample: how trainers are checked is not decided yet.</T></V></V>
      </Screen>
    );
    case 'pass': return (
      <Screen name="pass" top={<Top onBack={nav.back ?? (() => nav.land('move'))} title="Guest pass" />} foot={<Btn label="Next: what you agreed" onPress={() => nav.go('terms')} id="to-terms" />}>
        <V g={5}>{theirs}<V g={2}><T k="head" head>You decide</T>{toggles}</V>
          <V g={2}><T k="head" head>For how long</T><H g={2} wrap>{DAYS.map((n) => <Chip key={n} label={`${n} days`} on={days === n} onPress={() => setDays(n)} id={`days-${n}`} />)}</H><T k="small" c="soft">It ends by itself. What they wrote stays with you.</T></V></V>
      </Screen>
    );
    case 'terms': return (
      <Screen name="terms" top={<Top onBack={nav.back ?? (() => nav.land('pass'))} title="What you agreed" />} foot={<Btn label="Make the pass" onPress={() => { act({ type: 'agree', price: price === 'free' ? 0 : Number(price) }); act({ type: 'book' }); nav.land('code'); }} id="make" />}>
        <V g={5}><T>So you both have it in writing. They confirm it when they open the pass.</T>
          <V g={2}><T k="head" head>How they help</T><H g={2} wrap>{WAYS.map((w) => <Chip key={w.id} label={w.name} on={a.way === w.id} onPress={() => act({ type: 'set', patch: { way: w.id, slot: a.slot } })} id={`way-${w.id}`} />)}</H></V>
          <V g={2}><T k="head" head>When</T><H g={2} wrap>{(['thu', 'fri', 'sat'] as const).map((id) => <Chip key={id} label={{ thu: 'Thu, 6:10 pm', fri: 'Fri, 7:30 am', sat: 'Sat, 10:00 am' }[id]} on={a.slot === id} onPress={() => act({ type: 'set', patch: { slot: id } })} id={`slot-${id}`} />)}</H></V>
          <V g={2}><T k="head" head>What it costs</T><H g={2} wrap>{PRICES.map((x) => <Chip key={x.id} label={x.label} on={price === x.id} onPress={() => setPrice(x.id)} id={`price-${x.id}`} />)}</H><T k="small" c="soft">Example amounts. You settle it with them; Form takes no payment and no share.</T></V>
          <V g={2} style={[s.warn, { backgroundColor: skin.warn, borderRadius: skin.radius }]}><T k="strong">Form hasn’t checked this person</T><Checks version={10} /></V></V>
      </Screen>
    );
    case 'code': return (
      <Screen name="code" room={skin.person} top={<Top onBack={() => nav.land('move')} close />} foot={<Later label="they leave you notes" onPress={() => { act({ type: 'answer' }); nav.land('active'); }} />}>
        <V g={5}><V g={1}><T k="title" head>Show or send them this code</T><T k="small" c="soft">It works once, on one phone, for the next hour.</T></V>
          <T k="huge" testID="code" style={s.code}>HNG 482</T>
          <H g={2} wrap><Btn small kind="go" icon="copy" label={copied ? 'Copied' : 'Copy'} onPress={() => setCopied(true)} id="copy" /><Btn small kind="plain" label="Cancel the pass" onPress={() => { act({ type: 'cancel' }); nav.land('move'); }} id="cancel" /></H>
          <V g={2}><Line title={way.name} detail={`${a.slot === 'thu' ? 'Thursday, 6:10 pm' : a.slot === 'fri' ? 'Friday, 7:30 am' : 'Saturday, 10:00 am'} · ${price === 'free' ? cost : `${cost} (example)`}`} /><Line title={`Ends after ${days} days`} detail={a.shares.length ? `They see ${a.shares.length} ${a.shares.length === 1 ? 'thing' : 'things'} you turned on` : 'They see only the movement'} right={<Lnk label="Edit" onPress={() => nav.land('pass')} id="edit" />} /></V></V>
      </Screen>
    );
    case 'active': {
      const pieces: readonly Piece[] = ['cue', 'kg'];
      return (
        <Screen name="active" tabs="workout" foot={<Btn kind="quiet" label="End the pass" onPress={() => setSheet('end')} id="end" />}>
          <V g={5} style={s.first}>
            <Pair g={5}><View><T k="huge">{String(both ? days + 7 : days - 2)}</T><T k="small" c="soft">days left</T></View><View style={s.grow}><By who="d" note="A person, your guest. Not checked by Form" /></View></Pair>
            <V g={3}><H between><T k="head" head>They left two notes</T><Tag>Sample</Tag></H>
              {pieces.map((id) => { const c = change(a, id), on = a.kept.includes(id); return <V key={id} g={1}><T k="small" c="soft">{c.name}</T><H g={2.5} wrap><T k="strong" c="soft">{c.before}</T><Icon name="arrow-right" size={px.iconSmall} color={skin.soft} /><T k="strong">{c.after}</T></H><H g={3}>{on ? <><T k="strong" c="go">In your plan</T><Lnk label="Undo" onPress={() => act({ type: 'leave', id })} id={`undo-${id}`} /></> : <Lnk label="Use it" onPress={() => act({ type: 'keep', id })} id={`use-${id}`} />}</H></V>; })}</V>
            <V g={1}><T k="head" head>What they opened</T>{[['Sat, 10:04 am', 'Your last sets'], ['Sat, 10:06 am', 'Your note'], ['Sat, 10:41 am', 'Wrote a cue']].map(([t, x]) => <H key={t} g={3} style={s.log}><T k="small" c="soft" style={s.when}>{t}</T><T k="small" style={s.grow}>{x}</T></H>)}</V>
            <H g={5} wrap><Lnk label="Change what they see" onPress={() => setSheet('edit')} id="edit-pass" /><Lnk label="Someone else opened it" onPress={() => nav.go('strange')} id="to-strange" /></H>
          </V>
          <Sheet open={sheet === 'edit'} onClose={() => setSheet(null)} title="Change what they see"><V g={4}>{theirs}{toggles}<Lnk label={both ? 'Seven days added' : 'Add 7 days'} onPress={() => setBoth(!both)} id="more-days" /></V></Sheet>
          <Sheet open={sheet === 'end'} onClose={() => setSheet(null)} title="End the pass"><V g={3}><T>They lose access right away. The cues you accepted stay in your plan.</T><Btn label="End it now" onPress={() => { setSheet(null); act({ type: 'clear-undo' }); nav.land('ended'); }} id="end-now" /><Lnk label="It wasn’t a good fit" onPress={() => { setUnfit(true); a.kept.forEach((id) => act({ type: 'leave', id })); act({ type: 'clear-undo' }); setSheet(null); nav.land('ended'); }} id="unfit" /></V></Sheet>
        </Screen>
      );
    }
    case 'strange': return (
      <Screen name="strange" top={<Top onBack={nav.back ?? (() => nav.land('active'))} />} foot={<Btn label="No, end the pass" onPress={() => { act({ type: 'clear-undo' }); nav.land('ended'); }} id="not-them" />}>
        <V g={5}><T k="title" head>Your pass was opened on a second phone</T><T>Today at 2:15 pm. We’ve closed it on both until you say who it was.</T><Line title="They could see" detail={a.shares.length ? a.shares.map((x, i) => (i ? SHARES[x].label.toLowerCase() : SHARES[x].label)).join(', ') : 'Only the movement'} /><Btn kind="quiet" label="Yes, that was my trainer" onPress={() => nav.land('active')} id="was-them" /></V>
      </Screen>
    );
    case 'ended': return (
      <Screen name="ended" tabs="workout" foot={<Btn kind="quiet" label="Make a new pass" onPress={() => { act({ type: 'reset', to: begin() }); setUnfit(false); nav.land('pass'); }} id="again" />}>
        <V g={5} style={s.first}>
          <H g={3}><Thumb move="romanian-deadlift" /><View style={s.grow}><T k="title" head>{MOVE.name}</T><T k="small" c="soft">{`3 × 10 · ${plan.kg} kg`}</T></View></H>
          <V g={1}><T k="small" c="soft">{plan.from.cue ? 'Cue from your guest, a person' : 'Cue from the app'}</T><T k="head" testID="cue">{plan.cue}</T></V>
          <H g={3}><Disc who="d" size={px.discSmall} /><T k="small" c="soft" style={s.grow}>{unfit ? 'Pass ended and their changes taken out. They aren’t told why.' : 'Pass ended. They can’t see anything any more.'}</T></H>
          <T>{plan.from.cue ? 'The app’s coach keeps using their cue until you change it.' : 'The app’s coach is back to its own cue.'}</T>
          {plan.from.cue ? <Lnk label="Go back to the app’s cue" onPress={() => act({ type: 'leave', id: 'cue' })} id="app-cue" /> : null}<Undo api={api} />
          {last ? <Enter><H g={2}><Icon name="circle-check" size={px.icon} color={skin.go} /><T style={s.grow}>Sent by email, without anything from your plan.</T></H></Enter> : <Fold label="Ask your guest a last question"><Field placeholder="They get it by email" onSend={() => setLast(true)} /></Fold>}
        </V>
      </Screen>
    );
  }
}
const s = StyleSheet.create({ grow: { flex: 1 }, first: { paddingTop: sp(3) }, theirs: { padding: sp(4), borderWidth: px.hair }, toggle: { minHeight: px.target, flexDirection: 'row', alignItems: 'center', gap: sp(2), borderWidth: px.ring, borderRadius: px.round, paddingHorizontal: sp(3.5) }, warn: { padding: sp(4) }, code: { letterSpacing: sp(1) }, log: { minHeight: sp(8) }, when: { width: px.columnHead } });
