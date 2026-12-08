// Krone für den Spitzenreiter: ein elbischer Reif (nosta = elbisch „Geburtstag“) im Bauhaus-Stil.
// Zwei geschwungene, gekreuzte Goldbögen, in der Mitte eine Spitze mit blauem Stein, offene Spiralen an den Enden.
import Svg, { Circle, G, Path } from 'react-native-svg';
import { C } from './theme';

const BANDS = [
  'M8 12 Q40 38 72 12', // unterer Bogen
  'M9 22 Q24 4 40 27 Q56 4 71 22', // zwei Schwünge, die sich in der Mitte zur Spitze treffen
  'M8 12 C3 12 2 5 7 4 C11 3 12 8 9 9', // Spirale links
  'M72 12 C77 12 78 5 73 4 C69 3 68 8 71 9', // Spirale rechts
];

export default function Crown({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size * 2} height={size} viewBox="0 0 80 40">
      <G stroke={C.ink} strokeWidth={4.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {BANDS.map((d) => <Path key={d} d={d} />)}
      </G>
      <G stroke={C.gold} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {BANDS.map((d) => <Path key={d} d={d} />)}
      </G>
      {/* Mittelspitze mit Stein */}
      <Path d="M40 27 L35 14 L40 1.5 L45 14 Z" fill={C.gold} stroke={C.ink} strokeWidth={1.8} strokeLinejoin="round" />
      <Circle cx={40} cy={14} r={2.8} fill={C.mint} stroke={C.ink} strokeWidth={1.3} />
    </Svg>
  );
}
