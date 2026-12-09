// Runde Medaillen im Bauhaus-Stil: farbige Scheibe, weißes oder schwarzes Symbol.
import { Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { BadgeId } from './badgeRules';
import { C } from './theme';

const W = '#fff';
const BG: Record<BadgeId, string> = {
  punktlandung: C.green, zweistellig: C.mint, douze: C.gold, hattrick: C.green, hellseher: C.mint, bestatter: C.gold,
  thronraeuber: C.gold, dauerregent: C.ink, stammgast: C.flame,
  nulpoints: C.ink, lebendig: C.soft, lazarus: C.ink, jahrhundert: C.flame, whodis: C.soft, fahnenflucht: C.ink, geteilt: C.soft,
};

const crown = (fill: string) => <Path d="M8 29 10 13l6.5 7L20 9l3.5 11L30 13l2 16Z" fill={fill} />;

function Symbol({ id }: { id: BadgeId }) {
  switch (id) {
    case 'punktlandung':
      return <G stroke={W} strokeWidth={3} fill="none"><Circle cx={20} cy={20} r={11} /><Path d="M20 3v8M20 29v8M3 20h8M29 20h8" /><Circle cx={20} cy={20} r={3.5} fill={W} stroke="none" /></G>;
    case 'zweistellig':
      return <SvgText x={20} y={26.5} fontSize={17} fontWeight="700" fill={W} textAnchor="middle">10+</SvgText>;
    case 'douze':
      return <SvgText x={20} y={28.5} fontSize={23} fontWeight="700" fill={C.ink} textAnchor="middle">12</SvgText>;
    case 'hattrick':
      return <G fill={W}><Circle cx={10} cy={20} r={4.5} /><Circle cx={20} cy={20} r={4.5} /><Circle cx={30} cy={20} r={4.5} /></G>;
    case 'hellseher':
      return <G><Path d="M20 6 34 31H6Z" fill="none" stroke={W} strokeWidth={2.8} strokeLinejoin="round" /><Path d="M12 23q8-8 16 0q-8 6-16 0Z" fill={W} /><Circle cx={20} cy={22.5} r={2.6} fill={C.mint} /></G>;
    case 'bestatter':
      return <Path d="M17.5 6h5v8h7v5h-7v15h-5V19h-7v-5h7Z" fill={C.ink} />;
    case 'thronraeuber':
      return <G>{crown(C.ink)}<Path d="M22.5 11l-6 10h5l-3.5 9 8-12h-5l3-7Z" fill={C.flame} stroke={C.gold} strokeWidth={1} /></G>;
    case 'dauerregent':
      return <G><G transform="translate(0 -4) scale(1 0.7) translate(0 2)">{crown(C.gold)}</G><SvgText x={20} y={35} fontSize={13} fontWeight="700" fill={W} textAnchor="middle">7</SvgText></G>;
    case 'stammgast':
      // Stammtisch-Schild wie in der Kneipe: Ständer mit Knauf, darauf das Schild
      return (
        <G>
          <Rect x={10} y={33} width={20} height={2.5} rx={1} fill={C.ink} />
          <Rect x={18.8} y={8} width={2.4} height={26} fill={C.ink} />
          <Circle cx={20} cy={7} r={2.6} fill={C.gold} stroke={C.ink} strokeWidth={1.2} />
          <Rect x={7} y={12} width={26} height={14} rx={2} fill={C.gold} stroke={C.ink} strokeWidth={1.6} />
          <SvgText x={20} y={18.2} fontSize={5.6} fontWeight="700" fill={C.ink} textAnchor="middle">STAMM</SvgText>
          <SvgText x={20} y={24} fontSize={5.6} fontWeight="700" fill={C.ink} textAnchor="middle">TISCH</SvgText>
        </G>
      );
    case 'nulpoints':
      return <SvgText x={20} y={30.5} fontSize={28} fontWeight="700" fill={W} textAnchor="middle">0</SvgText>;
    case 'lebendig':
      return <G><Path d="M10 34V17a10 10 0 0 1 20 0v17Z" fill={C.bg} /><Path d="M11.5 24h5l2-5 3 10 2-5h5" stroke={C.flame} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" /></G>;
    case 'lazarus':
      return (
        <G fill={C.gold}>
          <Rect x={6} y={30} width={28} height={3} rx={1} fill={C.soft} />
          <Rect x={15} y={18} width={11} height={13} rx={2} />
          <Rect x={15} y={8} width={2.6} height={12} rx={1.3} />
          <Rect x={18.2} y={6} width={2.6} height={13} rx={1.3} />
          <Rect x={21.4} y={7} width={2.6} height={12} rx={1.3} />
          <Rect x={24.4} y={10} width={2.4} height={10} rx={1.2} />
          <Path d="M15 24l-4-5.5a1.6 1.6 0 0 1 2.6-1.8L16 20Z" />
        </G>
      );
    case 'jahrhundert':
      return <G transform="rotate(-30 20 20)"><Path d="M12 7h16M12 33h16" stroke={W} strokeWidth={3} strokeLinecap="round" /><Path d="M14 8h12q0 8-6 12q6 4 6 12H14q0-8 6-12q-6-4-6-12Z" fill="none" stroke={W} strokeWidth={2.4} strokeLinejoin="round" /><Path d="M16 31h8q-1-5-4-7q-3 2-4 7Z" fill={C.gold} /></G>;
    case 'whodis':
      return <SvgText x={20} y={31} fontSize={30} fontWeight="700" fill={W} textAnchor="middle">?</SvgText>;
    case 'fahnenflucht':
      return <G><Rect x={11} y={6} width={2.6} height={29} rx={1.2} fill={W} /><Path d="M13.6 8q5-3 9 0t9 0v12q-5 3-9 0t-9 0Z" fill={W} /></G>;
    case 'geteilt':
      return <G fill="none" stroke={W} strokeWidth={3}><Circle cx={15} cy={20} r={9} /><Circle cx={25} cy={20} r={9} /></G>;
  }
}

export default function BadgeIcon({ id, size = 54, count = 0, locked = false }: { id: BadgeId; size?: number; count?: number; locked?: boolean }) {
  if (locked) {
    return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderStyle: 'dashed', borderColor: C.grey }} />;
  }
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Circle cx={20} cy={20} r={20} fill={BG[id]} />
        <Symbol id={id} />
      </Svg>
      {count > 1 && (
        // kleine Zahl unten rechts, außerhalb der Scheibe, damit das Symbol frei bleibt
        <View style={{ position: 'absolute', right: -Math.max(5, size * 0.14), bottom: -Math.max(2, size * 0.04), backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 2.5, borderWidth: 1, borderColor: C.bg }}>
          <Text style={{ color: '#fff', fontSize: Math.max(7, Math.round(size * 0.16)), lineHeight: Math.max(9, Math.round(size * 0.2)), fontWeight: '700' }}>{count}</Text>
        </View>
      )}

    </View>
  );
}
