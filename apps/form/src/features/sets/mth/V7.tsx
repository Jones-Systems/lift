// 7. Refined. Someone is already there. A trainer is at your gym for one hour a week and anyone may walk up; you can hold ten
// minutes of it. The app puts your workout in an order where the movement falls into those ten minutes, and goes quiet for them.
// Learned from a teacher's open hour: no appointment to arrange, a known place and time, and ten minutes is enough.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { change, example, MOVE, trainerOf, useAsk, WAYS, wayOf, type Ask, type Piece, type Slot, type Trainer } from './data';
import { Btn, By, Checks, Chip, Disc, Enter, Field, Fold, H, Hurts, Icon, Later, Line, Lnk, Screen, Shares, Sheet, T, Tag, Top, Undo, useNav, usePhone, useRoomy, V } from './kit';
import { useSkin } from './skin';
import { px, sp } from './tokens';

export const states = ['plan', 'hour', 'held', 'away', 'turn', 'with', 'off', 'after', 'later', 'other', 'hurts'] as const;
type At = (typeof states)[number];
const PRICE = 10, QUESTIONS = ['Is my back flat?', 'How far down for me?', 'Which weight to start with?', 'What can I do at home instead?'];
/** The two hours somebody is there this week. `taken` are spots other people hold; the last one always stays open for walking up. */
type Hour = { slot: Slot; who: Trainer; day: string; span: string; times: readonly string[]; taken: readonly number[]; until: string };
const HOURS: readonly Hour[] = [
  { slot: 'thu', who: 'c', day: 'Thursday', span: '6 to 7 pm', times: ['6:00', '6:10', '6:20', '6:30', '6:40', '6:50'], taken: [1, 3], until: '5 pm that day' },
  { slot: 'sat', who: 'a', day: 'Saturday', span: '10 to 11 am', times: ['10:00', '10:10', '10:20', '10:30', '10:40', '10:50'], taken: [0, 2], until: '9 am that day' },
];
const OPEN = 5, HELD = ['held', 'away', 'turn', 'with', 'off'];
const begin = (at?: string): Partial<Ask> => ({ way: 'visit', need: 'depth', slot: 'thu', who: 'c', shares: ['note', 'sets'], ...(at && HELD.includes(at) ? { agreed: PRICE, status: 'booked' as const } : at === 'after' ? { agreed: PRICE, status: 'answered' as const } : at === 'later' ? { agreed: PRICE, status: 'answered' as const, kept: ['cue', 'kg'] as const } : at === 'other' ? { way: 'video' as const } : {}) });

