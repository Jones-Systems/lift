import { Children, type ComponentProps } from 'react';
import type { Theme } from '../contract';
import { groupWords } from '../pace/groupWords';
import { Action as PlainAction, Type as PlainType } from '../pace/shared';

/** How a design says a line of group text. Pace has wording of its own. The other designs use it as written. */
export const said = (theme: Theme, text: string) => theme.id === 'pace' ? groupWords(text) : text;

/** Text in the design's own wording. */
export function Type({ children, ...props }: ComponentProps<typeof PlainType>) {
  const parts = Children.toArray(children);
  const plain = props.theme.id === 'pace' && parts.length > 0 && parts.every(part => typeof part === 'string' || typeof part === 'number');
  return <PlainType {...props}>{plain ? groupWords(parts.join('')) : children}</PlainType>;
}

export const Action = (props: ComponentProps<typeof PlainAction>) =>
  <PlainAction {...props} label={said(props.theme, props.label)} text={props.text && said(props.theme, props.text)} />;
