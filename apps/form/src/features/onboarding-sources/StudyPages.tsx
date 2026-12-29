// The layer under the flow: one page for each published source, and the list of all of them. The page above lifts to
// show it, so a reader never leaves the question they were on.
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChartView } from './charts';
import { KINDS, SOURCES, sourceOf, TOPICS, type SourceId, type Topic } from './evidence';
import { inYourPlan, type Answers } from './model';
import { R, S, SIZE } from './tokens';
import { Chip, Icon, Label, Open, PageMark, Settle, Txt, useLook } from './ui';

export type Under = { kind: 'study'; id: SourceId } | { kind: 'library' } | { kind: 'answers' };

export function StudyPage({ id, a, onOpen, onLibrary, top, bottom }: { id: SourceId; a?: Answers; onOpen: (id: SourceId) => void; onLibrary: () => void; top: number; bottom: number }) {
  const source = sourceOf(id), kind = KINDS[source.kind], { palette: c } = useLook(), [plain, setPlain] = useState(false), scroll = useRef<ScrollView | null>(null);
  const index = SOURCES.indexOf(source), next = SOURCES[(index + 1) % SOURCES.length];
  useEffect(() => { setPlain(false); scroll.current?.scrollTo({ y: 0, animated: false }); }, [id]);
  return (
    <ScrollView ref={scroll} testID={`sources-study-${id}`} style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + S.s16, paddingBottom: bottom + S.s32 }]} showsVerticalScrollIndicator={false}>
      <View key={id} style={s.stack}>
        <Pressable testID="sources-kind" accessibilityRole="button" accessibilityLabel={`${kind.name}. What does that mean?`} aria-expanded={plain} onPress={() => setPlain((x) => !x)} style={s.kind}>
          <Label role="metaStrong" color={c.mark}>{kind.name}</Label>
          <View style={[s.helpDot, { backgroundColor: c.mark }]}><Label role="mark" color={c.page}>{plain ? '×' : '?'}</Label></View>
        </Pressable>
        <Open open={plain}><Txt role="meta" tone="soft" style={s.plain}>{kind.plain}</Txt></Open>
        <Settle><Txt role="title" accessibilityRole="header">{source.finding}</Txt></Settle>
        <View style={s.chart}><ChartView chart={source.chart} run={id} /></View>
        <Settle order={2} style={[s.choice, { backgroundColor: c.wash }]}><Label role="metaStrong" color={c.mark}>In your plan</Label><Txt role="lead">{a ? inYourPlan(id, a) : source.choice}</Txt></Settle>
        <Settle order={3} style={s.note}><Label role="metaStrong" color={c.mark}>Who took part</Label><Txt>{source.who}</Txt></Settle>
        <Settle order={4} style={s.note}><Label role="metaStrong" color={c.mark}>What it cannot tell you</Label><Txt>{source.limit}</Txt></Settle>
        <View style={s.note}>
          <Label role="metaStrong" color={c.mark}>{source.cites.length > 1 ? 'Read the originals' : 'Read the original'}</Label>
          {source.cites.map((cite) => (
            <Pressable key={cite.url} accessibilityRole="link" accessibilityLabel={`Open ${cite.text} in your browser`} onPress={() => { void Linking.openURL(cite.url); }} style={({ pressed }) => [s.cite, pressed && s.pressed]}>
              <View style={s.fill}><Txt role="meta">{cite.text}</Txt><Label role="meta" color={c.mark} style={s.underline}>{cite.link}</Label></View>
              <Icon name="external-link" size="inline" color={c.mark} />
            </Pressable>
          ))}
        </View>
        <View style={s.more}>
          <Pressable testID="sources-next-study" accessibilityRole="button" accessibilityLabel={`Next: ${next.name}`} onPress={() => onOpen(next.id)} style={({ pressed }) => [s.next, { backgroundColor: pressed ? c.pressed : c.raised }]}>
            <View style={s.fill}><Txt role="small" tone="soft">Next</Txt><Txt role="strong">{next.name}</Txt></View><Icon name="arrow-right" size="inline" color={c.ink} />
          </Pressable>
          <Pressable testID="sources-all" accessibilityRole="button" onPress={onLibrary} style={s.all}><Label role="metaStrong" color={c.ink} style={s.underline}>{`See all ${SOURCES.length}`}</Label></Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

export function Library({ onOpen, top, bottom }: { onOpen: (id: SourceId) => void; top: number; bottom: number }) {
  const { palette: c } = useLook(), [topic, setTopic] = useState<Topic | null>(null), shown = topic ? SOURCES.filter((x) => x.topic === topic) : SOURCES;
  return (
    <ScrollView testID="sources-library" style={s.fill} contentContainerStyle={{ paddingTop: top + S.s16, paddingBottom: bottom + S.s32 }} showsVerticalScrollIndicator={false}>
      <View style={[s.gutter, s.libraryHead]}>
        <Txt role="title" accessibilityRole="header">What your plan is built on</Txt>
        <Txt tone="soft">{`${SOURCES.length} pieces of published work sit behind the choices you are making. None of them tested Form.`}</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.topics} accessibilityRole="radiogroup" accessibilityLabel="Topic">
        <Chip title="All" role="radio" on={topic === null} onPress={() => setTopic(null)} testID="sources-topic-all" />
        {TOPICS.map((x) => <Chip key={x} title={x} role="radio" on={topic === x} onPress={() => setTopic(x)} testID={`sources-topic-${TOPICS.indexOf(x)}`} />)}
      </ScrollView>
      <View key={topic ?? 'all'} style={s.list}>
        {shown.map((source, i) => (
          <Settle key={source.id} order={Math.min(i, 7)}>
            <Pressable testID={`sources-item-${source.id}`} accessibilityRole="button" accessibilityLabel={`${source.name}. ${KINDS[source.kind].name}, ${source.tag}`} onPress={() => onOpen(source.id)} style={({ pressed }) => [s.item, pressed && { backgroundColor: c.raised }]}>
              <PageMark color={c.mark} size={S.s24} />
              <View style={s.fill}><Txt role="heading">{source.name}</Txt><Txt role="meta" tone="soft">{`${KINDS[source.kind].name} · ${source.tag}`}</Txt></View>
              <Icon name="chevron-right" size="inline" color={c.soft} />
            </Pressable>
          </Settle>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { paddingHorizontal: S.s24 }, gutter: { paddingHorizontal: S.s24 }, stack: { gap: S.s8 }, pressed: { opacity: SIZE.dimmed }, underline: { textDecorationLine: 'underline' },
  kind: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8, alignSelf: 'flex-start' }, helpDot: { width: SIZE.helpDot, height: SIZE.helpDot, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' }, plain: { paddingBottom: S.s12 },
  chart: { marginVertical: S.s20 }, choice: { borderRadius: R.block, padding: S.s20, gap: S.s4, marginBottom: S.s8 }, note: { gap: S.s4, marginTop: S.s16 },
  cite: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s12, paddingVertical: S.s8 },
  more: { marginTop: S.s24, gap: S.s8 }, next: { flexDirection: 'row', alignItems: 'center', borderRadius: R.block, padding: S.s20, gap: S.s12 }, all: { minHeight: SIZE.target, alignItems: 'center', justifyContent: 'center' },
  libraryHead: { gap: S.s8 }, topics: { paddingHorizontal: S.s24, paddingVertical: S.s16, gap: S.s8 }, list: { paddingHorizontal: S.s12 }, item: { minHeight: SIZE.day, borderRadius: R.field, paddingHorizontal: S.s12, paddingVertical: S.s12, flexDirection: 'row', alignItems: 'center', gap: S.s14 },
});
