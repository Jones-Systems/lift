// 8. One board, three levels: off, quiet, on. Every part fits on one screen and a live count shows what the choice costs in
// notices, tabs and lines on Today. Learned from a mixing desk, where one level per channel makes the whole mix.
import { View } from 'react-native';
import { DAY, Gear, LIFT_LINE, LIFT_TITLE, MOVES, Page, StartButton, useApp, type Version } from '../app';
import { blocked, EVERYTHING, isOn, NORMAL, NOTHING, noticesAWeek, noticesFrom, part, PARTS, start, tabsOf, type Level, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Pill, Rise, Seg, T, Tap, useLook, useOpen } from '../ui';

function Today() {
  const { s, act, open, go } = useApp(), { x } = useLook(), pieces = todayPieces(s), n = noticesAWeek(s);
  return (
    <Page back={false} right={<Gear />} tight foot={<StartButton />}>
      <View style={x('gap-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T></View>
      <View style={x('row base gap-6 wrap')}><T k="big">35</T><T k="strong">min</T><T k="big" style={x('pl-18')}>11</T><T k="strong">sets</T></View>
      <View style={x('gap-8')}>{MOVES.map((m) => <View key={m.name} style={x('row between gap-12 wrap')}><T>{m.name}</T><T c="soft">{`${m.sets} × ${m.reps}`}</T></View>)}</View>
      {s.last ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      {pieces.length ? <View style={x('gap-2 pt-6')}>{pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row gap-14 minh-52')}><Icon name={part(p.id).icon} c="accent" /><View style={x('fill')}><T k="strong">{pieceWords(p.id).title}</T><T k="small" c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</View> : null}
      <Tap testID="cmo-board" label={`Levels. ${n} notices a week at most`} onPress={() => { act({ type: 'settle' }); go('change'); }} style={x('row gap-8 minh-44 start')}><Icon name="settings-2" s={18} c="accent" /><T k="note" c="accent">{n ? `Levels · up to ${n} notices a week` : 'Levels · no notices'}</T></Tap>
    </Page>
  );
}

const MIXES: readonly { id: string; label: string; level: Levels; text: string }[] = [
  { id: 'nothing', label: 'Only lifting', level: NOTHING, text: 'Only lifting.' }, { id: 'normal', label: 'As Form came', level: NORMAL, text: 'As Form came.' }, { id: 'everything', label: 'All on', level: EVERYTHING, text: 'All on.' },
];
const same = (a: Levels, b: Levels) => PARTS.every((p) => a[p.id] === b[p.id]);

function Board() {
  const { s, act } = useApp(), { x, roomy } = useLook(), { open, toggle, set } = useOpen(useApp().extra.row as string | undefined ?? null), n = noticesAWeek(s), before = s.last ? noticesAWeek({ ...s, level: s.last.level }) : n;
  const move = (id: PartId, level: Level) => { if (level !== 'off' && blocked(s, id)) { set(id); return; } act({ type: 'set', part: id, level }); if (id === 'reminders' && level === 'on') set(id); };
  const tabs = tabsOf(s.level).length, lines = todayPieces(s).length;
  return (
    <Page tight>
      <View style={x('row base gap-8 wrap')} accessible accessibilityLabel={`Up to ${n} notices a week, ${tabs} tabs, ${lines} lines on Today`}>
        <T k="big" live testID="cmo-count">{String(n)}</T><View style={x('fill')}><T k="strong">{n === 1 ? 'notice a week at most' : 'notices a week at most'}</T><T k="small" c="soft">{`${tabs} tabs · ${lines === 0 ? 'nothing' : lines === 1 ? '1 line' : `${lines} lines`} under the workout`}</T></View>
      </View>
      <View style={x('row wrap gap-8')} accessibilityRole="radiogroup" accessibilityLabel="Whole board">{MIXES.map((m) => <Pill key={m.id} testID={`cmo-${m.id}`} label={m.label} on={same(s.level, m.level)} onPress={() => act({ type: 'all', level: m.level, text: m.id === 'everything' && blocked(s, 'community') ? 'All on, except Community. It needs an invitation.' : m.text })} />)}</View>
      {s.last ? <Changed text={s.last.text} note={before !== n ? `${before} notices a week became ${n}.` : s.last.parts.some((id) => !isOn(s, id)) ? 'Everything saved is kept.' : undefined} onUndo={() => act({ type: 'undo' })} /> : <T k="small" c="soft" style={x('py-6')}>Quiet keeps a part where it is and stops its notices. Off takes it away. Both keep what you saved.</T>}
      <View style={x('gap-4')}>{PARTS.map((p) => {
        const level = s.level[p.id], from = noticesFrom(s, p.id);
        return (
          <View key={p.id} style={x('gap-8')}>
            <View style={x(roomy ? 'gap-4 py-6' : 'row between gap-10 minh-52')}>
              <Tap expanded={open === p.id} testID={`cmo-row-${p.id}`} label={`${p.name}. What it does`} onPress={() => toggle(p.id)} style={x('shrink grow minh-44 mid')}><T k="strong">{p.id === 'body' ? 'Body, alignment' : p.id === 'snacks' ? 'Snacks' : p.name}</T><T k="small" c="soft">{level === 'on' && from ? `up to ${from}` : p.id === 'community' && blocked(s, p.id) ? 'invited only' : p.kept.startsWith('Your') || p.id === 'reminders' ? level === 'off' ? 'off' : 'no notices' : p.kept.replace(' you have done', ' done')}</T></Tap>
              <View style={roomy ? null : x('w-216')}><Seg label={p.name} testID={`cmo-level-${p.id}`} value={level} options={[{ value: 'off', label: 'Off' }, { value: 'quiet', label: 'Quiet' }, { value: 'on', label: 'On' }]} onChange={(v) => move(p.id, v)} /></View>
            </View>
            {open === p.id ? <Rise style={x('gap-12 pb-10')}><About id={p.id} small />{blocked(s, p.id) ? <Invite onJoined={() => act({ type: 'set', part: p.id, level: 'on' })} /> : p.id === 'reminders' && level !== 'off' ? <Needs id="reminders" /> : null}</Rise> : null}
          </View>
        );
      })}</View>
    </Page>
  );
}

function WayOut({ id }: { id: PartId }) {
  const { s, act } = useApp(), { x } = useLook(), on = isOn(s, id) && !blocked(s, id);
  if (!on) return <OwnPage id={id} off="Off" on="On" />;
  return (
    <View style={x('gap-12')}>
      {s.last?.parts.includes(id) ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      <Seg label={part(id).name} testID="cmo-own-level" value={s.level[id]} options={[{ value: 'off', label: 'Off' }, { value: 'quiet', label: 'Quiet' }, { value: 'on', label: 'On' }]} onChange={(level) => act({ type: 'set', part: id, level })} />
      <T k="small" c="soft">{s.level[id] === 'quiet' ? 'It stays here and sends nothing.' : noticesFrom(s, id) ? `It can send up to ${noticesFrom(s, id)} a week.` : 'It sends nothing.'}</T>
    </View>
  );
}
const busy: Levels = { ...NORMAL, reminders: 'on' };
export const v8: Version = {
  n: 8, title: '8. Clinical: one board, three levels', skin: 'clinical', Today, screens: { change: Board },
  setting: { title: 'Levels', line: 'Off, quiet or on, part by part' }, WayOut,
  states: {
    start: () => ({ s: start(busy) }),
    change: () => ({ s: start(busy), screen: 'change' }),
    look: () => ({ s: start(busy), screen: 'change', extra: { row: 'food' } }),
    off: () => ({ s: start(NOTHING) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }), screen: 'change' }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { notices: 'no' }), screen: 'change', extra: { row: 'reminders' } }),
    later: () => ({ s: start(NOTHING), screen: 'change', extra: { row: 'food' } }),
  },
};
