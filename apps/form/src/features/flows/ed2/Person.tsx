// The person on iPhone and in tests. The live figure is WebGL2 and only runs on web (Person.web.tsx); until a native one
// exists the movement is described in words beside this space, so nothing is lost and no other drawing stands in for it.
import { View } from 'react-native';
import type { PersonProps } from './personProps';

export function Person({ label }: PersonProps) { return <View accessible accessibilityRole="image" accessibilityLabel={label} />; }
