// The companies' own logos, unchanged. Where each came from is in README.md.
import { Image, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { brand, part } from './tokens';
import type { Provider } from './ways';

/** Google's own button picture with its outline out of sight, so the G keeps its size, colors and white ground. */
function Google({ box }: { box: number }) {
  const all = box * (part.googlePill / part.googleMark), out = (box - all) / 2;
  return <View style={{ width: box, height: box, borderRadius: box, overflow: 'hidden' }}><Image source={require('./assets/google-pill-light.png')} style={{ width: all, height: all, marginLeft: out, marginTop: out }} accessible={false} /></View>;
}
/** As tall as the button, with Apple's own room around it, so it is never cropped or padded. */
const Apple = ({ tall }: { tall: number }) => <Svg width={tall} height={tall} viewBox="6 6 44 44"><Path fill={brand.apple} d="M28.2226562,20.3846154 C29.0546875,20.3846154 30.0976562,19.8048315 30.71875,19.0317864 C31.28125,18.3312142 31.6914062,17.352829 31.6914062,16.3744437 C31.6914062,16.2415766 31.6796875,16.1087095 31.65625,16 C30.7304687,16.0362365 29.6171875,16.640178 28.9492187,17.4494596 C28.421875,18.06548 27.9414062,19.0317864 27.9414062,20.0222505 C27.9414062,20.1671964 27.9648438,20.3121424 27.9765625,20.3604577 C28.0351562,20.3725366 28.1289062,20.3846154 28.2226562,20.3846154 Z M25.2929688,35 C26.4296875,35 26.9335938,34.214876 28.3515625,34.214876 C29.7929688,34.214876 30.109375,34.9758423 31.375,34.9758423 C32.6171875,34.9758423 33.4492188,33.792117 34.234375,32.6325493 C35.1132812,31.3038779 35.4765625,29.9993643 35.5,29.9389701 C35.4179688,29.9148125 33.0390625,28.9122695 33.0390625,26.0979021 C33.0390625,23.6579784 34.9140625,22.5588048 35.0195312,22.474253 C33.7773438,20.6382708 31.890625,20.5899555 31.375,20.5899555 C29.9804688,20.5899555 28.84375,21.4596313 28.1289062,21.4596313 C27.3554688,21.4596313 26.3359375,20.6382708 25.1289062,20.6382708 C22.8320312,20.6382708 20.5,22.5950413 20.5,26.2911634 C20.5,28.5861411 21.3671875,31.013986 22.4335938,32.5842339 C23.3476562,33.9129053 24.1445312,35 25.2929688,35 Z" /></Svg>;
/** Blue round logo with a white f. The f is an opening in Meta's drawing, so white lies behind it. */
const Facebook = ({ box }: { box: number }) => <Svg width={box} height={box} viewBox="0 0 1365.34 1365.34"><Circle cx={682.67} cy={682.67} r={660} fill={brand.facebookLetter} /><Path fill={brand.facebook} d="M1365.33,682.67C1365.33,305.64 1059.69,0 682.67,0C305.64,0 0,305.64 0,682.67C0,1023.41 249.64,1305.83 576,1357.04L576,880L402.67,880L402.67,682.67L576,682.67L576,532.27C576,361.17 677.92,266.67 833.85,266.67C908.54,266.67 986.67,280 986.67,280L986.67,448L900.58,448C815.78,448 789.33,500.62 789.33,554.61L789.33,682.67L978.67,682.67L948.4,880L789.33,880L789.33,1357.04C1115.69,1305.83 1365.33,1023.41 1365.33,682.67Z" /></Svg>;

export function Logo({ of, box, tall }: { of: Provider; box: number; /** Height of the button. */ tall: number }) { return of === 'google' ? <Google box={box} /> : of === 'apple' ? <Apple tall={tall} /> : <Facebook box={box} />; }
