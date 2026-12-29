// 7. Refined. Two days side by side, like the facing pages of a diary. What can happen depends on what is on the other page:
// a free day can take the workout, a full one can trade or share. Nothing else is on screen while deciding.
import { useMemo, useState } from 'react';
import { Box, Btn, ClashNotes, Ico, Often, Page, Reveal, Shell, shorterText, T, Tap, TopBar, Undo, useBig, useFrame, useTabs, useWeek, Words } from './kit';
import { ahead, apply, bestDay, canRepeat, dateNumber, dateText, dayName, diff, facts, get, isStrength, lastDay, minutes, missed, newClashes, onDay, onDayWord, PLAN, strengthOn, THIS_WEEK, title, TODAY, weekOf, type Change, type Heard, type Item, type Plan } from './week';
import { css } from './tokens';

type How = 'move' | 'trade' | 'join' | 'both' | 'leave' | 'short';
const LAST = 11;
type Pair = { left: number; right: number };
const side = (left: number, right: number): Pair => ({ left, right });
const itemAt = (plan: Plan, day: number): Item | undefined => (day < TODAY ? plan.items.find((i) => i.day === day && i.status === 'missed') : strengthOn(plan, day));

/** One page: the day, and what is on it. */
function Leaf({ plan, day, fresh, testID }: { plan: Plan; day: number; fresh: boolean; testID: string }) {
  const { look, small } = useFrame(), big = useBig(), here = onDay(plan, day), it = itemAt(plan, day), walk = here.find((i) => !isStrength(i));
  return (
    <Box testID={testID} f={1} rad={look.radius} bg={fresh ? look.pale : look.panel} px={14} py={small ? 12 : 18} gap={2} minH={big ? undefined : small ? 222 : 330} style={[css.leaf, { shadowColor: look.ink }]}>
      <T r="small" c={day === TODAY ? 'accent' : 'soft'} numberOfLines={1}>{day === TODAY ? 'Today' : dayName(day)}</T><T r="head">{dateText(day)}</T>
      <Box mt={small ? 6 : 12} gap={3}>
        {it ? (
          <>
            <T r="strong">{title(it)}</T><T r="small" c="soft">{it.status === 'missed' ? 'Not done' : `About ${minutes(it)} min`}</T>
            <Box mt={small ? 2 : 8} gap={small ? 0 : 4}>{it.parts.filter((p) => p.sets).slice(0, small ? 5 : 7).map((p) => <T key={p.key} r="small" numberOfLines={1}>{p.name}</T>)}</Box>
          </>
        ) : <T c="gone">{walk ? 'A walk, 30 min' : 'Free'}</T>}
        {it && walk ? <T r="small" c="soft">and a walk</T> : null}
      </Box>
    </Box>
  );
}

