// 3. One program on the go is free for good. Membership is more places on the go, as a library card lets you take out more
// books at once. Every program can be read in full, and one that rests keeps its place.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, Credit, DayEnd, Go, k, Page, Person, Placeholder, Say, T, Tap, useBig, useKept, useRoom, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, hasMembership, longDate, money, monthOf, MOVES, plus, plusMonths, price, setsOf, TRIAL_DAYS, type Life, type MoveId } from './model';
import { u } from './tokens';

type ProgramId = 'steady' | 'back' | 'legs' | 'away';
type Program = { id: ProgramId; name: string; weeks: number; days: number; art: MoveId; about: string; moves: readonly MoveId[] };
const PROGRAMS: Record<ProgramId, Program> = {
  steady: { id: 'steady', name: 'Steady strength', weeks: 8, days: 3, art: 'back-squat', about: 'The main lifts, a little more each week.', moves: ['back-squat', 'bent-over-row', 'calf-raise'] },
  back: { id: 'back', name: 'A stronger back', weeks: 6, days: 2, art: 'bent-over-row', about: 'Rows, hinges and the small muscles between your shoulder blades.', moves: ['bent-over-row', 'romanian-deadlift', 'push-up'] },
  legs: { id: 'legs', name: 'One leg at a time', weeks: 6, days: 2, art: 'reverse-lunge', about: 'Balance and even strength on both sides.', moves: ['reverse-lunge', 'calf-raise', 'romanian-deadlift'] },
  away: { id: 'away', name: 'Away from the gym', weeks: 4, days: 3, art: 'push-up', about: 'No equipment, twenty minutes.', moves: ['push-up', 'reverse-lunge', 'calf-raise'] },
};
const ALL = Object.keys(PROGRAMS) as ProgramId[];
type Shelf = { going: ProgramId[]; /** The week a program is in; it keeps this while it rests. */ week: Partial<Record<ProgramId, number>>; /** Which one stays if the extra places close. */ stays: ProgramId };
const START: Shelf = { going: ['steady'], week: { steady: 4 }, stays: 'steady' };
const TWO: Shelf = { going: ['steady', 'back'], week: { steady: 5, back: 2 }, stays: 'steady' };
type Where = { at: 'home' } | { at: 'program'; id: ProgramId } | { at: 'card' } | { at: 'gift' };

const ends = (l: Life) => l.firstCharge ?? l.until;

function Screen({ life, send, opens }: VersionProps) {
  const member = hasMembership(life), [shelf, setShelf] = useKept<Shelf>('places', life.stage === 'free' || (life.stage === 'trial' && opens === 'trial') ? START : TWO);
  const [where, go] = useState<Where>(opens === 'limit' ? { at: 'program', id: 'back' } : opens === 'membership' || opens === 'leaving' || opens === 'reminder' || opens === 'problem' ? { at: 'card' } : opens === 'notice' && life.notice && life.notice !== 'back' && life.notice !== 'ended' ? { at: 'card' } : opens === 'gift' ? { at: 'gift' } : { at: 'home' });
  const [undo, setUndo] = useState<{ text: string; back: Shelf } | null>(null);
  // Without membership one program is on the go: the one the person chose to keep there. The others rest where they were.
  const going = member ? shelf.going : shelf.going.length > 1 ? [shelf.stays] : shelf.going, now: Shelf = { ...shelf, going };
  const change = (next: Shelf, text: string) => { setUndo({ text, back: now }); setShelf(next); go({ at: 'home' }); };
  const props = { life, send, shelf: now, setShelf, member, go };
  if (where.at === 'program') return <ProgramPage {...props} id={where.id} change={change} asking={opens === 'limit'} />;
  if (where.at === 'card') return <Card {...props} opens={opens} />;
  if (where.at === 'gift') return <Gift {...props} />;
  return <Home {...props} undo={undo} takeBack={() => { if (undo) setShelf(undo.back); setUndo(null); }} />;
}
type Props = { life: Life; send: VersionProps['send']; shelf: Shelf; setShelf: (s: Shelf) => void; member: boolean; go: (w: Where) => void };

