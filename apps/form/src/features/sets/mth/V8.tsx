// 8. Clinical. Flag now, review tonight. One touch flags a set while you train and nothing interrupts you. After the workout the
// flags go out together with their numbers, and a trainer returns proposed changes, each shown as before and after.
// Learned from how software teams review work: comments on exact lines, and changes you accept one by one.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ADVICE, change, example, MOVE, planNow, TRAINERS, trainerOf, useAsk, wayOf, WAYS, type Ask, type Piece, type Share, type Trainer } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Icon, IconBtn, Later, Line, Lnk, Pair, Screen, Sheet, Stepper, Switch, T, Tag, Top, Undo, useNav, usePhone, useRoomy, V } from './kit';
import { Person } from './Person';
import { useSkin } from './skin';
import { Thumb } from './Still';
import { px, sp } from './tokens';

export const states = ['sets', 'finish', 'send', 'sent', 'more', 'review', 'plan', 'empty', 'hurts'] as const;
type At = (typeof states)[number];
type SetRow = { n: number; reps: number; kg: number; spare: number; flag: string | null };
const DONE: readonly SetRow[] = [{ n: 1, reps: 10, kg: 30, spare: 4, flag: null }, { n: 2, reps: 10, kg: 30, spare: 2, flag: 'Back' }, { n: 3, reps: 8, kg: 30, spare: 1, flag: 'Weight' }];
const REASONS = ['Back', 'Depth', 'Weight', 'Balance', 'Hurts'] as const;
const SPEEDS = [{ id: 'message', when: 'Tomorrow, 8 am', price: 6 }, { id: 'tonight', when: 'Tonight, 10 pm', price: 9 }] as const;
const begin = (at?: string): Partial<Ask> => ({ need: 'load', who: 'd', shares: ['sets', 'plan'], ...(at === 'sent' || at === 'more' ? { agreed: 6, status: 'booked' as const } : at === 'review' ? { agreed: 6, status: 'answered' as const } : at === 'plan' ? { agreed: 6, status: 'answered' as const, kept: ['kg', 'cue'] as const, left: ['pace'] as const } : {}) });

