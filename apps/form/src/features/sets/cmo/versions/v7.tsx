// 7. Just me, until a date. You do not decide about parts at all: you rest some of them for a while, and nothing comes
// back by itself. Learned from holding the post while you are away. New: choosing what comes back, one by one, on the day.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, listed, many, NORMAL, NOTHING, onParts, part, PARTS, start, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Person, Pill, Rise, Switch, T, Tap, useLook, useOpen } from '../ui';

const DATES = [{ id: 'week', label: 'A week', until: '5 January' }, { id: 'month', label: 'A month', until: '29 January' }, { id: 'march', label: 'Until March', until: '1 March' }, { id: 'open', label: 'Until I say', until: '' }] as const;
const KINDS = [{ id: 'people', label: 'People and messages', line: 'Community and Coach rest.' }, { id: 'all', label: 'All but the workout', line: 'Every part rests.' }, { id: 'notices', label: 'Only the notices', line: 'Everything stays where it is, and nothing is sent.' }] as const;
type Kind = (typeof KINDS)[number]['id'];
type Rest = { until: string; kind: Kind; parts: readonly PartId[] };
const rests = (level: Levels, kind: Kind): readonly PartId[] => PARTS.filter((p) => level[p.id] !== 'off' && (kind === 'people' ? p.id === 'community' || p.id === 'coach' : true)).map((p) => p.id);
const useRest = () => { const { extra } = useApp(); return (extra.rest ?? null) as Rest | null; };

