// 5. On its side. Added idea: a view for across the room. The phone lies on its long side against a wall or a bench, the person
// stands at one end, and the number runs along the rest of the screen. The colour is the signal: deeper means work, and the
// screen grows light as the rest runs out. “Upright” turns it back.
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SESSION, minutes, moveAt, platesText, setAt, thousands, volume } from './model';
import { MoveLines, RestStep, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { pale, steel } from './tokens';
import { B, Daylight, Enter, Main, Num, Person, Press, Round, Soft, Stepper, T, WORD, Wash, boxStyle, mix, toneOf, type Session } from './ui';

export function OnItsSide({ x }: { x: Session }) {
  const [side, setSide] = useState(true), { s, short, big } = x, tone = toneOf(x), going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest';
  if (going) {
    const flat = x.w > x.h, turned = side && !flat && !big, w = turned ? x.h : x.w, h = turned ? x.w : x.h;
    return turned ? <B f={1} clip><B w={w} h={h} at={{ t: (x.h - h) / 2, l: (x.w - w) / 2 }} style={quarter}><Far x={x} w={w} h={h} wide onTurn={() => setSide(false)} /></B></B> : <Far x={x} w={w} h={h} wide={flat && !big} onTurn={() => setSide(true)} />;
  }
  const done = s.phase === 'done';
  return (
    <Wash to={tone.bg} calm={x.calm} style={full}>
      <B f={1} pt={x.top} pb={x.foot} px={22} g={14}>
        <B row g={8}><B f={1}><T s={22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={17} c={tone.soft}>{done ? against(s) : `${SESSION.name}, ${minutes(s)} min`}</T></B><Daylight x={x} tone={tone} /></B>
        {done ? <T s={short ? 100 : 124} f="num" c={tone.mark} tight={-0.055} id="number">{thousands(volume(s.logged))}</T> : big ? <B f={1}><T s={124} f="num" c={tone.mark} tight={-0.055} id="number">{String(minutes(s))}</T><T s={19} f="strong" c={tone.soft}>minutes</T></B> : (
          <B f={1} jc="center" ai="center">
            <Press onPress={() => setSide(!side)} id="turn" label={side ? 'On its side. Change to upright' : 'Upright. Change to on its side'} style={boxStyle({ ai: 'center', g: short ? 12 : 22 })}>
              <Phone side={side} tone={tone.ink} fill={steel.work.bg} calm={x.calm} k={short ? 0.9 : 1.35} />
              <T s={19} f="strong" c={tone.ink} center>{side ? 'Stand the phone on its side' : 'Keep the phone upright'}</T>
            </Press>
            <T s={17} c={tone.soft} center style={boxStyle({ mw: 300 })}>{side ? 'The numbers fill the long edge, so you can read them from across the room.' : 'Same numbers, held in the hand.'}</T>
            <B row g={6} mt={16} p={4} r={28} bg={tone.panel}>{([['On its side', true], ['Upright', false]] as const).map(([word, value]) => <Press key={word} onPress={() => setSide(value)} on={side === value} id={value ? 'choose-side' : 'choose-upright'} style={boxStyle({ min: 48, px: 20, r: 24, jc: 'center', bg: side === value ? tone.ink : undefined })}><T s={17} f="strong" c={side === value ? tone.bg : tone.ink}>{word}</T></Press>)}</B>
          </B>
        )}
        {done ? <ScrollView style={full} contentContainerStyle={boxStyle({ g: 16 })} showsVerticalScrollIndicator={false}><T s={19} f="strong" c={tone.soft}>lb lifted</T><MoveLines s={s} tone={tone} /><T s={17} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T></ScrollView> : <MoveLines s={s} tone={tone} />}
        {done ? <Undo x={x} tone={tone} /> : null}
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </Wash>
  );
}

function Far({ x, w, h, wide, onTurn }: { x: Session; w: number; h: number; wide: boolean; onTurn: () => void }) {
  const { s } = x, base = toneOf(x), m = moveAt(s), set = setAt(s), lit = Math.round(x.rested * 30) / 30, small = (wide ? h : w) < 390, rest = s.phase === 'rest';
  const tone = !rest ? base : { ...base, bg: x.daylight ? mix(pale.rest.bg, pale.ready.bg, lit) : mix(steel.rest.bg, steel.ready.bg, lit), panel: x.daylight ? base.panel : mix(steel.rest.panel, steel.ready.panel, lit) };
  const text = s.phase === 'ready' ? String(s.weight) : s.phase === 'work' ? (wide ? `${s.reps} × ${s.weight}` : String(s.reps)) : timer(x), aside = small ? 170 : 236, body = wide && !rest ? w * 0.33 : 0, room = wide ? w - 68 - (rest ? aside : body) : w - 44;
  const px = Math.round(Math.min(room / (rest ? 2.3 : s.phase === 'ready' ? 1.95 : wide ? 3.5 : 1.1), h * (wide ? 0.56 : rest ? 0.3 : 0.22)) * (x.big ? 0.8 : 1));
  const line = rest ? (set.n === 1 ? `Next: ${m.name.toLowerCase()}, ${s.weight} lb, ${platesText(s.weight)} each side` : `Next: set ${set.n} of ${set.of}, ${s.reps} × ${s.weight}`) : s.phase === 'ready' ? `lb. ${platesText(s.weight)} each side.${small && wide ? '' : ` ${m.setup}.`}` : wide ? `reps × lb. ${m.cue}` : `reps at ${s.weight} lb. ${m.cue}`;
  const head = (
    <B row ai="center" g={8}>
      <B f={1} row={wide} wrap ai={wide ? 'baseline' : undefined} g={wide ? 12 : 0}><T s={wide ? 30 : 22} f="bold" c={tone.ink} heading live id="state">{WORD[s.phase]}</T><T s={18} c={tone.soft}>{`${m.name}, set ${set.n} of ${set.of}`}</T></B>
      {x.big ? null : <Soft tone={tone} label={wide ? 'Upright' : 'On its side'} onPress={onTurn} id="turn" px={16} />}<Daylight x={x} tone={tone} /><Round icon="flag" label="Finish now" onPress={() => x.act({ type: 'finish' })} tone={tone} id="finish" />
    </B>
  );
  const number = <B f={1} jc="center"><Num key={s.phase} value={text} calm={x.calm} s={px} f="num" c={tone.mark} tight={-0.055} line={0.9} id="number" label={rest ? spokenClock(x.left) : text} /><T s={wide ? 22 : 19} f="strong" c={tone.soft}>{line}</T></B>;
  const beside = rest && wide ? <B w={aside} jc="center" g={12}><RestStep x={x} tone={tone} /><Soft tone={tone} icon="undo-2" label={small ? 'Undo set' : `Undo ${s.logged[s.logged.length - 1]?.reps ?? ''} × ${s.logged[s.logged.length - 1]?.weight ?? ''}`} onPress={() => x.act({ type: 'undo' })} id="undo" /></B> : null;
  const steppers = <><Stepper x={x} field="reps" tone={tone} s={28} grow={!x.big} /><Stepper x={x} field="weight" tone={tone} s={28} grow={!x.big} /></>;
  const person = rest || x.big ? null : <Person x={x} tone={tone} mode={s.phase === 'ready' ? 'show' : 'hold'} left={wide ? 6 : 20} right={wide ? 6 : 20} top={4} bottom={wide ? 12 : 14} style={wide ? boxStyle({ w: body }) : full} />;
  return (
    <Wash to={tone.bg} calm={x.calm} style={boxStyle({ w: wide ? w : undefined, f: 1 })}>
      {wide ? (
        <B f={1} px={small ? 24 : 34} pt={small ? 12 : 16} pb={small ? 14 : 18}>
          <Enter calm={x.calm} from={0} style={full}>{head}<B f={1} row g={10}>{person}{number}{beside}</B></Enter>
          <B h={72} touch="none" />
          <B at={{ l: small ? 24 : 34, r: small ? 24 : 34, b: small ? 14 : 18 }} row g={10}>{steppers}<Main label={nextLabel(s)} onPress={goOn(x)} h={66} style={boxStyle({ w: small ? 210 : 250 })} /></B>
        </B>
      ) : (
        <B f={1} px={22} pt={x.top} pb={x.foot} g={10}>{head}{number}{person}{rest ? <><RestStep x={x} tone={tone} /><Undo x={x} tone={tone} /></> : null}<B row={!x.big} g={10}>{steppers}</B><Main label={nextLabel(s)} onPress={goOn(x)} /></B>
      )}
    </Wash>
  );
}
/** A plain drawing of how the phone stands. */
function Phone({ side, tone, fill, k }: { side: boolean; tone: string; fill: string; calm: boolean; k: number }) {
  const long = 150 * k, thin = 76 * k;
  return <B h={long} jc="flex-end" ai="center"><B w={side ? long : thin} h={side ? thin : long} r={16} p={5} bg={tone}><B f={1} r={11} bg={fill} jc="center" px={10}><B w={side ? 62 * k : 34 * k} h={side ? 30 * k : 40 * k} r={7} bg={tone} /></B></B><B w={210 * k} h={4} r={2} bg={tone} mt={3} /></B>;
}
const full = { flex: 1 } as const, quarter = { transform: [{ rotate: '90deg' }] };
