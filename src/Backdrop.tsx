// Hintergrund: weiche Farbwolken (Gradient Blur) und feine Bauhaus-Bögen.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

// gold = Spitzenreiter-Modus: alles in Gold
export default function Backdrop({ gold = false }: { gold?: boolean }) {
  const c = gold ? ['#E8A317', '#F3C95A', '#D4A017', '#FFD966'] : ['#F08A4B', '#8FB3E8', '#F2A7BE', '#F3C95A'];
  const arcs = Array.from({ length: 14 }, (_, i) => 30 + i * 9);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="xMidYMin slice" viewBox="0 0 400 900">
        <Defs>
          <RadialGradient id="b1" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c[0]} stopOpacity="0.75" />
            <Stop offset="1" stopColor={c[0]} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="b2" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c[1]} stopOpacity="0.7" />
            <Stop offset="1" stopColor={c[1]} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="b3" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c[2]} stopOpacity="0.6" />
            <Stop offset="1" stopColor={c[2]} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="b4" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c[3]} stopOpacity="0.55" />
            <Stop offset="1" stopColor={c[3]} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="330" cy="70" r="210" fill="url(#b1)" />
        <Circle cx="40" cy="260" r="230" fill="url(#b2)" />
        <Circle cx="250" cy="300" r="170" fill="url(#b3)" />
        <Circle cx="360" cy="640" r="240" fill="url(#b4)" />
        <Circle cx="20" cy="820" r="220" fill="url(#b2)" />
        <G stroke="#151515" strokeOpacity={0.11} strokeWidth={1.2} fill="none">
          {arcs.map((r) => <Path key={r} d={`M${400 - r},0 A${r},${r} 0 0 0 400,${r}`} />)}
          {arcs.map((r) => <Path key={`b${r}`} d={`M0,${900 - r} A${r},${r} 0 0 1 ${r},900`} />)}
        </G>
      </Svg>
    </View>
  );
}
