import { type ReactNode } from 'react';
import { View } from 'react-native';
import { useApp, useTheme, useTight } from '../app';
import { lettering } from '../lettering.tokens';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { shadow } from '../parts/paint';
import { Page, Switch, T, Tap } from '../parts/ui';
import { base, palettes } from '../theme.tokens';
import { versions } from './Choose';
import { settings as s } from './settings.tokens';

/** Two or three plain choices side by side; the chosen one is filled, never only tinted. */
export function Options<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: { value: V; label: string }[]; onChange: (value: V) => void }) {
  const { c, shape, composed } = useTheme();
  const round = { borderRadius: composed ? shape.chip : shape.chip + 6 };
  return <View role="radiogroup" aria-label={label} style={[s.options, round, { backgroundColor: composed ? c.edge + '80' : c.sunk, borderRadius: round.borderRadius + 4 }]}>
    {options.map(o => <View key={o.value} style={base.fill}><Tap role="radio" checked={o.value === value} label={o.label} onPress={() => onChange(o.value)}
      style={[s.option, round, o.value === value && { backgroundColor: c.action }]}>
      <T role="label" center color={o.value === value ? c.onAction : c.ink}>{o.label}</T>
    </Tap></View>)}
  </View>;
}
function Chapter({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  const { c, composed, shape, shadow: lift } = useTheme();
  return <View style={[s.chapter, !composed && [s.tray, shape.panel, { backgroundColor: c.raised }, shadow(lift.raised)]]}>
    <T role="heading" accessibilityRole="header">{title}</T>
    <T tone="soft" style={s.about}>{about}</T>
    {children}
  </View>;
}
function Toggle({ title, about, on, onChange }: { title: string; about?: string; on: boolean; onChange: (on: boolean) => void }) {
  return <View style={s.toggle}><View style={base.grow}><T role="label">{title}</T>{about && <T role="note" tone="soft">{about}</T>}</View><Switch label={title} on={on} onChange={onChange} /></View>;
}

/** Four choices that never touch one another, then the smaller comforts. */
export function Settings() {
  const { state: { settings, live }, send, go } = useApp();
  const { c, composed, shape, shadow: lift } = useTheme();
  const set = (patch: Partial<typeof settings>) => send({ type: 'settings', patch });
  const { figure } = settings, tight = useTight();
  const hidden = settings.arrangement.filter(x => !x.shown).length;
  return <Page back title="Settings">
    <T role="title" accessibilityRole="header">Make it yours</T>
    <T tone="soft" style={s.intro}>Four separate choices. Changing one leaves the others alone, and {live ? 'your workout carries on.' : 'your history and plan stay as they are.'}</T>
    <View style={composed ? s.chapters : s.chaptersFriendly}>
      <Chapter title="Version" about="How Form looks, moves and speaks.">
        <Tap label={'Version: ' + versions[settings.look].name + '. Change it'} onPress={() => go('choose')} testID="settings-version"
          style={[s.current, shape.panel, { backgroundColor: composed ? c.raised : c.deep }, shadow(lift.raised)]}>
          {!tight && <View style={s.covers} aria-hidden>
            {(['friendly', 'composed'] as const).map(look => <View key={look} style={[s.cover, shape.small, look === settings.look ? s.coverB : s.coverA, { backgroundColor: palettes[look].action, zIndex: look === settings.look ? 1 : 0 }, shadow(lift.raised)]}>
              <T role="heading" color={palettes[look].onAction} style={{ fontFamily: lettering[look === 'composed' ? 'formal' : 'casual'].display }}>{look === 'composed' ? 'F' : 'f'}</T>
            </View>)}
          </View>}
          <View style={base.grow}><T role="subheading">{versions[settings.look].name}</T><T role="note" tone="soft">See the versions side by side</T></View>
          <Icon name="next" color={c.soft} />
        </Tap>
      </Chapter>
      <Chapter title="Detail" about="How many numbers you see. It never changes your workout.">
        <Options label="Detail" value={settings.detail} onChange={detail => set({ detail })} options={[{ value: 'basic', label: 'Basic' }, { value: 'advanced', label: 'Advanced' }]} />
        <View style={[s.example, shape.small, { backgroundColor: composed ? c.raised : c.accentWash }]}>
          <T role="note" tone="soft">A set will read</T>
          <T role="subheading">10 repetitions, 35 lb</T>
          {settings.detail === 'advanced' && <T>2 left in reserve · est. max 47 lb · last time 10 × 30 lb</T>}
        </View>
      </Chapter>
      <Chapter title="Exercise figure" about="The figure that shows each movement, always from the side.">
        <View style={[s.figure, tight && s.figureTight]}>
          <View style={[s.plate, shape.panel, { backgroundColor: composed ? c.sunk : c.deep }, shadow('0 1px 0 #FFFFFF66 inset')]}>
            {figure.shown ? <Figure move="goblet-squat" size={148} edge={composed ? c.sunk : c.deep} /> : <T role="note" tone="soft" center>Written steps only</T>}
          </View>
          <View style={tight ? undefined : base.grow}>
            <Toggle title="Show it" on={figure.shown} onChange={shown => set({ figure: { ...figure, shown } })} />
            <Toggle title="Let it move" on={figure.moving} onChange={moving => set({ figure: { ...figure, moving } })} />
          </View>
        </View>
        <Options label="Figure color" value={figure.shade} onChange={shade => set({ figure: { ...figure, shade } })} options={[{ value: 'color', label: 'In color' }, { value: 'ink', label: 'In ink' }]} />
      </Chapter>
      <Chapter title="Your arrangement" about="What is on Today, and in what order. It stays yours in every version.">
        <Tap label="Arrange Today" onPress={() => go('arrange')} style={[s.current, shape.panel, { backgroundColor: composed ? c.raised : c.deep }, shadow(lift.raised)]}>
          <View style={[s.mini, shape.small, { backgroundColor: c.sunk }]} aria-hidden>
            {settings.arrangement.filter(x => x.shown).slice(0, 5).map(x => <View key={x.id} style={[x.id === 'workout' ? s.miniDeep : s.miniBar, { backgroundColor: x.id === 'workout' ? c.action : c.edge }]} />)}
          </View>
          <View style={base.grow}><T role="subheading">Arrange Today</T><T role="note" tone="soft">{hidden ? `${settings.arrangement.length - hidden} sections shown, ${hidden} put away` : `All ${settings.arrangement.length} sections shown`}</T></View>
          <Icon name="next" color={c.soft} />
        </Tap>
      </Chapter>
      <Chapter title="Comforts" about="Small things that work in every version.">
        <View style={s.blockGap}>
          <View style={s.stack}><T role="label">Text size</T>
            <Options label="Text size" value={settings.textSize} onChange={textSize => set({ textSize })} options={[{ value: 'standard', label: 'Standard' }, { value: 'large', label: 'Large' }, { value: 'largest', label: 'Largest' }]} /></View>
          <View style={s.stack}><T role="label">Lettering</T>
            <Options label="Lettering" value={settings.lettering} onChange={value => set({ lettering: value })} options={[{ value: 'match', label: 'Match' }, { value: 'formal', label: 'Formal' }, { value: 'casual', label: 'Casual' }]} />
            <T role="note" tone="soft">Match uses the lettering made for your version.</T></View>
          <Toggle title="Calm motion" about="Pages change without turning, and marks appear in place." on={settings.calm} onChange={calm => set({ calm })} />
          <Toggle title="Ask before big changes" about="Before ending a workout early or removing something." on={settings.confirm} onChange={confirm => set({ confirm })} />
        </View>
      </Chapter>
    </View>
  </Page>;
}
