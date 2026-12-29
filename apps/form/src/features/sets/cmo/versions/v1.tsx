// 1. Arrange Today itself. There is no list of parts anywhere: Today opens up, each thing on it can be taken away, and
// what is not on Today waits on a shelf at its foot. Learned from arranging a phone's own home screen.
import { ScrollView, View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, NORMAL, NOTHING, offParts, onParts, part, PARTS, start, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Person, Rise, T, Tap, useLook } from '../ui';

function Today() {
  const { s, act, extra, put, open } = useApp(), { x, roomy } = useLook(), stack = roomy ? 'gap-4 py-12' : 'row between gap-12 minh-64', arranging = extra.arranging === true, trying = (extra.trying ?? null) as PartId | null;
  const here = todayPieces(s), away = s.last?.parts ?? [], single = away.length === 1 ? away[0] : null;
  const shown = PARTS.filter((p) => here.includes(p) || (single === p.id && !isOn(s, p.id) && p.place === 'today')), elsewhere = onParts(s).filter((p) => !here.includes(p));
  const undo = () => act({ type: 'undo' }), off = (id: PartId) => { put({ trying: null }); act({ type: 'set', part: id, level: 'off' }); };
  const finish = () => { put({ arranging: false, trying: null }); act({ type: 'settle' }); };
  return (
    <Page back={false} tight scrollKey={trying ?? undefined} foot={arranging ? <Shelf /> : undefined}
      right={arranging ? <Btn kind="quiet" label="Done" testID="cmo-done" style={x('bg-panel')} onPress={finish} /> : <Gear />}>
      <View style={x('row between')}>
        <View style={x('fill gap-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>
        {roomy ? null : <Person still="squat" high={132} label="A person at the bottom of a back squat" />}
      </View>
      <StartButton />
      {trying ? <Try id={trying} /> : null}
      <View style={x('gap-4 pt-6')}>
        {shown.map((p) => {
          const w = pieceWords(p.id);
          if (!isOn(s, p.id)) return <Changed key={p.id} text={`${p.name} ${are([p.id])} off.`} note={keptLine([p.id])} onUndo={undo} style={arranging ? x('bg-panel ml--14 mr--14 mb-6') : null} />;
          return (
            <Rise key={p.id} style={arranging ? x('bg-panel r-22 px-14 mb-6 ml--14 mr--14') : null}>
              <View style={x(arranging ? stack : 'row between gap-12 minh-64')}>
                <Tap testID={`cmo-piece-${p.id}`} label={`${w.title}. ${w.line}`} hint="Hold to arrange Today" onLongPress={() => put({ arranging: true })} onPress={() => (arranging ? undefined : open(p.id))} style={x(arranging && roomy ? 'gap-2' : 'fill gap-2 py-6')}>
                  <T k="strong">{w.title}</T><T k="small" c="soft">{w.line}</T>
                </Tap>
                {arranging ? <Btn kind="quiet" icon="minus" label="Take away" testID={`cmo-off-${p.id}`} style={roomy ? x('start') : null} onPress={() => off(p.id)} /> : <Icon name="chevron-right" c="soft" />}
              </View>
              {single === p.id && arranging ? <Changed text={`${p.name} ${are([p.id])} on.`} onUndo={undo} /> : null}
            </Rise>
          );
        })}
        {away.length > 1 ? <Changed text={s.last!.text} note={here.length ? undefined : keptLine(away)} onUndo={undo} style={arranging ? x('bg-panel ml--14 mr--14') : null} /> : null}
        {!shown.length && !away.length && !trying ? <T c="soft" style={x('py-8')}>Only the workout is here.</T> : null}
      </View>
      {arranging ? (
        <View style={x('gap-4')}>
          {single && !isOn(s, single) && part(single).place !== 'today' ? <Changed text={`${part(single).name} ${are([single])} off.`} note={keptLine([single])} onUndo={undo} style={x('bg-panel ml--14 mr--14 mb-6')} /> : null}
          {elsewhere.length ? <T k="note" c="soft">On, in other places</T> : null}
          {elsewhere.map((p) => (
            <View key={p.id} style={x('bg-panel r-22 px-14 mb-6 ml--14 mr--14')}>
              <View style={x(stack)}>
                <View style={x(roomy ? '' : 'fill')}><T k="strong">{p.name}</T><T k="small" c="soft">{p.place === 'tab' ? 'In the tabs below' : p.place === 'history' ? 'At the top of History' : 'A notice on lifting days'}</T></View>
                <Btn kind="quiet" icon="minus" label="Take away" testID={`cmo-off-${p.id}`} style={roomy ? x('start') : null} onPress={() => off(p.id)} />
              </View>
              {single === p.id ? <Changed text={`${p.name} ${are([p.id])} on.`} onUndo={undo} /> : null}
            </View>
          ))}
          {isOn(s, 'reminders') && (single === 'reminders' || s.access.notices !== 'yes') ? <View style={x('bg-panel r-22 p-16 ml--14 mr--14')}><Needs id="reminders" bare /></View> : null}
        </View>
      ) : <Btn kind="word" testID="cmo-arrange" label="Arrange Today" onPress={() => { act({ type: 'settle' }); put({ arranging: true }); }} />}
    </Page>
  );
}

/** What is not in Form right now. It sits where a thumb is, and goes sideways. */
function Shelf() {
  const { s, act, extra, put, go, size } = useApp(), { x, roomy } = useLook(), off = offParts(s), trying = extra.trying, one = roomy || size.height < 720; // one row where there is little height
  const all = (level: typeof NORMAL, text: string) => { put({ trying: null }); act({ type: 'all', level, text }); };
  const words = (
    <>
      <Btn kind="word" label="Only the workout" testID="cmo-nothing" onPress={() => all(NOTHING, 'Only the workout is left.')} />
      <Btn kind="word" label="Everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything is on, except Community. It needs an invitation.' : 'Everything is on.')} />
      <Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} />
      <Btn kind="word" label="What is saved" onPress={() => go('saved')} />
    </>
  );
  return (
    <View style={x(`bg-deep r-24 pt-14 gap-8 ml--8 mr--8 ${one ? 'pb-10' : 'pb-6'}`)} testID="cmo-shelf">
      <T k="note" style={x('px-16')}>{!off.length ? 'Everything is in Form.' : one ? 'Not in Form right now' : 'Not in Form right now. Tap to look.'}</T>
      {off.length || one ? (
        <ScrollView key={off.length} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={x('row gap-8 px-16')}>
          {off.map((p) => {
            const on = trying === p.id;
            return <Tap key={p.id} testID={`cmo-shelf-${p.id}`} label={`Look at ${p.name}`} onPress={() => put({ trying: on ? null : p.id })} style={x(`row gap-8 minh-46 px-16 r-23 ${on ? 'bg-ink' : 'bg-panel'}`)}><Icon name={p.icon} s={18} c={on ? 'on' : 'ink'} /><T k="note" c={on ? 'on' : 'ink'}>{p.name}</T></Tap>;
          })}
          {one ? <View style={x('row gap-20 px-10')}>{words}</View> : null}
        </ScrollView>
      ) : null}
      {one ? null : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={x('gap-20 px-16')}>{words}</ScrollView>}
    </View>
  );
}

/** A part from the shelf, shown as it would look here before it is on. */
function Try({ id }: { id: PartId }) {
  const { s, act, put } = useApp(), { x } = useLook(), p = part(id), w = pieceWords(id), add = () => { act({ type: 'set', part: id, level: 'on' }); put({ trying: null }); };
  return (
    <Rise key={id} style={x('bg-panel edge-accent r-22 p-16 gap-12 ml--8 mr--8')} testID="cmo-try">
      <View style={x('row top between gap-12')}><View style={x('fill')}><T k="strong">{p.place === 'today' ? w.title : p.name}</T>{blocked(s, id) ? null : <T k="small" c="soft">{p.line}</T>}</View><T k="small" c="accent">Not on yet</T></View>
      <About id={id} small />
      {blocked(s, id) ? <Invite onJoined={add} bare /> : <View style={x('row wrap gap-10')}><Btn kind="quiet" label="Put it in" testID="cmo-put" onPress={add} /><Btn kind="line" label="Leave it off" testID="cmo-leave" onPress={() => put({ trying: null })} /></View>}
    </Rise>
  );
}

function Change() {
  const { go, put } = useApp(), { x } = useLook();
  return (
    <Page title="Arrange Today" line="Take things away where you see them, or bring them back from the shelf below Today.">
      <Btn kind="quiet" label="Open Today to arrange it" testID="cmo-open-arrange" style={x('start')} onPress={() => { put({ arranging: true }); go('today'); }} />
    </Page>
  );
}

const asked = { notices: 'unasked' } as const;
export const v1: Version = {
  n: 1, title: '1. Standard: arrange Today itself', skin: 'standard', Today, screens: { change: Change }, tone: ({ screen, extra }) => (screen === 'today' && extra.arranging ? 'quiet' : 'paper'),
  setting: { title: 'Arrange Today', line: 'Take parts away, or bring them back' },
  WayOut: ({ id }) => <OwnPage id={id} off={`Take ${part(id).name} away`} on="Bring it back" />,
  states: {
    start: () => ({ s: start(NORMAL, asked) }),
    change: () => ({ s: start(NORMAL, asked), extra: { arranging: true } }),
    look: () => ({ s: start(NORMAL, asked), extra: { arranging: true, trying: 'body' } }),
    off: () => ({ s: start(NOTHING, asked) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { notices: 'no' }), extra: { arranging: true } }),
    later: () => ({ s: start(NOTHING, asked), extra: { arranging: true, trying: 'food' } }),
  },
};
