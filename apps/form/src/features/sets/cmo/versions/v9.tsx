// 9. Form folds away what you do not open. It shows the last 30 days of each part, folds the unused ones in one tap, and can
// keep doing it. Learned from phones that set aside unused apps but keep their data. A folded part comes back by being used.
import { View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, listed, NORMAL, NOTHING, offParts, part, PARTS, start, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Person, Rise, Switch, T, Tap, useLook, useOpen } from '../ui';

/** Sample days, counted back from today, on which each part was opened. Community and Body are never counted. */
const DAYS: Record<PartId, readonly number[]> = { coach: [], community: [], snacks: [24], body: [], food: [], reminders: [4, 7, 11, 14, 18, 21, 25, 28], reports: [2, 9, 16] };
const LAST: Partial<Record<PartId, string>> = { coach: 'Last opened 9 November', food: 'Last opened 14 June', snacks: 'Opened once' };
const counted = (id: PartId) => !part(id).private;
const unused = (s: ReturnType<typeof useApp>['s'], keep: readonly PartId[]) => PARTS.filter((p) => isOn(s, p.id) && counted(p.id) && DAYS[p.id].length < 2 && !keep.includes(p.id));
const useKeep = () => { const { extra, put } = useApp(), keep = (extra.keep as readonly PartId[] | undefined) ?? []; return { keep, toggle: (id: PartId) => put({ keep: keep.includes(id) ? keep.filter((v) => v !== id) : [...keep, id] }) }; };