function Home({ life, send, shelf, go, member, undo, takeBack }: Props & { undo: { text: string } | null; takeBack: () => void }) {
  const skin = useSkin(), room = useRoom(), big = useBig(), resting = ALL.filter((id) => !shelf.going.includes(id)), places = member ? 3 : 1;
  useScreen('Your programs');
  return (
    <Page id="v3-home" pad={false} gap={u[18]} foot={<DayEnd send={send} />}>
      <View style={[k.gutter, s.head, big && k.stack]}>
        <View style={big ? null : k.fill}><T tone="soft">{longDate(life.day)}</T><T k="title" header>On the go</T></View>
        <Tap id="v3-card" label="Your places" onPress={() => go({ at: 'card' })} style={[s.places, { backgroundColor: life.stage === 'problem' ? skin.careTint : skin.quiet }]}><T k="strong" tone={life.stage === 'problem' ? 'care' : 'ink'}>{`${shelf.going.length} of ${places} ${places === 1 ? 'place' : 'places'}`}</T></Tap>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.going}>
        {shelf.going.map((id) => <Going key={id} id={id} week={shelf.week[id] ?? 1} wide={shelf.going.length === 1 && !member} low={room.small} onOpen={() => go({ at: 'program', id })} />)}
        {member && shelf.going.length < 3 ? <View style={[s.empty, { borderColor: skin.line, borderRadius: skin.radius }]}><T k="strong">{shelf.going.length === 1 ? 'Room for two more' : 'Room for one more'}</T><T tone="soft">{`Pick one below.${life.stage === 'trial' ? ` Free until ${date(life.firstCharge!)}.` : ''}`}</T></View> : null}
      </ScrollView>
      {undo ? <View style={k.gutter}><Changed text={undo.text} onUndo={takeBack} id="v3-undo" /></View> : null}
      {life.stage === 'left' && life.notice !== 'back' ? <View style={k.gutter}><T>{`${PROGRAMS[shelf.stays].name} stays on the go, free. The others rest below at the week you reached.`}</T></View> : null}
      {life.notice === 'back' ? <View style={k.gutter}><T>{`Welcome back. ${PROGRAMS[shelf.going[0]].name} is where you left it, and so is everything on the shelf.`}</T></View> : null}
      <View style={s.shelf}>
        <T k="head" header style={k.gutter}>Resting</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.going}>
          {resting.map((id) => (
            <Tap key={id} id={`v3-open-${id}`} label={`${PROGRAMS[id].name}. Read it`} onPress={() => go({ at: 'program', id })} style={s.rest}>
              <Person move={PROGRAMS[id].art} style={[s.restArt, room.small && s.restLow]} />
              <T k="strong">{PROGRAMS[id].name}</T><T k="note" tone="soft">{shelf.week[id] ? `Waiting at week ${shelf.week[id]}` : `${PROGRAMS[id].weeks} weeks`}</T>
            </Tap>
          ))}
        </ScrollView>
      </View>
      <View style={k.gutter}><Btn id="v3-gift" kind="bare" label="Give someone a program" onPress={() => go({ at: 'gift' })} /><Credit /></View>
    </Page>
  );
}

