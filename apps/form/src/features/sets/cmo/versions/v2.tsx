// 2. Nothing is on or off. You open a part when you want it and it goes back when you are done, unless you keep it.
// Learned from a desktop dock, where an open tool stays only if you say so. Using a part once is new: no setup, no notices.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, Gear, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, find, isOn, many, NORMAL, NOTHING, onParts, part, start, type PartId } from '../model';
import { OwnPage } from '../parts';
import { Invite, PART_BODY } from '../shared';
import { Btn, Changed, Field, Icon, Person, Rise, T, Tap, useLook } from '../ui';

const WANT: Record<PartId, string> = {
  food: 'Write down what I ate', snacks: 'Do one small thing', coach: 'Ask a question', reports: 'See how my week went',
  reminders: 'Be told on lifting days', body: 'Work on how I stand', community: 'See my group',
};
const ORDER: readonly PartId[] = ['food', 'snacks', 'coach', 'reports', 'reminders', 'body', 'community'];
const where = (id: PartId) => ({ tab: 'in the tabs', history: 'in History', unseen: 'on', today: 'on Today' })[part(id).place];
const stays = (id: PartId) => `${part(id).name} ${many([id]) ? 'stay' : 'stays'} ${where(id)}.`;

function Today() {
  const { s, act, extra, go, put, size } = useApp(), { x, roomy } = useLook(), kept = onParts(s), back = (extra.back ?? null) as PartId | null;
  return (
    <Page back={false} tight right={<Gear />} foot={
      <Tap testID="cmo-drawer" label="What else do you want to do?" onPress={() => { put({ back: null }); act({ type: 'settle' }); go('change'); }} style={x('row gap-12 minh-56 px-18 r-28 edge-deep bg-panel')}>
        <Icon name="search" c="soft" /><T c="soft">What else do you want to do?</T>
      </Tap>
    }>
      {roomy ? null : <View style={x('center')}><Person still="squat" high={size.height < 720 ? 150 : 228} label="A person at the bottom of a back squat" /></View>}
      <View style={x('gap-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>
      <StartButton />
      {back ? (
        <Rise style={x('gap-4 bg-quiet r-20 px-16 pt-14 pb-6')} testID="cmo-went-back">
          <T k="strong">{`${part(back).name} went back in the drawer.`}</T><T k="small" c="soft">What you did there is saved. It will not send you anything.</T>
          <Btn kind="word" label={back === 'reminders' ? 'Keep it on' : `Keep it ${where(back)}`} testID="cmo-keep" onPress={() => { act({ type: 'set', part: back, level: 'on', text: stays(back) }); put({ back: null }); }} />
        </Rise>
      ) : null}
      {s.last ? <Changed text={s.last.text} note={kept.length ? undefined : 'Everything saved is kept.'} onUndo={() => act({ type: 'undo' })} /> : null}
      {kept.length ? (
        <View style={x('gap-6 pt-4')}>
          <View style={x('row between')}><T k="note" c="soft">Kept here</T><Btn kind="word" label="Put all away" testID="cmo-nothing" onPress={() => { put({ back: null }); act({ type: 'all', level: NOTHING, text: 'All back in the drawer.' }); }} /></View>
          <View style={x('row wrap gap-8')}>{kept.map((p) => <Tap key={p.id} testID={`cmo-kept-${p.id}`} label={`Open ${p.name}`} onPress={() => go(`use:${p.id}`)} style={x('row gap-8 minh-46 px-16 r-23 bg-quiet')}><Icon name={p.icon} s={18} /><T k="note">{p.name}</T></Tap>)}</View>
        </View>
      ) : null}
    </Page>
  );
}

function Drawer() {
  const { s, act, go, extra } = useApp(), { x, roomy } = useLook(), [text, setText] = useState(typeof extra.typed === 'string' ? extra.typed : ''), found = find(text).map((p) => p.id), shown = ORDER.filter((id) => found.includes(id));
  return (
    <Page title="What do you want to do?" tight>
      <Field label="Type what you want to do" placeholder={roomy ? 'Type it here' : 'Type it, or choose below'} value={text} onChange={setText} testID="cmo-find" />
      {s.last ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      {shown.length ? (
        <View style={x('gap-4')}>
          {shown.map((id) => (
            <Tap key={id} testID={`cmo-use-${id}`} label={`${WANT[id]}. ${part(id).name}`} onPress={() => { act({ type: 'settle' }); go(`use:${id}`); }} style={x('row gap-16 minh-58')}>
              <Icon name={part(id).icon} c="accent" />
              <View style={x('fill')}><T k="strong">{WANT[id]}</T><T k="small" c="soft">{`${part(id).name}${isOn(s, id) ? `, kept ${where(id)}` : id === 'food' ? ', last opened in June' : id === 'community' && blocked(s, id) ? ', by invitation' : ''}`}</T></View>
              <Icon name="chevron-right" c="soft" />
            </Tap>
          ))}
        </View>
      ) : <View style={x('gap-6')} testID="cmo-none"><T>{`Nothing in Form matches “${text}”.`}</T><Btn kind="word" label="Show everything" onPress={() => setText('')} /></View>}
      <T k="small" c="soft">Opening something does not switch it on, and nothing in here sends notices.</T>
      <View style={x('row wrap gap-20')}>
        <Btn kind="word" label="Keep everything" testID="cmo-everything" onPress={() => act({ type: 'all', level: EVERYTHING, text: blocked(s, 'community') ? 'All kept, except Community. It needs an invitation.' : 'Everything is kept.' })} />
        <Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => act({ type: 'all', level: NORMAL, text: 'Form is as it came.' })} />
      </View>
    </Page>
  );
}

function Use({ id }: { id: PartId }) {
  const { s, act, go, put } = useApp(), { x } = useLook(), p = part(id), Body = PART_BODY[id], kept = isOn(s, id), shut = blocked(s, id);
  const done = () => { put({ back: kept ? null : id }); act({ type: 'settle' }); go('today'); };
  const keep = () => act(kept ? { type: 'set', part: id, level: 'off', text: `${p.name} ${many([id]) ? 'go' : 'goes'} back when you are done.` } : { type: 'set', part: id, level: 'on', text: stays(id) });
  return (
    <Page title={p.name} line={shut || id === 'reminders' ? p.does : undefined} foot={shut ? undefined : <Btn label="Done" testID="cmo-use-done" onPress={done} />}>
      {shut ? <Invite /> : <Body />}
      {s.last?.parts.includes(id) ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} />
        : shut ? null : <Btn kind="line" style={x('start')} label={kept ? 'Put it in the drawer' : id === 'reminders' ? 'Keep it on' : `Keep it ${where(id)}`} testID={kept ? 'cmo-put-away' : 'cmo-keep'} onPress={keep} />}
    </Page>
  );
}
const uses = Object.fromEntries(ORDER.map((id) => [`use:${id}`, () => <Use id={id} />]));

export const v2: Version = {
  n: 2, title: '2. Standard: open it, use it, it goes back', skin: 'standard', Today, screens: { change: Drawer, ...uses },
  setting: { title: 'The drawer', line: 'Everything else Form can do' },
  WayOut: ({ id }) => <OwnPage id={id} off="Put it in the drawer" on={id === 'reminders' ? 'Keep it on' : `Keep it ${where(id)}`} offText={`${part(id).name} ${are([id])} in the drawer.`} />,
  states: {
    start: () => ({ s: start(NORMAL, { notices: 'unasked' }) }),
    change: () => ({ s: start(NOTHING, { notices: 'unasked' }), screen: 'change' }),
    use: () => ({ s: start(NOTHING), screen: 'use:snacks' }),
    off: () => ({ s: start(NOTHING) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start(NOTHING, { camera: 'no' }), screen: 'use:body' }),
    later: () => ({ s: start(NOTHING), screen: 'change', extra: { typed: 'eat' } }),
  },
};
