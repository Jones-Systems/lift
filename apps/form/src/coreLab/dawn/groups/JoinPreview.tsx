// A group's own start page: who it is for, what it is like, and the few things everyone agrees to. Nothing said inside
// is shown or hinted at here. Messages open once someone is in.
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Action } from '../../kit';
import { CreateWrite } from './DirectoryWrite';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Header } from './DirectoryHeader';
import { Slope } from './DirectorySlope';
import { JoinStep } from './JoinStep';
import { Words } from './lettering';
import { ages, goalText, hours, pageOf, paces, type Described, type Page } from './listings';
import { invitation, type Room } from './model';
import type { Common } from './shared';

export type Step = 'write' | 'join';
type Props = Common & {
  group: Described; creating?: boolean; step?: Step; back(): void;
  /** On to the next step, with the group as it now is. */
  next(step: Step, group: Described): void;
  asked: boolean; ask(asked: boolean): void; admit(room: Room): void;
};

/** One fact with its name above it. Two stand side by side while there is room. */
function Fact({ theme, name, children }: { theme: Theme; name: string; children: string }) {
  const { large } = useRoom();
  return (
    <View style={large ? styles.whole : styles.half} accessible accessibilityLabel={`${name}: ${children}`}>
      <Words theme={theme} role="note" color={theme.muted}>{name}</Words>
      <Words theme={theme} role="strong">{children}</Words>
    </View>
  );
}

function Facts({ theme, page }: { theme: Theme; page: Page }) {
  return (
    <View style={styles.facts}>
      <Fact theme={theme} name="Ages">{ages[page.age]}</Fact>
      <Fact theme={theme} name="How serious">{page.pace === 'serious' ? 'Serious about it' : paces[page.pace]}</Fact>
      <Fact theme={theme} name="Goals">{goalText(page.goals)}</Fact>
      <Fact theme={theme} name="When">{hours[page.hour]}</Fact>
    </View>
  );
}

export function Preview(props: Props) {
  const { theme, design, reduced, group, creating = false, step, back, next, admit } = props;
  if (step === 'write') return <CreateWrite {...{ theme, design, reduced, group, back }} next={written => next('join', written)} />;
  if (step === 'join') return <JoinStep {...{ theme, design, reduced, group, creating, back, admit }} />;
  return <StartPage {...props} />;
}

function StartPage({ theme, group, back, next, asked, ask }: Props) {
  const { large, short, narrow } = useRoom();
  const page = pageOf(group);
  const invite = group.id === invitation.id;
  const closed = group.access !== 'Open' && !invite;
  const height = short ? door.scene.headerShort : door.scene.header;
  return (
    <Frame theme={theme} testID="groups-admission" back={back}
      header={{ height, art: <Header theme={theme} art={group.art} height={height} turned={page.turned} opening /> }}
      dock={<>
        {(!short || asked) && <View accessibilityLiveRegion="polite" aria-live="polite"><Words theme={theme} role="note" color={theme.muted} style={styles.center}>
          {asked ? 'You’ve asked. In this demo nothing is sent.' : closed ? 'This group says yes to each person.' : 'Messages open once you join.'}
        </Words></View>}
        <View style={[styles.dock, large && styles.stacked]}>
          {asked ? <Action theme={theme} fill={!large} kind="tonal" icon="undo-2" label="Take it back" onPress={() => ask(false)} />
            : <Action theme={theme} fill={!large} label="Not now" kind="tonal" onPress={back} />}
          <View style={large ? undefined : styles.enter}>
            {asked ? <Action theme={theme} label="Keep looking" onPress={back} />
              : closed ? <Action theme={theme} label="Ask to join" onPress={() => ask(true)} />
                : <Action theme={theme} label="Join this group" text={narrow && !large ? 'Join' : undefined} testID="groups-next" onPress={() => next('join', group)} />}
          </View>
        </View>
      </>}>
      <View style={styles.title}>
        {invite && <Words theme={theme} role="noteStrong" color={theme.action}>A sample invite. No rush to answer.</Words>}
        <Words theme={theme} role="headline">{group.title}</Words>
        <Caption theme={theme} icon={group.access === 'Open' ? 'users-round' : 'lock'}>
          {[page.size, group.access === 'Open' ? 'open to anyone' : 'by invitation'].join(', ')}
        </Caption>
        <Words theme={theme} style={styles.who}>{page.who}</Words>
      </View>
      <Facts theme={theme} page={page} />
      <Slope>
        <Words theme={theme} role="title">In our own words</Words>
        <Words theme={theme} style={styles.words}>{page.words}</Words>
        {page.by && <View style={styles.by}>
          <Face who={page.by} size={door.page.face} />
          <View style={s.shrink}>
            <Words theme={theme} role="strong">{page.by}</Words>
            <Words theme={theme} role="note" color={theme.muted}>Looks after the group</Words>
          </View>
        </View>}
      </Slope>
      {page.week.length > 0 && <View style={s.section}>
        <Words theme={theme} role="title">A usual week</Words>
        {page.week.map(([day, what]) => (
          <View key={day} style={[styles.day, large && styles.column]}>
            <Words theme={theme} role="strong" style={!large && styles.when}>{day}</Words>
            <Words theme={theme} style={s.shrink}>{what}</Words>
          </View>
        ))}
      </View>}
      {page.rules.length > 0 && <View style={s.section}>
        <Words theme={theme} role="title">House rules</Words>
        {page.rules.map(rule => (
          <View key={rule} style={styles.rule}>
            <View style={styles.mark}><Icon name="check" size={door.page.mark} color={theme.action} /></View>
            <Words theme={theme} style={s.shrink}>{rule}</Words>
          </View>
        ))}
      </View>}
      <Caption theme={theme} icon="lock">What people write here is for members. You’ll see it once you join, and not before.</Caption>
      <Caption theme={theme} icon="shield-check">Adults only (18+). Everyone here is fictional, and looking tells nobody.</Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({
  title: { gap: v3.space.s2 },
  who: { paddingTop: v3.space.s6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: v3.space.s12 },
  half: { width: door.page.half },
  whole: { width: '100%' },
  words: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt26 },
  by: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, paddingTop: v3.space.s4 },
  day: { flexDirection: 'row', gap: v3.space.s12 },
  column: { flexDirection: 'column', gap: 0 },
  when: { width: door.page.day, flexShrink: 0 },
  rule: { flexDirection: 'row', gap: v3.space.s10 },
  mark: { paddingTop: v3.space.s2 },
  center: { textAlign: 'center' },
  dock: { flexDirection: 'row', gap: v3.space.s10 },
  enter: { flex: 1 },
  stacked: { flexDirection: 'column-reverse' },
});