function Going({ id, week, wide, low, onOpen }: { id: ProgramId; week: number; wide: boolean; low: boolean; onOpen: () => void }) {
  const p = PROGRAMS[id], skin = useSkin();
  return (
    <Tap id={`v3-going-${id}`} label={`${p.name}, week ${week} of ${p.weeks}`} onPress={onOpen} style={[s.goingOne, wide ? s.wide : s.half, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}>
      <Person move={p.art} style={low ? s.artLow : s.art} />
      <View style={s.goingText}><T k="head">{p.name}</T><T>{`Week ${week} of ${p.weeks}. Today: ${p.moves.map((m) => MOVES[m].name.toLowerCase()).slice(0, wide ? 3 : 2).join(', ')}.`}</T></View>
    </Tap>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function ProgramPage({ id, life, send, shelf, setShelf, member, go, change, asking }: Props & { id: ProgramId; change: (s: Shelf, text: string) => void; asking: boolean }) {
  const p = PROGRAMS[id], skin = useSkin(), on = shelf.going.includes(id), week = shelf.week[id], [picked, setPicked] = useKept<string[]>(`days-${id}`, ['Tue', 'Fri', 'Sat'].slice(0, p.days)), current = shelf.going[0], full = shelf.going.length >= (member ? 3 : 1);
  const [stage, setStage] = useState<'read' | 'full'>(asking && !on && full ? 'full' : 'read'), was = PROGRAMS[current];
  useScreen(p.name);
  const start = () => { if (full) { setStage('full'); return; } change({ ...shelf, going: [...shelf.going, id], week: { ...shelf.week, [id]: week ?? 1 } }, `${p.name} is on the go, ${picked.join(' and ')}. Form fits both into one week.`); };
  const swap = () => change({ going: [id, ...shelf.going.slice(1)], stays: id, week: { ...shelf.week, [id]: week ?? 1 } }, `${p.name} is on the go. ${was.name} rests at week ${shelf.week[current]}.`);
  // Apple's page said yes while two programs were waiting for a place: both get one.
  const said = life.said && member && stage === 'full' && !full;
  return (
    <Page id="v3-program" top={<Back label="Programs" onPress={() => go({ at: 'home' })} id="v3-back" />} foot={on ? (
      <>{shelf.going.length > 1 ? <Btn id="v3-rest" kind="soft" label={`Let it rest at week ${week}`} onPress={() => change({ ...shelf, going: shelf.going.filter((g) => g !== id), stays: shelf.going.find((g) => g !== id)! }, `${p.name} rests at week ${week}.`)} /> : <T style={k.center}>This is the one you have on the go.</T>}</>
    ) : said ? <Btn id="v3-both" label={`Start on ${picked.join(' and ')}`} onPress={start} /> : stage === 'read' ? <Btn id="v3-start" label={week ? `Go on from week ${week}` : `Start on ${picked.join(' and ')}`} onPress={start} /> : null}>
      <View style={s.programHead}><Person move={p.art} style={s.programArt} /><View style={k.fill}><T k="title" header>{p.name}</T><T>{`${p.weeks} weeks, ${p.days} days a week`}</T></View></View>
      {stage === 'full' && !said ? (
        <Arrive style={s.choice}>
          <T k="head" header>{`${was.name} has your place`}</T>
          <T>{`Your days are kept: ${picked.join(' and ')}. How would you like to start?`}</T>
          <Tap id="v3-swap" label={`Swap them. ${was.name} rests`} onPress={swap} style={[s.option, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T k="strong">Swap them, free</T><T>{`${was.name} rests at week ${shelf.week[current]}. Swap back whenever you like.`}</T></Tap>
          <Tap id="v3-try" label="Keep both, with membership" onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} style={[s.option, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}><T k="strong">Keep both, with membership</T><T>{life.since ? `Three places, fitted into one week. ${price(life)} from today.` : `Three places, fitted into one week. Free until ${date(plus(life.day, TRIAL_DAYS))}, then ${price(life)}.`}</T></Tap>
          <Placeholder />
        </Arrive>
      ) : (
        <>
          <T k="lead">{p.about}</T>
          {said ? <Changed text={`${life.said} There’s room for both.`} /> : null}
          {!on ? (
            <View style={s.gap}><T k="strong">{`Pick your ${p.days} days`}</T>
              <View style={s.dayRow}>{DAYS.map((d) => { const has = picked.includes(d); return <Tap key={d} id={`v3-day-${d}`} role="checkbox" on={has} label={d} onPress={() => setPicked((all) => (has ? all.filter((x) => x !== d) : DAYS.filter((x) => all.includes(x) || x === d).slice(-p.days)))} style={[s.dayChip, { backgroundColor: has ? skin.action : skin.quiet }]}><T k="note" tone={has ? 'onAction' : 'ink'} style={k.center}>{d}</T></Tap>; })}</View></View>
          ) : null}
          <View style={s.gap}><T k="strong">The first day, in full</T>{p.moves.map((m) => <View key={m} style={k.side}><Person move={m} style={s.mini} /><View style={k.fill}><T k="strong">{MOVES[m].name}</T><T k="note" tone="soft">{setsOf(MOVES[m])}</T></View></View>)}</View>
          <T k="note" tone="soft">Every program can be read to the end, free. How to do each movement and when to stop is on its page.</T><Credit />
        </>
      )}
    </Page>
  );
}

/** Your places: the membership page. The two sizes are the plan; the date and price sit with the one you have. */
function Card({ life, send, shelf, setShelf, member, go, opens }: Props & { opens: VersionProps['opens'] }) {
  const skin = useSkin(), extra = shelf.going.length > 1, end = ends(life), yearly = life.every === 'year', [leaving, setLeaving] = useState(opens === 'leaving');
  useScreen('Your places');
  const state = life.stage === 'trial' ? `Free until ${longDate(life.firstCharge!)}. Then ${price(life)}.` : life.stage === 'member' ? `${price(life)}. Next payment ${longDate(life.next!)}.` : life.stage === 'problem' ? `${money(life.cents[life.every])} didn’t go through. All three stay open until ${longDate(life.until!)}.` : life.stage === 'ending' ? `Open until ${longDate(life.until!)}. No more payments.` : life.since ? `${price(life)}, from today.` : `Two weeks free, then ${price(life)}.`;
  const choosing = member && extra && (leaving || life.stage === 'trial' || life.stage === 'ending' || life.stage === 'problem');
  return (
    <Page id="v3-places" top={<Back label="Programs" onPress={() => go({ at: 'home' })} id="v3-back" />}>
      <T k="title" header>How many at once?</T>
      <View style={s.sizes} accessibilityRole="radiogroup">
        <Tap id="v3-one" role="radio" on={!member || life.stage === 'ending'} label="One place, free for good" onPress={() => { if (member && life.stage !== 'ending') setLeaving(true); }} style={[s.size, { borderRadius: skin.radius, backgroundColor: !member || leaving || life.stage === 'ending' ? skin.tint : skin.quiet }]}><T k="huge">1</T><T k="strong">Free, for good</T><T k="note" tone="soft">{!member ? 'You have this' : 'Any program, one at a time'}</T></Tap>
        <Tap id="v3-three" role="radio" on={member && life.stage !== 'ending'} label={`Three places. ${state}`} onPress={() => { setLeaving(false); if (!member) send({ do: 'ask', ask: life.since ? 'buy' : 'start' }); else if (life.stage === 'ending') send({ do: 'ask', ask: 'keep' }); }} style={[s.size, { borderRadius: skin.radius, backgroundColor: member && !leaving && life.stage !== 'ending' ? skin.tint : skin.quiet }]}><T k="huge">3</T><T k="strong">{price(life)}</T><T k="note" tone="soft">{member ? `You have this${life.stage === 'ending' ? ` until ${date(life.until!)}` : ''}` : 'Fitted into one week'}</T></Tap>
      </View>
      <T k="lead" tone={life.stage === 'problem' ? 'care' : 'ink'}>{state}</T>
      {life.stage === 'problem' ? <Btn id="v3-fix" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /> : null}
      {choosing ? (
        <Arrive style={s.gap}>
          <T k="head" header>{life.stage === 'trial' ? `If you go back to one on ${date(end!)}, which stays?` : 'With one place, which stays on the go?'}</T>
          <View accessibilityRole="radiogroup" style={s.gapSmall}>{shelf.going.map((id) => { const on = shelf.stays === id; return <Tap key={id} id={`v3-stays-${id}`} role="radio" on={on} label={PROGRAMS[id].name} onPress={() => setShelf({ ...shelf, stays: id })} style={[s.stay, { backgroundColor: on ? skin.tint : skin.quiet }]}><View style={k.fill}><T k="strong">{PROGRAMS[id].name}</T><T k="note" tone="soft">{on ? 'Stays on the go' : `Rests at week ${shelf.week[id]}`}</T></View>{on ? <Icon name="check" size={u[22]} color={skin.action} /> : null}</Tap>; })}</View>
          <T k="note" tone="soft">Nothing is deleted. Every set you logged stays in your history.</T>
          {life.stage !== 'ending' ? <Btn id="v3-stop" kind="soft" label={`Go back to one place on ${date(end ?? life.next ?? life.day)}`} onPress={() => send({ do: 'ask', ask: 'stop' })} /> : <Btn id="v3-keep" kind="soft" icon="undo-2" label="Keep three after all" onPress={() => send({ do: 'ask', ask: 'keep' })} />}
        </Arrive>
      ) : leaving ? <Btn id="v3-stop" kind="soft" label={`Go back to one place on ${date(life.next ?? life.day)}`} onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
      {life.said ? <Changed text={life.said} /> : null}
      <View>
        {member && life.stage !== 'ending' ? <Btn id="v3-every" kind="bare" icon="calendar-days" label={yearly ? `Pay by the month, ${price(life, 'month')}` : `Pay by the year, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : null}
        <Btn id="v3-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
        {member && life.stage !== 'ending' ? <Btn id="v3-manage" kind="bare" icon="external-link" label="Manage with Apple" onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
      </View>
      <Placeholder />
    </Page>
  );
}

/** Lending a hand: a program for someone, with three months of places to do it in. */
function Gift({ life, send, go }: Props) {
  const skin = useSkin(), [id, setId] = useKept<ProgramId>('gift-program', 'legs'), [words, setWords] = useKept('gift-words', ''), sent = !!life.said && life.said.includes('gift');
  useScreen('Give a program');
  return (
    <Page id="v3-gift" top={<Back label="Programs" onPress={() => go({ at: 'home' })} id="v3-back" />} foot={sent ? <Btn id="v3-gift-done" label="Done" onPress={() => { send({ do: 'heard' }); go({ at: 'home' }); }} /> : <Btn id="v3-give" label={`Give it, ${money(2999)} once`} onPress={() => send({ do: 'ask', ask: 'give' })} />}>
      <View style={k.tight}><T k="title" header>{sent ? 'Ready to send' : 'Give someone a program'}</T><T k="lead">{sent ? 'You send the link yourself, in a message or on paper. It works once.' : `They get three places for three months, until ${monthOf(plusMonths(life.day, 3))}. It ends by itself and they never pay.`}</T></View>
      {sent ? (
        <Arrive style={[s.card, { backgroundColor: skin.calm, borderRadius: skin.radius }]}><Person move={PROGRAMS[id].art} style={s.artLow} /><T k="head">{PROGRAMS[id].name}</T><T>{words || 'For you, to start whenever you like.'}</T></Arrive>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.giftRow} style={s.bleed}>
            {ALL.map((p) => <Tap key={p} id={`v3-gift-${p}`} role="radio" on={id === p} label={PROGRAMS[p].name} onPress={() => setId(p)} style={s.rest}><Person move={PROGRAMS[p].art} style={[s.restArt, id === p && { borderWidth: u[3], borderColor: skin.action }]} /><T k="strong">{PROGRAMS[p].name}</T></Tap>)}
          </ScrollView>
          {words ? <Changed text={words} id="v3-words-undo" undo="Rewrite" onUndo={() => setWords('')} /> : <Say id="v3-words" hint="A line from you" send="Use this line" onSend={setWords} />}
          <T>You won’t see what they do with it, and they won’t see anything of yours.</T><Placeholder /><Credit />
        </>
      )}
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: u[12] }, places: { borderRadius: u[22], paddingHorizontal: u[16] }, going: { paddingHorizontal: u[22], gap: u[12] },
  goingOne: { overflow: 'hidden', justifyContent: 'flex-start' }, wide: { width: u[320] + u[32] }, half: { width: u[280] - u[4] }, art: { height: u[200], borderRadius: 0 }, artLow: { height: u[120], borderRadius: 0 }, goingText: { paddingHorizontal: u[18], paddingBottom: u[16], paddingTop: u[4], gap: u[4] },
  shelf: { gap: u[10] }, empty: { width: u[184], borderWidth: u[2], padding: u[18], gap: u[4], justifyContent: 'center' }, rest: { width: u[144], gap: u[2], justifyContent: 'flex-start' }, restArt: { height: u[104], marginBottom: u[4] }, restLow: { height: u[80] },
  programHead: { flexDirection: 'row', gap: u[16], alignItems: 'center' }, programArt: { width: u[120], height: u[120] }, choice: { gap: u[14] }, option: { padding: u[18], gap: u[4] }, gap: { gap: u[12] }, gapSmall: { gap: u[8] },
  dayRow: { flexDirection: 'row', gap: u[6] }, dayChip: { flex: 1, minHeight: u[48], borderRadius: u[16] }, mini: { width: u[72], height: u[64] },
  sizes: { flexDirection: 'row', gap: u[10] }, size: { flex: 1, padding: u[18], justifyContent: 'flex-start' }, stay: { flexDirection: 'row', alignItems: 'center', gap: u[8], borderRadius: u[18], paddingHorizontal: u[16], paddingVertical: u[10], justifyContent: 'flex-start' },
  giftRow: { gap: u[12], paddingHorizontal: u[22] }, bleed: { marginHorizontal: -u[22] }, card: { padding: u[20], gap: u[8] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Your extra places are free until ${date(l.firstCharge!)}`, body: `Then ${price(l)}. Keep them, or choose which program stays.` };
    case 'paid': return { title: 'Three places, paid', body: `The next payment is ${longDate(l.next!)}.` };
    case 'problem': return { title: 'The payment didn’t go through', body: `Your programs stay on the go until ${date(l.until!)}.` };
    case 'ended': return { title: 'Back to one place', body: 'Your program goes on, free. The others rest at the week you reached.' };
    case 'back': return { title: 'Your program is where you left it', body: 'Go on from the same week whenever you like.' };
    default: return null;
  }
};
export const version = { title: '3. Standard: one program free, more places for members', skin: 'standard' as const, notice, Screen };
