// 9. Clinical: arrange it and save it by name. You build each screen from real pieces, then save the arrangement under a name
// such as Tuesday or Sunday, and swap between them from the top of any screen. (Pattern: watch faces.)
import { useState } from 'react';
import { TextInput } from 'react-native';
import { Box, Btn, Care, Changed, Glyph, Link, Page, Phone, Rise, SetScreen, StartBtn, T, Tray, useApp, useUI, Weeks, type App } from './kit';
import { Credit, Person, wideOnes } from './parts';
import { face, phone } from './tokens';
import { EVERYTHING, factsOf, kg, movesOf, nameOf, NOTHING_MORE, ORDER, SCREEN_NAME, SCREENS, screenOf, USUAL, WORKOUT, type PieceId, type Screen, type Shown, type StateName } from './model';

type Setup = { name: string; shown: Shown };
const COMES: Setup = { name: 'As Form comes', shown: USUAL };
const TUESDAY: Setup = { name: 'Tuesday', shown: { ...NOTHING_MORE, set: ['effort'], progress: ['workouts'] } };
const SUNDAY: Setup = { name: 'Sunday', shown: { today: EVERYTHING.today, set: ['last', 'effort', 'trend', 'plates'], progress: ['workouts', 'lift', 'hard', 'days'] } };
const NAMES = ['Tuesday', 'Sunday', 'Quick look', 'Planning'];

/** A piece on the screen. While arranging, it can go back to the tray or move earlier. */
function Tile({ id, app, editing, onOff, onUp, isFirst, wide }: { id: PieceId; app: App; wide: boolean; editing: boolean; onOff: () => void; onUp: () => void; isFirst: boolean }) {
  const p = app.piecesFor(screenOf(id)).find((x) => x.id === id)!;
  return (
    <Box w={wide ? '100%' : '48.4%'} bg="panel" r={wide ? 26 : 20} p={16} gap={5} id={`tile-${id}`} line={editing ? 'all' : undefined} lineInk="mark" up={editing ? undefined : 'soft'}>
      <T s={16} w={6} c="soft">{p.name}</T>
      {p.empty ? <T s={16}>{p.say}</T> : id === 'plan' ? <Box gap={5}>{movesOf(app.account).map((m) => <T key={m.id} s={17}>{`${m.name}, 3 × ${m.reps}, ${kg(m.kg)}`}</T>)}</Box> : <><T s={wide ? 34 : 26} w={7} lh={1.08}>{p.value}</T><T s={16} c="soft" lh={1.28}>{p.span}</T></>}
      {p.series && !editing ? <Weeks key={app.workout.move} piece={p} account={app.account} h={84} /> : null}
      {editing ? <Box row gap={8} pt={4}><Box onPress={onOff} id={`off-${id}`} label={`Take ${p.name} off this screen`} row gap={6} align="center" minH={44} px={13} r={16} bg="quiet"><Glyph n="minus" s={18} /><T s={16} w={6} cap={1.2}>Off</T></Box>{isFirst ? null : <Box onPress={onUp} id={`up-${id}`} label={`Move ${p.name} earlier`} w={44} h={44} r={16} bg="quiet" align="center" just="center"><Glyph n="chevron-up" s={18} /></Box>}</Box> : null}
    </Box>
  );
}