export default function V7({ state }: { state: string | null }) {
  const { look } = useFrame(), big = useBig(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, [{ do: 'trade', a: 2, b: 4 }]) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Lower body and full body traded days.', ids: [], day: 4 } : null, begin ? PLAN : undefined), { plan } = week;
  const [pair, setPair] = useState<Pair | null>(['choose', 'squeeze', 'every'].includes(state ?? '') ? side(2, 4) : state === 'clash' ? side(2, 3) : state === 'missed' ? { left: 0, right: bestDay(PLAN, 'upper-0') } : null);
  const [how, setHow] = useState<How | null>(state === 'squeeze' ? 'join' : state === 'clash' ? 'move' : state === 'every' ? 'trade' : null), [every, setEvery] = useState(state === 'every');
  const a = pair ? itemAt(plan, pair.left) : undefined, b = pair ? strengthOn(plan, pair.right) : undefined;
  const changes = useMemo<Change[]>(() => {
    if (!pair || !a || !how) return [];
    switch (how) {
      case 'trade': return b ? [{ do: 'trade', a: pair.left, b: pair.right }] : [];
      case 'join': return b ? [{ do: 'join', id: a.id, into: b.id, day: pair.right, mins: 45 }] : [];
      case 'leave': return [{ do: 'leave', id: a.id }];
      case 'short': return [{ do: 'short', id: a.id, mins: 20 }];
      default: return [{ do: 'move', id: a.id, to: pair.right }];
    }
  }, [pair, a, b, how]);
  const after = useMemo(() => apply(plan, changes), [plan, changes]), did = diff(plan, after), rest = facts(after).rest, wasRest = facts(plan).rest;
  const open = (left: number) => { const it = itemAt(plan, left); setPair({ left, right: it?.status === 'missed' ? bestDay(plan, it.id) : left < LAST ? left + 1 : left - 1 }); setHow(null); setEvery(false); };
  const beside = (by: number): number | null => { if (!pair) return null; const next = pair.right + by === pair.left ? pair.right + by * 2 : pair.right + by; return next < TODAY || next > LAST ? null : next; };
  const turn = (by: number) => { const next = beside(by); if (pair && next !== null) { setPair({ ...pair, right: next }); setHow(null); } };
  const ways: [How, string][] = !a || !pair ? [] : b
    ? [...(a.status === 'planned' ? [['trade', 'Trade the two'] as [How, string]] : []), ['join', 'Make them one'], ['both', 'Do both that day'], ['leave', 'Leave it out']]
    : [['move', `Move it ${onDayWord(pair.right)}`], ...(a.day === TODAY && a.status === 'planned' ? [['short', 'Shorten it instead'] as [How, string]] : []), ['leave', 'Leave it out']];
  const told = (): string => {
    if (!a || !how || !pair) return '';
    const joined = b ? get(after, b.id) : a, others = did.filter((d) => d.item.id !== a.id && d.item.id !== b?.id), end = lastDay(after) === lastDay(plan) ? '' : ` The plan ends on ${dateText(lastDay(after))}.`;
    if (how === 'join') return `One workout ${onDayWord(pair.right)}. ${shorterText(joined)}`;
    if (how === 'short') return shorterText(get(after, a.id));
    if (how === 'leave') return `${title(a)} is left out. There is nothing to make up.`;
    const restLine = rest === wasRest || weekOf(pair.right) ? '' : ` This week has ${rest} days without a workout instead of ${wasRest}.`;
    return `Nothing is left out${others.length ? '' : ', and no other day changes'}.${restLine}${end}`;
  };
  const keep = () => {
    if (!a || !how || !pair) return;
    const line = how === 'trade' ? `${title(a)} and ${title(b!).toLowerCase()} traded days.` : how === 'join' ? `Two workouts are one, ${onDayWord(pair.right)}.` : how === 'leave' ? `${title(a)} is left out.` : how === 'short' ? 'Today is shorter.' : `${title(a)} is now ${onDayWord(pair.right)}.`;
    week.make(changes, { text: line + (every && canRepeat(changes) ? ' Every week from now on.' : ''), ids: [], day: how === 'leave' || how === 'short' ? pair.left : pair.right }, every); setPair(null);
  };

  const cover = pair && a ? (
    <Page testID="v7-pair" bg={look.mist} head={<TopBar onBack={() => setPair(null)} />} foot={how ? <Reveal><Box gap={10}>{canRepeat(changes) && a.status !== 'missed' && weekOf(pair.right) === 0 ? <Often every={every} onChange={setEvery} bg={look.faint} once="Just this once" /> : null}<Btn testID="v7-keep" label="Keep it like this" onPress={keep} /></Box></Reveal> : undefined}>
      <Box row={!big} gap={10}>
        <Leaf testID="v7-left" plan={after} day={pair.left} fresh={!!how && did.some((d) => d.before.day === pair.left || d.item.day === pair.left)} />
        <Leaf testID="v7-right" plan={after} day={pair.right} fresh={!!how && did.some((d) => d.item.day === pair.right)} />
      </Box>
      <Box row spread mid mt={6}>
        <T r="small" c="soft">{how ? 'How it would be' : 'As it is now'}</T>
        <Box row gap={4}>
          <Tap testID="v7-earlier" label="The day before, on the right page" off={beside(-1) === null} onPress={() => turn(-1)} mid middle style={beside(-1) === null ? css.faded : null}><Ico name="chevron-left" /></Tap>
          <Tap testID="v7-next" label="The day after, on the right page" off={beside(1) === null} onPress={() => turn(1)} mid middle style={beside(1) === null ? css.faded : null}><Ico name="chevron-right" /></Tap>
        </Box>
      </Box>
      <Box row wrap gap={8} mt={8}>{ways.map(([id, label]) => { const on = how === id; return <Tap key={id} testID={`v7-${id}`} role="radio" on={on} label={label} onPress={() => setHow(on ? null : id)} px={16} py={8} mid middle rad={look.control} bg={on ? look.ink : look.panel}><T r="smallStrong" c={on ? 'onAccent' : 'ink'}>{label}</T></Tap>; })}</Box>
      {how ? <Reveal id={`${how}${pair.right}`}><Box mt={14} gap={10} live testID="v7-told"><T>{told()}</T><ClashNotes clashes={newClashes(plan, after)} /></Box></Reveal> : <Box mt={14}><T c="soft">Turn the right page to any day, then choose what the two should do.</T></Box>}
    </Page>
  ) : undefined;

  const paused = plan.backOn !== null, soon = ahead(plan)[0].day!;
  const cell = (d: number) => {
    const it = itemAt(plan, d), here = onDay(plan, d), done = here.some((i) => i.status === 'done');
    return (
      <Box key={d} minH={92}>
        <Tap testID={`v7-day-${d}`} px={10} mx={-10} rad={look.small} bg={week.note?.day === d ? look.pale : undefined} off={!it} label={`${dayName(d)}, ${it ? title(it) : here.length ? 'Walk' : 'free'}${it?.status === 'missed' ? ', not done' : ''}. ${it ? 'Change' : ''}`} onPress={() => open(d)} py={4}>
          <T r="small" c={d === TODAY ? 'accent' : 'soft'}>{d === TODAY ? 'Today' : `${dayName(d)} ${dateNumber(d)}`}</T><T r={it ? 'lead' : 'body'} c={it?.status === 'missed' ? 'gone' : here.length ? 'ink' : 'gone'}>{it ? title(it) : here.length ? 'Walk' : 'Free'}</T>
          <T r="small" c="soft">{it?.status === 'missed' ? 'Not done' : done ? 'Done' : it ? `About ${minutes(it)} min` : ''}</T>
        </Tap>
      </Box>
    );
  };
  const home = (
    <Page testID="v7-home" foot={<Box row gap={10}>{paused ? <Btn f={1} testID="v7-return" label="Come back today" onPress={() => week.put(PLAN, { text: 'Your week is back as it was.', ids: [], day: TODAY })} /> : <><Btn f={1} testID="v7-today" label={`Move ${soon === TODAY ? 'today' : soon === TODAY + 1 ? 'tomorrow' : dayName(soon)}’s`} onPress={() => open(soon)} /><Btn f={1} tone="quiet" testID="v7-pause" label="Pause a week" onPress={() => week.make([{ do: 'pause', weeks: 1 }], { text: 'Paused for a week. Everything waits for you.', ids: [], day: TODAY })} /></>}</Box>}>
      <T r="title">{paused ? `Back ${onDayWord(plan.backOn!)}` : 'This week'}</T><T c="soft">{paused ? `You start with ${title(ahead(plan)[0]).toLowerCase()}. Nothing was lost.` : 'Tap a workout to set it beside another day.'}</T>
      {week.note ? <Box mt={12}><Undo week={week} /></Box> : null}
      <Box row={!big} gap={18} mt={16}>
        <Box f={1}>{THIS_WEEK.slice(0, 4).map(cell)}</Box>
        <Box f={1}>
          {THIS_WEEK.slice(4).map(cell)}
          <Box><T r="small" c="soft">Next week</T>{ahead(plan).filter((i) => weekOf(i.day!) === 1).slice(0, 3).map((i) => <T key={i.id} r="small">{`${dayName(i.day!).slice(0, 3)}  ${title(i)}`}</T>)}</Box>
        </Box>
      </Box>
      {missed(plan) ? <Box mt={6}><T r="small" c="soft">Monday wasn’t done. Tap it to find it a day, or leave it there.</T></Box> : null}
      {!paused && facts(plan).workouts ? <Words testID="v7-lighter" c="soft" label={plan.lighter.includes(0) ? 'This week is lighter' : 'Make this week lighter'} onPress={() => { if (!plan.lighter.includes(0)) week.make([{ do: 'lighter', week: 0 }], { text: 'One set less of each movement, until Sunday.', ids: [], day: TODAY }); }} /> : null}
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); if (heard === 'missed' && missed(plan)) { open(0); return; } const [it, other] = ahead(plan); setPair({ left: it.day!, right: heard === 'swap' ? other.day! : it.day! + 1 }); setHow(null); };
  return <Shell go={go} week={week} pages={{ plan: home }} cover={cover} onAsk={onAsk} />;
}
