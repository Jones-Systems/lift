// 10. What you did by hand. Form asks nothing before or during a workout. Afterwards it counts the taps the person made and
// offers to take over the biggest job, once. A no ends the offer for good; the list of who does what stays open to change.
import { useState } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, I, melt, Page, PIC, Rise, Said, T, Tap, Word } from './kit';
import { ABOUT, NOTHING_BACK, statusOf, WORKOUT, works, type Kind, repsWord } from './model';
import { CameraView, Chips, Credit, Moves, SetFoot, TapCount, TodayHead, useLead, useSet } from './parts';
import { useScreen, useX } from './store';
import { WAY } from './system';
import { MOVE } from './tokens';

/** Taps in this workout: 30 squats, 30 bench presses, 36 rows, 10 deadlifts, 12 calf raises; then numbers and notes, a look at the day, and one answer about sleep. */
const TAPS: Record<Kind, number> = { camera: 118, mic: 21, notify: 3, health: 1 };
const JOB: Record<Kind, [job: string, unit: string, form: string, offer: string]> = {
  camera: ['Counting reps', 'rep taps', 'The camera counts', 'Let the camera count'], mic: ['Numbers and notes', 'taps to type', 'You say them', 'Let me say them'],
  notify: ['Remembering the day', 'times you checked', 'Form reminds you', 'Let Form remind me'], health: ['Last night’s sleep', 'answer', 'Read from Apple Health', 'Let Form read my sleep'],
};
const BAR = 56;
const ORDER: readonly Kind[] = ['camera', 'mic', 'notify', 'health'];

