// 10. Whole setups, side by side. You choose what you came for, not parts: only lifting, lifting and steadiness, a coach,
// company. Each setup is compared with the one you have, and your own is saved. Learned from a camera's custom modes.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_TITLE, MOVES, Page, StartButton, useApp, type Version } from '../app';
import { blocked, changed, EVERYTHING, isOn, levelsWith, listed, NORMAL, NOTHING, noticesAWeek, part, PARTS, start, tabsOf, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Rise, T, Tap, useLook, useOpen } from '../ui';

type Setup = { id: string; name: string; line: string; level: Levels; mine?: true };
const SETUPS: readonly Setup[] = [
  { id: 'only', name: 'Only lifting', line: 'The workout and its history.', level: NOTHING },
  { id: 'steady', name: 'Lifting, steadily', line: 'A nudge on lifting days and something small in between.', level: levelsWith(['reminders', 'snacks']) },
  { id: 'coached', name: 'With a coach', line: 'Someone to ask, and a page each Sunday.', level: levelsWith(['coach', 'reports', 'reminders']) },
  { id: 'company', name: 'With company', line: 'A small group, by invitation.', level: levelsWith(['community', 'reminders']) },
  { id: 'came', name: 'As Form came', line: 'What everyone starts with.', level: NORMAL },
  { id: 'everything', name: 'Everything', line: 'All seven parts.', level: EVERYTHING },
];
const same = (a: Levels, b: Levels) => changed(a, b).length === 0;
const useSetups = () => { const { s, extra, put } = useApp(), own = (extra.own as readonly Setup[] | undefined) ?? [], all = [...own, ...SETUPS]; return { all, own, now: all.find((v) => same(v.level, s.level)) ?? null, save: (name: string) => put({ own: [{ id: `own${own.length}`, name, line: 'Saved by you.', level: s.level, mine: true }, ...own.filter((v) => v.name !== name)] }), was: (extra.was as string | undefined) ?? 'As Form came' }; };

