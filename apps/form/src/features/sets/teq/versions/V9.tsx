// 9. Clinical. On arrival, take one picture. The app says what it thinks it sees, and only what the person confirms counts.
// Learned from receipt scanners: read, show the doubt, let a person correct it. The picture is a sample made for this preview.
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { fit, GYM, HOME, HOTEL_GYM, LEGS, MOVES, RACK, tally, THINGS, weekTruth, type Kit } from '../data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, T, Tabs, Tap, Undo, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { KitEditor, MoveList, OtherTab, Run } from '../shell';

const ROOM_PICTURE = require('../assets/sample-room.jpg'), DARK_PICTURE = require('../assets/sample-dark.jpg');
type GuessId = 'dumbbells' | 'bench' | 'machine';
type Answer = 'yes' | 'no' | null;
/** x and y are shares of the picture. */
const GUESSES: readonly { id: GuessId; n: number; x: number; y: number; name: string; doubt: string; yes: string; no: string }[] = [
  { id: 'dumbbells', n: 1, x: 0.4, y: 0.5, name: 'Dumbbells, two rows', doubt: 'Fairly clear. The numbers on them can’t be read.', yes: 'Yes', no: 'No' },
  { id: 'bench', n: 2, x: 0.72, y: 0.75, name: 'A flat bench', doubt: 'Fairly clear.', yes: 'Yes', no: 'No' },
  { id: 'machine', n: 3, x: 0.93, y: 0.42, name: 'A machine with a weight stack', doubt: 'Not sure what it does. It’s cut off at the edge.', yes: 'I can row on it', no: 'Something else' },
];
type S = { step: 'today' | 'camera' | 'read' | 'dark' | 'list' | 'run'; said: Record<GuessId, Answer>; top: number | null; kit: Kit; saved: string | null; near: boolean; back: boolean };
const BLANK: S['said'] = { dumbbells: null, bench: null, machine: null };
const START: S = { step: 'today', said: BLANK, top: null, kit: { has: {}, pairs: [] }, saved: null, near: false, back: false };
const OPEN: Record<string, Partial<S>> = {
  camera: { step: 'camera' }, read: { step: 'read' }, confirmed: { step: 'read', said: { dumbbells: 'yes', bench: 'yes', machine: 'no' }, top: 20 }, dark: { step: 'dark' }, list: { step: 'list' }, back: { back: true, saved: 'Hotel gym', kit: HOTEL_GYM.kit },
};

/** The frame decides the size, never the file. */
function Picture({ source, label, ratio }: { source: number; label: string; ratio: number }) {
  const look = useLook();
  return <View style={[css.picture, { aspectRatio: ratio, borderRadius: look.round, backgroundColor: look.tint }]}><Image source={source} accessibilityLabel={label} resizeMode="cover" style={css.image} /></View>;
}