export default function V10() {
  const { s, go, opening, tight, calm, w, scale } = useX(), after = ['ask', 'yes', 'no', 'settings', 'back'].includes(opening);
  const [at, setAt] = useState<'today' | 'set' | 'sum' | 'jobs'>(after ? 'sum' : opening === 'see' || opening === 'some' ? 'jobs' : 'today'), [from, setFrom] = useState<'today' | 'sum'>('today'), [kept, setKept] = useState(false), [open, setOpen] = useState<Kind | null>(opening === 'some' ? 'health' : null), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0), x = useSet(2);
  const lead = useLead();
  useScreen(`${at}-${open}-${day}-${x.phase}-${lead.open}`);
  const mine = ORDER.filter((k) => !works(s, k)), left = mine.reduce((n, k) => n + TAPS[k], 0), all = ORDER.reduce((n, k) => n + TAPS[k], 0), st = statusOf(s, 'camera'), cam = st === 'on';

  if (lead.page) return lead.page;
  if (at === 'today') return <Page id={`today-${day}`} gutter={20} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => { x.undo(); setAt('set'); }} />}>
    <T s={34} f="title" head mt={6}>{WORKOUT.name}</T><T s={16} c="soft" mb={8}>{WORKOUT.about}</T><Moves />
    {day ? <Rise><B bg="mist" r={24} p={18} mt={18} row mid g={16}><T s={52} f="number">{left}</T><View style={{ flex: 1 }}><T s={18} f="strong">taps, if it goes like Wednesday</T><T s={16} c="soft">{left < all ? `${all} when you did it all by hand.` : 'All by hand, as you like it.'}</T></View></B></Rise> : null}
    <Tap id="jobs" label="Who does what" onPress={() => { setFrom('today'); setAt('jobs'); }} row mid g={12} mt={12} py={10}><I n="eye" c="main" /><View style={{ flex: 1 }}><T s={18} f="strong">Who does what</T><T s={16} c="soft">{mine.length === 4 ? 'You do all four jobs.' : `Form does ${4 - mine.length} of four.`}</T></View><I n="chevron-right" c="soft" s={20} /></Tap>
  </Page>;

  if (at === 'set') return <Page id={`set-${x.phase}`} gutter={20} head={<Back label={WORKOUT.name} onPress={() => setAt('today')} />} foot={<SetFoot x={x} label={x.phase === 'lift' ? 'Confirm set' : 'Finish workout'} onPress={x.phase === 'lift' ? x.confirm : () => { x.finish(); setAt('sum'); }} />}><B g={tight ? 8 : 12}><T s={30} f="title" head>Back squat</T><Chips x={x} />
    {x.phase === 'lift' ? <><B h={tight ? 214 : 380} bg="mist" r={26} p={6}>{cam ? <CameraView x={x} /> : <TapCount x={x} />}</B>{cam ? <Credit /> : null}</> : <Rise id="rest"><B bg="mist" r={26} p={20} g={4}><T s={22} f="title">{`${repsWord(x.value)} logged`}</T><T s={17} c="soft">The other four movements are filled in, so you can see the end.</T><Word id="undo-set" label="Undo" onPress={x.undo} /></B></Rise>}</B></Page>;

  if (at === 'sum') { const width = w - 40, news = s.news?.kind === 'camera' ? s.news : null; return <Page id="sum" gutter={20} head={<B minH={44} style={{ justifyContent: 'center' }}><T s={17} c="soft">{`${WORKOUT.name}, saved`}</T></B>} foot={<Btn kind={cam || kept || st === 'off' ? 'main' : 'quiet'} id="done" label="Done" onPress={() => { go({ type: 'heard' }); setDay(1); setAt('today'); }} />}>
    <T s={tight ? 84 : 104} f="number" head lh={1}>{cam ? left : all}</T><T s={24} f="title">{cam ? 'taps next time' : 'taps by hand today'}</T>
    <B row g={4} h={56} mt={18} accessible accessibilityLabel={ORDER.map((k) => `${JOB[k][0]} ${TAPS[k]}`).join(', ')}>{ORDER.map((k) => { const gone = works(s, k); return <View key={k} style={[{ height: BAR }, { width: Math.max(12, (TAPS[k] / all) * (width - 40)) }, melt('background-color,opacity', MOVE.slow, calm)]}><B f={1} r={16} bg={gone ? undefined : k === 'camera' ? 'main' : 'deep'} line={gone ? 'main' : undefined} lineW={2} px={k === 'camera' ? 16 : 0} style={{ justifyContent: 'center' }}>{k === 'camera' ? <T s={17} f="strong" c={gone ? 'main' : 'onMain'} numberOfLines={1}>{gone ? (scale > 1.4 ? 'By camera' : 'The camera counts') : `${TAPS[k]} rep taps`}</T> : null}</B></View>; })}</B>
    <T s={16} c="soft" mt={8}>{`${TAPS.mic} taps for numbers and notes, ${TAPS.notify} looks at the day, 1 answer about sleep`}</T>
    <Rise id={`${st}-${kept}`}><B bg="mist" r={26} p={20} g={12} mt={22}>
      {cam ? <><T s={22} f="title">{news?.from === 'trip' ? 'The camera is on' : 'Counting is Form’s job now'}</T><T s={17}>{`From Friday, on this phone only. The picture isn’t kept.`}</T><Word id="undo-camera" label="Take it back" onPress={() => go({ type: 'use', kind: 'camera', on: false })} /></>
        : st === 'off' ? <><T s={22} f="title">Counting stays with you</T><T s={17}>{news?.from === 'trip' ? 'Nothing changed. Your taps count as they always did.' : 'Form won’t offer this again. Your taps count as they always did.'}</T><T s={16} c="soft">{WAY.camera}</T><Word id="settings" label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: 'camera' })} /></>
          : kept ? <><T s={22} f="title">Counting stays with you</T><T s={17}>Form won’t offer this again. It’s under Who does what if you want it one day.</T><Word id="undo-kept" label="Undo" onPress={() => setKept(false)} /></>
            : <><T s={22} f="title">Form could count for you</T><T s={17}>{`That is ${TAPS.camera} of your ${all} taps. ${ABOUT.camera.careful}`}</T><Btn id="offer-yes" label="Let the camera count on Friday" onPress={() => lead.ask('camera')} /><Btn kind="line" id="offer-no" label="I like counting myself" onPress={() => setKept(true)} /></>}
    </B></Rise>
    <Tap id="jobs" label="Who does what" onPress={() => { setFrom('sum'); setAt('jobs'); }} row mid g={10} mt={10}><T s={17} f="strong">Who does what</T><I n="chevron-right" c="soft" s={20} /></Tap>
  </Page>; }

  return <Page id="jobs" gutter={20} head={<Back label={from === 'sum' ? 'Your workout' : 'Today'} onPress={() => { setAt(from); go({ type: 'heard' }); }} />}>
    <T s={30} f="title" head>Who does what</T><B row g={18} mt={6} mb={14}><B row mid g={8}><B w={18} h={18} r={9} bg="deep" /><T s={16}>You</T></B><B row mid g={8}><B w={18} h={18} r={9} bg="main" /><T s={16}>Form</T></B></B>
    {ORDER.map((k) => { const v = statusOf(s, k), on = v === 'on', isOpen = open === k, news = s.news?.kind === k ? s.news : null; return <B key={k} mb={10}>
      <Tap id={`job-${k}`} label={`${JOB[k][0]}. ${on ? JOB[k][2] : 'You'}`} open={isOpen} onPress={() => { setOpen(isOpen ? null : k); if (news) go({ type: 'heard' }); }} r={24} clip bg="mist" minH={76} style={{ justifyContent: 'center' }}>
        <View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0 }, { width: `${Math.max(5, on ? 100 : (TAPS[k] / TAPS.camera) * 100)}%` }, melt('width', MOVE.slow, calm)]}><B f={1} r={24} bg={on ? 'main' : 'deep'} /></View>
        <B row mid g={12} px={16} py={10}><I n={PIC[k]} c={on ? 'onMain' : 'ink'} /><View style={{ flex: 1 }}><T s={18} f="strong" c={on ? 'onMain' : 'ink'}>{JOB[k][0]}</T><T s={16} c={on ? 'onMain' : 'ink'}>{on ? JOB[k][2] : `${TAPS[k]} ${JOB[k][1]}`}</T></View><I n={isOpen ? 'chevron-up' : 'chevron-down'} c={on ? 'onMain' : 'ink'} s={20} /></B>
      </Tap>
      {isOpen ? <Rise id={`${k}-${v}`}><B p={16} g={10}>{news ? <T s={17} f="strong" accessibilityLiveRegion="polite">{v === 'on' ? 'Form has this job now.' : news.from === 'trip' ? 'Nothing changed.' : 'This job stays with you.'}</T> : null}
        <T s={17}>{v === 'nothing' ? NOTHING_BACK : v === 'off' ? `${ABOUT[k].byHand}, as before. ${WAY[k]}` : `${ABOUT[k].does} ${ABOUT[k].careful}`}</T>
        {on ? <Btn small kind="line" id={`back-${k}`} label="I’ll do it again" onPress={() => go({ type: 'use', kind: k, on: false, say: `${JOB[k][0]}: yours again.` })} /> : v === 'off' || v === 'nothing' ? <Btn small kind="line" id={`settings-${k}`} label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: k })} /> : <Btn small id={`give-${k}`} label={JOB[k][3]} onPress={() => go({ type: 'ask', kind: k, types: ['sleep'] })} />}</B></Rise> : null}
    </B>; })}
    <Said /><T s={16} c="soft" mt={10}>Numbers are from Wednesday’s workout. They stay with you and are compared with nobody.</T>
  </Page>;
}
