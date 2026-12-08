// Krone für den Spitzenreiter: ein elbischer Reif (nosta = elbisch „Geburtstag“) im Bauhaus-Stil.
// Gekreuzte Goldbögen mit Spiralen, darauf drei goldene Geburtstagskerzen; die mittlere trägt den blauen Stein.
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { C } from './theme';

const BANDS = [
  'M8 12 Q40 38 72 12', // unterer Bogen
  'M9 22 Q24 4 40 27 Q56 4 71 22', // zwei Schwünge, die sich in der Mitte treffen
  'M8 12 C3 12 2 5 7 4 C11 3 12 8 9 9', // Spirale links
  'M72 12 C77 12 78 5 73 4 C69 3 68 8 71 9', // Spirale rechts
];
const FLAME = '#F3A33B';

function Candle({ x, y0, h, w = 5 }: { x: number; y0: number; h: number; w?: number }) {
  const t = y0 - h;
  return (
    <G stroke={C.ink} strokeLinejoin="round" strokeLinecap="round">
      <Rect x={x - w / 2} y={t} width={w} height={h} rx={1} fill={C.gold} strokeWidth={1.5} />
      <Line x1={x} y1={t} x2={x} y2={t - 2.5} strokeWidth={1.2} />
      <Path d={`M${x} ${t - 11} C${x + 3.6} ${t - 6} ${x + 3} ${t - 2.5} ${x} ${t - 2.5} C${x - 3} ${t - 2.5} ${x - 3.6} ${t - 6} ${x} ${t - 11} Z`} fill={FLAME} strokeWidth={1.3} />
    </G>
  );
}

// size = Höhe des Reifs; die Kerzen ragen nach oben über die Box hinaus (negativer Rand), damit bestehende Platzierungen passen.
export default function Crown({ size = 22 }: { size?: number }) {
  const extra = size * 0.4;
  return (
    <Svg width={size * 2} height={size + extra} viewBox="0 -16 80 56" style={{ marginTop: -extra }}>
      <G stroke={C.ink} strokeWidth={4.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {BANDS.map((d) => <Path key={d} d={d} />)}
      </G>
      <G stroke={C.gold} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {BANDS.map((d) => <Path key={d} d={d} />)}
      </G>
      <Candle x={24} y0={14} h={9} />
      <Candle x={56} y0={14} h={9} />
      <Candle x={40} y0={24} h={17} w={6} />
      <Circle cx={40} cy={20} r={2.8} fill={C.mint} stroke={C.ink} strokeWidth={1.3} />
    </Svg>
  );
}
