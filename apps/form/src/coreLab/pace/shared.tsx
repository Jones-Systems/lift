import type { ComponentProps } from 'react';
import type { Theme } from '../contract';
import { Action as PlainAction, Type as PlainType } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Button, Txt } from './kit';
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

/** How large the text is drawn, with the size a preview link asks for in Pace. */
export const useTypeScale = (theme: Theme) => useStudioFontScale() * (theme.id === 'pace' ? previewText : 1);
