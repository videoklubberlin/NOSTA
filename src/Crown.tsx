// Krone für den Spitzenreiter: geometrisch im Bauhaus-Stil (Gelb, Schwarz, Rot/Blau)
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from './theme';

export default function Crown({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.82} viewBox="0 0 44 36">
      <Path d="M4 13 L13 22 L22 8 L31 22 L40 13 L36 30 L8 30 Z" fill={C.gold} stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
      <Rect x={8} y={30} width={28} height={4} fill={C.ink} />
      <Circle cx={4} cy={10} r={3.5} fill={C.flame} stroke={C.ink} strokeWidth={2} />
      <Circle cx={22} cy={5} r={3.5} fill={C.mint} stroke={C.ink} strokeWidth={2} />
      <Circle cx={40} cy={10} r={3.5} fill={C.flame} stroke={C.ink} strokeWidth={2} />
    </Svg>
  );
}
