// Runde Medaillen im Bauhaus-Stil: farbige Scheibe, weißes oder schwarzes Symbol.
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { badgeDef, type BadgeId } from './badgeRules';
import { C } from './theme';

const W = '#fff';
const BG: Record<BadgeId, string> = {
  gekroent: C.mint, jahresgast: C.ink, kaiser: C.ink,
  punktlandung: C.green, zweistellig: C.mint, douze: C.ink, hattrick: C.green, hellseher: C.mint, bestatter: C.gold,
  thronraeuber: C.gold, dauerregent: C.ink, stammgast: C.flame,
  oscar: C.ink, grammy: C.ink, emmy: C.mint, fussball: C.green, meisterschale: C.green, wmpokal: C.green, verdienstkreuz: C.ink,
  olympia: C.mint, nobel: C.ink, formel1: C.flame, uno: C.mint, grabstein: C.ink, royal: C.flame, rocknroll: C.ink, komik: C.gold,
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
      return <SvgText x={20} y={28.5} fontSize={23} fontWeight="700" fill={C.gold} textAnchor="middle">12</SvgText>;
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
    case 'oscar':
      // Statuette: Kopf, Körper mit verschränkten Armen, Sockel
      return (
        <G fill={C.gold}>
          <Circle cx={20} cy={8.5} r={2.8} />
          <Path d="M17 12h6l-.8 6 .8 1-.8 9h-4.4l-.8-9 .8-1Z" />
          <Rect x={15} y={29} width={10} height={2.5} rx={0.6} />
          <Rect x={13.5} y={31.5} width={13} height={3.5} rx={0.8} />
        </G>
      );
    case 'grammy':
      // Grammophon: Trichter, Arm, Kasten
      return (
        <G>
          <Path d="M14 22 30 8q3 6 0 12Z" fill={C.gold} />
          <Path d="M14 22h4" stroke={C.gold} strokeWidth={2.2} strokeLinecap="round" />
          <Rect x={9} y={24} width={22} height={9} rx={1.5} fill={C.gold} />
          <Rect x={11} y={22} width={18} height={2.5} rx={1} fill={W} />
        </G>
      );
    case 'emmy':
      // geflügelte Figur mit Kugel
      return (
        <G fill={C.gold}>
          <Circle cx={20} cy={8} r={4} fill="none" stroke={C.gold} strokeWidth={1.8} />
          <Path d="M20 13 8 9l7 9Z" />
          <Path d="M20 13l12-4-7 9Z" />
          <Path d="M18.5 13h3l1 15h-5Z" />
          <Rect x={14} y={28} width={12} height={6} rx={1} />
        </G>
      );
    case 'fussball':
      // Ball: Fünfeck in der Mitte, angeschnittene Fünfecke am Rand
      return (
        <G>
          <Defs><ClipPath id="ball"><Circle cx={20} cy={20} r={13} /></ClipPath></Defs>
          <Circle cx={20} cy={20} r={13} fill={W} />
          <G clipPath="url(#ball)" fill={C.ink}>
            <Path d="M20.00 15.00 L24.76 18.45 L22.94 24.05 L17.06 24.05 L15.24 18.45Z" />
            <Path d="M24.88 13.29 L23.35 8.59 L27.35 5.69 L31.34 8.59 L29.82 13.29Z M27.89 22.56 L31.89 19.66 L35.88 22.56 L34.36 27.26 L29.42 27.26Z M20.00 28.30 L23.99 31.20 L22.47 35.90 L17.53 35.90 L16.01 31.20Z M12.11 22.56 L10.58 27.26 L5.64 27.26 L4.12 22.56 L8.11 19.66Z M15.12 13.29 L10.18 13.29 L8.66 8.59 L12.65 5.69 L16.65 8.59Z" />
          </G>
          <Circle cx={20} cy={20} r={13} fill="none" stroke={C.ink} strokeWidth={1.4} />
        </G>
      );
    case 'meisterschale':
      return (
        <G>
          <Circle cx={20} cy={20} r={13.5} fill="#D9D4CC" stroke={C.ink} strokeWidth={1.2} />
          <Circle cx={20} cy={20} r={9} fill="none" stroke={C.soft} strokeWidth={1.2} />
          <Circle cx={20} cy={20} r={4.5} fill={C.gold} stroke={C.soft} strokeWidth={1} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <Circle key={a} cx={20 + 11.3 * Math.cos((a * Math.PI) / 180)} cy={20 + 11.3 * Math.sin((a * Math.PI) / 180)} r={1} fill={C.mint} />)}
        </G>
      );
    case 'wmpokal':
      // Pokal: Weltkugel oben, schmaler geschwungener Körper, grüne Ringe am Sockel
      return (
        <G>
          <Circle cx={20} cy={10.5} r={6.5} fill={C.gold} />
          <Path d="M13.5 10.5h13M20 4c-3 4-3 9 0 13M20 4c3 4 3 9 0 13" stroke={C.green} strokeWidth={1} fill="none" />
          <Path d="M15 15q1 6 3 9l-1 4h6l-1-4q2-3 3-9q-5 4-10 0Z" fill={C.gold} />
          <Rect x={15} y={28} width={10} height={6} rx={1} fill={C.gold} />
          <Rect x={15} y={29.5} width={10} height={1.2} fill={C.green} />
          <Rect x={15} y={32} width={10} height={1.2} fill={C.green} />
        </G>
      );
    case 'verdienstkreuz':
      // Tatzenkreuz in Rot mit Goldrand und Adler-Mitte
      return (
        <G>
          <Path d="M20 20 14 6h12Z M20 20l14-6v12Z M20 20l6 14H14Z M20 20 6 26V14Z" fill={C.flame} stroke={C.gold} strokeWidth={1.4} strokeLinejoin="round" />
          <Circle cx={20} cy={20} r={4.2} fill={C.gold} stroke={C.ink} strokeWidth={1} />
        </G>
      );
    case 'olympia':
      return (
        <G>
          <Path d="M13 4h5l2 10 2-10h5l-4 15h-6Z" fill={C.flame} />
          <Circle cx={20} cy={25} r={9} fill={C.gold} stroke={W} strokeWidth={1.5} />
          <SvgText x={20} y={29} fontSize={11} fontWeight="700" fill={C.ink} textAnchor="middle">1</SvgText>
        </G>
      );
    case 'nobel':
      // Medaille mit Lorbeer
      return (
        <G>
          <Circle cx={20} cy={20} r={9} fill={C.gold} />
          <Circle cx={20} cy={20} r={6.5} fill="none" stroke={C.ink} strokeWidth={0.8} />
          <G fill={C.gold}>
            {[0, 1, 2, 3].map((i) => <Path key={'l' + i} d={`M${9.5 - i * 0.3} ${27 - i * 5}q-4-1-3-5q4 1 3 5Z`} />)}
            {[0, 1, 2, 3].map((i) => <Path key={'r' + i} d={`M${30.5 + i * 0.3} ${27 - i * 5}q4-1 3-5q-4 1-3 5Z`} />)}
          </G>
        </G>
      );
    case 'formel1':
      // Zielflagge
      return (
        <G>
          <Rect x={10} y={7} width={2.4} height={27} rx={1} fill={W} />
          <Rect x={12.4} y={8} width={18} height={12} fill={W} />
          {[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5].map((c) => ((r + c) % 2 === 0 ? <Rect key={`${r}${c}`} x={12.4 + c * 3} y={8 + r * 4} width={3} height={4} fill={C.ink} /> : null)))}
        </G>
      );
    case 'uno':
      // hellblaue Flagge mit weißem Kranz und Weltkugel
      return (
        <G>
          <Rect x={8} y={6} width={2.2} height={29} rx={1} fill={W} />
          <Rect x={10.2} y={8} width={23} height={16} rx={1} fill="#5B92E5" stroke={W} strokeWidth={1} />
          <Circle cx={21.7} cy={16} r={3.6} fill="none" stroke={W} strokeWidth={1.1} />
          <Path d="M18.1 16h7.2M21.7 12.4v7.2" stroke={W} strokeWidth={0.8} />
          <Path d="M16.5 14q-.5 4 2.5 6.5M26.9 14q.5 4-2.5 6.5" stroke={W} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'grabstein':
      // goldener Grabstein mit Kreuz
      return (
        <G>
          <Rect x={7} y={31} width={26} height={3} rx={1} fill={C.soft} />
          <Path d="M11 32V15a9 9 0 0 1 18 0v17Z" fill={C.gold} stroke={W} strokeWidth={1} />
          <Path d="M20 12v13M16 16.5h8" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" />
        </G>
      );
    case 'royal':
      // Diadem
      return (
        <G>
          <Path d="M8 27q12-6 24 0l-1.5-11-4.5 5-6-11-6 11-4.5-5Z" fill={C.gold} stroke={C.ink} strokeWidth={1.2} strokeLinejoin="round" />
          <Circle cx={20} cy={10} r={2} fill={C.mint} />
          <Circle cx={20} cy={21} r={2.2} fill={C.mint} stroke={C.ink} strokeWidth={0.8} />
          <Circle cx={13} cy={22.5} r={1.3} fill={W} />
          <Circle cx={27} cy={22.5} r={1.3} fill={W} />
        </G>
      );
    case 'rocknroll':
      // E-Gitarre schräg
      return (
        <G transform="rotate(40 20 20)">
          <Rect x={18.6} y={3} width={2.8} height={17} fill={C.gold} />
          <Rect x={17.5} y={1.5} width={5} height={4} rx={1} fill={W} />
          <Path d="M20 18q-8-2-8 7q0 9 8 9q8 0 8-9q0-9-8-7Z" fill={C.flame} stroke={C.gold} strokeWidth={1.2} />
          <Rect x={16} y={25} width={8} height={2} fill={C.ink} />
        </G>
      );
    case 'komik':
      // Clownsnase mit Lachen
      return (
        <G>
          <Circle cx={20} cy={17} r={7} fill={C.flame} />
          <Circle cx={17.5} cy={14.5} r={1.8} fill={W} opacity={0.8} />
          <Path d="M10 26q10 9 20 0" stroke={C.ink} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'gekroent':
      return <G>{crown(C.gold)}<Circle cx={20} cy={24} r={2} fill={C.flame} /></G>;
    case 'jahresgast':
      // Kalenderblatt mit 365
      return (
        <G>
          <Rect x={8} y={9} width={24} height={24} rx={2} fill={W} />
          <Rect x={8} y={9} width={24} height={7} rx={2} fill={C.flame} />
          <Rect x={12} y={6} width={2.5} height={6} rx={1} fill={C.gold} />
          <Rect x={25.5} y={6} width={2.5} height={6} rx={1} fill={C.gold} />
          <SvgText x={20} y={29} fontSize={11} fontWeight="700" fill={C.ink} textAnchor="middle">365</SvgText>
        </G>
      );
    case 'kaiser':
      // große Krone mit Kreuz und Juwelen
      return (
        <G>
          <Path d="M7 31 9 13l6 7 5-13 5 13 6-7 2 18Z" fill={C.gold} />
          <Path d="M20 2v5M17.5 4.5h5" stroke={C.gold} strokeWidth={2} strokeLinecap="round" />
          <Rect x={7} y={28} width={26} height={4} rx={1} fill={C.gold} stroke={C.ink} strokeWidth={0.8} />
          <Circle cx={14} cy={30} r={1.2} fill={C.flame} /><Circle cx={20} cy={30} r={1.2} fill={C.mint} /><Circle cx={26} cy={30} r={1.2} fill={C.flame} />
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
      // unbeschriebenes Blatt mit Eselsohr
      return (
        <G>
          <Path d="M12 7h12l5 5v21H12Z" fill={W} />
          <Path d="M24 7v5h5" fill={C.grey} stroke={C.soft} strokeWidth={0.8} strokeLinejoin="round" />
        </G>
      );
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
        {badgeDef(id)?.kind === 'goat' && <Circle cx={20} cy={20} r={18.6} fill="none" stroke={C.gold} strokeWidth={1.6} />}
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