function Today() {
  const { s, act, open, go, put, size } = useApp(), { x, roomy } = useLook(), rest = useRest(), pieces = todayPieces(s), just = s.last;
  return (
    <Page back={false} foot={<StartButton />}>
      <View style={x('row between minh-44')}>
        <Tap testID="cmo-justme" label={rest ? `Just me${rest.until ? ` until ${rest.until}` : ''}. Change` : 'Rest some parts for a while'} onPress={() => { act({ type: 'settle' }); go(rest ? 'back' : 'change'); }} style={x('row gap-8 minh-44 shrink')}><Icon name={rest ? 'user-round' : 'users-round'} c="accent" /><T k="note" c="accent">{rest ? `Just me${rest.until ? ` until ${rest.until}` : ''}` : 'Just me for a while'}</T></Tap>
        <Gear />
      </View>
      <View style={x('gap-6')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>
      {just ? <Changed text={just.text} note={rest ? 'Nobody is told. Everything saved is kept.' : undefined} onUndo={() => { act({ type: 'undo' }); put({ rest: null }); }} /> : null}
      {pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row between gap-12 minh-56')}><View style={x('fill gap-2')}><T k="head">{pieceWords(p.id).title}</T><T c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}
      {!pieces.length && !roomy && size.height > 740 ? <View style={x('center pt-8')}><Person still="squat" high={250} label="A person at the bottom of a back squat" /></View> : null}
    </Page>
  );
}

function Plan() {
  const { s, act, go, put } = useApp(), { x } = useLook(), [date, setDate] = useState<(typeof DATES)[number]['id']>('march'), [kind, setKind] = useState<Kind>('people');
  const when = DATES.find((d) => d.id === date)!, what = KINDS.find((k) => k.id === kind)!, parts = rests(s.level, kind), names = listed(parts.map((id) => part(id).name));
  const begin = () => {
    const level = { ...s.level }; for (const id of parts) level[id] = kind === 'notices' ? 'quiet' : 'off';
    act({ type: 'all', level, text: kind === 'notices' ? 'All notices rest.' : `${names} ${many(parts) ? 'rest' : 'rests'}.` }); put({ rest: { until: when.until, kind, parts } }); go('today');
  };
  return (
    <Page foot={<Btn label={when.until ? `Rest them until ${when.until}` : 'Rest them until I say'} disabled={!parts.length} testID="cmo-rest" onPress={begin} />}>
      <View style={x('gap-14')}><View><T k="head">{when.until ? 'Just me until' : 'Just me'}</T><T k="big" header live>{when.until || 'for now'}</T></View>
        <View style={x('row wrap gap-8')} accessibilityRole="radiogroup">{DATES.map((d) => <Pill key={d.id} label={d.label} on={d.id === date} testID={`cmo-date-${d.id}`} onPress={() => setDate(d.id)} />)}</View></View>
      <View style={x('gap-4')} accessibilityRole="radiogroup" accessibilityLabel="What rests"><T k="note" c="soft">What rests</T>
        {KINDS.map((k) => <Tap key={k.id} role="radio" on={k.id === kind} testID={`cmo-kind-${k.id}`} label={`${k.label}. ${k.line}`} onPress={() => setKind(k.id)} style={x(`row between gap-12 minh-64 r-20 px-16 ml--16 mr--16 ${k.id === kind ? 'bg-quiet' : ''}`)}><View style={x('fill py-10')}><T k="strong">{k.label}</T><T k="small" c="soft">{k.line}</T></View>{k.id === kind ? <Icon name="check" c="accent" /> : null}</Tap>)}</View>
      <T>{parts.length ? `${kind === 'notices' ? 'Form sends you nothing' : `${names} ${many(parts) ? 'leave' : 'leaves'} your screen and ${many(parts) ? 'send' : 'sends'} nothing`}${when.until ? ` until ${when.until}. That day Form asks what you want back` : ' until you say so'}.` : `${what.label} is already resting.`}</T>
      {parts.includes('community') ? <T c="soft">Your place in the group is kept. The group sees no sign that you are away.</T> : null}
      <Btn kind="word" label="Choose part by part instead" testID="cmo-parts" onPress={() => go('parts')} />
    </Page>
  );
}

/** The day the rest ends, or any day before it. Everything starts as "not yet". */
function Return() {
  const { s, act, go, put, extra } = useApp(), { x } = useLook(), rest = useRest(), due = extra.due === true, [want, setWant] = useState<readonly PartId[]>([]);
  if (!rest) return <Page title="Nothing is resting."><Btn kind="quiet" style={x('start')} label="Rest some parts" onPress={() => go('change')} /></Page>;
  const bring = () => { const level = { ...s.level }; for (const id of want) level[id] = 'on'; act({ type: 'all', level, text: `${listed(want.map((id) => part(id).name))} ${are(want)} back.` }); const left = rest.parts.filter((id) => !want.includes(id)); put({ rest: null, due: false, left }); go('today'); };
  return (
    <Page title={due ? `It is ${rest.until}. What would you like back?` : 'What would you like back?'} line={due ? undefined : `Resting${rest.until ? ` until ${rest.until}` : ''}. You can end it now, or part of it.`}
      foot={<><Btn label={want.length ? `Bring back ${want.length === 1 ? part(want[0]).name : `these ${want.length}`}` : 'Choose above, or stay'} disabled={!want.length} testID="cmo-bring" onPress={bring} /><Btn kind="word" style={x('middle')} label={due ? 'Stay just me, another month' : 'Leave everything resting'} testID="cmo-stay" onPress={() => { put({ rest: due ? { ...rest, until: '1 April' } : rest, due: false }); go('today'); }} /></>}>
      {rest.parts.map((id) => (
        <View key={id} style={x('gap-6')}>
          <View style={x('row between gap-12 minh-56')}><View style={x('fill gap-2')}><T k="head">{part(id).name}</T><T k="small" c="soft">{`Kept: ${part(id).kept.replace(/^Your/, 'your')}`}</T></View><Switch label={`Bring back ${part(id).name}`} testID={`cmo-want-${id}`} on={want.includes(id)} onChange={(on) => setWant(on ? [...want, id] : want.filter((v) => v !== id))} /></View>
        </View>
      ))}
      <T c="soft">Anything you leave stays off, with everything kept. You will not be asked about it again.</T>
    </Page>
  );
}

function Parts() {
  const { s, act } = useApp(), { x } = useLook(), { open, toggle } = useOpen(), all = (level: Levels, text: string) => act({ type: 'all', level, text });
  return (
    <Page title="Part by part" line="For good, or until you change your mind.">
      {s.last && s.last.parts.length > 1 ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-4')}>{PARTS.map((p) => (
        <View key={p.id} style={x('gap-8')}>
          <View style={x('row between gap-12 minh-56')}>
            <Tap expanded={open === p.id} testID={`cmo-row-${p.id}`} label={`${p.name}. What it does`} onPress={() => toggle(p.id)} style={x('fill minh-44 mid')}><T k="head">{p.name}</T></Tap>
            {blocked(s, p.id) ? <Btn kind="word" label="By invitation" onPress={() => toggle(p.id)} /> : <Switch label={p.name} testID={`cmo-switch-${p.id}`} on={isOn(s, p.id)} onChange={(on) => act({ type: 'set', part: p.id, level: on ? 'on' : 'off' })} />}
          </View>
          {open === p.id ? <Rise style={x('gap-14 pb-10')}><About id={p.id} small />{blocked(s, p.id) ? <Invite onJoined={() => act({ type: 'set', part: p.id, level: 'on' })} /> : null}</Rise> : null}
          {s.last?.parts.length === 1 && s.last.parts[0] === p.id ? <Changed text={s.last.text} note={isOn(s, p.id) ? undefined : keptLine([p.id])} onUndo={() => act({ type: 'undo' })} /> : null}
          {p.id === 'reminders' && isOn(s, p.id) ? <Needs id="reminders" /> : null}
        </View>
      ))}</View>
      <View style={x('gap-2')}><Btn kind="word" label="Only the workout" testID="cmo-nothing" onPress={() => all(NOTHING, 'Only the workout is left.')} /><Btn kind="word" label="Everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything is on, except Community. It needs an invitation.' : 'Everything is on.')} /><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} /></View>
    </Page>
  );
}

