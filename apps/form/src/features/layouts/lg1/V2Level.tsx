// 2. Level. The colour is a level that reports an amount: it climbs one step for every rep you tap, and falls while you rest.
// The number stands still and the level passes behind it. Added idea: tap anywhere above the controls to count reps.
import { ScrollView } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { MOVES, SESSION, clock, minutes, moveAt, platesText, setAt, thousands, volume } from './model';
import { MoveLines, RestStep, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { layers, level } from './tokens';
import { B, Daylight, Enter, Main, Person, Press, Round, Stepper, T, WORD, Wash, boxStyle, toneOf, useGlide, type Session } from './ui';

export function Level({ x }: { x: Session }) {
  return x.s.phase === 'today' || x.s.phase === 'done' ? <Layers x={x} /> : <Going x={x} />;
}

function Going({ x }: { x: Session }) {
  const { s, h, w, short, big } = x, c = level[x.daylight ? 'pale' : 'steel'][s.phase], tone = toneOf(x), m = moveAt(s), set = setAt(s);
  const dock = big ? 356 : short ? 202 : 226, head = x.top + (short ? 62 : 84), span = h - dock - head;
  const share = s.phase === 'work' ? Math.min(1, s.count / m.reps) : s.phase === 'rest' ? Math.ceil(x.left) / s.restFor : 0, glide = useGlide(dock + span * share, x.calm, s.phase === 'rest' ? 900 : 380);
  const fillStyle = useAnimatedStyle(() => ({ height: glide.value }));
  const inside = { ...tone, panel: c.panel }, over = { ...tone, panel: x.daylight ? tone.panel : '#E1EBF1' };
  const text = s.phase === 'ready' ? String(s.weight) : s.phase === 'work' ? String(s.count) : timer(x), px = Math.round(w * (s.phase === 'work' ? 0.6 : s.phase === 'rest' ? 0.345 : 0.3)), low = dock + Math.max(0, (span - px) / 2);
  const marks: (readonly [string, number])[] = s.phase === 'work' ? Array.from({ length: m.reps }, (_, i) => [String(i + 1), (i + 1) / m.reps] as const) : [30, 60, 90, 120, 150].filter((n) => !big && n < s.restFor - 8).map((n) => [clock(n), n / s.restFor] as const);
  const last = s.logged[s.logged.length - 1], pill = boxStyle({ min: 48, r: 24, px: 17, bg: c.panel, jc: 'center' });
  return (
    <Wash to={c.air} calm={x.calm} style={full}>
      <Reanimated.View style={[bottom, fillStyle]}><Wash to={c.fill} calm={x.calm} style={full} /></Reanimated.View>
      {s.phase === 'ready' ? (big ? null : <Person x={x} tone={{ ...tone, mat: c.fill }} top={head - 6} bottom={dock + (short ? 104 : 158)} left={24} right={24} style={boxStyle({ at: { l: 0, r: 0, t: 0, b: 0 } })} />) : (
        <B at={{ l: 0, r: 0, b: 0 }} h={h} touch="none">
          <B at={{ l: 22, b: low }}><T s={px} f="num" c={tone.mark} line={0.95} label={s.phase === 'rest' ? spokenClock(x.left) : `${s.count} of ${m.reps} reps`} id="number">{text}</T></B>
          {marks.map(([word, at]) => <B key={word} at={{ r: 20, b: dock + span * at - 12 }} row ai="center" g={8}><T s={16} f="strong" c={tone.ink}>{word}</T><B w={22} h={3} r={2} bg={tone.ink} /></B>)}
        </B>
      )}
      {s.phase === 'work' ? <Press onPress={() => x.act({ type: 'count', by: 1 })} id="tap" label={`Count a rep. ${s.count} of ${m.reps}`} style={boxStyle({ at: { l: 0, r: 0, t: head, b: dock } })}>{null}</Press> : null}
      <B at={{ t: x.top, l: 22, r: 22 }} touch="box-none">
        <B row ai="flex-start" g={8} touch="box-none">
          <B f={1}><T s={22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={17} c={tone.soft}>{`${m.name}, set ${set.n} of ${set.of}`}</T></B>
          <Daylight x={x} tone={over} /><Round icon="flag" label="Finish now" onPress={() => x.act({ type: 'finish' })} tone={over} id="finish" />
        </B>
      </B>
      {s.phase === 'ready' ? <B at={{ l: 22, r: 22, b: dock + (short ? 8 : 16) }} touch="none"><Enter calm={x.calm} from={-10}><T s={short ? 72 : 112} f="num" c={tone.mark} line={0.98} id="number">{text}</T><T s={18} f="strong" c={tone.soft}>{`lb: ${platesText(s.weight)} each side`}</T></Enter></B> : null}
      <B at={{ b: x.foot, l: 22, r: 22 }} g={10}>
        <B min={48} jc="center">
          {s.phase === 'work' ? (
            <B row ai="center" jc="space-between" g={8}><T s={18} f="strong" c={tone.ink}>{s.count ? m.cue : 'Tap above for each rep'}</T>{s.count ? <Press onPress={() => x.act({ type: 'count', by: -1 })} id="uncount" label="Take one rep off" style={pill}><T s={17} f="strong" c={tone.ink}>−1</T></Press> : null}</B>
          ) : s.phase === 'rest' ? (
            <B row wrap jc="space-between" ai="center" g={8}><RestStep x={x} tone={inside} /><Press onPress={() => x.act({ type: 'undo' })} id="undo" label={`Undo. ${s.undo ?? ''}`} style={pill}><T s={17} f="strong" c={tone.ink}>{`Undo ${last?.reps ?? ''} × ${last?.weight ?? ''}`}</T></Press></B>
          ) : <T s={18} f="strong" c={tone.ink}>{`${m.setup}. ${m.cue}`}</T>}
        </B>
        <B row={!big} g={10}><Stepper x={x} field="reps" tone={inside} s={30} grow={!big} /><Stepper x={x} field="weight" tone={inside} s={30} grow={!big} /></B>
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </Wash>
  );
}

/** Before and after, the level is made of the three movements, each as thick as its share of the work. */
function Layers({ x }: { x: Session }) {
  const { s, h, short, big } = x, skin = x.daylight ? 'pale' : 'steel', c = level[skin][s.phase], tone = toneOf(x), done = s.phase === 'done', shades = layers[skin], room = Math.round(h * (short ? 0.52 : 0.54));
  const amounts = MOVES.map((m, i) => (done ? volume(s.logged.filter((l) => l.move === i)) : m.sets * (m.reps * 4 + m.rest + 20))), sum = amounts.reduce((a, b) => a + b, 0) || 1;
  // At a large text size the layers would hide each other's words, so the movements become one list that scrolls.
  if (big) return (
    <Wash to={c.air} calm={x.calm} style={full}>
      <B f={1} pt={x.top} px={22}>
        <B row ai="flex-start" g={8}><B f={1}><T s={22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={17} c={tone.soft}>{SESSION.name}</T></B><Daylight x={x} tone={tone} /></B>
        <ScrollView style={full} contentContainerStyle={boxStyle({ g: 14, pb: 14 })} showsVerticalScrollIndicator={false}>
          <B><T s={100} f="num" c={tone.mark} line={0.98} id="number">{done ? thousands(volume(s.logged)) : String(minutes(s))}</T><T s={20} f="strong" c={tone.soft}>{done ? `lb lifted. ${against(s)}.` : 'minutes'}</T></B>
          <MoveLines s={s} tone={tone} />
        </ScrollView>
      </B>
      <B px={22} pt={16} pb={x.foot} g={8} rt={30} bg={shades[2]}>{done ? <Undo x={x} tone={{ ...tone, soft: tone.ink, panel: level[skin].work.panel }} /> : null}<Main label={nextLabel(s)} onPress={goOn(x)} /></B>
    </Wash>
  );
  return (
    <Wash to={c.air} calm={x.calm} style={full}>
      <B f={1} pt={x.top} px={22}>
        <B row ai="flex-start" g={8}><B f={1}><T s={22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={17} c={tone.soft}>{done ? against(s) : SESSION.name}</T></B><Daylight x={x} tone={tone} /></B>
        <B f={1} jc="center"><T s={done ? (short ? 88 : 112) : short ? 120 : 176} f="num" c={tone.mark} line={0.95} id="number">{done ? thousands(volume(s.logged)) : String(minutes(s))}</T><T s={20} f="strong" c={tone.soft}>{done ? 'lb lifted' : 'minutes'}</T></B>
      </B>
      <B h={room}>
        {MOVES.map((m, i) => (
          <Enter key={m.id} calm={x.calm} from={50} wait={(2 - i) * 70} style={[{ flexGrow: amounts[i] / sum, flexBasis: i === 2 ? (done ? 170 : 116) : 30 }, boxStyle({ min: 56, mt: i ? -30 : 0, px: 22, pt: 15, pb: 30, r: 30, bg: shades[i] })]}>
            <B row wrap jc="space-between" g={6}><T s={19} f="strong" c={tone.ink}>{m.name}</T><T s={19} c={tone.ink}>{done ? `${thousands(amounts[i])} lb` : `${m.sets} × ${m.reps} at ${s.weights[i]}`}</T></B>
          </Enter>
        ))}
        <B at={{ l: 0, r: 0, b: 0 }} h={30} bg={shades[2]} touch="none" />
        <B at={{ l: 22, r: 22, b: x.foot }} g={8}>{done ? <Undo x={x} tone={{ ...tone, soft: tone.ink, panel: level[skin].work.panel }} /> : null}<Main label={nextLabel(s)} onPress={goOn(x)} /></B>
      </B>
    </Wash>
  );
}
const full = { flex: 1 } as const, bottom = { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' } as const;
