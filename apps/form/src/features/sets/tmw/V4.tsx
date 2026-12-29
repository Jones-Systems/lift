// 4. Standard. A workout that can't happen is taken apart, and its movements find room in the days ahead. Like a missed
// parcel: it comes back another day, part of it is left next door, or it goes back. The app has already shared it out.
import { useMemo, useState } from 'react';
import { Bar, Box, Btn, ClashNotes, Glide, Ico, Often, Page, Pick, Reveal, Shell, Strip, T, Tap, TopBar, Undo, useBig, useFrame, useGrow, useTabs, useWeek, Words } from './kit';
import { ahead, apply, bestDay, canRepeat, cap, dayName, dayShort, DAYS_LEFT, get, low, minutes, missed, newClashes, onDayWord, PLAN, setLine, strengthOn, title, TODAY, WEEK, when, type Change, type Heard, type Item, type Part, type Plan } from './week';

import { S } from './tokens';

type Places = Readonly<Record<string, string | null>>;
const FULLEST = 80;
/** Two movements each for the next two workouts, or for the next one and a free day. */
function evenly(plan: Plan, it: Item): Places {
  const hosts = ahead(plan).filter((i) => i.id !== it.id && i.day! < WEEK), fallback = `@${bestDay(plan, it.id)}`;
  return Object.fromEntries(it.parts.map((p, n) => [p.key, hosts.length > 1 ? hosts[n % 3 !== 0 ? 1 : 0].id : hosts.length && n % 3 !== 0 ? hosts[0].id : fallback]));
}
const all = (it: Item, place: string | null): Places => Object.fromEntries(it.parts.map((p) => [p.key, place]));

