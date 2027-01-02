// A picture of one workout for outside Form. Shown only: nothing is ever posted or sent.
import type { Common } from './shared';
import type { Alias, SharedWorkout } from './model';
import { Words } from './lettering';
import { Frame } from './DirectoryFrame';

export type OutsideStart = 'photo' | 'list' | 'more' | 'send';
export function OutsideShare({ theme, back }: Common & { workout: SharedWorkout; name?: Alias; start?: OutsideStart; back(): void }) {
  return <Frame theme={theme} back={back} testID="share-outside"><Words theme={theme} role="title">Share outside Form</Words></Frame>;
}
