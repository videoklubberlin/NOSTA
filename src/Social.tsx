// Tipp-Kasten (was haben die anderen getippt?) und ewige Rangliste.
// Aufgedeckt wird ein Tag erst, wenn alle der Gruppe fertig sind oder der Tag (Berliner Zeit) vorbei ist.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { loadAllResults, PlayerResult } from './backend';
import type { Guess } from './game';
import { Group, Player } from './players';
import { C, R } from './theme';


export function useAllResults(group: string) {
  const [all, setAll] = useState<PlayerResult[] | null | 'loading'>('loading');
  useEffect(() => {
    let alive = true;
    setAll('loading');
    const load = () => loadAllResults(group).then((r) => { if (alive) setAll(r); });
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [group]);
  return all;
}

export function isRevealed(day: string, todayIso: string, all: PlayerResult[], members: Player[]) {
  if (day < todayIso) return true;
  return members.every((p) => all.some((r) => r.day === day && r.player === p && r.finished));
}

const ageOn = (birth: string, day: string) => parseInt(day, 10) - parseInt(birth, 10);

function tip(g?: Guess) {
  if (!g || g.leftApp) return '–';
  if (g.whoDis) return 'Who dis?';
  if (g.age == null) return '?';
  return `${g.age}${g.alive === false ? ' †' : g.alive == null ? ' ?' : ''}`;
}
const ptsColor = (p?: number) => (p === 4 ? C.flame : p === 2 ? C.mint : p === 1 ? C.gold : C.grey);

export function TipsBox({ day, title, todayIso, all, player, group }: {
  day: string; title: string; todayIso: string; all: PlayerResult[] | null | 'loading'; player: Player | null; group: Group;
}) {
  const PLAYERS = group.members;
  if (all === 'loading') return <View style={s.card}><Text style={s.h2}>{title}</Text><Text style={s.small}>Lade …</Text></View>;
  if (all === null) return <View style={s.card}><Text style={s.h2}>{title}</Text><Text style={s.small}>Gerade keine Verbindung zur Datenbank. Die Tipps der anderen erscheinen, sobald sie wieder da ist.</Text></View>;
  const rs = all.filter((r) => r.day === day);
  const byP = (p: Player) => rs.find((r) => r.player === p);
  const revealed = isRevealed(day, todayIso, all, PLAYERS);

  if (!revealed) {
    return (
      <View style={s.card}>
        <Text style={s.h2}>{title}</Text>
        <Text style={s.small}>Wird aufgedeckt, sobald alle gespielt haben, spätestens um Mitternacht.</Text>
        <View style={s.statusRow}>
          {PLAYERS.map((p) => {
            const r = byP(p);
            const st = r?.finished ? 'fertig' : r ? 'spielt' : 'offen';
            return (
              <View key={p} style={[s.pill, r?.finished && { backgroundColor: C.ink, borderColor: C.ink }]}>
                <Text style={[s.pillName, r?.finished && { color: '#fff' }]}>{p}{p === player ? ' (du)' : ''}</Text>
                <Text style={[s.pillSt, r?.finished && { color: '#fff' }]}>{st}</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  const people = rs.find((r) => r.people?.length)?.people ?? [];
  const totals = PLAYERS.map((p) => ({ p, total: byP(p)?.total ?? null })).sort((a, b) => (b.total ?? -1) - (a.total ?? -1));

  return (
    <View style={s.card}>
      <Text style={s.h2}>{title}</Text>
      <View style={s.totals}>
        {totals.map((t, i) => (
          <View key={t.p} style={[s.totalBox, i === 0 && t.total != null && { backgroundColor: C.flame }]}>
            <Text style={[s.totalName, i === 0 && t.total != null && { color: '#fff' }]}>{t.p}</Text>
            <Text style={[s.totalNum, i === 0 && t.total != null && { color: '#fff' }]}>{t.total ?? '–'}</Text>
          </View>
        ))}
      </View>
      {people.length === 0 && <Text style={s.small}>Für diesen Tag gibt es keine Tipps.</Text>}
      {people.map((pp, i) => (
        <View key={pp.id} style={[s.pRow, i > 0 && s.line]}>
          <View style={s.pHead}>
            <Text style={s.pName} numberOfLines={1}>{pp.name}</Text>
            <Text style={s.pTruth}>{ageOn(pp.birth, day)}{pp.death ? ' †' : ''}</Text>
          </View>
          <View style={s.tips}>
            {PLAYERS.map((p) => {
              const r = byP(p);
              // Position dieser Person in der Runde des Spielers (falls sich die Auswahl unterscheidet)
              const j = r?.people?.length ? r.people.findIndex((x) => x.id === pp.id) : i;
              const pts = j >= 0 ? r?.points?.[j] : undefined;
              return (
                <View key={p} style={s.tipCell}>
                  <Text style={s.tipWho}>{p}</Text>
                  <Text style={s.tipVal}>{r && j >= 0 ? tip(r.guesses?.[j]) : '–'}</Text>
                  <Text style={[s.tipPts, { color: ptsColor(pts) }]}>{r && j >= 0 ? `+${pts ?? 0}` : ''}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

export function Eternal({ all, todayIso, player, group }: { all: PlayerResult[] | null | 'loading'; todayIso: string; player: Player | null; group: Group }) {
  const list = Array.isArray(all) ? all : [];
  const rows = group.members.map((p) => {
    let pts = group.start[p] ?? 0;
    let days = 0;
    for (const r of list) {
      if (r.player !== p || r.day < group.from || !isRevealed(r.day, todayIso, list, group.members)) continue;
      pts += Number(r.total) || 0; days++;
    }
    return { p, pts, days };
  }).sort((a, b) => b.pts - a.pts);
  return (
    <View style={s.card}>
      <Text style={s.h2}>Ewige Rangliste · {group.name}</Text>
      {all === null && <Text style={s.small}>Gerade keine Verbindung zur Datenbank, neue Runden fehlen hier noch.</Text>}
      {rows.map((r, i) => (
        <View key={r.p} style={[s.row, i > 0 && s.line]}>
          <Text style={s.rank}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.rowName}>{r.p}{r.p === player ? ' (du)' : ''}</Text>
            <Text style={s.rowSub}>{group.start[r.p] ? `Season Zero ${group.start[r.p]}` : 'Start 0'}{r.days ? ` + ${r.days} ${r.days === 1 ? 'Runde' : 'Runden'} in der App` : ''}</Text>
          </View>
          <Text style={s.rowPts}>{r.pts}</Text>
        </View>
      ))}
      <Text style={s.small}>Ein Tag zählt, sobald er aufgedeckt ist.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 18, marginBottom: 14, borderWidth: 0 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink, marginBottom: 4 },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 6 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: { flex: 1, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 10, alignItems: 'center' },
  pillName: { fontSize: 15, fontWeight: '600', color: C.ink },
  pillSt: { fontSize: 12, color: C.soft, marginTop: 2 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 8 },
  totalBox: { flex: 1, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 10, alignItems: 'center' },
  totalName: { fontSize: 14, fontWeight: '600', color: C.berry },
  totalNum: { fontSize: 28, fontWeight: '600', color: C.ink },
  pRow: { paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: C.line },
  pHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  pName: { flex: 1, fontSize: 16, fontWeight: '600', color: C.ink },
  pTruth: { fontSize: 16, fontWeight: '600', color: C.flame },
  tips: { flexDirection: 'row', gap: 6, marginTop: 6 },
  tipCell: { flex: 1, backgroundColor: 'rgba(21,21,21,0.04)', borderRadius: R.key, paddingVertical: 6, alignItems: 'center' },
  tipWho: { fontSize: 11, color: C.soft, fontWeight: '700' },
  tipVal: { fontSize: 15, fontWeight: '600', color: C.ink },
  tipPts: { fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rank: { width: 28, fontSize: 18, fontWeight: '600', color: C.flame },
  rowName: { fontSize: 16, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 13, color: C.soft, marginTop: 2 },
  rowPts: { fontSize: 26, fontWeight: '600', color: C.ink },
});
