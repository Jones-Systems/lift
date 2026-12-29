// 3. Standard. A trainer joins a workout you already planned. It starts from your day, drawn to scale: tap the movement, pick a
// time first, and only then see who is free. The call is a piece of the workout and moves with it.
// Learned from booking a table: the time comes first, because that is what people can't bend.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ADVICE, change, example, money, MOVE, NEEDS, planNow, SLOTS, slotOf, trainerOf, useAsk, wayOf, WAYS, type Ask, type Piece } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Fold, H, Hurts, Icon, IconBtn, Later, Line, Lnk, Screen, Shares, Sheet, T, Tag, Top, Undo, useNav, usePhone, V } from './kit';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['plan', 'time', 'agree', 'booked', 'call', 'dropped', 'after', 'hurts'] as const;
type At = (typeof states)[number];
const begin = (at?: string): Partial<Ask> => ({ way: 'call', shares: ['plan', 'sets'], ...(at === 'agree' ? { need: 'depth' as const, who: 'b' as const } : at === 'booked' || at === 'call' || at === 'dropped' ? { need: 'depth' as const, who: 'b' as const, agreed: 18, status: 'booked' as const } : at === 'after' ? { need: 'depth' as const, who: 'b' as const, agreed: 18, status: 'answered' as const, kept: ['cue', 'kg'] as const } : {}) });
const DAY = [{ id: 'warm', name: 'Warm up', min: 5 }, { id: 'squat', name: 'Back squat', min: 9 }, { id: 'hinge', name: MOVE.name, min: 11 }, { id: 'row', name: 'Bent-over row', min: 7 }, { id: 'calf', name: 'Calf raise', min: 5 }] as const;
const DAYS = [['Mon', '5'], ['Tue', '6'], ['Wed', '7'], ['Thu', '8'], ['Fri', '9'], ['Sat', '10'], ['Sun', '11']] as const;

