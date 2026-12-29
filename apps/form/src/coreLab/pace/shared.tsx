import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import type { Theme } from '../contract';
import { Icon } from '../../features/shared/icons';
import { Action as PlainAction, Back as PlainBack, Type as PlainType } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Button, p, Txt } from './kit';
import { Tap } from './motion';
import { previewText } from './textSize';

/** Text and buttons for pages that every design shares. Pace draws them with its own controls. */
const roles = { display: 'display', title: 'title', body: 'body', strong: 'strong', caption: 'small' } as const;
const kinds = { primary: 'primary', outline: 'soft', tonal: 'soft', quiet: 'plain' } as const;

export function Type(props: ComponentProps<typeof PlainType>) {
  const { theme, role = 'body', color, style, children } = props;
  return theme.id === 'pace' ? <Txt role={roles[role]} color={color} style={style}>{children}</Txt> : <PlainType {...props} />;
}

export function Action(props: ComponentProps<typeof PlainAction>) {
  const { theme, kind = 'primary', label, text, icon, onPress, disabled, testID, hint, fill } = props;
  return theme.id === 'pace'
    ? <Button kind={kinds[kind]} label={label} text={text} icon={icon} onPress={onPress} disabled={disabled} testID={testID} hint={hint} grow={fill} />
    : <PlainAction {...props} />;
}

/** The way back at the top of a page, with the words beside the arrow. */
export function Back(props: ComponentProps<typeof PlainBack>) {
  const { theme, label = 'Back', onPress } = props;
  return theme.id === 'pace'
    ? <Tap label={label} onPress={onPress} style={s.back}><Icon name="chevron-left" size={p.size.icon} color={p.theme.ink} /><Txt role="strong">{label}</Txt></Tap>
    : <PlainBack {...props} />;
}

/** The least height and width of anything to tap. Pace asks for a little more than the other designs. */
export const roomy = (theme: Theme) => theme.id === 'pace' && s.roomy;

/** How large the text is drawn, with the size a preview link asks for in Pace. */
export const useTypeScale = (theme: Theme) => useStudioFontScale() * (theme.id === 'pace' ? previewText : 1);

const s = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch, minWidth: p.size.touch, paddingRight: p.space.m, flexShrink: 1 },
  roomy: { minHeight: p.size.touch, minWidth: p.size.touch },
});