function Today() {
  const { s, act, open, go, extra } = useApp(), { x, roomy } = useLook(), { keep } = useKeep(), pieces = todayPieces(s), idle = unused(s, keep), folded = offParts(s).filter((p) => !blocked(s, p.id) && p.id !== 'body'), list = useOpen(extra.folded === true ? 'folded' : null);
  return (
    <Page back={false} right={<Gear />} tight foot={<StartButton />}>
      <View style={x('row between gap-12')}><View style={x('fill gap-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>{roomy ? null : <Person still="hinge" high={148} label="A person hinging at the hips with a bar" />}</View>
      {s.last ? <Changed text={s.last.text} note={s.last.parts.some((id) => !isOn(s, id)) ? keptLine(s.last.parts) : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-2 pt-4')}>{pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row between gap-14 minh-54')}><View style={x('fill')}><T k="strong">{pieceWords(p.id).title}</T><T k="small" c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</View>
      {idle.length && !s.last ? <Tap testID="cmo-idle" label={`${idle.length} parts you have hardly opened. Look`} onPress={() => go('change')} style={x('row between gap-12 minh-54 bg-quiet r-18 px-16 py-10')}><T k="note" style={x('fill')}>{`${idle.length} ${idle.length === 1 ? 'part' : 'parts'} hardly opened in 30 days`}</T><Icon name="chevron-right" c="soft" /></Tap> : null}
      {folded.length ? (
        <View style={x('gap-4')}>
          <Tap testID="cmo-folded" expanded={list.open === 'folded'} label={`${folded.length} folded away`} onPress={() => list.toggle('folded')} style={x('row gap-8 minh-44 start')}><Icon name={list.open ? 'chevron-up' : 'chevron-down'} s={18} c="soft" /><T k="note" c="soft">{`${folded.length} folded away`}</T></Tap>
          {list.open ? <Rise style={x('gap-2')}>{folded.map((p) => <Tap key={p.id} testID={`cmo-unfold-${p.id}`} label={`Open ${p.name} once`} onPress={() => { act({ type: 'settle' }); go(`look:${p.id}`); }} style={x('row between gap-12 minh-52')}><View style={x('fill')}><T k="strong">{p.name}</T><T k="small" c="soft">{`Kept: ${p.kept}`}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</Rise> : null}
        </View>
      ) : null}
    </Page>
  );
}

/** Thirty days as thirty small marks. A filled one is a day the part was opened. */
function Month({ id }: { id: PartId }) {
  const { x } = useLook(), days = DAYS[id];
  return <View accessible accessibilityLabel={`Opened on ${days.length} of 30 days`} style={x('row gap-3')}>{Array.from({ length: 30 }, (_, i) => 30 - i).map((d) => <View key={d} style={x(`fill h-14 r-3 ${days.includes(d) ? 'bg-accent' : 'bg-quiet'}`)} />)}</View>;
}

function Use() {
  const { s, act, extra, put, go } = useApp(), { x } = useLook(), { keep, toggle: pin } = useKeep(), row = useOpen(), idle = unused(s, keep), auto = extra.auto === true, here = PARTS.filter((p) => isOn(s, p.id)), away = offParts(s);
  const fold = () => { const level = { ...s.level }; for (const p of idle) level[p.id] = 'off'; act({ type: 'all', level, text: `${listed(idle.map((p) => p.name))} ${are(idle.map((p) => p.id))} folded away.` }); };
  const all = (level: Levels, text: string) => act({ type: 'all', level, text });
  return (
    <Page tight foot={idle.length ? <Btn label={idle.length === 1 ? `Fold away ${idle[0].name}` : `Fold away these ${idle.length}`} testID="cmo-fold" onPress={fold} /> : undefined}>
      <View style={x('row base gap-10')}><T k="big" live>{String(idle.length)}</T><View style={x('fill')}><T k="strong">{idle.length ? 'hardly opened in the last 30 days' : 'parts left unopened'}</T><T k="small" c="soft">Counted on this phone, for you only</T></View></View>
      {s.last ? <Changed text={s.last.text} note={s.last.parts.some((id) => !isOn(s, id)) ? keptLine(s.last.parts) : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      {[...here].sort((a, b) => Number(idle.includes(b)) - Number(idle.includes(a)) || DAYS[a.id].length - DAYS[b.id].length).map((p, i) => (
        <View key={p.id} style={x('gap-6 py-4')}>{i && i === idle.length ? <T k="note" c="soft" style={x('pt-10 pb-4')}>In use</T> : null}
          <Tap expanded={row.open === p.id} testID={`cmo-row-${p.id}`} label={`${p.name}. ${counted(p.id) ? `Opened on ${DAYS[p.id].length} of 30 days` : 'Not counted'}`} onPress={() => row.toggle(p.id)} style={x('gap-6 minh-44')}>
            <View style={x('row between gap-12')}><T k="strong">{p.name}</T><T k="small" c="soft">{!counted(p.id) ? 'Not counted' : keep.includes(p.id) ? 'Always stays' : LAST[p.id] ?? `${DAYS[p.id].length} days`}</T></View>
            {counted(p.id) ? <Month id={p.id} /> : null}
          </Tap>
          {row.open === p.id ? <Rise style={x('row wrap gap-10 pt-4')}><Btn kind="line" label="Fold it away" testID={`cmo-off-${p.id}`} onPress={() => act({ type: 'set', part: p.id, level: 'off', text: `${p.name} ${are([p.id])} folded away.` })} />{counted(p.id) ? <Btn kind="line" label={keep.includes(p.id) ? 'Let it fold' : 'Always keep it'} testID={`cmo-pin-${p.id}`} onPress={() => pin(p.id)} /> : null}</Rise> : null}
        </View>
      ))}
      <View style={x('row between gap-12 minh-58')}><View style={x('fill')}><T k="strong">Keep doing this</T><T k="small" c="soft">{auto ? 'On. Form looks again on 28 January, and Today says what it folded.' : 'Fold a part after 30 days unopened. Today says so, with Undo.'}</T></View><Switch label="Fold unused parts by itself" testID="cmo-auto" on={auto} onChange={(on) => put({ auto: on })} /></View>
      {away.length ? <View style={x('gap-2')}><T k="note" c="soft">Folded away</T>{away.map((p) => <Tap key={p.id} testID={`cmo-away-${p.id}`} label={`Look at ${p.name}`} onPress={() => { act({ type: 'settle' }); go(`look:${p.id}`); }} style={x('row between gap-12 minh-52')}><View style={x('fill')}><T k="strong">{p.name}</T><T k="small" c="soft">{p.id === 'community' && blocked(s, p.id) ? 'By invitation' : p.private ? p.does : `${LAST[p.id] ?? 'Not opened yet'} · ${p.kept}`}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</View> : null}
      <View style={x('row wrap gap-20')}><Btn kind="word" label="Fold everything" testID="cmo-nothing" onPress={() => all(NOTHING, 'Everything is folded away.')} /><Btn kind="word" label="Unfold everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'All unfolded, except Community. It needs an invitation.' : 'All unfolded.')} /><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} /></View>
    </Page>
  );
}

/** A folded part can be opened without unfolding it. Opening it twice in a month brings it back; one tap does too. */
function Peek({ id }: { id: PartId }) {
  const { s, act, open } = useApp(), { x } = useLook(), p = part(id), on = isOn(s, id), back = () => act({ type: 'set', part: id, level: 'on', text: `${p.name} ${are([id])} back.` });
  return (
    <Page title={p.name} foot={on || blocked(s, id) ? undefined : <Btn label="Unfold it" testID="cmo-back-on" onPress={back} />}>
      <About id={id} />
      {s.last?.parts.includes(id) ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      {blocked(s, id) ? <Invite onJoined={back} /> : on ? <><Needs id={id} /><Btn kind="quiet" style={x('start')} label={`Open ${p.name}`} onPress={() => open(id)} /></> : <><Btn kind="line" style={x('start')} label="Open it just this once" testID="cmo-once" onPress={() => open(id)} /><T k="small" c="soft">{counted(id) ? 'If you open it on two days in a month, Form asks whether to unfold it.' : 'Form does not count this part and never suggests it.'}</T></>}
    </Page>
  );
}
const looks = Object.fromEntries(PARTS.map((p) => [`look:${p.id}`, () => <Peek id={p.id} />]));
const busy: Levels = { ...NORMAL, reminders: 'on' };
export const v9: Version = {
  n: 9, title: '9. Clinical: unused parts fold away', skin: 'clinical', Today, screens: { change: Use, ...looks },
  setting: { title: 'What you use', line: 'The last 30 days, part by part' },
  WayOut: ({ id }) => <OwnPage id={id} off="Fold it away" on="Unfold it" offText={`${part(id).name} ${are([id])} folded away.`} />,
  states: {
    start: () => ({ s: start(busy) }),
    change: () => ({ s: start(busy), screen: 'change' }),
    folded: () => ({ s: start({ ...NOTHING, reminders: 'on', reports: 'on' }), extra: { folded: true } }),
    off: () => ({ s: start(NOTHING) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start({ ...NOTHING, body: 'on' }, { camera: 'no' }), screen: 'look:body' }),
    later: () => ({ s: start(NOTHING), screen: 'look:food' }),
  },
};
