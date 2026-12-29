// 4. Say it in your own words. One sentence about how you use Form heads Today; changing the sentence changes the app.
// Form shows which words it used and what each one does before anything happens. Learned from calendars that read a typed line.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, effects, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, hear, isOn, listed, NORMAL, NOTHING, onParts, part, PARTS, start, type Heard, type Level, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Field, Icon, Pill, Rise, T, Tap, useLook } from '../ui';

const EXAMPLES = ['I lift twice a week and talk to nobody. Only the workout.', 'I want to write down what I eat', 'I forget which days I lift', 'Everything, please'];
const useWords = () => { const { extra } = useApp(); return typeof extra.words === 'string' ? extra.words : ''; };

function Today() {
  const { s, act, open, go } = useApp(), { x } = useLook(), words = useWords(), pieces = todayPieces(s), others = onParts(s).filter((p) => !pieces.includes(p));
  return (
    <Page back={false} right={<Gear />} foot={<StartButton />}>
      <Tap testID="cmo-words" label={words ? `How I use Form: ${words}. Change it` : 'Tell Form how you use it'} onPress={() => { act({ type: 'settle' }); go('change'); }} style={x('gap-8 pt-4 minh-44')}>
        <T k="small" c="soft">How I use Form</T>
        <T k="title">{words ? `“${words}”` : 'Say it in a sentence, and Form will fit itself to it.'}</T>
        <View style={x('row gap-6 minh-32')}><Icon name="pencil" s={18} c="accent" /><T k="note" c="accent">{words ? 'Change the sentence' : 'Write a sentence'}</T></View>
      </Tap>
      {s.last ? <Changed text={s.last.text} note={s.last.parts.some((id) => !isOn(s, id)) ? 'Everything saved is kept.' : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-2 pt-8')}><T k="small" c="soft">{DAY}</T><T k="head" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>
      {pieces.length ? <View style={x('gap-8')}><T c="soft">You can also</T><View style={x('row wrap gap-8')}>{pieces.map((p) => <Pill key={p.id} role="button" testID={`cmo-piece-${p.id}`} label={p.id === 'snacks' ? 'use a spare minute' : p.id === 'food' ? 'write a food note' : p.id === 'body' ? 'work on your shoulder blades' : `see ${pieceWords(p.id).line.split(',')[0]}, your next day`} onPress={() => open(p.id)} />)}</View></View> : null}
      {others.length ? <T k="small" c="soft">{`Also in Form: ${listed(others.map((p) => (p.place === 'tab' ? `${p.name} in the tabs` : p.place === 'history' ? 'your week in History' : 'a notice on lifting days')))}.`}</T> : null}
    </Page>
  );
}

function Sentence() {
  const { s, act, go, put, extra } = useApp(), { x } = useLook(), saved = useWords(), [text, setText] = useState(typeof extra.draft === 'string' ? extra.draft : saved), [heard, setHeard] = useState<readonly Heard[] | null>(typeof extra.draft === 'string' ? hear(extra.draft) : null), [looking, setLooking] = useState<PartId | null>(null);
  const listen = (words: string) => { setText(words); setHeard(/\beverything\b/i.test(words) && !/\b(no|not|off|away)\b/i.test(words) ? PARTS.map((p) => ({ part: p.id, level: 'on' as const, because: 'everything' })) : hear(words)); setLooking(null); };
  const flip = (id: PartId) => setHeard((now) => now && now.map((h) => (h.part === id ? { ...h, level: h.level === 'off' ? 'on' : 'off' } : h)));
  const add = (id: PartId, level: Level) => setHeard((now) => [...(now ?? []).filter((h) => h.part !== id), { part: id, level, because: 'your choice' }]);
  const change = (heard ?? []).filter((h) => (isOn(s, h.part) ? 'on' : 'off') !== h.level), same = (heard ?? []).filter((h) => !change.includes(h)), off = change.filter((h) => h.level === 'off').map((h) => h.part), on = change.filter((h) => h.level === 'on').map((h) => h.part), shut = on.filter((id) => blocked(s, id));
  const make = () => {
    const level = { ...s.level }; for (const h of change) level[h.part] = h.level;
    const stay = on.filter((id) => !shut.includes(id)); put({ words: text.trim(), draft: undefined });
    act({ type: 'all', level, text: [off.length ? `${listed(off.map((id) => part(id).name))} ${are(off)} off.` : '', stay.length ? `${listed(stay.map((id) => part(id).name))} ${are(stay)} on.` : ''].filter(Boolean).join(' ') }); go('today');
  };
  return (
    <Page title="How do you use Form?" tight foot={heard && change.length ? <Btn label="Make it so" testID="cmo-make" onPress={make} /> : undefined}>
      <Field tall label="A sentence about how you use Form" placeholder="I lift twice a week and…" value={text} onChange={(v) => { setText(v); setHeard(null); }} onSend={() => listen(text)} sendLabel="Read my sentence" testID="cmo-sentence" />
      {heard === null ? <View style={x('gap-8')}><T k="small" c="soft">Or start from one of these</T>{EXAMPLES.map((e) => <Pill key={e} role="button" label={e} onPress={() => listen(e)} />)}</View> : null}
      {heard && !heard.length ? <Rise style={x('gap-10')} testID="cmo-unheard"><T k="strong">No part of Form matches those words.</T><T>Tap one if you meant it.</T><View style={x('row wrap gap-8')}>{PARTS.map((p) => <Pill key={p.id} role="button" label={p.name} onPress={() => add(p.id, isOn(s, p.id) ? 'off' : 'on')} />)}</View></Rise> : null}
      {heard && heard.length ? (
        <Rise style={x('gap-6')} testID="cmo-heard">
          <T k="note" c="soft">{change.length ? 'What this changes' : 'Form already fits this. Nothing changes.'}</T>
          {change.map((h) => { const p = part(h.part), stay = h.level === 'on'; return (
            <View key={h.part}><View style={x('row between gap-12 minh-58')}>
              <Tap expanded={looking === h.part} label={`${stay ? 'Bring in' : 'Take away'} ${p.inline}. What is it?`} onPress={() => setLooking(looking === h.part ? null : h.part)} style={x('fill minh-44 mid')}><T k="strong">{`${stay ? 'Bring in' : 'Take away'} ${p.inline}`}</T><T k="small" c="soft">{h.because === 'only' ? 'because you said “only”' : h.because === 'your choice' ? 'because you chose it' : `because you said “${h.because}”`}</T></Tap>
              <Btn kind="quiet" label={stay ? 'Leave it off' : 'Keep it'} testID={`cmo-flip-${h.part}`} onPress={() => flip(h.part)} />
            </View>{looking === h.part ? <Rise style={x('bg-quiet r-20 p-16')}><About id={h.part} small /></Rise> : null}</View>
          ); })}
          {same.length && !change.length ? <T k="small" c="soft">{`Stays as it is: ${listed(same.map((h) => part(h.part).name))}.`}</T> : null}
          {change.length ? <T k="small" c="soft">{[off.length ? `${effects(off, true)} ${keptLine(off)}` : '', on.length ? effects(on, false) : ''].filter(Boolean).join(' ')}</T> : null}
          {shut.length ? <Invite /> : null}
          {on.includes('reminders') ? <Needs id="reminders" /> : null}
        </Rise>
      ) : null}
      {heard === null ? <View style={x('row wrap gap-20 pt-4')}><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => { put({ words: '' }); act({ type: 'all', level: NORMAL, text: 'Form is as it came.' }); go('today'); }} /><Btn kind="word" label="What is saved" onPress={() => go('saved')} /></View> : null}
      <T k="small" c="soft">Your sentence is read on this phone and goes nowhere else.</T>
    </Page>
  );
}

const mine = 'I lift twice a week and talk to nobody. Only the workout.', asked = { notices: 'unasked' } as const;
export const v4: Version = {
  n: 4, title: '4. Standard: say it in a sentence', skin: 'standard', Today, screens: { change: Sentence },
  setting: { title: 'How you use Form', line: 'One sentence that decides what is here' },
  WayOut: ({ id }) => <OwnPage id={id} off={`I don’t use ${part(id).name}`} on="I use this again" />,
  states: {
    start: () => ({ s: start(NORMAL, asked) }),
    change: () => ({ s: start(NORMAL, asked), screen: 'change', extra: { draft: mine } }),
    off: () => ({ s: start(NOTHING, asked), extra: { words: mine } }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }), extra: { words: 'Everything, please' } }),
    no: () => ({ s: start(NOTHING, { notices: 'no' }), screen: 'change', extra: { words: mine, draft: 'I forget to lift. Remind me' } }),
    unclear: () => ({ s: start(NORMAL, asked), screen: 'change', extra: { draft: 'Make it nicer' } }),
    later: () => ({ s: start(NOTHING, asked), screen: 'change', extra: { words: mine, draft: 'I want to write down what I eat' } }),
  },
};