function Today() {
  const { s, act, open, go } = useApp(), { x } = useLook(), { now } = useSetups(), pieces = todayPieces(s);
  return (
    <Page back={false} tight foot={<StartButton />}>
      <View style={x('row between gap-8')}>
        <Tap testID="cmo-setup" label={`Setup: ${now?.name ?? 'Your own'}. Change`} onPress={() => { act({ type: 'settle' }); go('change'); }} style={x('row gap-8 minh-46 px-16 r-23 bg-quiet shrink')}><T k="note" c="soft">Setup</T><T k="note" style={x('shrink')}>{now?.name ?? 'Your own'}</T><Icon name="chevrons-left-right" s={18} c="soft" /></Tap><Gear />
      </View>
      {s.last ? <Changed text={s.last.text} note={s.last.parts.some((id) => !isOn(s, id)) ? 'Everything saved is kept.' : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-2 pt-4')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T></View>
      <View style={x('row base gap-6 wrap')}><T k="big">11</T><T k="strong">sets in about 35 minutes</T></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={x('ml--g mr--g')} contentContainerStyle={x('gap-8 px-g')}>{MOVES.map((m) => <View key={m.name} style={x('bg-quiet r-18 px-16 py-12')}><T k="strong">{m.name}</T><T k="small" c="soft">{`${m.sets} × ${m.reps} · ${m.kg} kg`}</T></View>)}</ScrollView>
      <View style={x('gap-2 pt-4')}>{pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row gap-14 minh-54')}><Icon name={part(p.id).icon} c="accent" /><View style={x('fill')}><T k="strong">{pieceWords(p.id).title}</T><T k="small" c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</View>
    </Page>
  );
}

function Setups() {
  const { s, act, go, put, extra, size } = useApp(), { x, skin, calm } = useLook(), { all, now, was, save } = useSetups(), pager = useRef<ScrollView | null>(null), wide = Math.min(size.width, 402) - skin.gutter * 2 - 24, step = wide + 12;
  const first = Math.max(0, all.findIndex((v) => v.id === (extra.at ?? 'only'))), [at, setAt] = useState(first), shown = all[at] ?? all[0], diff = changed(s.level, shown.level), here = diff.length === 0;
  useEffect(() => { const id = setTimeout(() => pager.current?.scrollTo({ x: first * step, animated: false }), 30); return () => clearTimeout(id); /* Opens on its first setup, once. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const to = (i: number) => { setAt(i); pager.current?.scrollTo({ x: i * step, animated: !calm }); };
  const use = () => { put({ was: now?.name ?? 'Your own setup' }); act({ type: 'all', level: shown.level, text: `Now: ${shown.name}.` }); go('today'); };
  const needsInvite = diff.includes('community') && shown.level.community !== 'off' && blocked(s, 'community');
  return (
    <View style={x('fill')}>
      <Page title="Setups" tight foot={<Btn label={here ? 'You have this one' : needsInvite ? 'Use it without Community' : `Use “${shown.name}”`} disabled={here || (needsInvite && diff.length === 1)} testID="cmo-use" onPress={use} />}>
        <ScrollView ref={pager} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" scrollEventThrottle={32} style={x('ml--g mr--g')} contentContainerStyle={x('gap-12 px-g')}
          onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / step); if (i !== at && all[i]) setAt(i); }}>
          {all.map((v, i) => {
            const on = PARTS.filter((p) => v.level[p.id] !== 'off'), n = noticesAWeek({ ...s, level: v.level, access: { ...s.access, notices: 'yes' } });
            return (
              <Tap key={v.id} role="radio" on={i === at} testID={`cmo-setup-${v.id}`} label={`${v.name}. ${v.line}`} onPress={() => to(i)} style={[x(`r-24 p-18 gap-10 ${i === at ? 'bg-deep' : 'bg-quiet'}`), { width: wide }]}>
                <View style={x('row between gap-8')}><T k="title">{v.name}</T>{same(v.level, s.level) ? <T k="note" c="accent">Now</T> : null}</View>
                <T c="soft" style={x('minh-24')}>{v.line}</T>
                <View style={x('row base gap-6')}><T k="big">{String(tabsOf(v.level).length)}</T><T k="strong">tabs</T>{n ? <T k="strong" style={x('pl-12')}>up to</T> : null}<T k="big" style={x(n ? '' : 'pl-14')}>{String(n)}</T><T k="strong">{n === 1 ? 'notice a week' : 'notices a week'}</T></View>
                <T>{on.length ? listed(on.map((p) => p.name)) : 'Nothing else'}</T>
              </Tap>
            );
          })}
        </ScrollView>
        <View style={x('row mid gap-0')} accessibilityRole="radiogroup" accessibilityLabel="Setups">{all.map((v, i) => <Tap key={v.id} role="radio" on={i === at} label={v.name} onPress={() => to(i)} style={x('w-32 h-32 center mid')}><View style={x(`round h-8 ${i === at ? 'w-20 bg-ink' : 'w-8 bg-deep'}`)} /></Tap>)}</View>
        <Rise key={shown.id} style={x('gap-6')} testID="cmo-diff">
          <T k="note" c="soft">{here ? 'This is what you have now' : `Compared with ${now?.name ?? 'your own setup'}`}</T>
          {needsInvite ? <Invite /> : null}
          {diff.map((id) => <View key={id} style={x('row top gap-12')}><Icon name={shown.level[id] === 'off' ? 'minus' : 'plus'} s={18} c={shown.level[id] === 'off' ? 'soft' : 'accent'} /><View style={x('fill')}><T k="strong">{part(id).name}</T><T k="small" c="soft">{shown.level[id] === 'off' ? keptLine([id]) : part(id).shows}</T></View></View>)}
          {diff.includes('reminders') && shown.level.reminders !== 'off' && s.access.notices !== 'yes' ? <Needs id="reminders" /> : null}
        </Rise>
        <View style={x('row wrap gap-20')}><Btn kind="word" label="Change one part" testID="cmo-tune" onPress={() => go('tune')} />{now ? null : <Btn kind="word" label="Save mine as “This winter”" testID="cmo-save" onPress={() => save('This winter')} />}</View>
        {extra.was ? <T k="small" c="soft">{`Before this you had: ${was}.`}</T> : null}
      </Page>
    </View>
  );
}

/** One part at a time, for a setup of your own. */
function Tune() {
  const { s, act, extra } = useApp(), { x } = useLook(), { now, save } = useSetups(), { open, toggle } = useOpen((extra.row as string | undefined) ?? null);
  return (
    <Page title="Change one part" line={now ? `You start from “${now.name}”.` : 'This is a setup of your own.'} tight foot={now ? undefined : <Btn label="Save it as “This winter”" testID="cmo-save" onPress={() => save('This winter')} />}>
      {PARTS.map((p) => {
        const on = isOn(s, p.id);
        return (
          <View key={p.id} style={x('gap-6')}>
            <View style={x('row between gap-12 minh-52')}><Tap expanded={open === p.id} testID={`cmo-row-${p.id}`} label={`${p.name}. What it does`} onPress={() => toggle(p.id)} style={x('fill row gap-12 minh-44')}><Icon name={p.icon} c={on ? 'accent' : 'soft'} /><T k="strong" c={on ? 'ink' : 'soft'} style={x('shrink')}>{p.name}</T></Tap><Btn kind={on ? 'line' : 'quiet'} label={on ? 'Leave out' : 'Add'} testID={`cmo-flip-${p.id}`} onPress={() => (!on && blocked(s, p.id) ? toggle(p.id) : act({ type: 'set', part: p.id, level: on ? 'off' : 'on' }))} /></View>
            {s.last?.parts.length === 1 && s.last.parts[0] === p.id ? <Changed text={s.last.text} note={on ? undefined : keptLine([p.id])} onUndo={() => act({ type: 'undo' })} /> : null}
            {open === p.id ? <Rise style={x('gap-12 pb-8')}><About id={p.id} small />{blocked(s, p.id) ? <Invite onJoined={() => act({ type: 'set', part: p.id, level: 'on' })} /> : null}</Rise> : null}
            {p.id === 'reminders' && on && s.access.notices !== 'yes' ? <Needs id="reminders" /> : null}
          </View>
        );
      })}
    </Page>
  );
}

function WayOut({ id }: { id: PartId }) { return <OwnPage id={id} off="Leave it out of my setup" on="Add it to my setup" />; }
const asked = { notices: 'unasked' } as const;
export const v10: Version = {
  n: 10, title: '10. Clinical: whole setups, side by side', skin: 'clinical', Today, screens: { change: Setups, tune: Tune },
  setting: { title: 'Setups', line: 'Choose what you came for' }, WayOut,
  states: {
    start: () => ({ s: start(NORMAL, asked) }),
    change: () => ({ s: start(NORMAL, asked), screen: 'change' }),
    own: () => ({ s: start({ ...NOTHING, food: 'on', reminders: 'on' }), screen: 'tune' }),
    off: () => ({ s: start(NOTHING, asked) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start(NOTHING, { invite: 'no' }), screen: 'change', extra: { at: 'company' } }),
    later: () => ({ s: start(NOTHING, asked), screen: 'tune', extra: { row: 'food' } }),
  },
};
