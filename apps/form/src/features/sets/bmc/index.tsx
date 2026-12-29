// Movement check by camera: ten takes. This set runs in the browser only (it draws the live 3D person with WebGL2); on a
// phone build and in tests the page says so instead of failing.
import { Text, View } from 'react-native';

export function SetBmcGallery() {
  return <View testID="set-bmc-gallery"><Text>Movement check by camera: ten takes. Open this page in a browser.</Text></View>;
}
