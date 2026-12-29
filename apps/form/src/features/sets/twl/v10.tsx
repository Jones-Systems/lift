// 10. The workout is one line, and the crown moves along it, as a finger does along a film. Back is what was done, and can be put right
// there; ahead is what is coming. It returns to now by itself. The same line is on the lock screen, on the home screen and in Form.
import { useEffect, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import { clockText, didText, loadText, setText, MOVES, type Row } from './logic';
import { Noted, Row1, setsWord, useCovered, useDay } from './bits';
import { Page, WristButton, WristScreen, WristSteps } from './shells';
import { useFix, useHands, useSide, useTwl, type Take } from './store';
import { CLINICAL } from './tokens';
import { BIG, Box, Button, I, P, Tap, useLook, W, web } from './ui';

/** Where the person is looking on the line: now, unless they moved. */
function useLooking(side: 'watch' | 'phone') {
  const { prefs, setPref } = useTwl(), { t } = useSide(side), asked = prefs[`look-${side}`], at = asked === undefined || asked === '' ? t.at : Math.min(t.rows.length - 1, Number(asked)), go = (n: number | null) => setPref(`look-${side}`, n === null || n === t.at ? '' : String(Math.max(0, Math.min(t.rows.length - 1, n))));
  return { at, away: at !== t.at, go };
}
function Wrist() {
  const { s, act, go: leave, open, setOpen } = useTwl(), look = useLook(), x = useSide('watch'), { t } = x, looking = useLooking('watch'), covered = useCovered('wrist'), first = open === 'fix' ? Math.max(0, t.at - 1) : null, at = first ?? looking.at, away = at !== t.at, row = t.rows[at];
  const editing = open === 'edit', fix = useFix('watch', row.did ? row.id : undefined), start = () => act({ t: 'start' }), home = () => { setOpen(null); looking.go(null); }, move = (n: number) => { setOpen(null); looking.go(at + n); };
  // Looking around ends by itself after a while; changing a set does not.
  const { go } = looking; useEffect(() => { if (!looking.away || editing) return undefined; const id = setTimeout(() => go(null), 9000); return () => clearTimeout(id); }, [looking.away, editing, at]); // eslint-disable-line react-hooks/exhaustive-deps
  const main = t.phase === 'ready' ? start : t.phase === 'done' && !away ? () => { act({ t: 'clear' }); leave('form'); } : editing ? () => { fix.save(); setOpen(null); looking.go(at); } : away ? (row.did ? () => { looking.go(at); setOpen('edit'); } : home) : x.resting ? x.begin : () => x.log();
  useHands({ pinch: main, ...(t.phase === 'ready' ? {} : { crown: (by: number) => (editing ? fix.by('reps', by) : move(by)) }) });
  if (t.phase === 'ready') return <WristScreen title="Form" j="between"><Box px={6} pt={6} g={4}><W s="title2">Full body</W><W s="body" soft>11 sets on one line. The crown moves along it.</W></Box><WristButton say="Start" on={start} main id="wrist-start" /></WristScreen>;
  const clash = s.clash?.id === row.id ? s.clash : null, differs = s.clash && !clash && !away ? t.rows.findIndex((r) => r.id === s.clash!.id) : -1, waiting = x.away && row.did && s.base?.find((r) => r.id === row.id)?.did === undefined;
  const title = away ? (at < t.at || row.did ? 'Earlier' : 'Coming up') : t.phase === 'done' ? 'Done' : x.resting ? (t.phase === 'over' ? 'Rest is over' : 'Rest') : 'Now', say = editing ? 'Save' : away ? (row.did ? 'Change' : 'Back to now') : t.phase === 'done' ? 'Close' : x.resting ? 'Start' : 'Log set';
  const big = editing ? `${fix.d.reps} reps` : row.did ? (covered ? 'Logged' : `${row.did.reps} reps`) : !away && x.resting ? clockText(t.left) : covered ? setText(row) : `${away ? row.plan.reps : t.draft.reps} reps`;
  return (
    <WristScreen title={title} j="between" pad={10}>
      <Box row g={12} f={1} pl={4}>
        <Track rows={t.rows} at={at} now={t.at} />
        <Box f={1} j="center" pb={6} g={1}>
          <W s="cap1" soft lines={1}>{MOVES[row.move].short}, set {row.n}</W>
          <W s={BIG && big.endsWith(' reps') ? 'title2' : 'title1'} num lines={1} c={editing ? look.glow : look.face}>{big}</W>
          <W s="cap1" soft lines={2}>{editing ? 'Turn the crown' : clash ? `Your phone had ${clash.phone.reps}` : waiting ? 'Kept on the watch' : row.was ? `Changed from ${row.was.reps}` : !away && x.resting ? `Then ${t.draft.reps} at ${loadText(t.draft.load)}` : covered ? '' : row.did ? `at ${loadText(row.did.load)}` : `at ${loadText(away ? row.plan.load : t.draft.load)}`}</W>
          {clash ? <Tap id="pick-phone" say={`Use the ${clash.kept === 'watch' ? 'phone' : 'watch'} number`} on={() => act({ t: 'pick', which: clash.kept === 'watch' ? 'phone' : 'watch' })} minH={44} j="center"><W s="cap1" strong under>Use {clash.kept === 'watch' ? clash.phone.reps : clash.watch.reps}</W></Tap> : s.note?.kind === 'fix' && s.note.id === row.id && !editing ? <Tap id="undo" say="Undo" on={() => act({ t: 'undo' })} minH={40} j="center"><W s="cap1" strong under>Undo</W></Tap>
            : differs >= 0 ? <Tap id="see-clash" say={`Set ${t.rows[differs].n}: your phone had another number. Look at it`} on={() => move(differs - at)} minH={44} j="center"><W s="cap1" strong under c={look.glow} lines={1}>Set {t.rows[differs].n} differs</W></Tap> : null}
        </Box>
      </Box>
      {editing ? <WristSteps what="reps" step={(by) => fix.by('reps', by)}><WristButton say="Save" on={main} main id="wrist-log" /></WristSteps> : <Box row g={6}>{away ? <WristButton say="Now" quiet on={home} w={64} id="wrist-now" /> : t.phase === 'rest' ? <WristButton say="15 seconds more rest" id="rest-more" quiet w={64} on={() => x.rest(15)}><W s="cap1" strong num font={look.num}>+15</W></WristButton> : null}<WristButton say={say} on={main} main quiet={away} id="wrist-log" f={1} /></Box>}
    </WristScreen>
  );
}
/** The upright line on the wrist: five sets of it at a time, the one being looked at in the middle. */
function Track({ rows, at, now }: { rows: readonly Row[]; at: number; now: number }) {
  const look = useLook(), step = 27, h = 142;
  return (
    <Box w={22} h={h} hide>
      {rows.map((r, i) => { const y = h / 2 - (i - at) * step, big = i === at, size = big ? 18 : r.did ? 12 : 10; return y < -step || y > h + step ? null : (
        <Box key={r.id} at={{ t: y - step / 2, l: 0 }} w={22} h={step} a="center" j="center">
          {i > 0 && rows[i - 1].move === r.move ? <Box at={{ t: step / 2, l: 10 }} w={2} h={step / 2 + 1} bg={look.faceQuiet} /> : null}{i < rows.length - 1 && rows[i + 1].move === r.move ? <Box at={{ t: 0, l: 10 }} w={2} h={step / 2} bg={look.faceQuiet} /> : null}
          <Box w={size} h={size} r={size / 2} bg={r.did ? look.glow : look.paper === look.card ? undefined : '#000000'} b={i === now ? look.face : look.glow} bw={r.did ? 0 : 2} />
        </Box>); })}
    </Box>
  );
}
/** The same line lying down, in its four movements. With `pick` each movement is one wide button that steps back through its sets, since
 * a lock screen has buttons and nothing to drag. */
function Lying({ rows, at, now, pick, dark, tall = 44 }: { rows: readonly Row[]; at?: number; now?: number; pick?: (i: number) => void; dark?: boolean; tall?: number }) {
  const look = useLook(), on = dark ? look.glow : look.action, off = dark ? look.faceQuiet : look.line, dot = (r: Row, i: number) => <Box w={i === at ? 20 : 13} h={i === at ? 20 : 13} r={10} bg={r.did ? on : dark ? '#000000' : look.card} b={i === now ? (dark ? look.face : look.ink) : on} bw={r.did && i !== now ? 0 : 2} />;
  return (
    <Box row g={8} a="center">{MOVES.map((m, k) => {
      const mine = rows.map((r, i) => [r, i] as const).filter(([r]) => r.move === k), ids = mine.map(([, i]) => i), here = at === undefined ? -1 : ids.indexOf(at), last = mine.findLast(([r]) => r.did)?.[1] ?? ids[0], to = here < 0 ? last : ids[(here + ids.length - 1) % ids.length];
      const line = <><Box at={{ t: tall / 2 - 1, l: 8, r: 8 }} h={2} bg={off} /><Box row j="between" a="center">{mine.map(([r, i]) => <Box key={r.id} f={1} h={tall} a="center" j="center">{dot(r, i)}</Box>)}</Box></>;
      return pick ? <Tap key={m.name} id={`line-${k}`} say={`${m.name}, ${mine.filter(([r]) => r.did).length} of ${mine.length} done. Look at set ${rows[to].n}`} on={() => pick(to)} f={mine.length} h={tall} j="center">{line}</Tap> : <Box key={m.name} f={mine.length} h={tall} j="center">{line}</Box>;
    })}</Box>
  );
}
/** In Form the line can be dragged along, like a film. */
function Scrub({ rows, at, now, to }: { rows: readonly Row[]; at: number; now?: number; to: (i: number) => void }) {
  const wide = useRef(1), from = useRef(0), live = useRef(to); live.current = to;
  const pick = (x: number) => { let left = 0, i = 0; const each = (wide.current - 24) / rows.length; for (const [k, r] of rows.entries()) { if (k && rows[k - 1].move !== r.move) left += 8; if (x >= left) i = k; left += each; } live.current(i); };
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: (e) => { from.current = e.nativeEvent.locationX; pick(from.current); }, onPanResponderMove: (_, g) => pick(from.current + g.dx) })).current;
  return (
    <View {...pan.panHandlers} testID="scrub" onLayout={(e) => { wide.current = e.nativeEvent.layout.width; }} accessible accessibilityRole="adjustable" accessibilityLabel="The sets of this workout" accessibilityValue={{ text: `${MOVES[rows[at].move].name}, set ${rows[at].n}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => to(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} style={web ? ({ cursor: 'ew-resize', touchAction: 'pan-y' } as object) : null}>
      <View pointerEvents="none"><Lying rows={rows} at={at} now={now} tall={56} /></View>
    </View>
  );
}
function Strip() {
  const { s, act } = useTwl(), look = useLook(), x = useSide('phone'), { t } = x, looking = useLooking('phone'), covered = useCovered('lock'), row = t.rows[looking.at], away = looking.away, over = t.phase === 'over';
  if (t.phase === 'done' && !away) return <Box g={4}><P s="lead" strong tight>Full body, done</P><Lying rows={t.rows} pick={looking.go} /></Box>;
  const words = away ? (row.did ? 'Earlier' : 'Coming up') : x.away ? 'Watch out of reach' : x.resting ? 'Next' : 'Now', step = (by: number) => <Tap id={by < 0 ? 'last-less' : 'last-more'} say={by < 0 ? 'One rep fewer' : 'One rep more'} on={() => x.fix(row.id, { ...row.did!, reps: row.did!.reps + by })} w={46} h={46} r={23} a="center" j="center" bg={look.quiet}><I n={by < 0 ? 'minus' : 'plus'} s={20} c={look.ink} /></Tap>;
  return (
    <Box g={4}>
      <Lying rows={t.rows} at={looking.at} now={t.at} pick={looking.go} />
      <Box row a="center" g={8} minH={52}>
        <Box f={1}><P s="small" soft tight lines={1}>{words}: {MOVES[row.move].short}, set {row.n}</P><P s="head" num tight lines={1}>{!away && x.resting ? (over ? 'Rest is over' : clockText(t.left)) : covered ? setText(row) : didText(row.did ?? (away ? row.plan : t.draft))}</P></Box>
        {away && row.did ? <>{step(-1)}{step(1)}</> : null}
        {s.note?.kind === 'fix' && away ? <Tap id="undo" say="Undo" on={() => act({ t: 'undo' })} minH={46} px={8} j="center"><P s="small" strong tight under c={look.action}>Undo</P></Tap> : <Tap id="strip-log" say={away ? 'Back to now' : x.resting ? 'Start the set' : 'Log this set'} on={() => (away ? looking.go(null) : x.resting ? x.begin() : x.log())} minH={48} px={18} r={24} j="center" bg={away ? look.quiet : look.action}><P s="body" strong tight c={away ? look.action : look.onAction}>{away ? 'Now' : x.resting ? 'Start' : 'Log'}</P></Tap>}
      </Box>
    </Box>
  );
}
const Lead = () => { const look = useLook(), { t } = useSide('phone'); return <P s="small" strong tight num font={look.num} c={look.glow} lines={1}>{t.at + 1}/11</P>; };
const Trail = () => { const look = useLook(), { t, row, resting } = useSide('phone'), covered = useCovered('lock'); return <P s="small" strong tight num font={look.num} c={look.face} lines={1}>{resting ? clockText(t.left) : covered ? `Set ${row.n}` : `×${t.draft.reps}`}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock');
  return <Box pt={44} px={20} pb={12} g={0}><Box row j="between" a="baseline"><P s="body" strong tight c={look.face} lines={1}>{MOVES[row.move].name}</P><P s="lead" num tight font={look.num} c={look.glow}>{x.resting ? clockText(t.left) : covered ? setText(row) : didText(t.draft)}</P></Box><Lying dark rows={t.rows} at={t.at} now={t.at} /></Box>;
}
/** Two weeks on one line. Days with training are filled, today is a ring and the next one is named. Nothing marks a day without. */
function Widget() {
  const d = useDay(), look = useLook(), { act, go } = useTwl(), { t, row } = useSide('phone'), missed = d.day === 'missed', done = missed ? [0] : [0, 2, 4], today = 7, next = missed ? null : 9;
  if (d.busy || d.done) return <Box f={1} j="between"><Box><P s="head" tight lines={1}>{d.done ? 'Full body, done' : MOVES[row.move].name}</P><P s="small" soft tight>{d.done ? setsWord(t.rows.filter((r) => r.did).length) : `${setText(row)}, ${t.at + 1} of 11`}</P></Box><Lying rows={t.rows} at={t.at} now={d.done ? undefined : t.at} /></Box>;
  return (
    <Box f={1} j="between">
      <Box row a="center"><Box f={1}><P s="head" tight lines={1}>{d.ready ? 'Full body' : 'Upper body'}</P><P s="small" soft tight lines={1}>{d.ready ? 'Today, about 36 minutes' : missed ? 'Next, whenever you like' : `${d.when}. Nothing today.`}</P></Box>{d.ready ? <Button say="Start" wide={false} on={() => { act({ t: 'start' }); go('wrist'); }} /> : null}</Box>
      <Box g={6}><Box h={24} j="center"><Box at={{ l: 6, r: 6, t: 11 }} h={2} bg={look.line} /><Box row j="between" a="center">{Array.from({ length: 14 }, (_, i) => <Box key={i} w={22} h={24} a="center" j="center">{done.includes(i) ? <Box w={13} h={13} r={7} bg={look.action} /> : i === today ? <Box w={20} h={20} r={10} bg={look.card} b={look.ink} bw={2.5} /> : i === next ? <Box w={15} h={15} r={8} bg={look.card} b={look.action} bw={2.5} /> : null}</Box>)}</Box></Box>
        <Box row j="between"><P s="small" soft tight>Last week</P><P s="small" strong tight>Today</P><P s="small" soft tight>Next week</P></Box></Box>
    </Box>
  );
}
function Form() {
  const { s, act, go } = useTwl(), look = useLook(), x = useSide('phone'), { t } = x, looking = useLooking('phone'), row = t.rows[looking.at], on = s.parts.watch, started = t.phase !== 'ready', from = (r: Row) => (r.by === 'phone' ? 'Logged on the phone' : 'Logged on the watch');
  const all = (v: boolean) => act({ t: 'parts', parts: { watch: v, lock: v, home: v }, text: v ? 'The line shows everywhere' : 'The line stays in Form' });
  return (
    <Page title={t.phase === 'done' ? 'Full body, done' : started ? 'Full body, so far' : 'One line, everywhere'} lead={started ? 'Slide along the line to see a set or change it.' : 'Your workout as one line of sets. Turn the crown to look back or ahead, on your watch or here.'}
      foot={<>{on ? <Button say={x.busy ? 'Back to the watch' : t.phase === 'done' ? 'Start it again' : 'Start Full body'} id="form-start" quiet={t.phase === 'done'} on={() => { if (!x.busy) act({ t: 'start' }); looking.go(null); go('wrist'); }} /> : <Button say="Show it on my watch" id="turn-on" on={() => all(true)} />}{on ? <Button say="Keep it in Form only" plain id="turn-off" on={() => all(false)} /> : null}</>}>
      <Noted kinds={['parts', 'fix', 'pick']} />
      <Box p={16} r={look.corner} bg={look.quiet} g={8}>
        <Scrub rows={t.rows} at={looking.at} now={started && t.phase !== 'done' ? t.at : undefined} to={looking.go} />
        <Box row a="center" g={8}><Box f={1}><P s="lead" strong>{MOVES[row.move].name}, set {row.n}</P><P s="body" soft>{didText(row.did ?? row.plan)}{row.did ? '' : ', planned'}</P>{row.did ? <P s="small" soft>{s.clash?.id === row.id ? `Your phone had ${s.clash.phone.reps}` : from(row)}</P> : null}</Box>
          {row.did ? ([-1, 1] as const).map((by) => <Tap key={by} id={`form-${by < 0 ? 'less' : 'more'}`} say={by < 0 ? 'One rep fewer' : 'One rep more'} on={() => x.fix(row.id, { ...row.did!, reps: row.did!.reps + by })} w={50} h={50} r={25} a="center" j="center" bg={look.card}><I n={by < 0 ? 'minus' : 'plus'} c={look.action} /></Tap>) : null}</Box>
      </Box>
      {on ? <Box><Row1 name="On the watch" on={s.parts.watch} change={(v) => act({ t: 'parts', parts: { watch: v } })} /><Row1 name="On the lock screen" on={s.parts.lock} change={(v) => act({ t: 'parts', parts: { lock: v } })} /><Row1 name="Two weeks on the home screen" on={s.parts.home} change={(v) => act({ t: 'parts', parts: { home: v } })} />{BIG ? null : <Row1 name="Cover reps and weights" id="part-hide" about="On a locked phone and a lowered wrist" on={s.hide} change={(v) => act({ t: 'hide', on: v })} />}</Box> : null}
    </Page>
  );
}
export const V10: Take = { n: 10, title: '10. Clinical: one line, moved by the crown', look: CLINICAL, lead: 'wrist', opens: { done: 'form' }, feels: { over: 'two crisp taps, rest is over', log: 'one crisp tap' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