export function V9({ state, onScreen }: VersionProps) {
  const look = useLook(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [name, setName] = useState(''), [why, setWhy] = useState(false), [showing, setShowing] = useState<GuessId | null>(null);
  useScreen(`${s.step}-${tab}`, onScreen);
  const seen: Kit = { has: { ...(s.said.dumbbells ? { dumbbells: s.said.dumbbells === 'yes' && s.top !== null } : {}), ...(s.said.bench ? { bench: s.said.bench === 'yes' } : {}), ...(s.said.machine ? { cable: s.said.machine === 'yes' } : {}) }, pairs: s.said.dumbbells === 'yes' && s.top ? RACK.filter((lb) => lb <= s.top!) : [] };
  const kit = s.step === 'read' ? seen : s.kit, fits = fit(LEGS, kit), count = tally(fits), settled = GUESSES.filter((one) => s.said[one.id] !== null).length, go = (next: TabId) => { setTab(next); if (next === 'today') set({ step: 'today' }); };
  if (tab !== 'today') return <OtherTab tab={tab} go={go} day={8} work={{ name: LEGS.name, minutes: LEGS.minutes, fits, kit, at: Object.keys(kit.has).length ? 'with what you confirmed' : 'on a floor and a wall, until you show the room', away: true }} places={[HOME, GYM]} link="Show me a new place" onLink={() => { setTab('today'); set({ step: 'camera' }); }} say="When you get there, take one picture of the room. I’ll say what I think I see, and you tell me what’s right." />;
  if (s.step === 'run') return <Run name={LEGS.name} fits={fits} kit={kit} where={s.saved?.toLowerCase() ?? 'new place'} away onClose={() => set({ step: 'today', back: s.saved !== null })} onScreen={onScreen} />;

  if (s.step === 'today') {
    const ready = Object.keys(s.kit.has).length > 0;
    return (
      <Page id={`today-${ready}`} pad={20} tabs={<Tabs at="today" onGo={go} />} dock={ready ? <><Btn label="Start" icon="play" onPress={() => set({ step: 'run' })} testID="v9-start" /><Btn kind="plain" label={s.back ? 'It’s different this time' : 'Look at the room again'} onPress={() => set({ step: 'camera', said: BLANK, top: null })} /></> : <><Btn label="Show the room" onPress={() => set({ step: 'camera' })} testID="v9-show" /><Btn kind="soft" label="Tick a list instead" onPress={() => set({ step: 'list' })} /></>}>
        <Gap h={8} /><T c={look.soft}>{s.back ? 'Tuesday 19 January' : 'Tuesday 12 January'}</T><Gap h={4} /><T v="display" header>Legs and back</T><Gap h={6} />
        <T c={look.soft}>{ready ? (s.back ? `Hotel gym, as you confirmed it on the 12th.` : `Set for ${s.saved ?? 'this room'}, from what you confirmed.`) : 'Planned at the gym. You’re away, and nothing is known about this place yet.'}</T><Gap h={18} />
        {ready ? <><View style={css.stats}><View style={css.fill}><T v="hero">{String(count.same + count.other)}</T><T v="small" c={look.soft}>close to plan</T></View><View style={css.fill}><T v="hero">{String(count.lighter)}</T><T v="small" c={look.soft}>lighter</T></View><View style={css.fill}><T v="hero">{String(count.wait)}</T><T v="small" c={look.soft}>waiting</T></View></View><Gap h={14} /></> : null}
        {ready ? <MoveList fits={fits} /> : LEGS.slots.map((slot) => {
          const move = MOVES[slot.move], needs = move.needs.map((thing) => THINGS[thing].ask).join(' and ');
          return <View key={slot.id} style={[css.row, css.need]}><View style={css.fill}><T v="strong">{move.name}</T><T c={look.soft}>{needs ? `Needs ${needs}` : 'Needs only a floor'}</T></View><T c={needs ? look.wait : look.accent}>{needs ? 'Not seen yet' : 'Ready'}</T></View>;
        })}
        {ready ? <><Gap h={10} /><T c={look.soft}>{weekTruth(count, 'day')}</T><Undo text={last} onUndo={() => undo({ step: 'today' })} /></> : null}
        {ready && !s.back ? (
          <><Gap h={18} /><T v="title">{s.saved ? `Saved as ${s.saved}` : 'Keep this place?'}</T><Gap h={8} />
            {s.saved ? (
              <><Tap role="switch" on={s.near} label="Suggest it when I’m near" onPress={() => set({ near: !s.near }, s.near ? 'Location is off' : 'It will be suggested when you’re near')}><View style={css.row}><View style={css.fill}><T v="strong">Suggest it when I’m near</T><T v="small" c={look.soft}>Off unless you turn it on. You can always pick it by name.</T></View><View style={[css.track, { backgroundColor: s.near ? look.accent : look.tintDeep, alignItems: s.near ? 'flex-end' : 'flex-start' }]}><View style={[css.knob, { backgroundColor: look.bg }]} /></View></View></Tap>
                <Btn kind="plain" wide={false} label="What that uses" on={why} onPress={() => setWhy(!why)} />{why ? <Reveal><T c={look.soft}>Your phone’s location, only while the app is open, to compare with places you saved. It stays on this phone and no record of where you’ve been is kept.</T></Reveal> : null}</>
            ) : <><Field label="Name of this place" placeholder="Hotel gym" value={name} onChange={setName} onDone={() => set({ saved: name.trim() || 'Hotel gym' }, 'Place saved')} /><Btn kind="plain" wide={false} label="Save" onPress={() => set({ saved: name.trim() || 'Hotel gym' }, 'Place saved')} testID="v9-save" /></>}</>
        ) : null}
      </Page>
    );
  }
  if (s.step === 'camera') {
    return (
      <Page id="camera" pad={20} top={<Back label="Today" onPress={() => set({ step: 'today' })} />} dock={<><Btn label="Take the picture" onPress={() => set({ step: 'read', said: BLANK, top: null })} testID="v9-take" /><Btn kind="plain" label="Tick a list instead" onPress={() => set({ step: 'list' })} /></>}>
        <T v="display" header>Show the room</T><Gap h={6} /><T c={look.soft}>Stand by the door. One picture is enough.</T><Gap h={14} />
        <Picture source={ROOM_PICTURE} label="Sample picture of a small gym: a rack of dumbbells, a bench and part of a machine" ratio={1} />
        <Gap h={14} /><T c={look.soft}>Read on this phone and then deleted. If people are in it, wait a moment.</T><Btn kind="plain" wide={false} label="It’s too dark in here" onPress={() => set({ step: 'dark' })} />
      </Page>
    );
  }
  if (s.step === 'dark') {
    return (
      <Page id="dark" pad={20} top={<Back label="Today" onPress={() => set({ step: 'today' })} />} dock={<><Btn label="Take another" onPress={() => set({ step: 'camera' })} /><Btn kind="soft" label="Tick a list instead" onPress={() => set({ step: 'list' })} /></>}>
        <T v="display" header>Nothing could be read</T><Gap h={8} /><T c={look.soft}>The picture is too dark, so nothing is guessed from it. Turn on a light, or tick what you see.</T><Gap h={14} />
        <Picture source={DARK_PICTURE} label="Sample picture, too dark to read" ratio={1.34} />
      </Page>
    );
  }
  if (s.step === 'list') {
    return (
      <Page id="list" pad={20} top={<Back label="Today" onPress={() => set({ step: 'today' })} />} dock={<Btn label="Use this" onPress={() => set({ step: 'today', kit: { ...s.kit, has: { dumbbells: false, ...s.kit.has } } })} testID="v9-list" />}>
        <T v="display" header>What’s here?</T><Gap h={8} /><T c={look.soft}>Tick only what you see. What you leave out isn’t counted on.</T><Gap h={16} /><KitEditor kit={s.kit} onChange={(next, text) => set({ kit: next }, text)} /><Undo text={last} onUndo={() => undo({ step: 'list' })} />
      </Page>
    );
  }

  /* Read as guesses */
  const answer = (id: GuessId, value: Answer) => set({ said: { ...s.said, [id]: value }, ...(id === 'dumbbells' && value === 'no' ? { top: null } : {}) });
  const weight = s.said.dumbbells === 'yes' && s.top === null;
  return (
    <Page id="read" pad={20} top={<Back label="Picture" onPress={() => set({ step: 'camera' })} right={<T v="small" c={look.soft}>{`${settled} of ${GUESSES.length} confirmed`}</T>} />}
      dock={<><View style={css.row}><T style={css.fill} live>{settled ? `${count.same + count.other} of ${count.all} movements close to plan` : 'Nothing counts until you confirm it'}</T></View><Btn label={settled < GUESSES.length || weight ? 'Use what’s confirmed' : 'Use this'} off={settled === 0 || weight} onPress={() => set({ step: 'today', kit: seen }, 'Workout set for this room')} testID="v9-use" /></>}>
      <View>
        <Picture source={ROOM_PICTURE} label="The picture you took, with three numbered guesses" ratio={1.34} />
        {GUESSES.map((one) => { const said = s.said[one.id]; return (
          <View key={one.id} pointerEvents="none" style={[css.pin, { left: `${one.x * 100}%`, top: `${((one.y - 0.127) / 0.746) * 100}%`, backgroundColor: said === 'no' ? look.tintDeep : said === 'yes' ? look.accent : look.bg, borderColor: showing === one.id ? look.accent : look.bg }]}>{said === 'yes' ? <Icon name="check" size={18} color={look.onAccent} /> : <T v="strong">{one.n}</T>}</View>
        ); })}
      </View>
      <Gap h={12} /><T v="title" header>Is this right?</T><Gap h={4} />
      {GUESSES.map((one) => { const said = s.said[one.id]; return (
        <View key={one.id} style={css.guess}>
          <T v="strong">{`${one.n}. ${one.name}`}</T><T v="small" c={look.soft}>{said === 'yes' ? (one.id === 'dumbbells' && s.top ? `Confirmed, up to ${s.top} lb.` : 'Confirmed by you.') : said === 'no' ? (one.id === 'machine' ? 'Left out. Nothing in the plan relies on it.' : 'Left out.') : one.doubt}</T>
          <Wrap style={css.answers}><Choice label={one.yes} on={said === 'yes'} onPress={() => { setShowing(one.id); answer(one.id, said === 'yes' ? null : 'yes'); }} /><Choice label={one.no} on={said === 'no'} onPress={() => { setShowing(one.id); answer(one.id, said === 'no' ? null : 'no'); }} /></Wrap>
          {one.id === 'dumbbells' && said === 'yes' ? <Reveal><Gap h={8} /><T>What’s the heaviest pair?</T><Wrap style={css.answers}>{[10, 15, 20, 30, 50].map((lb) => <Choice key={lb} label={`${lb} lb`} on={s.top === lb} onPress={() => set({ top: lb })} />)}</Wrap></Reveal> : null}
        </View>
      ); })}
      <T v="small" c={look.soft}>{`Not in the picture? Add it later from the list. ${MOVES['back-squat'].name} isn’t offered, because no barbell was seen.`}</T>
    </Page>
  );
}
const css = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, stats: { flexDirection: 'row', gap: 12 }, picture: { width: '100%', overflow: 'hidden' }, image: { width: '100%', height: '100%' }, need: { minHeight: 60 }, guess: { paddingVertical: 8 }, answers: { marginTop: 8 },
  pin: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 2, marginLeft: -17, marginTop: -17, alignItems: 'center', justifyContent: 'center' }, track: { width: 56, height: 32, borderRadius: 16, padding: 4, justifyContent: 'center' }, knob: { width: 24, height: 24, borderRadius: 12 },
});
