// Starting a group: a few words about it and who it is for, laid out the way others will read them. Everything is
// filled in already, so someone who would rather not write can simply go on.
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Caption, s } from '../../groups/ui';
import { Action } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Header } from './DirectoryHeader';
import { Slope } from './DirectorySlope';
import { Chip } from './FindFilters';
import { voice, Words } from './lettering';
import { ages, goals, paces, pageOf, type Described, type Goal, type Page } from './listings';
import type { Common } from './shared';

const limit = 320;
const keys = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as K[];

function Ask({ theme, question, children }: { theme: Theme; question: string; children: React.ReactNode }) {
  return <View style={styles.ask}><Words theme={theme} role="strong">{question}</Words>{children}</View>;
}

export function CreateWrite({ theme, group, back, next }: Common & { group: Described; back(): void; next(group: Described): void }) {
  const { short, scale } = useRoom();
  const [page, setPage] = useState<Page>(() => pageOf(group));
  const [focused, setFocused] = useState(false);
  const height = short ? door.scene.stepShort : door.scene.step;
  const pick = (goal: Goal) => setPage({ ...page, goals: page.goals.includes(goal) ? page.goals.filter(other => other !== goal) : [...page.goals, goal] });
  const words = page.words.trim();
  return (
    <Frame theme={theme} testID="groups-write" back={back}
      header={{ height, art: <Header theme={theme} art={group.art} height={height} turned={page.turned} /> }}
      dock={<Action theme={theme} label="Next" onPress={() => next({ ...group, about: words || group.about, page: { ...page, words: words || group.about } })} />}>
      <View style={styles.title}>
        <Words theme={theme} role="headline">{group.title}</Words>
        <Words theme={theme} color={theme.muted}>This is what people read before they join. Change what you like, or leave it.</Words>
      </View>
      <Slope>
        <Words theme={theme} role="title">In your own words</Words>
        <TextInput value={page.words} onChangeText={text => setPage({ ...page, words: text })} multiline maxLength={limit} textAlignVertical="top"
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          accessibilityLabel="What it’s like to be in your group" placeholder="What’s it like to be in your group?" placeholderTextColor={theme.muted}
          style={[voice(theme, 'body'), styles.field, { minHeight: door.write.height * Math.max(1, scale), backgroundColor: theme.card, borderColor: focused ? theme.action : crew.color.sandDeep }]} />
        {limit - page.words.length < 60 && <Words theme={theme} role="note" color={theme.muted}>{limit - page.words.length} characters left</Words>}
      </Slope>
      <Words theme={theme} role="title">Who it’s for</Words>
      <Ask theme={theme} question="Ages">
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Ages">
          {keys(ages).map(age => <Chip key={age} theme={theme} role="radio" label={ages[age]} on={page.age === age} press={() => setPage({ ...page, age })} />)}
        </View>
      </Ask>
      <Ask theme={theme} question="How serious">
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="How serious">
          {keys(paces).map(pace => <Chip key={pace} theme={theme} role="radio" label={paces[pace]} on={page.pace === pace} press={() => setPage({ ...page, pace })} />)}
        </View>
      </Ask>
      <Ask theme={theme} question="Goals, as many as you like">
        <View style={styles.wrap} role="group" accessibilityLabel="Goals">
          {keys(goals).map(goal => <Chip key={goal} theme={theme} label={goals[goal]} on={page.goals.includes(goal)} press={() => pick(goal)} />)}
        </View>
      </Ask>
      <Caption theme={theme} icon="info">Ages are only a hint. Any adult you invite can join.</Caption>
    </Frame>
  );
}

const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {};
const styles = StyleSheet.create({
  title: { gap: v3.space.s4 },
  field: { borderWidth: v3.stroke.outline, borderRadius: crew.radius.card, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s12, ...noOutline },
  ask: { gap: v3.space.s8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s8 },
});