export function V7({ start }: { start?: string }) {
  const nav = useNav<At>('plan', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { tall } = usePhone(), roomy = useRoomy();
  const [spot, setSpot] = useState<number | null>(start && HELD.includes(start) ? 2 : null), [asks, setAsks] = useState<readonly string[]>([QUESTIONS[0], QUESTIONS[1]]), [sheet, setSheet] = useState<'other' | 'swap' | null>(null), [more, setMore] = useState(false), [again, setAgain] = useState<string | null>(null), [swapped, setSwapped] = useState(false);
  const who = trainerOf(a.who), hour = HOURS.find((x) => x.slot === a.slot) ?? HOURS[0], at = spot ?? 2, time = hour.times[at], end = at === OPEN ? (hour.slot === 'thu' ? '7:00' : '11:00') : hour.times[at + 1], way = wayOf(a.way);
  const pick = (x: Hour) => { act({ type: 'set', patch: { slot: x.slot, who: x.who } }); setSpot(null); };
  const out = (to: At) => { act({ type: 'cancel' }); nav.land(to); };

  switch (nav.at) {
    case 'plan': case 'later': {
      const later = nav.at === 'later';
      return (
        <Screen name={nav.at} tabs="plan">
          <V g={6} style={s.first}>
            <V g={1}><T k="title" head>{later ? 'Monday' : 'This week'}</T><T c="soft">{later ? 'Full-body strength, 35 minutes' : 'Three workouts. One done, two to go.'}</T></V>
            {later ? (
              <V g={4}><Line title={MOVE.name} detail={`${a.kept.includes('cue') ? change(a, 'cue').after : change(a, 'cue').before} ${a.kept.includes('kg') ? change(a, 'kg').after : change(a, 'kg').before}`} right={<Disc who={who.id} size={px.discSmall} />} /><Undo api={api} />
                <T c="soft">{`${a.kept.length ? `What you kept comes from ${who.name}, on ${hour.day}. ` : ''}Form’s coach, the app, reminds you while you train.`}</T>
                <Lnk label={`Read what ${who.name} wrote`} onPress={() => nav.go('after')} id="reopen" />
                <V style={[s.notice, { backgroundColor: skin.person, borderRadius: skin.radius }]} g={1}><T k="strong">{`${who.name} is there again on ${hour.day}`}</T><T c="soft">Walk up if something is unclear. Nothing is held for you.</T><Lnk label="Hold ten minutes" onPress={() => { act({ type: 'swap', who: hour.who }); act({ type: 'clear-undo' }); setSpot(null); nav.go('hour'); }} id="hold-again" /></V></V>
            ) : (
              <V g={5}>
                <V><Line title={MOVE.name} detail={swapped ? 'Out this week. One more set of back squats instead' : 'Left out on Monday, last Friday and last Wednesday'} right={swapped ? <Lnk label="Undo" onPress={() => setSwapped(false)} id="undo-swap" /> : undefined} /></V>
                <V g={3} style={[s.notice, { backgroundColor: skin.person, borderRadius: skin.radius }]}>
                  <T k="head" head>On Thursday from 6 to 7, a trainer is at your gym.</T><T>Walk up and show them. Ten minutes is often enough to stop guessing.</T><Btn label="See the hour" onPress={() => nav.go('hour')} id="see-hour" />
                </V>
                {a.status === 'cancelled' ? <Undo api={api} onUndo={() => nav.land(a.undo?.before.way === 'visit' ? 'held' : 'other')} /> : null}
                <V>{swapped ? null : <Lnk label="Swap it for something I know" onPress={() => setSwapped(true)} id="swap-move" />}<Lnk label="Something hurts" onPress={() => nav.go('hurts')} /></V>
              </V>
            )}
          </V>
        </Screen>
      );
    }
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('plan')))()} /></Screen>;
    case 'hour': return (
      <Screen name="hour" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />} foot={<Btn disabled={spot === null} label={spot === null ? 'Choose ten minutes' : `Hold ${time} for ${example(PRICE)}`} onPress={() => { act({ type: 'set', patch: { way: 'visit', slot: a.slot } }); act({ type: 'agree', price: PRICE }); act({ type: 'book' }); nav.land('held'); }} id="hold" />}>
        <V g={5}>
          <V g={3}>
            <T k="title" head>{`${hour.day}, ${hour.span}`}</T>
            <By who={hour.who} note="A person, by the racks" right={<Tag>Sample</Tag>} />
          </V>
          <View style={[s.hour, { backgroundColor: skin.quiet, borderRadius: skin.radius }]} accessibilityRole="radiogroup" accessibilityLabel="Ten-minute spots">
            {hour.times.map((x, i) => {
              const taken = hour.taken.includes(i), open = i === OPEN, mine = spot === i;
              return (
                <Pressable key={x} testID={`spot-${i}`} accessibilityRole="radio" accessibilityState={{ checked: mine, disabled: taken || open }} accessibilityLabel={`${x}, ${taken ? 'taken' : open ? 'stays open for walking up' : 'free'}`} disabled={taken || open} onPress={() => { setSpot(i); act({ type: 'clear-undo' }); }}
                  style={({ pressed }) => [s.spot, { minHeight: tall ? px.button + sp(1) : px.target - sp(1), borderRadius: skin.radius, backgroundColor: mine ? skin.go : taken || open ? 'transparent' : skin.raised }, pressed && s.pressed]}>
                  <T k="lead" c={mine ? 'on' : taken || open ? 'soft' : 'ink'} style={roomy ? undefined : s.when}>{x}</T>
                  <T c={mine ? 'on' : 'soft'} style={s.grow}>{mine ? 'You' : taken ? 'Someone else' : open ? 'Stays open, just walk up' : 'Free'}</T>
                  {mine ? <Icon name="check" size={px.icon} color={skin.onGo} /> : null}
                </Pressable>
              );
            })}
          </View>
          <V g={1}><T>{`${example(PRICE)} for ten minutes, paid afterwards. Give it up for nothing until ${hour.until}.`}</T>
            <Lnk label={hour.slot === 'thu' ? 'I can’t on Thursday' : 'Thursday after all'} onPress={() => pick(hour.slot === 'thu' ? HOURS[1] : HOURS[0])} id="other-hour" />
            <Lnk label="I’d rather not meet" onPress={() => setSheet('other')} id="not-meet" /></V>
          <V g={3}><T k="head" head>What do you want to show them?</T><H g={2} wrap>{QUESTIONS.map((x) => <Chip key={x} role="button" label={x} on={asks.includes(x)} onPress={() => setAsks(asks.includes(x) ? asks.filter((y) => y !== x) : [...asks, x])} />)}</H><Field placeholder="Something else" onSend={(x) => setAsks([...asks, x])} />{asks.filter((x) => !QUESTIONS.includes(x)).map((x) => <T key={x}>{`“${x}”`}</T>)}</V>
          <V><T k="head" head>{`What ${trainerOf(hour.who).name} may read before`}</T><Shares api={api} ids={['note', 'sets', 'history']} /><Fold label="Why you can trust them"><V g={3}><T>{`${trainerOf(hour.who).works}. ${trainerOf(hour.who).style}.`}</T><Checks version={7} /></V></Fold></V>
        </V>
        <Sheet open={sheet === 'other'} onClose={() => setSheet(null)} title="Without meeting">{WAYS.filter((w) => w.id !== 'visit').map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} onPress={() => { act({ type: 'set', patch: { way: w.id } }); setSheet(null); nav.go('other'); }} id={`way-${w.id}`} />)}</Sheet>
      </Screen>
    );
    case 'other': {
      const sent = a.status === 'booked';
      return (
        <Screen name="other" top={<Top onBack={sent ? undefined : nav.back ?? (() => nav.land('hour'))} />} room={sent ? skin.person : undefined} foot={sent ? <Btn kind="plain" label="Back to this week" onPress={() => nav.land('plan')} id="to-week" /> : <Btn label={`Yes, ${example(way.price)}`} onPress={() => { act({ type: 'agree' }); act({ type: 'book' }); }} id="yes-other" />}>
          <V g={5}>{sent ? <Disc who={who.id} size={px.discBig} /> : null}<T k="title" head>{sent ? `${who.name} has your question.` : `${way.name} with ${who.name}`}</T>
            <T>{sent ? `${way.when}. You’ll find it on Today. Nothing to pay before then.` : `${way.what}. ${way.when}.`}</T>
            {sent ? <Lnk label="Cancel, nothing to pay" onPress={() => out('plan')} id="cancel-other" /> : <V g={4}><T>{`${example(way.price)}, paid once it has happened. ${way.cancel}.`}</T><V><T k="head" head>What they may see</T><Shares api={api} ids={['note', 'sets']} /></V></V>}</V>
        </Screen>
      );
    }
    case 'held': {
      const part = (clock: string, title: string, detail: ReactNode, mine?: boolean) => (
        <View style={[s.part, mine && { backgroundColor: skin.person, borderRadius: skin.radius }]}><T k="lead" c={mine ? 'go' : 'soft'} style={roomy ? undefined : s.when}>{clock}</T><View style={s.grow}><T k={mine ? 'head' : 'strong'}>{title}</T>{typeof detail === 'string' ? <T c="soft">{detail}</T> : detail}</View></View>
      );
      const first = at === 0;
      return (
        <Screen name="held" tabs="plan" foot={<Later label={`${hour.day}, just before ${time}`} onPress={() => nav.land('turn')} />}>
          <V g={5} style={s.first}>
            <V g={2}><T k="title" head>{`${time} is yours.`}</T><T c="soft">{`${hour.day}, at your gym. We put your workout in an order that fits.`}</T></V>
            <Undo api={api} />
            <V g={1}>
              {first ? null : part(hour.times[0], 'Warm up, back squat', 'Come when you like, this is only the order')}
              {part(time, `The deadlift, with ${who.name}`, <V g={0.5} style={s.asks}>{asks.map((x) => <T key={x} c="soft">{x}</T>)}</V>, true)}
              {part(end, first ? 'Back squat, row, calf raise' : 'Row and calf raise', 'On your own again')}
            </V>
            <V><Lnk label="Choose another time" onPress={() => { act({ type: 'swap', who: hour.who }); act({ type: 'clear-undo' }); nav.go('hour'); }} id="move" /><Lnk label="Give up my spot" onPress={() => out('plan')} id="cancel" /><Lnk label="What if they can’t come?" onPress={() => nav.go('away')} id="to-away" /></V>
          </V>
        </Screen>
      );
    }
    case 'away': {
      const next = HOURS.find((x) => x.slot !== hour.slot) ?? HOURS[1];
      return (
        <Screen name="away" top={<Top onBack={nav.back ?? (() => nav.land('held'))} />}>
          <V g={5}><T k="title" head>{`${who.name} can’t come on ${hour.day}.`}</T><T>There is nothing to pay. You would hear this before you leave home. What suits you?</T>
            <V><Line title={`${next.day}, ${next.span}`} detail={`With ${trainerOf(next.who).name}, same place`} onPress={() => { act({ type: 'swap', who: next.who }); pick(next); nav.land('hour'); }} id="next-hour" /><Line title={`Show it by short video, ${example(12)}`} detail="Film one set, get notes by tomorrow" onPress={() => { act({ type: 'swap', who: a.who ?? 'c' }); act({ type: 'set', patch: { way: 'video' } }); nav.go('other'); }} id="by-video" /><Line title="Wait for next week" detail="The deadlift stays out until then" onPress={() => { setSwapped(true); out('plan'); }} id="wait" /></V></V>
        </Screen>
      );
    }
    case 'turn': return (
      <Screen name="turn" room={skin.person} foot={<Btn label="I’m with them" onPress={() => nav.land('with')} id="there" />}>
        <V g={6} style={s.calm}>
          <Disc who={who.id} size={px.discBig} />
          <V g={3}><T k="title" head>{`${who.name} is ready for you.`}</T><T>By the racks, with a Form name badge. Finish your set first. They wait.</T></V>
          {more ? <Enter><H g={2}><Icon name="circle-check" size={px.icon} color={skin.go} /><T style={s.grow}>They take five minutes for someone else. You’re next.</T><Lnk label="Undo" onPress={() => setMore(false)} id="undo-more" /></H></Enter> : <Lnk label="I need five more minutes" onPress={() => setMore(true)} id="more-time" />}
          <Lnk label="Something isn’t right" onPress={() => nav.go('off')} id="not-right" />
        </V>
      </Screen>
    );
    case 'with': return (
      <Screen name="with" room={skin.person} foot={<Later label="the ten minutes are over" onPress={() => { act({ type: 'answer' }); nav.land('after'); }} />}>
        <V g={6} style={s.calm}>
          <V g={3}><Disc who={who.id} size={px.discBig} /><T k="title" head>{`You’re with ${who.name} until ${end}.`}</T><T>Form stays quiet until then. No timers, nothing to log. They ask before they touch your shoulder or hip.</T></V>
          <V g={2}><T k="small" c="soft">You wanted to ask</T>{asks.map((x) => <T key={x} k="lead">{x}</T>)}</V>
          <Lnk label="Something isn’t right" onPress={() => nav.go('off')} id="not-right" />
        </V>
      </Screen>
    );
    case 'off': return (
      <Screen name="off" top={<Top onBack={nav.back ?? (() => nav.land('with'))} />}>
        <V g={5}><T k="title" head>You can walk away at any time.</T><T>You don’t owe an explanation, and you won’t pay for this.</T>
          <V><Line title="They aren’t here" detail="See what else you can do today" onPress={() => nav.go('away')} id="no-show" /><Line title="I felt uncomfortable" detail="Goes to a person at Form today. This trainer won’t see it" onPress={() => out('plan')} id="uncomfortable" /><Line title="Something hurts" detail="Stop, and see who can help" onPress={() => nav.go('hurts')} /></V></V>
      </Screen>
    );
    case 'after': {
      const pieces: readonly Piece[] = ['cue', 'kg'];
      return (
        <Screen name="after" top={<Top onBack={nav.back ?? (() => nav.land('plan'))} />} foot={<Btn label="Done" onPress={() => { act({ type: 'clear-undo' }); nav.land('later'); }} id="close-page" />}>
          <V g={5}><V g={3}><T k="title" head>{`What ${who.name} wrote down`}</T><By who={who.id} note={`A person. ${hour.day}, ten minutes`} right={<Tag>Sample</Tag>} /></V>
            <T k="lead">You bend well when you don’t think about the bar. Your lowest point is just below the knee. That is far enough.</T>
            {pieces.map((id) => { const c = change(a, id), on = a.kept.includes(id); return <V key={id} g={1}><T k="small" c="soft">{on ? `${c.name}, from Monday` : `${c.name}, now ${id === 'cue' ? `“${c.before.replace(/\.$/, '')}”` : c.before}`}</T><T k="head">{c.after}</T>{on ? <Lnk label="Undo" onPress={() => act({ type: 'leave', id })} id={`undo-${id}`} /> : <Lnk label="Put it in my plan" onPress={() => act({ type: 'keep', id })} id={`use-${id}`} />}</V>; })}
            <V g={3}><T k="head" head>Would you walk up again?</T><H g={2} wrap><Chip label="Yes" on={again === 'yes'} onPress={() => setAgain('yes')} id="again-yes" /><Chip label="Once was enough" on={again === 'once'} onPress={() => setAgain('once')} id="again-once" /><Chip label="Not a good fit" on={again === 'other'} onPress={() => setAgain('other')} id="again-other" /></H>
              {again === 'other' ? <Enter><T>{`Only Form sees this. You get the ${example(PRICE)} back, and we’ll tell you when someone else is there.`}</T></Enter> : again === 'yes' ? <Enter><T>{`${who.name} is there every ${hour.day}. Nothing is held until you say so.`}</T></Enter> : null}</V></V>
        </Screen>
      );
    }
  }
}
const s = StyleSheet.create({
  first: { paddingTop: sp(4) }, grow: { flex: 1 }, pressed: { opacity: px.pressed }, notice: { padding: sp(5) }, calm: { paddingTop: sp(10) }, asks: { paddingTop: sp(1) },
  hour: { padding: sp(1.5), gap: sp(1) }, spot: { flexDirection: 'row', alignItems: 'center', gap: sp(3), paddingHorizontal: sp(4) }, when: { width: px.target + sp(4) }, part: { flexDirection: 'row', gap: sp(3), padding: sp(4), alignItems: 'flex-start' },
});
