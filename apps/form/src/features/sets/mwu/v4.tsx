// 4. The whole visit on one line, from arriving to leaving. You give minutes to each end and see what they buy, as when you trim
// both ends of a video. The sets in the middle are never touched. Once you go, the same line shows whether you're on time.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { amount, clockAt, FEELS, LIFTS, lightsOf, mmss, partsFor, PARTS, REAL_SETS, secondsOf, WIND, WORDS, type Item, type PartId, type WindId } from './data';
import { End, Shell, Stages } from './common';
import { realSets, useFlow, type Flow, type State } from './flow';
import { Bar, Box, Button, Changed, Chip, Figure, Foot, Glyph, Marked, RoundTap, Say, Screen, Scroll, Side, T, Tap, useRoomy, useShort, useTheme } from './kit';
import { boxStyle, layout } from './tokens';
import type { VersionProps } from './SetMwu';

type X = { front: number; back: number; out: PartId[]; swaps: PartId[]; rush: boolean; late: number };
const X0: X = { front: 6, back: 2, out: [], swaps: [], rush: false, late: 0 };
const LIFTING = 33, MOST = 9, BACK = 4, PX = 17;
/** What the minutes buy, most useful first: the lighter sets, then the movement of the first exercise, then the rest. */
const FIRST: readonly (PartId | 'light')[] = ['light', 'light', 'sit', 'hinge', 'walk', 'reach', 'heel'];
const COST: Record<PartId | 'light', number> = { light: 1, sit: 1, hinge: 1, walk: 2, reach: 1, heel: 1, step: 1, swing: 1, circle: 1 };
const WINDS: readonly WindId[] = ['slow', 'calf', 'chest', 'breathe'];
function fit(x: X, kg: number): { items: Item[]; dropped: string[]; used: number } {
  const bought: (PartId | 'light')[] = []; let used = 0;
  for (const w of FIRST) { if (w !== 'light' && x.out.includes(w)) continue; if (used + COST[w] > x.front) continue; used += COST[w]; bought.push(w); }
  const lights = lightsOf(0, kg, 'usual'), n = bought.filter((b) => b === 'light').length;
  const all = [...partsFor('stiff')].filter((i) => bought.includes(i.key)).map((i) => ({ ...i, secs: i.secs ? 120 : undefined, reps: i.secs ? undefined : 8 })).map((i) => (x.swaps.includes(i.key) ? { ...i, id: PARTS[i.id].swap, reps: PARTS[PARTS[i.id].swap].reps, secs: PARTS[PARTS[i.id].swap].secs } : i));
  return { items: all, used, dropped: lights.slice(0, Math.max(0, lights.length - n)).map((_, i) => `0-${i}`) };
}
const apply = (x: X, s: Pick<State<X>, 'kg'>) => { const { items, dropped } = fit(x, s.kg[0]); return { x, items, dropped }; };

export function V4({ state }: VersionProps) {
  const at = (x: Partial<X>, more: Partial<State<X>> = {}) => (s: State<X>) => ({ ...apply({ ...X0, ...x }, s), ...more });
  const f = useFlow<X>(state, 'plan', X0, { '': at({}), home: at({}), rush: at({ front: 3, back: 0, rush: true }), short: at({ front: 2 }), prep: at({}, { stage: 'prep' }), late: at({ late: 130 }, { stage: 'prep' }), end: { stage: 'end' } }, (s) => apply({ ...X0, ...(s.x.rush ? {} : { front: s.x.front, back: s.x.back }), out: s.x.out, swaps: s.x.swaps }, s));
  // The minutes decide the parts. A visit that has just begun, today's or next week's, still holds the plain list.
  useEffect(() => { const keys = (items: readonly Item[]) => items.map((i) => i.key).join(); if (f.s.stage === 'home' && keys(f.s.items) !== keys(fit(f.s.x, f.s.kg[0]).items)) f.put(apply(f.s.x, f.s)); }, [f]);
  return <Stages f={f} home={<Day f={f} />} prep={<Going f={f} />} end={<Ending f={f} />} />;
}
const setX = (f: Flow<X>, x: Partial<X>, note?: string) => f.put(apply({ ...f.s.x, ...x }, f.s), note);

