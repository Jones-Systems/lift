// 5. The margin. A paper page with everything in view, and beside it a narrow spine of colour from top to bottom. The spine
// names the state and fills as you rest. New here: a note to yourself, written once and shown the next time this movement comes.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Field } from './field';
import { Ask, Btn, clock, ease, Said, SetRows, SLOW, T, useMain, Word } from './kit';
import { moveOf, MOVES, PLAN, SESSION, stepOf, summary, upper, words } from './model';
import { STATE_WORD } from './palette';
import { useX } from './session';
import { U } from './tokens';

const ORDER = ['First', 'Second', 'Third'];
export function V5() {
  const x = useX(), { s, go, tone, palette, key } = x, m = moveOf(s), st = stepOf(s), main = useMain(), page = palette.today;
  const [writing, setWriting] = useState(false);
  const resting = s.phase === 'rest' && !s.held, live = s.phase !== 'today' && s.phase !== 'done', spine = x.tight ? 64 : 78, share = resting ? 1 - s.left / s.whole : 0;
  const note = s.note || 'Leave more room behind you.', first = PLAN.findIndex((q) => q.move === st.move);
  const say = (text: string) => { go({ type: 'note', text }); setWriting(false); };
  return (
    <View style={StyleSheet.absoluteFill}>
      <Field bg={page.bg} pad={0} still style={{ paddingLeft: spine + 24, paddingRight: U.u22, paddingTop: U.u10 }}>
        <View style={p.top}><T size={17} color={page.soft}>{live ? SESSION.name : SESSION.day}</T><Word id="light" label={x.light === 'day' ? 'Full color' : 'Daylight'} size={16} color={page.ink} onPress={() => x.setLight(x.light === 'day' ? 'full' : 'day')} /></View>
        {s.phase === 'today' ? (
          <View style={p.fill}>
            <T size={x.tight ? 40 : 48} face="serif" color={page.ink} header>{s.saved ? 'Done for today' : SESSION.name}</T>
            <T size={20} face="book" color={page.soft} style={p.gap}>{s.saved ? 'Thursday is next, with your back and arms.' : `A session of about ${words(SESSION.minutes)} minutes, in two parts.`}</T>
            {s.saved ? null : (['lunge', 'calf'] as const).map((q, i) => (
              <View key={q} style={[p.part, x.tight ? null : p.airy]}>
                <T size={x.tight ? 26 : 32} face="book" color={page.ink}>{MOVES[q].name}</T>
                <T size={18} color={page.soft}>{`${upper(words(MOVES[q].sets))} sets of ${words(MOVES[q].reps)}${MOVES[q].each ? ` ${MOVES[q].each}, ${MOVES[q].weight} lb` : ', bodyweight'}.`}</T>
                {i === 0 ? <T size={20} face="italic" color={page.ink} style={p.note}>{`Your note: ${note}`}</T> : null}
              </View>
            ))}
          </View>
        ) : s.phase === 'done' ? (
          <View style={p.fill}>
            <T size={x.tight ? 34 : 42} face="serif" color={page.ink} header>Finished</T>
            <T size={21} face="book" color={page.ink} style={p.gap}>{summary(s)}</T>
            <View style={p.after}>
              {s.note && !writing ? <View><T size={22} face="italic" color={page.ink}>{`“${s.note}”`}</T><T size={17} color={page.soft} style={p.gap}>You will see this beside your lunges next time.</T><Word id="rewrite" label="Change the note" color={page.ink} onPress={() => setWriting(true)} /></View>
                : <Ask id="note" tone={page} question="Is there anything to remember for next time?" answers={['Start with 20 lb', 'Stand nearer the wall']} place="Write a note to yourself" onAnswer={say} />}
            </View>
          </View>
        ) : (
          <View style={p.fill}>
            <T size={x.tight ? 32 : 40} face="serif" color={page.ink} header>{m.name}</T>
            {x.tight ? null : <T size={17} color={page.soft}>{m.last}</T>}
            <T size={x.tight ? 19 : 24} face="book" color={page.ink} lh={1.4} style={p.gap}>{s.held ? 'Your place is kept. Come back whenever you like.' : m.cues.slice(0, x.tight ? 2 : 3).join(' ')}</T>
            {st.move === 'lunge' && !s.held ? <T size={19} face="italic" color={page.soft} style={p.gap}>{`Your note: ${note}`}</T> : null}
            <View style={p.sets}>
              {Array.from({ length: m.sets }, (_, i) => {
                const d = s.sets[first + i], now = first + i === s.at;
                return (
                  <View key={i} style={p.set} accessibilityLabel={`${ORDER[i]} set. ${d ? `${d.reps} done` : now ? 'This one' : 'To come'}`}>
                    <T size={x.scale > 1 ? 14 : 17} color={now ? page.ink : page.soft} face={now ? 'strong' : 'text'}>{ORDER[i]}</T>
                    <T size={x.tight ? 36 : 54} face="serif" color={d || now ? page.ink : page.soft} style={{ opacity: d || now ? 1 : 0.55 }}>{d ? d.reps : now ? s.reps : m.reps}</T>
                    <View style={[p.mark, { backgroundColor: d ? page.ink : now ? tone.bg : 'transparent' }]} />
                  </View>
                );
              })}
            </View>
          </View>
        )}
        <View style={p.foot}>
          {s.said ? <Said color={page.ink} /> : null}
          {live ? <SetRows tone={page} /> : null}
          <Btn id="main" label={main.label} tone={page} onPress={() => { setWriting(false); main.act(); }} />
          {live ? <View style={p.under}>
            {resting ? <Word id="more" color={page.ink} label="Rest longer" onPress={() => go({ type: 'more' })} /> : <Word id="hold" color={page.ink} label={s.held ? 'Continue later' : 'Pause'} onPress={() => go({ type: s.held ? 'finish' : 'hold' })} />}
            {s.held ? null : <Word id="finish" color={page.ink} label="Finish here" onPress={() => go({ type: 'finish' })} />}
          </View> : null}
        </View>
      </Field>
      <View pointerEvents="none" style={[p.spine, { width: spine, backgroundColor: s.phase === 'today' ? palette.work.bg : tone.bg }, ease('background-color', SLOW, x.calm)]}>
        <View style={[p.rise, { height: Math.round(x.h * share), backgroundColor: palette.ready.bg }, ease('height', 1000, x.calm)]} />
        <View style={[p.along, { width: x.h, height: spine, left: (spine - x.h) / 2, top: (x.h - spine) / 2 }]}>
          <T size={x.tight ? 27 : 32} face="serif" color={s.phase === 'today' ? palette.work.ink : tone.ink}>{s.phase === 'today' ? `${SESSION.name}, ${SESSION.day}` : STATE_WORD[key]}</T>
          {resting ? <T size={x.tight ? 27 : 32} face="serif" color={tone.ink} testID="clock">{clock(s.left)}</T> : live ? <T size={x.tight ? 20 : 23} face="book" color={tone.ink}>{`Set ${st.set} of ${m.sets}`}</T> : null}
        </View>
      </View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: U.u44 }, fill: { flex: 1 }, gap: { marginTop: U.u10 },
  part: { marginTop: U.u26, gap: U.u2 }, airy: { marginTop: U.u44, gap: U.u6 }, note: { marginTop: U.u8 }, after: { marginTop: U.u28 },
  sets: { flexDirection: 'row', marginTop: U.u18, gap: U.u18 }, set: { flex: 1 }, mark: { height: U.u4, borderRadius: U.u2, marginTop: U.u2 },
  foot: { gap: U.u14, paddingTop: U.u14 }, under: { flexDirection: 'row', justifyContent: 'space-between' },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' }, rise: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  along: { position: 'absolute', transform: [{ rotate: '-90deg' }], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: U.u26 },
});