export default function V4({ state }: { state: string | null }) {
  const { look } = useFrame(), grow = useGrow(), big = useBig(), go = useTabs('today');
  const [begin] = useState(() => (state === 'changed' || state === 'later' ? apply(PLAN, [{ do: 'spread', id: 'upper-0', places: evenly(PLAN, get(PLAN, 'upper-0')) }]) : null));
  const week = useWeek(begin ?? PLAN, begin ? { text: 'Two of Monday’s movements are here, two on Friday.', ids: [] } : null, begin ? PLAN : undefined), { plan } = week;
  const [sharing, setSharing] = useState<string | null>(['choose', 'missed', 'every'].includes(state ?? '') ? 'upper-0' : ['squeeze', 'clash'].includes(state ?? '') ? 'lower-0' : null);
  const [places, setPlaces] = useState<Places | 'trade'>(() => (sharing ? (state === 'clash' ? all(get(PLAN, sharing), '@3') : state === 'squeeze' ? all(get(PLAN, sharing), 'full-0') : evenly(PLAN, get(PLAN, sharing))) : {})), [open, setOpen] = useState<string | null>(null), [every, setEvery] = useState(state === 'every'), [asked, setAsked] = useState(state === 'later' || state === 'changed');

  const it = sharing ? get(plan, sharing) : null, partner = it ? ahead(plan).find((i) => i.id !== it.id && i.day! < WEEK && i.day! > TODAY) : undefined, hosts = it ? ahead(plan).filter((i) => i.id !== it.id && i.day! < WEEK) : [], free = it ? bestDay(plan, it.id) : 3;
  const changes = useMemo<Change[]>(() => (!it ? [] : places === 'trade' ? (partner ? [{ do: 'trade', a: it.day!, b: partner.day! }] : []) : [{ do: 'spread', id: it.id, places }]), [it, partner, places]);
  const after = useMemo(() => apply(plan, changes), [plan, changes]);
  const start = (id: string) => { setSharing(id); setPlaces(evenly(plan, get(plan, id))); setOpen(null); setEvery(false); };
  const how = places === 'trade' ? 'trade' : !it ? '' : Object.values(places).every((p) => p === null) ? 'out' : Object.values(places).every((p) => p?.startsWith('@')) ? 'whole' : new Set(Object.values(places)).size === 1 ? 'with' : 'pieces', inDays = places === 'trade' ? 0 : new Set(Object.values(places).filter(Boolean)).size;
  const wholeDay = places !== 'trade' && how === 'whole' ? Number(Object.values(places)[0]!.slice(1)) : free, hostDay = places !== 'trade' && how === 'with' ? get(plan, Object.values(places)[0]!).day! : partner?.day ?? null;
  const placeName = (p: string | null) => (p === null ? 'Left out' : p.startsWith('@') ? cap(when(Number(p.slice(1)))) : cap(when(get(plan, p).day!)));
  const keep = () => {
    if (!it) return; const name = title(it), from = it.status === 'missed' ? 'Monday' : 'today';
    const note = how === 'trade' ? `${name} and ${title(partner!).toLowerCase()} traded days.` : how === 'out' ? `${name} is left out this week.` : how === 'whole' ? `${name} is now ${onDayWord(get(after, it.id).day!)}.` : how === 'with' ? `${name} from ${from} is added to ${when(hostDay!)}.` : `${name} from ${from} is shared out over the days ahead.`;
    week.make(changes, { text: note + (every ? ' Every week from now on.' : ''), ids: [] }, every); setSharing(null); setAsked(it.status === 'missed' && how !== 'out' && !every);
  };

  const today = strengthOn(plan, TODAY), gone = missed(plan), coming = DAYS_LEFT.slice(1).map((d) => ({ d, it: strengthOn(plan, d) }));
  const extra = (i: Item, p: Part) => i.workouts.length === 1 && !WORK(i).some((x) => x === p.key);
  const home = (
    <Page testID="v4-home">
      <T r="small" c="soft">{today ? `Today, about ${minutes(today)} minutes` : 'Today'}</T><T r="title">{today ? title(today) : plan.backOn ? `Back ${onDayWord(plan.backOn)}` : 'A free day'}</T>
      {week.note ? <Box mt={10}><Undo week={week} /></Box> : null}
      {today ? <Box mt={10} gap={big ? S.listGap : 2}>{today.parts.filter((p) => p.sets).map((p) => <Glide key={p.key}><Box row={!big} spread={!big} mid={!big} gap={big ? undefined : 10} minH={36}><T r="body" flex={!big}>{p.name}</T><T r="small" c={extra(today, p) ? 'accent' : 'soft'}>{extra(today, p) ? `from ${p.from === 'upper' ? 'Monday' : 'another day'}, ${p.sets} sets` : setLine(p)}</T></Box></Glide>)}</Box> : null}
      {today ? <Box mt={4}><Words testID="v4-cant" label="Can’t do this today" onPress={() => start(today.id)} /></Box> : null}
      {gone ? (
        <Box mt={14} p={18} gap={10} rad={look.radius} bg={look.mist}>
          <Box><T r="lead">Monday’s upper body wasn’t done</T><T r="small" c="soft">Four movements, about 35 minutes. They can come along with the days ahead, or not.</T></Box>
          <Box row gap={8}><Btn small f={1} testID="v4-share" label="Find room" onPress={() => start(gone.id)} /><Btn small f={1} tone="paper" testID="v4-let" label="Let it go" onPress={() => week.make([{ do: 'leave', id: gone.id }], { text: 'Monday’s upper body is let go.', ids: [] })} /></Box>
        </Box>
      ) : asked && !every && plan.usual.upper === 0 ? (
        <Reveal><Box mt={14} p={18} gap={8} rad={look.radius} bg={look.mist}><T r="lead">Are Mondays often hard?</T><T r="small" c="soft">Upper body can be on Thursdays from next week. This week stays as it is.</T><Box row gap={8}><Btn small f={1} testID="v4-usual" label="Use Thursdays" onPress={() => { week.make([1, 2, 3].map((w): Change => ({ do: 'move', id: `upper-${w}`, to: w * WEEK + 3 })), { text: 'Upper body is on Thursdays from next week.', ids: [] }); setAsked(false); }} /><Btn small f={1} tone="paper" label="Keep Mondays" onPress={() => setAsked(false)} /></Box></Box></Reveal>
      ) : null}
      <Box mt={18}><T r="lead">Coming up</T>{coming.map(({ d, it: i }) => <Box key={d} row mid gap={12} minH={42}><Box w={44 * grow}><T r="smallStrong" c="soft">{dayShort(d)}</T></Box><T flex c={i ? 'ink' : 'gone'}>{i ? title(i) : d === 5 && !plan.backOn ? 'Walk' : 'Rest'}</T>{i ? <T r="small" c="soft">{`${minutes(i)} min${i.parts.some((p) => extra(i, p)) ? ', with extra' : ''}`}</T> : null}</Box>)}</Box>
    </Page>
  );

  const rows = it ? [...new Set([...hosts.map((h) => h.day!), ...(places !== 'trade' ? Object.values(places).flatMap((p) => (p?.startsWith('@') ? [Number(p.slice(1))] : [])) : []), free, ...(it.status === 'planned' ? [TODAY] : [])])].sort((a, b) => a - b) : [];
  // A day that already has the movement gets one more set of it, not all of them again.
  const again = it && places !== 'trade' ? it.parts.find((p) => { const host = places[p.key]; return host && !host.startsWith('@') && get(plan, host).parts.some((x) => x.key === p.key); }) : undefined;
  const twice = again ? `${cap(when(get(plan, (places as Places)[again.key]!).day!))} already has ${low(again.name)}, so it gets one more set instead of ${again.sets}.` : null;
  const cover = it ? (
    <Page testID="v4-share-page" head={<TopBar onBack={() => setSharing(null)} />} foot={<>{canRepeat(changes) ? <Often every={every} onChange={setEvery} /> : null}<Btn testID="v4-keep" label={how === 'out' ? 'Leave it out' : how === 'trade' ? 'Trade the days' : how === 'whole' ? 'Move all of it' : how === 'with' ? `Add it to ${when(hostDay!)}` : 'Share it out'} onPress={keep} /></>}>
      <T r="title">{how === 'out' ? 'Let it go' : how === 'trade' ? 'Trade two days' : how === 'whole' ? 'All on one day' : how === 'with' ? `All ${hostDay === TODAY ? 'today' : `with ${dayName(hostDay!)}`}` : inDays === 1 ? 'Some of it' : inDays === 3 ? 'Shared over three days' : 'Shared over two days'}</T>
      <Box mt={12}><Strip>
        <Pick testID="v4-pieces" label="In pieces" on={how === 'pieces'} onPress={() => { setPlaces(evenly(plan, it)); setOpen(null); }} />{partner ? <Pick testID="v4-with" label={`With ${dayName(partner.day!)}`} on={how === 'with' && hostDay === partner.day} onPress={() => { setPlaces(all(it, partner.id)); setOpen(null); }} /> : null}<Pick testID="v4-whole" label={`All ${onDayWord(wholeDay)}`} on={how === 'whole'} onPress={() => { setPlaces(all(it, `@${wholeDay}`)); setOpen(null); }} />
        {it.status === 'planned' && partner ? <Pick testID="v4-trade" label={`Trade with ${dayName(partner.day!)}`} on={how === 'trade'} onPress={() => { setPlaces('trade'); setOpen(null); }} /> : null}<Pick testID="v4-out" label="Let it go" on={how === 'out'} onPress={() => { setPlaces(all(it, null)); setOpen(null); }} />
      </Strip></Box>
      <Box mt={16} gap={12}>
        {rows.map((day) => {
          const now = strengthOn(plan, day), then = strengthOn(after, day), a = now ? minutes(now) : 0, b = then ? minutes(then) : 0;
          return (
            <Box key={day} gap={5} label={`${cap(when(day))}: ${then ? `${title(then)}, about ${b} minutes` : 'nothing'}${a !== b ? `, was ${a ? `${a} minutes` : 'free'}` : ''}`}>
              <Box row spread mid gap={8}><T r="strong" flex><T r="strong" c="soft">{`${day === TODAY ? 'Today' : dayName(day)}  `}</T>{then ? title(then) : 'Free'}</T><T r="small" c="soft">{a === b ? (b ? `${b} min` : '') : `${a ? `${a} min` : 'free'} → ${b ? `${b} min` : 'free'}`}</T></Box>
              <Box h={14} rad={7} bg={look.mist}><Box style={{ position: 'absolute', left: 0, right: 0 }}><Bar share={b / FULLEST} color={look.accent} /></Box><Box style={{ position: 'absolute', left: 0, right: 0 }}><Bar share={Math.min(a, b) / FULLEST} color={how === 'trade' ? look.accent : look.ink} /></Box></Box>
            </Box>
          );
        })}
      </Box>
      <Box mt={12}><ClashNotes clashes={newClashes(plan, after)} /></Box>
      {twice ? <Box mt={6}><T r="small" c="soft">{twice}</T></Box> : null}
      {places !== 'trade' ? (
        <Box mt={14} mx={-8}>
          {it.parts.map((p) => (
            <Box key={p.key} rad={look.small} bg={open === p.key ? look.faint : undefined} px={8} pb={open === p.key ? 10 : 0}>
              <Tap testID={`v4-piece-${p.key}`} open={open === p.key} label={`${p.name}, about ${Math.round(p.sets * p.mins)} minutes. ${placeName(places[p.key])}. Change`} onPress={() => setOpen(open === p.key ? null : p.key)} row mid gap={10} minH={50}>
                <Box f={1}><T r="strong" c={places[p.key] === null ? 'gone' : 'ink'} strike={places[p.key] === null}>{p.name}</T></Box><Box px={12} py={5} rad={14} bg={places[p.key] === null ? look.faint : look.pale}><T r="smallStrong" c={places[p.key] === null ? 'gone' : 'ink'}>{placeName(places[p.key])}</T></Box><Ico name={open === p.key ? 'chevron-up' : 'chevron-down'} size={18} c="soft" />
              </Tap>
              {open === p.key ? <Reveal><Box row wrap gap={6}>{[...hosts.map((h) => h.id), `@${wholeDay}`, null].map((x) => <Pick key={String(x)} testID={`v4-to-${x ?? 'out'}`} label={x === null ? 'Leave out' : placeName(x)} on={places[p.key] === x} onPress={() => { setPlaces({ ...places, [p.key]: x }); setOpen(null); }} />)}</Box></Reveal> : null}
            </Box>
          ))}
        </Box>
      ) : <Box mt={12}><T c="soft">{`${title(it)} goes to ${when(partner!.day!)}, and ${title(partner!).toLowerCase()} is today. Nothing is left out.`}</T></Box>}
    </Page>
  ) : undefined;
  const onAsk = (heard: Heard) => { go.setTab('today'); const id = heard === 'missed' && gone ? gone.id : strengthOn(plan, TODAY)?.id ?? ahead(plan)[0].id; start(id); };
  return <Shell go={go} week={week} pages={{ today: home }} cover={cover} onAsk={onAsk} />;
}
const WORK = (i: Item): string[] => ({ upper: ['bench', 'row', 'press', 'curl'], lower: ['squat', 'rdl', 'lunge', 'calf'], full: ['deadlift', 'pushup', 'row', 'calf'], walk: [] })[i.workouts[0]];
