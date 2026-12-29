// 5. Refined: a short note that unfolds. Each screen is a few plain sentences. An underlined phrase grows, inside its own
// sentence, into the figures behind it, and folds back the same way. (Pattern: stretchtext, and margin notes in a book.)
import { useState, type ReactNode } from 'react';
import { Platform, Text } from 'react-native';
import { Box, Btn, Care, Changed, Link, Page, Phone, Rise, SetScreen, StartBtn, T, useApp, useUI, Weeks, type App } from './kit';
import { face } from './tokens';
import { factsOf, kg, movesOf, nameOf, screenOf, SETS, WORKOUT, type PieceId, type Screen, type StateName } from './model';

type Phrase = { id: PieceId; short: string; long: string };
type Note = readonly (string | Phrase)[];
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];

function noteOf(app: App, screen: Screen): Note {
  const a = app.account, m = app.move, moves = movesOf(a), fresh = a === 'new', back = a === 'back';
  const sq = moves[0].trend.filter((x): x is number => x !== null);
  if (screen === 'today') return [
    'Today is legs and back: ', { id: 'plan', short: 'three movements', long: `${moves.map((x) => `${x.name.toLowerCase()} with ${kg(x.kg)}`).join(', then ').replace('romanian', 'Romanian')}, three sets of each` }, ', ',
    { id: 'time', short: `about ${WORKOUT.minutes} minutes`, long: `about ${WORKOUT.minutes} minutes, which is 5 to warm up, 14 lifting and 16 resting` }, '. End each set ',
    { id: 'feel', short: 'with a little left in you', long: 'while you could still do about two more reps' }, '.',
    ...(fresh ? [' It is your first workout, so there is no last time to show yet.'] as const : [
      ' You last trained ', { id: 'lastday', short: back ? 'five weeks ago' : 'on Sunday', long: back ? 'on Sunday 6 December, all nine sets in 35 minutes' : 'on Sunday 22 November, all nine sets in 36 minutes' } as Phrase,
      back ? ', so ' : ', and ', { id: 'why', short: back ? 'today is lighter' : 'one weight goes up', long: back ? 'today is lighter: back squat starts at 35 kg instead of 42.5 kg' : 'the bent-over row goes up from 20 to 22.5 kg, because you did nearly every rep' } as Phrase, '.']),
  ];
  if (screen === 'set') return [
    `Set ${app.workout.set + 1} of ${SETS}. ${NUMBER[m.reps][0].toUpperCase()}${NUMBER[m.reps].slice(1)} ${m.many} with ${kg(m.kg)}, `,
    ...(m.last.length ? [{ id: 'last', short: back ? 'less than last time' : m.kg > m.lastKg ? 'a little more than on Sunday' : 'the same as on Sunday', long: `where ${back ? 'on 6 December' : 'on Sunday'} you did ${m.last.join(', ')} reps with ${kg(m.lastKg)}` } as Phrase] : ['your first time with this one']),
    '. Stop ', { id: 'effort', short: 'with a little left', long: 'while you could still do about two more, or as soon as a rep slows right down' }, ', at ', { id: 'pace', short: 'an easy pace', long: `an easy pace, ${m.pace.replace(', ', ' and ')}` },
    ', then rest ', { id: 'rest', short: m.restMin === 2 ? 'two minutes' : 'a minute and a half', long: `${m.restMin === 2 ? 'two minutes' : 'a minute and a half'}, or longer if you want it` }, '. On the bar: ',
    { id: 'plates', short: `${kg(m.kg)} in all`, long: app.piecesFor('set').find((p) => p.id === 'plates')!.say.replace(/\.$/, '').replace(/^(\w)/, (c) => c.toLowerCase()) }, '.',
  ];
  if (fresh) return ['Nothing is logged yet. After your first workout this note will say what you did, and after two it can say what has changed.'];
  return [
    back ? 'In the four weeks before your break you trained ' : 'In the last eight weeks you trained ', { id: 'workouts', short: back ? 'ten times' : 'eighteen times', long: back ? 'ten times: 90 sets, 9 in each workout' : 'eighteen times: 162 sets, 9 in each workout' },
    ', ', { id: 'days', short: 'mostly on Tuesdays', long: back ? 'on 4 Tuesdays, 3 Thursdays and 3 Sundays' : 'on 7 Tuesdays, 6 Thursdays and 5 Sundays' }, '. Your best set of eight squats went ', { id: 'lift', short: 'up', long: `from ${kg(sq[0])} to ${kg(sq[sq.length - 1])}` },
    '. You stop most sets ', { id: 'hard', short: 'with about two reps left', long: back ? 'with 2 to 2.5 reps left, logged on all 90 sets' : 'with about 2 reps left, down from 3 in October, logged on 99 of 162 sets' }, `. ${factsOf(a).missed}`,
  ];
}

