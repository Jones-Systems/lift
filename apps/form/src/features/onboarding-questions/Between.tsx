// The three deep screens between the questions. Each says one thing, and each asks for a tap before it says the rest.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Arrive, Say, Set, useLook } from './look';
import { FELT, lifeReply, LIFE_PARTS, LIFE_TITLE, traces, type Answers, type Felt, type LifePart, type TraceId } from './model';
import { Help, ReplyLine, type OpenSource } from './parts';
import { g } from './tokens';

type BetweenProps = { answers: Answers; onSource: OpenSource; onLean: (lean: number) => void };

/** A few words side by side; the chosen one carries the light. */
export function Tabs<T extends string>({ options, value, onChange, name }: { options: readonly { id: T; title: string }[]; value: T | null; onChange: (id: T) => void; name: string }) {
  const look = useLook();
  return (
    <View style={s.tabs} accessibilityRole="tablist" accessibilityLabel={name}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} testID={`q-tab-${o.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => onChange(o.id)}
            style={({ pressed }) => [s.tab, look.narrow && look.scale === 1 && s.tabNarrow, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}>
            <Say role="strong" tone={on ? 'onFill' : 'ink'} center>{o.title}</Say>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Life({ answers, onSource, onLean }: BetweenProps) {
  const [part, setPart] = useState<LifePart>('weeks');
  return (
    <View style={s.page}>
      <Arrive><Say role="body" tone="accent">What it could look like</Say></Arrive>
      <Set role="hero" text={LIFE_TITLE[answers.goal ?? 'everyday']} testID="q-title" />
      <View style={s.grow} />
      <Arrive index={3} style={s.block}>
        <Tabs name="When people tend to notice" options={LIFE_PARTS} value={part} onChange={(id) => { setPart(id); onLean(id === 'weeks' ? 0 : id === 'months' ? -1 : -2); }} />
        <View style={s.answerSpace}><ReplyLine reply={lifeReply(part, answers.goal)} onSource={onSource} testID="q-life-text" /></View>
        <Say role="small" tone="soft">Ranges come from studies, and people differ a lot. Form cannot promise you a date.</Say>
      </Arrive>
    </View>
  );
}

export function Study({ answers, onSource, onLean }: BetweenProps) {
  const list = traces(answers);
  const [id, setId] = useState<TraceId>('limit');
  const trace = list.find((t) => t.id === id) ?? list[0];
  return (
    <View style={s.page}>
      <Set role="statement" text="The main rules in your plan come from published research." testID="q-title" />
      <Arrive index={2} style={s.block}>
        <Tabs name="Choose a rule to follow" options={list} value={id} onChange={(next) => { setId(next); onLean(next === 'limit' ? 0 : next === 'enjoy' ? -1 : -2); }} />
      </Arrive>
      <View style={s.trace} key={id}>
        <Arrive index={0} style={s.traceRow}>
          <View style={s.traceHead}><Say role="small" tone="accent" style={s.fill}>What the study found</Say><View style={s.helpEdge}><Help label="Open this study" onPress={() => onSource(trace.source)} testID={`q-source-${trace.source}`} /></View></View>
          <Say role="body">{trace.study}</Say>
        </Arrive>
        <Arrive index={4} style={s.traceRow}>
          <Say role="small" tone="accent">What it leaves open</Say>
          <Say role="body">{trace.doubt}</Say>
        </Arrive>
        <Arrive index={8} style={s.traceRow}>
          <Say role="small" tone="accent">So, in your plan</Say>
          <Say role="passage">{trace.plan}</Say>
        </Arrive>
      </View>
    </View>
  );
}

export function Honest({ onSource, onLean, onTried }: BetweenProps & { onTried: () => void }) {
  const [felt, setFelt] = useState<Felt | null>(null);
  const answer = FELT.find((f) => f.id === felt);
  return (
    <View style={s.page}>
      <Arrive><Say role="body" tone="accent">What we do not know</Say></Arrive>
      <Set role="hero" text="Nobody can tell you how fast you will get stronger." testID="q-title" />
      <Arrive index={3} style={s.honest}>
        <Say role="body" style={s.fill}>When 585 adults followed the same 12-week program, strength gains ranged from 0 to 250 percent.</Say>
        <View style={s.help}><Help label="Open this study" onPress={() => onSource('range')} testID="q-source-range" /></View>
      </Arrive>
      <Arrive index={4}><Say role="small" tone="soft">Form cannot examine you, and it does not diagnose, treat or replace a clinician.</Say></Arrive>
      <View style={s.grow} />
      <Arrive index={6} style={s.block}>
        <Say role="heading">So we ask how each set felt.</Say>
        <Tabs name="How a set felt" options={FELT} value={felt} onChange={(id) => { setFelt(id); onTried(); onLean(id === 'easy' ? -1 : id === 'hard' ? 1 : 0); }} />
        <View style={s.feltSpace} accessibilityLiveRegion="polite">
          {answer ? <Set key={answer.id} role="heading" header={false} text={answer.text} testID="q-felt-text" /> : <Say role="body" tone="soft">Try one, and see what changes.</Say>}
        </View>
      </Arrive>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: g.dim },
  page: { flexGrow: 1, gap: g.s20 },
  grow: { flexGrow: 1 },
  block: { gap: g.s14 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s6 },
  tabNarrow: { paddingHorizontal: g.s6 },
  tab: { flexGrow: 1, minHeight: g.target, borderRadius: g.s24, paddingHorizontal: g.s10, paddingVertical: g.s10, justifyContent: 'center' },
  answerSpace: { minHeight: g.s64 + g.s56 },
  feltSpace: { minHeight: g.s56 },
  help: { marginTop: -g.s10, marginRight: -g.s12 },
  helpEdge: { marginRight: -g.s12 },
  trace: { gap: g.s20 },
  traceRow: { gap: g.s4 },
  traceHead: { flexDirection: 'row', alignItems: 'center', marginVertical: -g.s10 },
  honest: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s4 },
});