function Day({ f }: { f: Flow<X> }) {
  const { x } = f.s, { c } = useTheme(), first = x.front, last = first + LIFTING, home = last + x.back, lights = lightsOf(0, f.s.kg[0], 'usual').slice(f.s.dropped.length), short = useShort(), roomy = useRoomy(), px = short ? 13 : PX;
  const front = [...f.s.items.map((i) => ({ key: i.key as string, text: PARTS[i.id].name })), ...lights.map((l, i) => ({ key: `l${i}`, text: `${l.kg} kg × ${l.reps}` }))], [open, setOpen] = useState<string | null>(null), item = f.s.items.find((i) => i.key === open);
  const give = (by: number) => { const to = Math.max(0, Math.min(MOST, x.front + by)); if (to === x.front) return; const had = new Set(front.map((p) => p.text)), next = fit({ ...x, front: to }, f.s.kg[0]), names = [...next.items.map((i) => PARTS[i.id].name), ...lightsOf(0, f.s.kg[0], 'usual').slice(next.dropped.length).map((l) => `${l.kg} kg × ${l.reps}`)]; const more = names.filter((n) => !had.has(n)), gone = [...had].filter((n) => !names.includes(n)); setX(f, { front: to }, by > 0 ? (more.length ? `Room for: ${more.join(', ').toLowerCase()}.` : 'A minute of slack.') : gone.length ? `Took out: ${gone.join(', ').toLowerCase()}.` : 'A minute less.'); };
  const drag = useRef({ give, px, from: 0 }); drag.current = { ...drag.current, give, px };
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { drag.current.from = 0; }, onPanResponderMove: (_, g) => { const n = Math.round(g.dy / (drag.current.px * 1.4)); if (n !== drag.current.from) { drag.current.give(n - drag.current.from); drag.current.from = n; } } }), []);
  const Time = ({ m }: { m: number }) => <Box wide={roomy ? 96 : 58}><T strong tab>{clockAt(m * 60)}</T></Box>;
  return (
    <Shell f={f} home="plan">
      <Scroll>
        <Box pt={8} row ends base wrap><T kind="title" accessibilityRole="header">{f.s.day}</T><T ink="soft" tab>{`Home by ${clockAt(home * 60)}`}</T></Box>
        <Box tall={48} row>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : <T ink="soft">Give each end as long as you like.</T>}</Box>

        <Box row items="flex-start"><Time m={0} />
          <Box fill={1} bg="calm" r={22} p={14} tall={Math.max(74, x.front * px + 40)}>
            <Box row ends g={8} items="flex-start"><Box fill={1}><T kind="name">{x.front ? `${x.front} min to get ready` : 'Straight to the squats'}</T></Box><Box row g={4}><RoundTap id="front-less" icon="minus" label="A minute less to get ready" bg="card" off={x.front === 0} onPress={() => give(-1)} /><RoundTap id="front-more" icon="plus" label="A minute more to get ready" bg="card" off={x.front === MOST} onPress={() => give(1)} /></Box></Box>
            <Marked mark={front.map((p) => p.key).join()} ink="card"><Box row wrap g={6} mt={8}>{f.s.items.map((i) => <Tap key={i.key} id={`part-${i.key}`} open={open === i.key} onPress={() => setOpen(open === i.key ? null : i.key)} mid px={12} tall={44} r={22} bg={open === i.key ? 'ink' : 'card'}><T kind="small" ink={open === i.key ? 'paper' : 'ink'}>{PARTS[i.id].name}</T></Tap>)}{lights.length ? <Box px={6} tall={44} mid shrink><T kind="small" tab>{`${f.s.items.length ? 'then ' : ''}${lights.map((l) => l.kg).join(' and ')} kg`}</T></Box> : null}</Box></Marked>
            {item ? <Box mt={10} g={6}><T>{`${PARTS[item.id].why}. ${PARTS[item.id].how}`}</T><Box row wrap g={8}><Chip act bare id="swap" label={`${PARTS[PARTS[item.id].swap].name} instead`} onPress={() => { setX(f, { swaps: x.swaps.includes(item.key) ? x.swaps.filter((k) => k !== item.key) : [...x.swaps, item.key] }, 'Swapped.'); }} /><Chip act bare id="skip" label="Leave it out" onPress={() => { setOpen(null); setX(f, { out: [...x.out, item.key] }, `${PARTS[item.id].name} left out.`); }} /></Box></Box> : null}
          </Box>
        </Box>
        <Box row high={30}><Box wide={roomy ? 96 : 58} /><View {...pan.panHandlers} accessibilityLabel="Drag to change the time to get ready" style={[boxStyle({ fill: 1, high: 44, mid: true }, c), { marginVertical: -layout.reach }, { touchAction: 'none', cursor: 'ns-resize' } as object]}><Box wide={44} high={5} r={3} bg="line" /></View></Box>
        <Box row items="flex-start"><Time m={first} /><Box fill={1} bg="accent" r={22} px={16} py={14} tall={short ? 104 : 132} ends><Box><T kind="name" ink="onAccent">{`${REAL_SETS} sets, never shortened`}</T><T kind="small" ink="onAccent">{`${LIFTS.map((l) => l.short.toLowerCase()).join(', ').replace(/^./, (c) => c.toUpperCase())}`}</T></Box><T kind="small" ink="onAccent">{`First real set: ${f.s.kg[0]} kg × ${LIFTS[0].low}`}</T></Box></Box>
        <Box high={12} />
        <Box row items="flex-start"><Time m={last} />
          <Box fill={1} bg="calm" r={22} px={14} py={10} tall={68}><Box row ends><Box fill={1}><T kind="name">{x.back ? `${x.back} min to wind down` : 'Straight home'}</T>{x.back ? <T kind="small" ink="soft">{WINDS.slice(0, x.back).map((w) => WIND[w].name.toLowerCase()).join(', ').replace(/^./, (c) => c.toUpperCase())}</T> : null}</Box><Box row g={4}><RoundTap id="back-less" icon="minus" label="A minute less at the end" bg="card" off={x.back === 0} onPress={() => setX(f, { back: x.back - 1 })} /><RoundTap id="back-more" icon="plus" label="A minute more at the end" bg="card" off={x.back === BACK} onPress={() => setX(f, { back: x.back + 1 })} /></Box></Box></Box>
        </Box>
        <Box mt={12}><Side label="How today is">{FEELS.map((o) => <Chip key={o.id} id={`feel-${o.id}`} act label={o.label === 'As usual' ? 'My usual 6 min' : o.label} onPress={() => setX(f, { front: o.id === 'warm' ? 1 : o.id === 'stiff' ? 9 : 6, out: o.id === 'stiff' ? [] : x.out, rush: false }, o.id === 'warm' ? 'One lighter set, then go.' : o.id === 'stiff' ? 'Nine minutes, one easy thing after another.' : 'Your usual six minutes.')} />)}<Chip act id="rush" label={`Home by ${clockAt(36 * 60)}`} onPress={() => setX(f, { front: 3, back: 0, rush: true }, 'Trimmed both ends. No set was lost.')} /></Side></Box>
      </Scroll>
      <Foot flush><Button id="start" label={x.front ? 'Start the clock' : 'Go to the squats'} onPress={() => (f.s.items.length ? f.go('prep') : f.start())} /></Foot>
    </Shell>
  );
}

