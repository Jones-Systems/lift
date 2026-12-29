// 8. On the body, in one calm tone. The arrangement of version 2 with the person nearer and partly past the edge of the screen.
// The page is paper until the exercise begins; then pale sage fills it, and the numbers stand free in larger letters.
import { Calm, useFlow } from './kit';
import { OnTheBody } from './v2';

export function V8() { const { s } = useFlow(); return <Calm on={s.screen === 'work'}><OnTheBody close /></Calm>; }