function WayOut({ id }: { id: PartId }) {
  const { act, put, s, go } = useApp(), { x } = useLook(), p = part(id);
  return <OwnPage id={id} off={`Do without ${p.name}`} on="Bring it back"><Btn kind="line" style={x('start')} label="Rest it until 1 March" testID="cmo-rest-one" onPress={() => { act({ type: 'all', level: { ...s.level, [id]: 'off' }, text: `${p.name} ${many([id]) ? 'rest' : 'rests'}.` }); put({ rest: { until: '1 March', kind: 'people', parts: [id] } }); go('today'); }} /></OwnPage>;
}
const joined: Levels = { ...NORMAL, community: 'on' }, march: Rest = { until: '1 March', kind: 'people', parts: ['coach', 'community'] };
export const v7: Version = {
  n: 7, title: '7. Refined: just me, until a date', skin: 'refined', Today, screens: { change: Plan, back: Return, parts: Parts },
  setting: { title: 'Just me, for a while', line: 'Rest parts until a date' }, WayOut,
  states: {
    start: () => ({ s: start(joined, { invite: 'yes' }) }),
    change: () => ({ s: start(joined, { invite: 'yes' }), screen: 'change' }),
    resting: () => ({ s: start({ ...joined, coach: 'off', community: 'off' }, { invite: 'yes' }), extra: { rest: march } }),
    return: () => ({ s: start({ ...joined, coach: 'off', community: 'off' }, { invite: 'yes' }), screen: 'back', extra: { rest: march, due: true } }),
    off: () => ({ s: start(NOTHING, { invite: 'yes' }), extra: { rest: { until: '1 March', kind: 'all', parts: onParts(start(joined)).map((p) => p.id) } } }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { invite: 'yes', notices: 'no' }), screen: 'parts' }),
    later: () => ({ s: start(NOTHING, { invite: 'yes' }), screen: 'parts' }),
  },
};
