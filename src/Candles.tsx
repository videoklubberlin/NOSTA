// Die drei Geburtstagskerzen der Mellon-Gruppe: schlichte Kerzen, nur Attribute auf den Flammen
// (runde Brille, braune Haartolle, Schnurrbart). Keine Gesichter.
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

const BODY = ['#D93A2B', '#E8A317', '#2C4F9E'];
const FLAME = '#F3A33B';
const INK = '#151515';

function Candle({ cx, color, kind }: { cx: number; color: string; kind: 'glasses' | 'quiff' | 'stache' }) {
  const fy = 44; // Flammenmitte
  return (
    <G>
      <Rect x={cx - 7} y={64} width={14} height={52} rx={2} fill={color} />
      <Line x1={cx} y1={58} x2={cx} y2={64} stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
      <Ellipse cx={cx} cy={fy} rx={9} ry={14} fill={FLAME} />
      {kind === 'glasses' && (
        <G stroke={INK} strokeWidth={1.5} fill="none">
          <Circle cx={cx - 5} cy={fy} r={4.2} />
          <Circle cx={cx + 5} cy={fy} r={4.2} />
          <Line x1={cx - 0.8} y1={fy} x2={cx + 0.8} y2={fy} />
          <Line x1={cx - 9.2} y1={fy - 0.5} x2={cx - 12} y2={fy - 2.5} />
          <Line x1={cx + 9.2} y1={fy - 0.5} x2={cx + 12} y2={fy - 2.5} />
        </G>
      )}
      {kind === 'quiff' && (
        <Path
          d={`M${cx - 9},${fy - 4} C${cx - 11},${fy - 18} ${cx - 1},${fy - 26} ${cx + 12},${fy - 22} C${cx + 6},${fy - 20} ${cx + 5},${fy - 15} ${cx + 9},${fy - 10} C${cx + 3},${fy - 13} ${cx - 3},${fy - 9} ${cx - 9},${fy - 4} Z`}
          fill="#7B4A2A"
        />
      )}
      {kind === 'stache' && (
        <Path
          d={`M${cx - 9},${fy + 5} C${cx - 7},${fy + 0.5} ${cx - 2},${fy + 0.5} ${cx},${fy + 2.5} C${cx + 2},${fy + 0.5} ${cx + 7},${fy + 0.5} ${cx + 9},${fy + 5} C${cx + 5},${fy + 5.5} ${cx + 2},${fy + 5} ${cx},${fy + 4} C${cx - 2},${fy + 5} ${cx - 5},${fy + 5.5} ${cx - 9},${fy + 5} Z`}
          fill="#4A2A1A"
        />
      )}
    </G>
  );
}

export default function Candles({ size = 110 }: { size?: number }) {
  return (
    <Svg width={size} height={size * (118 / 120)} viewBox="0 0 120 118" accessibilityLabel="Drei Kerzen mit Brille, Haartolle und Schnurrbart">
      <Candle cx={24} color={BODY[0]} kind="glasses" />
      <Candle cx={60} color={BODY[1]} kind="quiff" />
      <Candle cx={96} color={BODY[2]} kind="stache" />
    </Svg>
  );
}
