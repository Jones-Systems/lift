// 3. The list, and the row you are doing opens until its color fills the screen. Between sets it folds back and you see everything.
// Color means "this needs you now". New: tap any movement to do it next, when the space or the weights are taken.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Rise, Round, SetMarks, Stepper, T, Tap, Undo } from './kit';
import { clock, did, load, logged, moveOf, nextOf, phaseWord, setsOf, shown, totalSets, WORKOUT } from './model';
import { css, ease, fade } from './motion';
import { Paused, ShortSwitch, doneLine, plural } from './parts';
import { base, paperTone } from './tokens';

export function V3() {
  const { s, act, tone, toneFor, room } = useFlow(), working = s.phase === 'work', [rows, setRows] = useState<Record<number, { y: number; h: number }>>({}), [scroll, setScroll] = useState(0), [head, setHead] = useState(180), [fix, setFix] = useState<{ m: number; set: number } | null>(null);
  const work = toneFor('work'), next = s.phase === 'ready' ? { m: s.m, set: s.set } : nextOf(s), row = rows[s.m] ?? { y: 0, h: 96 }, move = moveOf(s), live = s.phase === 'rest' || s.phase === 'ready', headTone = working ? toneFor('ready') : tone;
  const from = { top: head + row.y - scroll, height: row.h, left: 14, right: 14, borderRadius: 26 }, full = { top: 0, height: room.h, left: 0, right: 0, borderRadius: 0 };
  return (
    <View style={v.page}>
      <Ground color={headTone.bg} style={[v.head, { paddingTop: room.top }]}>
        <View onLayout={(e) => setHead(e.nativeEvent.layout.height + room.top + 20)}>
          <View style={v.bar}><T role="label" color={headTone.soft} style={v.fill}>{phaseWord(s)}</T><Daylight tone={headTone} /><PauseButton tone={headTone} /></View>
          {s.phase === 'rest' ? <View style={v.restRow}><Big size={room.short ? 72 : 88} tight={1} color={headTone.fg} accessibilityRole="timer">{clock(s.restLeft)}</Big><View style={v.fill} /><Round tone={headTone} icon="plus" label="Rest 15 seconds longer" onPress={() => act({ type: 'time', by: 15 })} testID="lg3-longer" /></View>
            : <View style={v.titleRow}><T role="title" color={headTone.fg} accessibilityRole="header">{s.phase === 'done' ? 'That’s all of it' : s.phase === 'ready' ? `Next, ${move.name.toLowerCase()}` : WORKOUT}</T>{s.phase === 'today' ? <View style={v.short}><T color={headTone.soft} style={[v.fill, { minWidth: 58 * Math.min(room.text, 1.6) }]}>{plural(totalSets(s), 'set')}</T><ShortSwitch tone={paperTone} /></View> : <T color={headTone.soft}>{s.phase === 'done' ? doneLine(s) : move.setUp}</T>}</View>}
        </View>
      </Ground>
      <ScrollView style={v.fill} contentContainerStyle={[v.rows, !room.short && v.rowsTall]} onScroll={(e) => setScroll(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} showsVerticalScrollIndicator={false}>
        {s.plan.map((id, m) => {
          const info = moveOf(s, m), here = live && next?.m === m, open = Array.from({ length: setsOf(s, m) }, (_, i) => i).some((i) => !logged(s, m, i)), can = live && open && !here;
          return (
            <View key={id} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; setRows((r) => (r[m]?.y === y && r[m]?.h === height ? r : { ...r, [m]: { y, h: height } })); }} style={[v.row, room.short && v.rowShort, { backgroundColor: here ? toneFor('ready').bg : 'transparent' }, fade(room.calm, 'background-color')]}>
              <Tap clear label={can ? `Do ${info.name.toLowerCase()} next` : info.name} disabled={!can} onPress={() => act({ type: 'pick', m })} testID={`lg3-pick-${m}`} style={v.rowText}>
                <View style={v.fill}><T role="lead" color={base.ink}>{info.name}</T><T role="small" color={base.inkSoft}>{`${info.reps}${info.side ? ' each side' : ' reps'}, ${load(info.kg).toLowerCase()}`}</T></View>
                {can ? <T role="label" color={base.green}>Do next</T> : null}
              </Tap>
              <View style={v.sets}>{Array.from({ length: setsOf(s, m) }, (_, i) => { const e = logged(s, m, i), now = here && next?.set === i, picked = fix?.m === m && fix.set === i; return (
                <Tap key={i} clear label={e ? `Set ${i + 1}, ${did(e)}. Change it` : `Set ${i + 1}, not done yet`} disabled={!e} onPress={() => setFix(picked ? null : { m, set: i })} testID={`lg3-set-${m}-${i}`} style={[v.set, room.short && v.setShort, { backgroundColor: e ? toneFor('done').bg : now ? base.paper : base.mist, borderColor: picked || now ? base.green : 'transparent' }]}><T role="label" color={e || now ? base.ink : base.inkSoft}>{e ? did(e) : `Set ${i + 1}`}</T></Tap>); })}</View>
              {fix?.m === m && logged(s, m, fix.set) ? <Rise style={v.fix}><T role="small" color={base.inkSoft} style={v.fill}>{`Change set ${fix.set + 1}`}</T><Round tone={paperTone} size={48} icon="minus" label="One rep fewer" onPress={() => act({ type: 'fix', ...fix, by: -1 })} testID="lg3-fix-less" /><Round tone={paperTone} size={48} icon="plus" label="One rep more" onPress={() => act({ type: 'fix', ...fix, by: 1 })} /></Rise> : null}
            </View>
          );
        })}
      </ScrollView>
      <View style={[v.foot, { paddingBottom: room.bottom + 14 }]}>
        <Undo tone={paperTone} />
        {s.phase === 'today' ? <Main tone={paperTone} label="Start legs and arms" onPress={() => act({ type: 'begin' })} /> : s.phase === 'done' ? <Main tone={paperTone} label="Back to today" onPress={() => act({ type: 'again' })} />
          : <Main tone={paperTone} label={next && next.set > 0 ? `Start set ${next.set + 1}` : next ? `Start ${moveOf(s, next.m).name.toLowerCase()}` : 'Start'} onPress={() => { if (s.phase === 'rest') act({ type: 'skip' }); act({ type: 'go' }); setFix(null); }} />}
      </View>
      <View pointerEvents={working ? 'auto' : 'none'} accessibilityElementsHidden={!working} aria-hidden={!working} style={[v.sheet, working ? full : from, { backgroundColor: work.bg, opacity: working ? 1 : 0 }, css({ transitionProperty: 'top, height, left, right, border-radius, opacity', transitionDuration: room.calm ? '0ms' : '460ms, 460ms, 460ms, 460ms, 460ms, 200ms', transitionDelay: working || room.calm ? '0ms' : '0ms, 0ms, 0ms, 0ms, 0ms, 300ms', transitionTimingFunction: ease })]}>
        <View style={[v.work, { height: room.h, width: room.w, paddingTop: room.top, paddingBottom: room.bottom + 14 }]}>
          <View style={v.bar}><T role="label" color={work.soft} style={v.fill}>Working</T><Daylight tone={work} /><PauseButton tone={work} /></View>
          <T role="title" size={room.short ? 34 : 42} color={work.fg}>{move.name}</T><View style={v.marks}><SetMarks tone={work} label /></View>
          <ScrollView contentContainerStyle={v.cues} showsVerticalScrollIndicator={false}>{move.cues.map((c, i) => <View key={c.say}><T role={i ? 'strong' : 'head'} color={work.fg}>{c.say}</T><T role={i ? 'small' : 'body'} color={work.soft}>{c.more}</T></View>)}</ScrollView>
          <View style={v.controls}><Stepper tone={work} what="reps" size={room.short ? 44 : 56} /><Stepper tone={work} what="kg" size={room.short ? 44 : 56} /></View>
          <Main tone={work} icon="check" label={`Save ${shown(s).reps} reps`} onPress={() => act({ type: 'log' })} testID="lg3-save" />
        </View>
      </View>
      <Paused />
    </View>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, backgroundColor: base.paper, overflow: 'hidden' }, fill: { flex: 1 }, head: { paddingHorizontal: 24, paddingBottom: 20, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10 },
  titleRow: { gap: 2, minHeight: 88 }, restRow: { flexDirection: 'row', alignItems: 'center', minHeight: 88 }, rows: { paddingHorizontal: 14, paddingVertical: 8, gap: 2 }, row: { borderRadius: 26, paddingHorizontal: 14, paddingVertical: 12, gap: 10 }, rowText: { flexDirection: 'row', alignItems: 'center' },
  sets: { flexDirection: 'row', gap: 10 }, set: { minWidth: 104, borderRadius: 24, borderWidth: 2, paddingHorizontal: 18 }, fix: { flexDirection: 'row', alignItems: 'center', gap: 10 }, setShort: { minHeight: 44 }, rowShort: { paddingVertical: 6, gap: 5 }, rowsTall: { gap: 14 }, short: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginRight: -6 }, foot: { paddingHorizontal: 22, gap: 10, paddingTop: 8 },
  sheet: { position: 'absolute', overflow: 'hidden' }, work: { paddingHorizontal: 24 }, marks: { marginTop: 8 }, cues: { flexGrow: 1, justifyContent: 'center', gap: 18, paddingVertical: 10 }, controls: { flexDirection: 'row', gap: 16, marginVertical: 16 },
});