export function V8({ start }: { start?: string }) {
  const nav = useNav<At>('sets', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { tall, calm } = usePhone(), roomy = useRoomy(), fresh = nav.at === 'sets', stage = tall && !roomy;
  const [rows, setRows] = useState<readonly SetRow[]>(nav.at === 'empty' ? DONE.map((r) => ({ ...r, flag: null })) : fresh ? DONE.slice(0, 2).map((r) => ({ ...r, flag: null })) : DONE), [reps, setReps] = useState(8), [kg, setKg] = useState<number>(MOVE.kg), [asking, setAsking] = useState<number | null>(null), [speed, setSpeed] = useState<(typeof SPEEDS)[number]['id']>('message'), [ways, setWays] = useState(false), [q, setQ] = useState<Piece | null>(null), [asked, setAsked] = useState<Partial<Record<Piece, string>>>({});
  const who = trainerOf(a.who), flags = rows.filter((r) => r.flag), flagged = `${flags.length} flagged ${flags.length === 1 ? 'set' : 'sets'}`, plan = planNow(a), quick = SPEEDS.find((x) => x.id === speed) ?? SPEEDS[0], way = wayOf(a.way), price = a.way === 'message' ? quick.price : way.price, due = a.way === 'message' ? `back by ${quick.when.toLowerCase()}` : a.way === 'video' ? 'notes by tomorrow' : way.when;
  const flag = (n: number, to: string | null) => setRows(rows.map((r) => (r.n === n ? { ...r, flag: to } : r)));
  const pick = (n: number, to: string) => { if (to === 'Hurts') { nav.go('hurts'); return; } flag(n, to); act({ type: 'set', patch: { need: to === 'Back' || to === 'Balance' ? 'back' : to === 'Depth' ? 'depth' : 'load' } }); setAsking(null); };

  /** One logged set: numbers first, and a flag at the end of the line. */
  const setLine = (r: SetRow, edit: boolean) => (
    <View key={r.n}>
      <H g={roomy ? 1.5 : 3} style={[s.set, r.flag ? { backgroundColor: skin.person, borderRadius: skin.radius } : null]}>
        <T k="small" c="soft" style={s.no}>{String(r.n)}</T><T k="number" style={s.num}>{String(r.reps)}</T><T k="small" c="soft">reps</T><T k="number" style={s.num}>{String(r.kg)}</T><T k="small" c="soft" style={s.grow}>kg</T>
        {r.flag ? <T k="tag">{r.flag}</T> : null}
        {edit ? <IconBtn icon="flag" quiet={!!r.flag} label={r.flag ? `Set ${r.n}: remove the flag` : `Set ${r.n}: flag for a trainer`} onPress={() => { if (r.flag) { flag(r.n, null); setAsking(null); } else { flag(r.n, 'Unsure'); setAsking(r.n); } }} id={`flag-${r.n}`} /> : null}
      </H>
      {asking === r.n ? <Enter><V g={2} style={s.reasons}><T k="small" c="soft">What about it? You can also leave it for later.</T><H g={2} wrap>{REASONS.map((x) => <Chip key={x} role="button" label={x} onPress={() => pick(r.n, x)} id={`why-${x.toLowerCase()}`} />)}</H></V></Enter> : null}
    </View>
  );

  switch (nav.at) {
    case 'sets': return (
      <Screen name="sets" still pad={false} crown={stage ? skin.quiet : undefined} tabs="workout">
        {stage ? <Person room={skin.quiet} label="A 3D person doing a Romanian deadlift" playing={!calm} at={0.45} style={s.stage} /> : null}
        <V g={2} style={[s.grow, { paddingHorizontal: skin.gutter, paddingTop: stage ? sp(3) : 0 }]}>
          <H g={3}>{stage ? null : <Thumb move="romanian-deadlift" size={px.thumbSmall} />}<V style={s.grow}><T k="title" head>{MOVE.name}</T><T testID="cue">{MOVE.appCue}</T></V></H>
          <V g={1} style={s.grow}>{rows.map((r) => setLine(r, true))}{rows.length < 3 ? <T k="small" c="soft" style={s.hint}>Flag a set and keep going. You sort it out after the workout.</T> : null}</V>
          <T k="small" c="soft">{rows.length < 3 ? `Set ${rows.length + 1} of 3 · aim for 8–10` : 'All 3 sets logged'}</T>
          <Pair g={4}><Stepper id="reps" unit="reps" value={reps} onStep={(by) => setReps(Math.max(1, reps + by))} /><Stepper id="kg" unit="kg" value={kg} onStep={(by) => setKg(Math.max(0, kg + by * 2))} /></Pair>
          <Btn label={rows.length < 3 ? 'Log set' : 'Finish workout'} icon={rows.length < 3 ? 'check' : undefined} onPress={() => { if (rows.length < 3) setRows([...rows, { n: rows.length + 1, reps, kg, spare: 1, flag: null }]); else nav.go(flags.length ? 'finish' : 'empty'); }} id="log" />
        </V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => { setRows(rows.map((r) => (r.flag === 'Unsure' ? { ...r, flag: null } : r))); setAsking(null); (nav.back ?? (() => nav.land('sets')))(); }} /></Screen>;
    case 'finish': case 'empty': { const alone = nav.at === 'empty' || !flags.length; return (
      <Screen name={nav.at} tabs="progress" foot={flags.length ? <Btn kind={alone ? 'quiet' : 'go'} label={`Send ${flags.length === 1 ? '1 flag' : `${flags.length} flags`} to a trainer`} onPress={() => nav.go('send')} id="to-send" /> : <Btn label="Done" kind="quiet" onPress={() => nav.land('sets')} id="done" />}>
        <V g={5} style={s.first}>
          <V g={1}><T k="title" head>Full-body strength</T><T k="small" c="soft">Wednesday, 37 min</T></V>
          <H g={6} wrap><View><T k="huge">11</T><T k="small" c="soft">sets</T></View><View><T k="huge">3,312</T><T k="small" c="soft">kg lifted</T></View></H>
          <V g={2}><H between><T k="head" head>{MOVE.name}</T><T k="small" c="soft">{flags.length ? `${flags.length} flagged` : 'No flags'}</T></H>{rows.map((r) => setLine(r, true))}</V>
          {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('sent')} /> : null}
          {!alone ? <Lnk label="Ask the app’s coach instead" onPress={() => nav.go('empty')} id="ask-app" /> : <V g={2}><By who="app" note="The app. Free, straight away" size={px.discSmall} /><T>{flags.length ? 'You did two reps fewer in the last set. Stay at 30 kg and stop when two are left. I’m an app and can’t see your back, so for that a person is better.' : 'Nothing flagged. Your last set was two reps short of the first, which is normal for a new movement.'}</T>{flags.length ? null : <T k="small" c="soft">Flag any set above if you’d like a person to look at it.</T>}</V>}
        </V>
      </Screen>
    ); }
    case 'send': return (
      <Screen name="send" top={<Top onBack={nav.back ?? (() => nav.land('finish'))} title="Send for review" />} foot={<Btn label={`Send for ${example(price)}`} onPress={() => { act({ type: 'agree', price }); act({ type: 'book' }); nav.land('sent'); }} id="send" />}>
        <V g={5}>
          <V g={1}>{flags.map((r) => setLine(r, false))}</V>
          <V g={2}><T k="head" head>Who</T><H g={2} style={s.start}>{TRAINERS.filter((x) => x.id !== 'c').map((x) => { const on = a.who === x.id; return <Pressable key={x.id} testID={`who-${x.id}`} accessibilityRole="radio" accessibilityLabel={x.name} accessibilityState={{ checked: on }} onPress={() => act({ type: 'set', patch: { who: x.id as Trainer } })} style={[s.who, { backgroundColor: on ? skin.person : 'transparent', borderRadius: skin.radius }]}><Disc who={x.id} /><T k="tag" center>{x.name}</T></Pressable>; })}</H><T k="small" c="soft">{`${who.works}. ${who.style}. Sample trainer.`}</T></V>
          <V g={2}><H between><T k="head" head>Back by</T><T k="small" c="soft">Example prices</T></H><H g={2} wrap>{SPEEDS.map((x) => <Chip key={x.id} label={`${x.when} · $${x.price}`} on={a.way === 'message' && speed === x.id} onPress={() => { setSpeed(x.id); act({ type: 'set', patch: { way: 'message' } }); }} id={`speed-${x.id}`} />)}</H>
            <Lnk label={a.way === 'message' ? 'Video, call or in person' : `${way.name}, ${way.when}`} onPress={() => setWays(true)} id="ways" /></V>
          <V><T k="head" head>{`${who.name} can see`}</T>{(['sets', 'plan', 'history'] as const).map((id: Share) => <Switch key={id} id={`share-${id}`} label={id === 'sets' ? 'Flagged sets: reps, kg, reps left' : id === 'plan' ? 'Next week’s plan' : 'Last 4 weeks of this lift'} on={a.shares.includes(id)} onPress={() => act({ type: 'share', id })} />)}</V>
          <Fold label="How reviewers are checked"><Checks version={8} /></Fold>
        </V>
        <Sheet open={ways} onClose={() => setWays(false)} title="Another kind of review">{WAYS.filter((w) => w.id !== 'message').map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} on={a.way === w.id} onPress={() => { act({ type: 'set', patch: { way: w.id } }); setWays(false); }} id={`way-${w.id}`} />)}</Sheet>
      </Screen>
    );
    case 'sent': case 'more': return (
      <Screen name={nav.at} tabs="today" foot={nav.at === 'sent' ? <Later label="the review comes back" onPress={() => { act({ type: 'answer' }); nav.go('review'); }} /> : <Btn label="Send it back" onPress={() => nav.land('sent')} id="send-back" />}>
        <V g={5} style={s.first}>
          <V g={1}><T k="title" head>{nav.at === 'sent' ? 'With a person now' : `${who.name} needs one more thing`}</T><T k="small" c="soft">{`${flagged} · ${due}`}</T></V>
          <By who={who.id} note={nav.at === 'sent' ? 'A person. Opened it 4 minutes ago' : 'A person. Paused your review, no charge yet'} />
          {nav.at === 'more' ? <V g={3}><T>“Set 3 dropped to 8 reps. Did you stop because of your legs, your grip or your back?”</T><H g={2} wrap>{['Legs', 'Grip', 'Back got tired'].map((x) => <Chip key={x} label={x} on={asked.kg === x} onPress={() => setAsked({ ...asked, kg: x })} />)}</H><Field placeholder="Or say it your way" onSend={(x) => { setAsked({ ...asked, kg: x }); nav.land('sent'); }} /></V>
            : <><V g={1}>{flags.map((r) => setLine(r, false))}</V><T k="small" c="soft">Your next workout stays unchanged until you accept something.</T>{a.undo ? <Undo api={api} /> : null}<H g={5} wrap><Lnk label="Take it back" onPress={() => { act({ type: 'cancel' }); nav.land('finish'); }} id="cancel" /><Lnk label="If they need more" onPress={() => nav.go('more')} id="to-more" /></H></>}
        </V>
      </Screen>
    );
    case 'review': {
      const pieces: readonly Piece[] = ['kg', 'pace', 'cue'], open = pieces.filter((x) => !a.kept.includes(x) && !a.left.includes(x));
      return (
        <Screen name="review" top={<Top onBack={nav.back ?? (() => nav.land('finish'))} title={open.length ? `${open.length} to decide` : 'All decided'} />} foot={open.length ? <Btn label={open.length === 3 ? 'Accept all three' : 'Accept the rest'} onPress={() => open.forEach((id) => act({ type: 'keep', id }))} id="accept-all" /> : <Btn label="See next workout" onPress={() => { act({ type: 'clear-undo' }); nav.land('plan'); }} id="to-plan" />}>
          <V g={5}>
            <By who={who.id} note={`A person. Reviewed ${flagged}`} right={<Tag>Sample</Tag>} />
            {pieces.map((id) => {
              const c = change(a, id), on = a.kept.includes(id), left = a.left.includes(id);
              return (
                <V key={id} g={1.5} testID={`change-${id}`}>
                  <T k="small" c="soft">{c.name}</T>
                  <H g={2.5} wrap><T k={id === 'kg' ? 'number' : 'strong'} c="soft" style={!left ? s.struck : null}>{c.before}</T><Icon name="arrow-right" size={px.iconSmall} color={skin.soft} /><T k={id === 'kg' ? 'number' : 'strong'} c={left ? 'soft' : 'go'} style={left ? s.struck : null}>{c.after}</T></H>
                  <T>{id === 'kg' ? ADVICE[a.need ?? 'load'].why : id === 'pace' ? 'A slow way down gives you time to feel where to stop.' : ADVICE[a.need ?? 'load'].say}</T>
                  {asked[id] && id !== 'kg' ? <T k="small" c="soft">{`One reply is included. You asked: “${asked[id]}”`}</T> : null}
                  {on || left ? <H between><T k="strong" c={on ? 'go' : 'soft'}>{on ? 'Accepted' : 'Declined'}</T><Lnk label="Undo" onPress={() => act({ type: 'reset', to: { ...a, kept: a.kept.filter((x) => x !== id), left: a.left.filter((x) => x !== id), undo: null } })} id={`undo-${id}`} /></H>
                    : <H g={2} wrap><Chip role="button" label="Accept" icon="check" onPress={() => act({ type: 'keep', id })} id={`accept-${id}`} /><Chip role="button" label="Decline" onPress={() => act({ type: 'leave', id })} id={`decline-${id}`} /><Chip role="button" label="Ask" onPress={() => setQ(id)} id={`ask-${id}`} /></H>}
                </V>
              );
            })}
            <Fold label="Not a useful review"><V><Line title="Have someone else review it" detail="Free, same numbers" onPress={() => { act({ type: 'swap', who: 'a' }); nav.land('send'); }} id="other-review" /><Line title="Money back" detail="Nothing in your plan changes" onPress={() => { act({ type: 'cancel' }); nav.land('finish'); }} id="refund" /></V></Fold>
          </V>
          <Sheet open={q !== null} onClose={() => setQ(null)} title={`Ask ${who.name}`}><V g={3}><H g={2} wrap>{['Why this one?', 'For how long?', 'What if it feels too easy?'].map((x) => <Chip key={x} role="button" label={x} onPress={() => { if (q) setAsked({ ...asked, [q]: x }); setQ(null); }} />)}</H><Field placeholder="Your question" onSend={(x) => { if (q) setAsked({ ...asked, [q]: x }); setQ(null); }} /></V></Sheet>
        </Screen>
      );
    }
    case 'plan': return (
      <Screen name="plan" tabs="plan">
        <V g={5} style={s.first}>
          <V g={1}><T k="title" head>Friday</T><T k="small" c="soft">Full-body strength · 35 min · 11 sets</T></V>
          <V g={3} style={[s.changed, { backgroundColor: skin.person, borderRadius: skin.radius }]}>
            <H between><T k="head">{MOVE.name}</T><Disc who={who.id} size={px.discSmall} /></H>
            <H g={2} wrap><T k="number">3 × 10</T><T k="number" c={plan.from.kg ? 'go' : 'ink'}>{`${plan.kg} kg`}</T></H>
            <T testID="cue">{plan.cue}{plan.pace ? ` ${plan.pace}.` : ''}</T>
            <T k="small" c="soft">{plan.from.kg || plan.from.cue ? `Changed by ${who.name}, a person. The app’s coach keeps to it.` : 'As before.'}</T>
            <H g={5} wrap><Lnk label="Undo a change" onPress={() => nav.go('review')} id="undo-change" /><Lnk label="Send the next one too" onPress={() => nav.land('sets')} id="next-too" /></H>
          </V>
          <V><Line title="Back squat" detail="3 × 10 · 40 kg" left={<Thumb move="back-squat" size={px.thumbSmall} />} /><Line title="Bent-over row" detail="3 × 12 · 30 kg" left={<Thumb move="bent-over-row" size={px.thumbSmall} />} /><Line title="Calf raise" detail="1 × 12 · 8 kg each" left={<Thumb move="calf-raise" size={px.thumbSmall} />} /></V>
        </V>
      </Screen>
    );
  }
}
const s = StyleSheet.create({ grow: { flex: 1 }, stage: { height: px.clip * 0.8, borderBottomLeftRadius: px.corner, borderBottomRightRadius: px.corner }, first: { paddingTop: sp(3) }, set: { minHeight: px.target, paddingHorizontal: sp(2) }, no: { width: sp(4) }, num: { fontVariant: ['tabular-nums'] }, reasons: { padding: sp(2) }, hint: { padding: sp(2) }, start: { alignItems: 'flex-start' }, who: { flex: 1, alignItems: 'center', gap: sp(1.5), paddingVertical: sp(3), minHeight: px.target }, struck: { textDecorationLine: 'line-through' }, changed: { padding: sp(4) } });