export function V3({ start }: { start?: string }) {
  const nav = useNav<At>('plan', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { tall } = usePhone();
  const [open, setOpen] = useState(true), [sheet, setSheet] = useState<'change' | 'ways' | null>(null), [cam, setCam] = useState(true), [mic, setMic] = useState(true), [fit, setFit] = useState<string | null>(null);
  const slot = slotOf(a.slot), who = trainerOf(a.who), way = wayOf(a.way), booked = a.status === 'booked', after = nav.at === 'after', plan = planNow(a), scale = tall ? px.minute : px.minute * 0.8;

  /** The week, with the day that has a person in it marked by their letter. */
  const week = (day: string, onDay?: (day: string) => void) => (
    <H g={0} between>{DAYS.map(([d, n]) => {
      const free = SLOTS.some((x) => x.day === d), on = d === day, can = !!onDay && free;
      return (
        <Pressable key={d} testID={`day-${d.toLowerCase()}`} disabled={!can} accessibilityRole={onDay ? 'radio' : undefined} accessibilityState={{ checked: on, disabled: !can }} accessibilityLabel={`${d} ${n}${onDay && !free ? ', nobody free' : ''}`} onPress={() => onDay?.(d)} style={s.day}>
          <T k="tag" c="soft">{d}</T><View style={[s.date, { backgroundColor: on ? skin.ink : can || (!onDay && d === 'Mon') ? skin.quiet : 'transparent' }]}><T k="strong" c={on ? 'on' : onDay && !free ? 'soft' : 'ink'}>{n}</T></View>
        </Pressable>
      );
    })}</H>
  );
  /** The workout as long as it takes, minute by minute. */
  const day = (
    <View>{DAY.map((m, i) => {
      const hinge = m.id === 'hinge', withThem = hinge && (booked || after), from = DAY.slice(0, i).reduce((n, x) => n + x.min, 0);
      return (
        <View key={m.id} style={s.block}>
          <View style={s.clock}><T k="tag" c="soft">{`${from} min`}</T></View>
          <View style={[s.bar, { minHeight: m.min * scale, backgroundColor: hinge ? skin.person : skin.quiet, borderRadius: sp(3) }]}>
            <Pressable testID={`block-${m.id}`} accessibilityRole="button" disabled={!hinge} onPress={() => setOpen(!open)} style={s.blockTop}>
              <View style={s.grow}><T k="strong">{m.name}</T>{hinge ? <T k="small" c="soft">{after ? `3 × 10 · ${plan.kg} kg${plan.from.kg ? ` · changed by ${who.name}` : ''}` : '3 × 10 · 30 kg · new to you'}</T> : null}</View>
              {withThem ? <Disc who={who.id} size={px.discSmall} /> : null}
            </Pressable>
            {hinge && booked && !after ? <V g={0}><T k="small">{`${who.name}, a person, joins for ${way.long} by live call.`}</T><Lnk label="Change or cancel" onPress={() => setSheet('change')} id="change" /></V> : null}
            {hinge && !booked && !after && open ? (
              <Enter><V g={1}><T k="small">Not sure about this one? A trainer can be there for it, by phone.</T><Btn small label="Have someone join" onPress={() => nav.go('time')} id="join" /></V></Enter>
            ) : null}
            {hinge && after ? <V g={1}><T testID="cue">{plan.cue}</T><Undo api={api} /></V> : null}
          </View>
        </View>
      );
    })}</View>
  );

  if (nav.at === 'plan' || nav.at === 'booked' || nav.at === 'after') return (
    <Screen name={nav.at} tabs="plan" foot={nav.at === 'booked' ? <Later label="Thursday, 6:10 pm" onPress={() => nav.go('call')} /> : undefined}>
      <V g={4}>
        <T k="title" head style={s.first}>{after ? 'Next Thursday' : booked ? slot.label.split(',')[0] : 'Thursday'}</T>
        {week(booked ? slot.day : 'Thu')}
        {booked && a.undo ? <Undo api={api} /> : null}
        {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land('booked')} /> : null}
        <V g={1}><H between><T k="head">Full-body strength</T><T k="small" c="soft">{after ? '37 min' : `37 min · ${booked ? slot.time : '6:00 pm'}`}</T></H></V>
        {day}
        {after ? (
          <V g={2}>
            <T k="head">{`How was it with ${who.name}?`}</T>
            <H g={2} wrap>{['Again next week', 'Once was enough', 'Not a good fit'].map((x) => <Chip key={x} label={x} on={fit === x} onPress={() => setFit(x)} />)}</H>
            {fit === 'Not a good fit' ? <Enter><V g={1}><T>Thanks for saying so. Only Form sees this, not them. You get the price back, and someone else can join next Thursday.</T><Lnk label="See who else is free" onPress={() => { act({ type: 'swap', who: 'c' }); nav.land('time'); }} id="else" /></V></Enter> : fit === 'Again next week' ? <Enter><V g={1}><T>{`${example(18)}, booked only when you say yes.`}</T><Lnk label={`Ask ${who.name} for next Thursday`} onPress={() => nav.go('agree')} id="again" /></V></Enter> : fit ? <Enter><T>Fine. Your cue and weight stay. The app’s coach takes it from here.</T></Enter> : null}
          </V>
        ) : null}
      </V>
      <Sheet open={sheet === 'change'} onClose={() => setSheet(null)} title="Change the call">
        <V g={1}>
          {SLOTS.filter((x) => x.id !== a.slot).map((x) => <Line key={x.id} title={x.label} detail={x.free.includes(who.id) ? `${who.name} is free` : `With ${trainerOf(x.free[0]).name} instead`} onPress={() => { if (!x.free.includes(who.id)) act({ type: 'set', patch: { who: x.free[0] } }); act({ type: 'move', slot: x.id }); setSheet(null); }} id={`move-${x.id}`} />)}
          <Line title="Cancel the call" detail={`Free until ${slot.until}. Your workout stays`} onPress={() => { act({ type: 'cancel' }); setSheet(null); nav.land('plan'); }} id="cancel" />
        </V>
      </Sheet>
    </Screen>
  );
  if (nav.at === 'hurts') return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('time')))()} /></Screen>;
  if (nav.at === 'time') return (
    <Screen name="time" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />} foot={<Btn label={a.need && a.who ? 'See the price' : a.need ? 'Choose who' : 'Choose what you need'} disabled={!a.need || !a.who} onPress={() => nav.go('agree')} id="to-agree" />}>
      <V g={5}>
        <V g={3}><T k="title" head>When do you train?</T>{week(slot.day, (d) => { const x = SLOTS.find((y) => y.day === d); if (x) act({ type: 'set', patch: { slot: x.id, who: x.free.includes(a.who ?? 'a') ? a.who : null } }); })}
          <T k="strong">{slot.label}</T><T k="small" c="soft">Your workout moves to this time. They join when you reach the deadlift.</T></V>
        <V g={2}><T k="head">What should they look at?</T><H g={2} wrap>{NEEDS.map((n) => <Chip key={n.id} label={n.label} on={a.need === n.id} onPress={() => act({ type: 'set', patch: { need: n.id } })} id={`need-${n.id}`} />)}</H><Lnk label="Something hurts" onPress={() => nav.go('hurts')} /></V>
        <V><T k="head">{`Free then: ${slot.free.length === 1 ? 'one person' : `${slot.free.length} people`}`}</T>
          {slot.free.map((id) => { const x = trainerOf(id); return <Line key={id} left={<Disc who={id} />} title={x.name} detail={`${x.works}. ${x.style}`} on={a.who === id} onPress={() => act({ type: 'set', patch: { who: id } })} id={`who-${id}`} />; })}
          <Fold label="How trainers are checked"><Checks version={3} /></Fold></V>
      </V>
    </Screen>
  );
  if (nav.at === 'agree') return (
    <Screen name="agree" top={<Top onBack={nav.back ?? (() => nav.land('time'))} />} foot={<Btn label={`Book for ${example(way.price)}`} onPress={() => { act({ type: 'agree' }); act({ type: 'book' }); nav.land('booked'); }} id="book" />}>
      <V g={4}>
        <T k="title" head>{`${who.name} joins you ${slot.day === 'Thu' ? 'on Thursday' : slot.day === 'Fri' ? 'on Friday' : 'on Saturday'} at ${slot.time} for ${way.long}.`}</T>
        <T>{a.way === 'call' ? 'Lean your phone against something. They watch you do the deadlift and talk you through it.' : `${way.what}. ${way.when}.`}</T>
        <H between><T k="strong">Price</T><T k="strong">{example(way.price)}</T></H>
        <H between top><T k="strong">Changing your mind</T><T k="small" style={s.right}>{`Free until ${slot.until}. After that, half`}</T></H>
        <Lnk label="Another kind of help" onPress={() => setSheet('ways')} id="ways" />
        <V><T k="head">{`What ${who.name} may see before`}</T><Shares api={api} ids={['sets', 'plan', 'history', 'note']} /></V>
        <T k="small" c="soft">During the call they see your camera while it is on. Nothing is recorded.</T>
      </V>
      <Sheet open={sheet === 'ways'} onClose={() => setSheet(null)} title="Other ways to get help">{WAYS.map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} on={a.way === w.id} onPress={() => { act({ type: 'set', patch: { way: w.id } }); setSheet(null); }} id={`way-${w.id}`} />)}</Sheet>
    </Screen>
  );
  const dropped = nav.at === 'dropped', offers: readonly Piece[] = ['cue', 'kg'];
  return (
    <Screen name={nav.at} still room={skin.person} foot={(
      <H between>
        <IconBtn quiet icon={mic ? 'mic' : 'mic-off'} label={mic ? 'Turn my sound off' : 'Turn my sound on'} onPress={() => setMic(!mic)} id="mic" />
        <IconBtn quiet icon={cam ? 'eye' : 'eye-off'} label={cam ? 'Turn my camera off' : 'Turn my camera on'} onPress={() => setCam(!cam)} id="cam" />
        <Lnk label={dropped ? 'Back to the call' : 'If the line drops'} onPress={() => nav.land(dropped ? 'call' : 'dropped')} id="drop" />
        <Btn small label="End call" onPress={() => { act({ type: 'answer' }); nav.land('after'); }} id="end" />
      </H>
    )}>
      <V g={4} style={s.grow}>
        <By who={who.id} note={dropped ? 'A person. Lost the line' : 'A person, live. 9 min left'} right={<Tag fill={skin.raised}>Sample call</Tag>} />
        <View style={[s.theirs, { backgroundColor: skin.raised, borderRadius: skin.radius }]}>
          {dropped ? <V g={2} style={s.middle}><T k="head" center>The line dropped</T><T center>They are calling back. If it doesn’t work in two minutes, you pay only for the minutes you had.</T><Btn small kind="quiet" label="Get the rest as a message" onPress={() => { act({ type: 'answer' }); nav.land('after'); }} id="rest-message" style={s.self} /></V>
            : <V g={2} style={s.middle}><Disc who={who.id} size={px.face} /><T k="small" c="soft" center>{`${who.name}’s video is here`}</T></V>}
          <View style={[s.mine, { backgroundColor: skin.quiet }]}><Icon name={cam ? 'person-standing' : 'eye-off'} size={px.icon} color={skin.ink} /><T k="tag">{cam ? 'You' : 'Camera off'}</T></View>
        </View>
        {dropped ? null : (
          <V g={2}>
            <T k="strong">{`${who.name} wrote this for you`}</T>
            {offers.map((id) => { const c = change(a, id), on = a.kept.includes(id); return <Line key={id} title={c.after} detail={c.name} onPress={() => act({ type: on ? 'leave' : 'keep', id })} chevron={false} right={<Chip label={on ? 'Kept' : 'Keep'} on={on} role="button" onPress={() => act({ type: on ? 'leave' : 'keep', id })} id={`keep-${id}`} />} id={`offer-${id}`} />; })}
            {tall ? <T k="small" c="soft">{`${ADVICE[a.need ?? 'depth'].why} ${money(way.price)} covers the call and these notes.`}</T> : null}
          </V>
        )}
      </V>
    </Screen>
  );
}
const s = StyleSheet.create({
  first: { paddingTop: sp(3) }, grow: { flex: 1 }, day: { alignItems: 'center', gap: sp(1), minWidth: px.target }, date: { width: px.day, height: px.day, borderRadius: px.day, alignItems: 'center', justifyContent: 'center' },
  block: { flexDirection: 'row', gap: sp(3), marginBottom: sp(1.5) }, clock: { width: px.target, paddingTop: sp(2) }, bar: { flex: 1, paddingHorizontal: sp(4), paddingVertical: sp(2), justifyContent: 'center' }, blockTop: { flexDirection: 'row', alignItems: 'center', gap: sp(2) },
  right: { flexShrink: 1, textAlign: 'right' }, theirs: { flex: 1, overflow: 'hidden', minHeight: px.stageLeast }, middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp(6) }, self: { alignSelf: 'center' }, mine: { position: 'absolute', right: sp(3), bottom: sp(3), width: px.self, height: px.target + sp(6), borderRadius: px.cornerIn, alignItems: 'center', justifyContent: 'center' },
});