export default function V9({ state }: { state: StateName }) {
  const app = useApp(state), { look, scale } = useUI(), screen = app.screen, first = state === 'start' || state === 'new';
  const [setups, setSetups] = useState<readonly Setup[]>(first ? [COMES] : [TUESDAY, SUNDAY, COMES]), [at, setAt] = useState(state === 'back' ? 'Sunday' : first ? COMES.name : 'Tuesday');
  const [draft, setDraft] = useState<Shown | null>(null), [menu, setMenu] = useState(false), [naming, setNaming] = useState(false), [name, setName] = useState(''), [asked, setAsked] = useState(false), [met, setMet] = useState(!first);
  const [said, setSaid] = useState<{ text: string; setups: readonly Setup[]; at: string } | null>(null);
  const now = setups.find((s) => s.name === at) ?? COMES, shown = draft ?? now.shown, ids = shown[screen], off = ORDER[screen].filter((id) => !ids.includes(id));
  const note = (text: string) => setSaid({ text, setups, at }), undo = () => { if (said) { setSetups(said.setups); setAt(said.at); } setSaid(null); };
  const edit = () => { setMet(true); setMenu(false); setSaid(null); setDraft(now.shown); };
  const put = (next: readonly PieceId[]) => setDraft({ ...shown, [screen]: next });
  const use = (s: Setup) => { if (s.name !== at) note(`Now showing ${s.name}.`); setAt(s.name); setMenu(false); setAsked(true); };
  const store = (as: string) => { const clean = as.trim(); if (!clean || !draft) return; note(clean === at ? `${clean} is updated.` : `Saved as ${clean}. The one you had is still in the list.`); setSetups([{ name: clean, shown: draft }, ...setups.filter((s) => s.name !== clean)]); setAt(clean); setDraft(null); setNaming(false); setName(''); };
  const go = (t: App['tab']) => { setSaid(null); app.go(t); };
  const pill = (
    <Box onPress={() => setMenu(true)} id="setups" label={`Setup: ${at}. Change or arrange`} row gap={7} align="center" px={14} minH={44} r={16} bg="quiet" maxW={190}><T s={16} w={6} cap={1.3} lines={1}>{at}</T><Glyph n="chevron-down" s={16} /></Box>
  );
  const wide = wideOnes(ids, (id) => { const p = app.piecesFor(screen).find((x) => x.id === id)!; return id === 'plan' || !!p.series || !!p.empty; });
  const tiles = (
    <Box row wrap just="space-between" style={{ rowGap: phone.tile }}>
      {ids.map((id, i) => <Tile key={`${id}-${app.account}`} id={id} app={app} wide={wide.includes(id)} editing={!!draft} isFirst={i === 0} onOff={() => put(ids.filter((x) => x !== id))} onUp={() => { const next = [...ids]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; put(next); }} />)}
    </Box>
  );
  const tray = (
    <Box id="tray" gap={10}>
      <T s={16} w={6}>{off.length ? 'Tap to add' : 'Everything is on this screen'}</T>
      <Box row wrap gap={8}>{off.map((id) => { const p = app.piecesFor(screen).find((x) => x.id === id)!; return (
        <Box key={id} onPress={() => put([...ids, id])} id={`add-${id}`} label={`Add ${p.name}`} row gap={9} align="center" minH={50} px={14} py={6} r={18} bg="quiet"><Glyph n="plus" s={18} c="accent" /><Box><T s={16} w={6} cap={1.4}>{p.name}</T>{p.empty ? null : <T s={16} c="soft" lh={1.2} cap={1.4}>{p.value}</T>}</Box></Box>); })}</Box>
      <T s={16} c="soft">{screen === 'set' ? 'Sets, reps, weight, Log and care notes always stay.' : 'Care notes and Start always stay. Taking a piece off deletes nothing.'}</T>
    </Box>
  );
  const done = <Box row gap={10}><Btn kind="quiet" flex={1} onPress={() => setDraft(null)} id="arrange-cancel">Cancel</Btn><Btn flex={1.4} onPress={() => (at === COMES.name ? setNaming(true) : store(at))} id="arrange-save">Save</Btn></Box>;
  const heading = (title: string, sub?: string) => <Box gap={2}><Box row align="center" just="space-between" gap={8}><Box flex={1}><T f="title" s={draft ? 25 : 32} head>{draft ? `Arranging ${SCREEN_NAME[screen]}` : title}</T></Box>{draft ? null : pill}</Box>{sub && !draft ? <T s={16} c="soft">{sub}</T> : null}</Box>;
  const changed = said ? <Changed text={said.text} onUndo={undo} /> : null;
  const invite = !met && !draft ? <Box row align="center" just="space-between" gap={6} id="invite"><T s={16} flex={1} c="soft">This screen is made of pieces. Arrange it your way.</T><Link onPress={edit} id="arrange-first">Arrange</Link></Box> : null;
  const back = app.account === 'back' && !asked ? <Box id="ask-back" bg="wash" r={22} p={16} gap={10}><T s={18} w={6}>{`Welcome back. ${at} is still set up as you left it on 6 December.`}</T><Box row wrap gap={8}><Btn small onPress={() => setAsked(true)} id="keep">{`Use ${at}`}</Btn><Btn small kind="line" onPress={() => { setAsked(true); setMenu(true); }} id="pick-other">Pick another</Btn></Box></Box> : null;
  const over = menu ? (
    <Tray onClose={() => setMenu(false)} id="menu"><Box px={look.gutter} gap={10}>
      <T s={22} w={7} head>Your setups</T>
      {setups.map((s) => { const n = SCREENS.map((x) => s.shown[x].length); return (
        <Box key={s.name} onPress={() => use(s)} id={`use-${s.name.replace(/\s/g, '-')}`} role="radio" on={s.name === at} label={s.name} row gap={12} align="center" minH={62} px={14} py={8} r={20} bg={s.name === at ? 'wash' : undefined}>
          <Box flex={1}><T s={18} w={7}>{s.name}</T><T s={16} c="soft" lh={1.3}>{`Today ${n[0]}, a set ${n[1]}, Progress ${n[2]} ${n[2] === 1 ? 'piece' : 'pieces'}`}</T></Box>{s.name === at ? <Glyph n="check" s={22} c="accent" /> : null}</Box>); })}
      <Btn small kind="quiet" icon="square-pen" onPress={edit} id="arrange">{`Arrange ${SCREEN_NAME[screen].replace('During', 'during')}`}</Btn>
    </Box></Tray>
  ) : naming ? (
    <Tray onClose={() => setNaming(false)} id="naming"><Box px={look.gutter} gap={14}>
      <T s={22} w={7} head>What shall this one be called?</T>
      <Box row wrap gap={8}>{NAMES.map((x) => <Box key={x} onPress={() => setName(x)} id={`name-${x.replace(/\s/g, '-')}`} role="radio" on={name === x} label={x} minH={46} px={16} r={18} just="center" bg={name === x ? 'wash' : 'quiet'}><T s={17} w={6}>{x}</T></Box>)}</Box>
      <Box line="all" r={20} px={16} minH={54} just="center"><TextInput testID="name" value={name} onChangeText={setName} maxLength={18} placeholder="Or your own name" placeholderTextColor={look.soft} accessibilityLabel="Name" style={{ fontFamily: face.body, fontSize: 17 * Math.min(1.5, scale), color: look.ink, minHeight: look.button * 2 }} /></Box>
      <Btn onPress={() => store(name)} off={!name.trim()} id="name-save">{name.trim() ? `Save as ${name.trim()}` : 'Save'}</Btn>
    </Box></Tray>
  ) : null;
  return (
    <Phone app={{ ...app, go }} tabs={!draft && (app.tab !== 'workout' || app.workout.status !== 'on')} over={over}>
      {app.tab === 'today' ? <Page id="today" gap={14} foot={draft ? done : <StartBtn app={app} />}>{heading(WORKOUT.name, `${factsOf(app.account).weekday}, about ${WORKOUT.minutes} min, 3 movements`)}{changed}{back}{invite}{ids.length ? tiles : draft ? <T s={16} c="soft">Nothing extra on this screen.</T> : <Rise><Box bg="panel" r={26} p={18} up="soft"><T s={16} w={6} c="soft">First</T><T s={34} w={7}>{movesOf(app.account)[0].name}</T><T s={18}>{`3 sets of ${movesOf(app.account)[0].reps} with ${kg(movesOf(app.account)[0].kg)}`}</T><Box align="center"><Person move={movesOf(app.account)[0]} h={230} w={290} /></Box></Box></Rise>}{draft ? tray : null}<Care account={app.account} />{ids.length || draft ? null : <Credit />}</Page>
        : app.tab === 'workout' ? <SetScreen app={app} corner={draft ? undefined : pill}>{changed}{tiles}{draft ? <>{tray}{done}</> : null}</SetScreen>
          : <Page id="progress" gap={14} foot={draft ? done : undefined}>{heading('Progress', app.account === 'new' ? undefined : 'Last 8 full weeks')}{changed}{tiles}{draft ? tray : null}</Page>}
    </Phone>
  );
}
