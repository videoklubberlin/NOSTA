// Spruch-Zähler (nur für Robin in der Redaktion): wie oft welcher Spruch bei wem kam.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { loadAllResults, PlayerResult } from './backend';
import { CATALOG, usageFrom } from './claims';
import { C, R } from './theme';

export default function LineCounter() {
  const [all, setAll] = useState<PlayerResult[] | null>(null);
  const [who, setWho] = useState('Alle');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    Promise.all(['mellon', 'lusanero', 'nitene'].map((g) => loadAllResults(g))).then((l) => setAll(l.flatMap((x) => x ?? [])));
  }, []);
  if (!all) return <View style={s.card}><Text style={s.h2}>Spruch-Zähler</Text><Text style={s.small}>Lade …</Text></View>;
  const players = ['Alle', ...Array.from(new Set(all.map((r) => r.player)))];
  const usage = usageFrom(all.filter((r) => who === 'Alle' || r.player === who).flatMap((r) => r.guesses ?? []));
  return (
    <View style={s.card}>
      <Text style={s.h2}>Spruch-Zähler</Text>
      <Text style={s.small}>Wie oft welcher Spruch schon kam. Jeder Spieler bekommt immer zuerst die, die er am seltensten gesehen hat. Gezählt wird ab dem 9.12.</Text>
      <View style={s.chips}>
        {players.map((p) => (
          <Pressable key={p} onPress={() => setWho(p)} style={[s.chip, who === p && s.chipOn]}><Text style={[s.chipTxt, who === p && { color: '#fff' }]}>{p}</Text></Pressable>
        ))}
      </View>
      {CATALOG.map((c) => {
        const counts = usage[c.key] ?? c.texts.map(() => 0);
        const used = counts.filter((n) => n > 0).length;
        const isOpen = open === c.key;
        return (
          <View key={c.key} style={s.cat}>
            <Pressable onPress={() => setOpen(isOpen ? null : c.key)} style={s.catHead}>
              <Text style={s.catName}>{c.label}</Text>
              <Text style={s.catSub}>{used} von {c.texts.length} benutzt {isOpen ? '▲' : '▼'}</Text>
            </Pressable>
            {isOpen && c.texts.map((t, i) => ({ t, n: counts[i] ?? 0 })).sort((a, b) => b.n - a.n).map(({ t, n }, i) => (
              <View key={i} style={s.row}>
                <Text style={[s.n, n === 0 && { color: C.soft }]}>{n}×</Text>
                <Text style={s.t}>{t}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 18, marginBottom: 14 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  chip: { borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingHorizontal: 12, paddingVertical: 5 },
  chipOn: { backgroundColor: C.ink },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.ink },
  cat: { borderTopWidth: 1, borderTopColor: C.line },
  catHead: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  catName: { fontSize: 15, fontWeight: '600', color: C.ink },
  catSub: { fontSize: 13, color: C.soft },
  row: { flexDirection: 'row', gap: 8, paddingVertical: 3 },
  n: { width: 30, fontSize: 13, fontWeight: '700', color: C.ink },
  t: { flex: 1, fontSize: 13, color: C.ink },
});