function NoteText({ note, open, onTap, s }: { note: Note; open: readonly PieceId[]; onTap: (id: PieceId) => void; s: number }) {
  const { look, scale } = useUI(), px = s * (1 + (scale - 1) * 0.7);
  return (
    <Text allowFontScaling={false} style={{ fontFamily: face.serif, fontSize: px, lineHeight: Math.max(px * 1.56, px + 16), color: look.ink }}>
      {note.map((x, i): ReactNode => (typeof x === 'string' ? x : (
        <Text key={`${x.id}-${i}`} testID={`phrase-${x.id}`} onPress={() => onTap(x.id)} accessibilityRole={Platform.OS === 'web' ? 'link' : 'button'} accessibilityHint={open.includes(x.id) ? 'Folds this phrase' : 'Opens this phrase'}
          style={{ color: look.accent, fontFamily: open.includes(x.id) ? face.serifTitle : face.serif, textDecorationLine: open.includes(x.id) ? 'none' : 'underline', textDecorationColor: look.mark, backgroundColor: open.includes(x.id) ? look.wash : undefined }}>{open.includes(x.id) ? x.long : x.short}</Text>
      )))}
    </Text>
  );
}

const LONG: readonly PieceId[] = ['plan', 'feel', 'lastday', 'last', 'effort', 'workouts', 'lift'];
export default function V5({ state }: { state: StateName }) {
  const app = useApp(state), { short } = useUI(), screen = app.screen, [kept, setKept] = useState<readonly PieceId[]>(state === 'back' ? LONG : state === 'today' ? ['feel'] : []);
  const [now, setNow] = useState<readonly PieceId[] | null>(null), [used, setUsed] = useState(state !== 'start' && state !== 'new'), [was, setWas] = useState<{ ids: readonly PieceId[]; text: string } | null>(null), [asked, setAsked] = useState(false);
  const open = now ?? kept, here = (ids: readonly PieceId[]) => ids.filter((x) => screenOf(x) === screen), note = noteOf(app, screen), phrases = note.filter((x): x is Phrase => typeof x !== 'string').map((x) => x.id);
  const tap = (id: PieceId) => { setUsed(true); setWas(null); setNow(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]); };
  const differs = now !== null && (here(now).length !== here(kept).length || here(now).some((x) => !kept.includes(x)));
  const all = phrases.length > 0 && phrases.every((x) => open.includes(x));
  const save = (ids: readonly PieceId[], text: string) => { setWas({ ids: kept, text }); setKept(ids); setNow(null); };
  const go = (t: App['tab']) => { setNow(null); setWas(null); app.go(t); };
  const live: App = { ...app, go, jump: (a) => { setNow(null); setWas(null); setAsked(false); app.jump(a); } };
  const charts = screen === 'progress' ? open.filter((x) => ['workouts', 'lift', 'hard'].includes(x) && phrases.includes(x)) : [];
  const foot = (
    <Box gap={6} mt={4}>
      {!used && phrases.length ? <T c="soft">Tap an underlined phrase and it opens in the sentence. Tap again to fold it.</T> : null}
      {was ? <Changed plain text={was.text} onUndo={() => { setKept(was.ids); setWas(null); }} /> : null}
      {differs ? <Rise><Box gap={2}><T c="soft">{here(open).length > here(kept).length ? 'Longer for now. It folds when you leave this screen.' : 'Shorter for now. It opens again next time.'}</T><Box row wrap gap={18}><Link onPress={() => save(open, 'Kept. This note will read like this next time.')} id="keep-note">Keep it like this</Link><Link onPress={() => setNow(null)} id="put-back" c="soft">Put it back</Link></Box></Box></Rise>
          : phrases.length ? <Box row wrap gap={18}>{!all ? <Link onPress={() => { setUsed(true); setNow([...new Set([...open, ...phrases])]); }} id="open-all" c="soft">Open the whole note</Link> : null}{here(open).length ? <Link onPress={() => save(kept.filter((x) => screenOf(x) !== screen), 'Short again. Nothing you logged is deleted.')} id="fold-all" c="soft">Make it short</Link> : null}</Box> : null}
    </Box>
  );
  const text = <NoteText note={note} open={open} onTap={tap} s={screen === 'set' ? 21 : short ? 22 : 25} />;
  const back = app.account === 'back' && !asked && kept.length > 0 ? (
    <Box id="ask-back" gap={10}><T f="serif" s={21}>Welcome back. In November you kept this note long. Would you like it long or short today?</T>
      <Box row gap={10}><Btn small kind="quiet" onPress={() => { setAsked(true); }} id="keep">Long, as before</Btn><Btn small kind="quiet" onPress={() => { setAsked(true); save([], 'Short, on every screen. The rest is one tap away.'); }} id="short">Short</Btn></Box></Box>
  ) : null;
  return (
    <Phone app={live} tabs={app.tab !== 'workout' || app.workout.status !== 'on'}>
      {app.tab === 'today' ? <Page id="today" grow gap={16} foot={<StartBtn app={app} />}><T c="soft">{factsOf(app.account).day}</T>{back}{text}{foot}<Box flex={1} /><Care account={app.account} /></Page>
        : app.tab === 'workout' ? <SetScreen app={live}>{text}{foot}</SetScreen>
          : <Page id="progress" grow gap={18}><T f="title" s={32} head>How it is going</T>{text}{charts.map((id) => { const p = app.piecesFor('progress').find((x) => x.id === id)!; return <Rise key={`${id}-${app.account}`}><Box gap={8}><T w={6}>{`${nameOf(id)}, ${id === 'lift' ? 'best set of 8 in kg' : id === 'hard' ? 'reps left' : 'each week'}`}</T><Weeks piece={p} account={app.account} h={90} /></Box></Rise>; })}{foot}</Page>}
    </Phone>
  );
}
