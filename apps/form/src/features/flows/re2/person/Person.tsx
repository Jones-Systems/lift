// The 3D person as a picture: on iPhone and in tests. The live person needs WebGL2 and is in Person.web.tsx.
import { Still } from './Still';
import type { PersonProps } from './props';

export function Person({ move, label, style }: PersonProps) { return <Still move={move} label={label} style={style} />; }