/** The front of the same line, close up. The clock runs, but nothing moves on until you say so. */
function Going({ f }: { f: Flow<X> }) {
  const { items, x } = f.s, item = items.find((i) => i.state === 'on'), done = items.filter((i) => i.state === 'done'), [secs, setSecs] = useState(x.late), [still, setStill] = useState(false), short = useShort(), roomy = useRoomy(), wide = roomy ? 96 : 58;
  /** When this part began, in seconds from arriving. Running late, it began late. */
  const [begun, setBegun] = useState(0), was = useRef(item?.key); useEffect(() => { if (was.current !== item?.key) { was.current = item?.key; setBegun(secs); } }, [item, secs]);
  useEffect(() => { if (still) return undefined; const id = setInterval(() => setSecs((n) => n + 1), 1000); return () => clearInterval(id); }, [still]);
  const planned = done.reduce((n, i) => n + secondsOf(i), 0) + (item ? secondsOf(item) : 0), over = Math.max(0, Math.floor((secs - planned) / 60)), lights = f.steps.filter((s) => s.light), arrive = x.front + over;
  const { start } = f; useEffect(() => { if (!item) start(); }, [item, start]);
  if (!item) return null; const p = PARTS[item.id], after = items.filter((i) => i.state === 'on').slice(1), from = Math.max(secs, planned), restOf = after.reduce((t, i) => t + secondsOf(i), 0);
  const ahead = [...after.map((i, n) => ({ key: i.key as string, text: `${PARTS[i.id].name}, ${amount(i)}`, at: from + after.slice(0, n).reduce((t, o) => t + secondsOf(o), 0) })), ...lights.map((l, n) => ({ key: `l${n}`, text: `${l.kg} kg × ${l.reps}`, at: from + restOf + n * 60 }))];
  return (
    <Screen>
      <Bar close onBack={() => f.go('home')} middle={still ? 'Clock held' : `${mmss(secs)} in`} right="It hurts" onRight={f.hurts} rightId="hurts" />
      <Box fill={1} px={20} g={6} pt={4}>
        <Box row fill={1} items="stretch">
          <Box wide={wide} pt={14}><T strong tab>{clockAt(begun)}</T></Box>
          <Box fill={1} bg="calm" r={22} clip>
            <Box px={16} pt={14} g={2}><T kind="head" accessibilityRole="header">{`${p.name}, ${amount(item)}`}</T><T>{p.how}</T><T kind="small" ink="soft">{`${p.why}.`}</T></Box>
            <Box fill={1}>{p.file ? <Figure key={p.file} move={p.file} name={p.name} on="calm" fill={1} /> : roomy ? null : <Box fill={1} mid><T kind="figure" tab>{mmss(Math.max(0, secs - begun))}</T></Box>}</Box>
          </Box>
        </Box>
        {ahead.slice(0, roomy ? 0 : short ? 1 : 4).map((a) => <Box key={a.key} row><Box wide={wide}><T kind="small" ink="soft" tab>{clockAt(a.at)}</T></Box><Box row fill={1} bg="tint" r={16} px={16} tall={40}><T kind="small">{a.text}</T></Box></Box>)}
        <Box row><Box wide={wide}><T strong tab>{clockAt(arrive * 60)}</T></Box><Box row fill={1} ring="accent" r={18} px={14} tall={52}><Box shrink><T strong ink="accent" tab>{`${f.s.kg[0]} kg, the first real set`}</T></Box></Box></Box>
      </Box>
      <Foot>
        {over ? <Box row wrap g={8} mb={4} mid={false}><Box shrink fill={1}><T strong>{`${over} min over. The rest just moves back.`}</T></Box>{after.length ? <Chip act bare id="catch-up" label="Catch up" onPress={() => f.put({ items: items.map((i) => (after.some((a) => a.key === i.key) ? { ...i, state: 'off' } : i)) }, 'Went straight to the bar after this.')} /> : null}</Box> : f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}
        <Button id="next" label={after.length ? `Done. ${PARTS[after[0].id].name} next` : 'Done. To the bar'} onPress={() => f.did(item.key)} />
        <Box row ends wrap><Say id="skip" ink="ink" label="Skip this" onPress={() => f.skip(item.key)} /><Say id="swap" ink="ink" icon="repeat" label={PARTS[p.swap].name} spoken={`Swap for ${PARTS[p.swap].name}`} onPress={() => f.swap(item.key)} /><Say id="hold" ink="ink" label={still ? 'Go on' : 'Hold the clock'} onPress={() => setStill(!still)} /></Box>
      </Foot>
    </Screen>
  );
}
function Ending({ f }: { f: Flow<X> }) {
  const { x, wind } = f.s, ids = WINDS.slice(0, x.back), at = 39;
  return (
    <End f={f} title={`${clockAt(at * 60)}, and every set done.`}>
      {ids.length ? <><T>{`You kept ${x.back} min for this end. Use them, or go.${realSets(f.s.log) < REAL_SETS ? '' : ` Home by ${clockAt((at + x.back) * 60)} at the latest.`}`}</T><Box mt={14} g={10}>{ids.map((id) => { const did = wind.includes(id); return <Tap key={id} id={`wind-${id}`} role="checkbox" on={did} label={WIND[id].name} onPress={() => f.put({ wind: did ? wind.filter((w) => w !== id) : [...wind, id] })} row g={12} bg="calm" r={22} px={16} py={12} tall={72}><Box fill={1}><T kind="name">{WIND[id].name}</T><T kind="small" ink="soft">{WIND[id].how}</T></Box>{did ? <Glyph name="check" ink="accent" /> : <T kind="small" ink="soft">1 min</T>}</Tap>; })}</Box><Box mt={12}><T ink="soft">{WORDS.windOptional}</T></Box></>
        : <><T>You planned to go straight home, so there’s nothing left here.</T><Say id="add-wind" label="Add a quiet minute after all" onPress={() => f.own({ back: 1 })} /></>}
    </End>
  );
}
