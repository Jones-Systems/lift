// 1. Your own week, both ways. There is no separate paywall: the Plan page has a switch, and the same week shows what a
// membership would change in it, line by line. Flip back and nothing happened. Kept changes can each be put back.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FIRST_CHARGE, shortDate } from './data';
import { Appear, Head, Link, Page, Panel, PayDock, s as k, Segments, Standing, T, useSet } from './kit';
import { isMember } from './store';
import { LIFT, u } from './tokens';

type ChangeId = 'squat' | 'row' | 'thursday' | 'small';
const CHANGES: Record<ChangeId, { was: string; now: string; why: string }> = {
  squat: { was: '3 sets, 12 kg', now: '3 sets, 14 kg', why: 'Friday’s last set had room for three more.' },
  row: { was: '3 sets, 10 kg', now: '2 sets, 10 kg', why: 'Your grip gave out first last week.' },
  thursday: { was: '35 minutes', now: '25 minutes', why: 'You said Thursdays are short.' },
  small: { was: 'Walk, 40 minutes', now: 'Walk, then 6 minutes for ankles and hips', why: 'Saturday has the room.' },
};
const LIFTS: readonly { name: string; sets: string; change?: ChangeId }[] = [{ name: 'Goblet squat', sets: '3 sets, 12 kg', change: 'squat' }, { name: 'Floor press', sets: '3 sets, 8 kg each' }, { name: 'One-arm row', sets: '3 sets, 10 kg', change: 'row' }, { name: 'Romanian deadlift', sets: '2 sets, 14 kg each' }];

export function V1() {
  const { state, send, look, big, openInfo } = useSet(), member = isMember(state), asking = state.view === 'ask', open = asking || member;
  const [back, setBack] = useState<readonly ChangeId[]>([]);
  const changed = (id: ChangeId) => open && !(member && back.includes(id));
  const toggle = (id: ChangeId) => setBack(back.includes(id) ? back.filter((x) => x !== id) : [...back, id]);

  const change = (id: ChangeId, name?: string) => {
    const c = CHANGES[id], on = changed(id);
    return (
      <View>
        <View style={[s.line, big && s.stack]}>
          {name ? <T r="strong" style={big ? null : k.fill}>{name}</T> : null}
          <T r={on ? 'strong' : 'body'} c={on ? 'accent' : 'soft'} size={16} style={big ? null : name ? s.right : k.fill}>{on ? c.now : c.was}</T>
        </View>
        {on ? <Appear rise={0}><T r="small" c="soft">{`${name ? `Was ${c.was.split(', ')[id === 'row' ? 0 : 1]}. ` : `Was ${c.was.toLowerCase()}. `}${c.why}`}</T></Appear> : null}
        {member ? <Link label={on ? `Put back ${id === 'squat' ? '12 kg' : id === 'row' ? '3 sets' : id === 'thursday' ? '35 minutes' : 'just the walk'}` : 'Use the change again'} icon={on ? 'undo-2' : 'redo-2'} testID={`mpw-put-back-${id}`} onPress={() => toggle(id)} /> : null}
      </View>
    );
  };

  return (
    <Page tabs={asking ? undefined : 'plan'} dock={asking ? <PayDock yes="Keep it like this" no="As it is" /> : undefined}>
      <Head name="Plan" onClose={asking ? () => send({ type: 'decline' }) : undefined} />
      <T r="title" header style={s.title}>Your week</T>
      {member ? <Standing style={s.gap} /> : (
        <>
          <Segments label="How to show the week" testID="mpw-week" value={asking ? 'member' : 'mine'} options={[{ value: 'mine', label: 'As it is' }, { value: 'member', label: 'With membership' }]}
            onChange={(v) => { if (v === 'member') send({ type: 'open' }); else if (asking) send({ type: 'decline' }); }} />
          <View style={s.say}>
            <T c="soft" live>{asking ? 'Four things change. Everything else stays yours either way.' : state.declined ? 'This is your plan again, just as it was.' : 'Yours, with nothing to pay.'}</T>
          </View>
        </>
      )}
      <Panel style={s.today}>
        <View style={k.between}><T r="head">Today</T><T r="small" c="soft">35 minutes</T></View>
        {LIFTS.map((lift) => lift.change ? <View key={lift.name}>{change(lift.change, lift.name)}</View> : <View key={lift.name} style={[s.line, big && s.stack]}><T r="strong" style={big ? null : k.fill}>{lift.name}</T><T r="small" c="soft" style={s.right}>{lift.sets}</T></View>)}
      </Panel>
      <View style={[s.two, big && k.column]}>
        <View style={[s.day, big && s.whole, { backgroundColor: changed('thursday') ? look.wash : look.quiet, borderRadius: look.corner.panel }]}><T r="head">Thursday</T><T r="strong" size={16}>Lower body</T>{change('thursday')}</View>
        <View style={[s.day, big && s.whole, { backgroundColor: changed('small') ? look.wash : look.quiet, borderRadius: look.corner.panel }]}><T r="head">Saturday</T><T r="strong" size={16}>Easy day</T>{change('small')}</View>
      </View>
      {asking ? <View style={s.more}><T c="soft">{`Members also have Coach whenever they ask, and can play a filmed set beside the movement. If you stop before ${shortDate(FIRST_CHARGE)}, the week goes back to how it was.`}</T><Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} /></View>
        : <T c="soft" style={s.more}>{member ? 'Next week is refitted after Saturday, and you can ask Coach whenever you like.' : 'The other days are for rest.'}</T>}
    </Page>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u * 2, marginBottom: u * 4 }, gap: { marginBottom: u * 4 }, say: { marginTop: u * 3, marginBottom: u * 3 }, today: { gap: u * 3, boxShadow: LIFT },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: u * 3, flexWrap: 'wrap' }, whole: { flex: 0 }, stack: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 }, right: { textAlign: 'right' }, two: { flexDirection: 'row', gap: u * 3, marginTop: u * 3 }, day: { flex: 1, minWidth: 0, padding: u * 4, gap: u }, more: { marginTop: u * 5 },
});
