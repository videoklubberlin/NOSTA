// Tipp-Kasten (was haben die anderen getippt?) und ewige Rangliste.
// Aufgedeckt wird ein Tag erst, wenn alle der Gruppe fertig sind oder der Tag (Berliner Zeit) vorbei ist.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { loadAllResults, PlayerResult } from './backend';
import type { Guess } from './game';
import { Group, GROUPS, GroupId, Player, shown } from './players';
import { C, ptsColor, R } from './theme';
import Crown from './Crown';
import { useKing } from './king';
import { About, aboutLine, loadAbout } from './about';
import { MiniBadges, ShameWall, useGroupBadges } from './Badges';
import { newest } from './badgeRules';


export function useAllResults(group: string) {
  const [all, setAll] = useState<PlayerResult[] | null | 'loading'>('loading');
  useEffect(() => {
    let alive = true;
    setAll('loading');
    // Verknüpfte Spieler (Robin aus MELLON, Nele aus LUSANERO): ihre Ergebnisse aus der Heimatgruppe ab Start dieser Gruppe.
    // Ein hier gespeicherter Eintrag (z. B. nachgetragen) hat Vorrang, die Heimatgruppe füllt nur fehlende Tage.
    const g = GROUPS[group as GroupId];
    const links = Object.entries(g?.linked ?? {}) as [Player, GroupId][];
    const homes = Array.from(new Set(links.map(([, h]) => h)));
    const load = () => Promise.all([loadAllResults(group), ...homes.map((h) => loadAllResults(h))]).then(([r, ...hs]) => {
      if (!alive) return;
      if (!r || !links.length) { setAll(r); return; }
      const extra = links.flatMap(([p, h]) => (hs[homes.indexOf(h)] ?? []).filter((x) => x.player === p && x.day >= g.from));
      const has = new Set(r.map((x) => `${x.player}|${x.day}`));
      setAll([...r, ...extra.filter((x) => !has.has(`${x.player}|${x.day}`))]);
    });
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
  if (!g || g.leftApp || g.age == null) return '–';
  return `${g.age}${g.alive === false ? '†' : g.alive == null ? '?' : ''}`;
}

// Kurzbeschreibungen der Promis (Beruf · bekannt durch) nachladen
function useAbout(ids: string[]) {
  const [about, setAbout] = useState<Record<string, About>>({});
  const key = [...new Set(ids)].sort().join(',');
  useEffect(() => {
    let alive = true;
    if (key) loadAbout(key.split(',')).then((a) => alive && setAbout(a));
    return () => { alive = false; };
  }, [key]);
  return about;
}

// Tabelle: Promis untereinander, Spieler nebeneinander. Vor der Auswertung nur die eigenen Tipps.
export function TipsBox({ day, title, todayIso, all, player, group }: {
  day: string; title: string; todayIso: string; all: PlayerResult[] | null | 'loading'; player: Player | null; group: Group;
}) {
  const king = useKing();
  const PLAYERS = group.members;
  const about = useAbout(Array.isArray(all) ? all.filter((r) => r.day === day).flatMap((r) => (r.people ?? []).map((x) => x.id)) : []);
  if (all === 'loading') return <View style={s.card}><Text style={s.h2}>{title}</Text><Text style={s.small}>Lade …</Text></View>;
  if (all === null) return <View style={s.card}><Text style={s.h2}>{title}</Text><Text style={s.small}>Gerade keine Verbindung zur Datenbank. Die Tipps erscheinen, sobald sie wieder da ist.</Text></View>;
  const rs = all.filter((r) => r.day === day);
  const kings = leaders(group, all, todayIso);
  const byP = (p: Player) => rs.find((r) => r.player === p);
  const revealed = isRevealed(day, todayIso, all, PLAYERS);
  const mine = player ? byP(player) : undefined;
  const iDone = !!mine?.finished; // wer selbst fertig ist, darf die Tipps der anderen sehen (echte Alter erst, wenn alle durch sind)
  const people = (revealed ? rs.find((r) => r.people?.length)?.people : mine?.people) ?? [];
  // Spalten: ich zuerst, dann die anderen
  const cols = [...shown(group)].sort((a, b) => (a === player ? -1 : b === player ? 1 : 0));
  // Ab 5 Spalten (Wohnzimmer) wird die Tabelle kompakter, damit sie aufs Handy passt
  const cpt = cols.length > 4;
  const cell = cpt ? s.mxCellS : null, wrap = cpt ? s.mxCellWrapS : null, truth = cpt ? s.mxTruthS : null, name = cpt ? s.mxNameS : null;

  return (
    <View style={s.card}>
      <Text style={s.h2}>{title}</Text>
      {!revealed && (
        <>
          <Text style={s.small}>{king ? 'Verkündet wird, sobald alle gespielt haben, spätestens wenn um Mitternacht die Glocken läuten.' : 'Ausgewertet wird, sobald alle gespielt haben, spätestens um Mitternacht.'}</Text>
          <View style={s.statusRow}>
            {PLAYERS.map((p) => {
              const r = byP(p);
              const st = r?.finished ? 'fertig' : r ? 'spielt' : 'offen';
              return (
                <View key={p} style={[s.pill, cpt && s.pillS, kings.includes(p) && { borderColor: C.gold, backgroundColor: 'rgba(232,163,23,0.18)' }, r?.finished && (kings.includes(p) ? { backgroundColor: C.gold, borderColor: C.gold } : { backgroundColor: C.ink, borderColor: C.ink })]}>
                  {kings.includes(p) && <View style={{ position: 'absolute', top: -13, left: 0, right: 0, alignItems: 'center' }} pointerEvents="none"><Crown size={16} /></View>}
                  <Text style={[s.pillName, r?.finished && { color: kings.includes(p) ? C.ink : '#fff' }]}>{p}</Text>
                  <Text style={[s.pillSt, r?.finished && { color: kings.includes(p) ? C.ink : '#fff' }]}>{st}</Text>
                </View>
              );
            })}
          </View>
        </>
      )}
      {people.length > 0 && (
        <View style={s.mx}>
          <View style={s.mxRow}>
            <Text style={[s.mxName, name, s.mxHead]}> </Text>
            <Text style={[s.mxTruth, truth, s.mxHead, cpt && s.mxHeadS]}>{revealed ? 'Echt' : ''}</Text>
            {cols.map((p) => <Text key={p} style={[s.mxCell, cell, s.mxHead, cpt && s.mxHeadS]} numberOfLines={1}>{p}</Text>)}
          </View>
          {people.map((pp, i) => (
            <View key={pp.id} style={s.line}>
            <View style={s.mxRow}>
              <View style={s.mxNameWrap}>
                <Text style={[s.mxNameTxt, name]} numberOfLines={2}>{pp.name}</Text>
              </View>
              <Text style={[s.mxTruth, truth, { fontWeight: '600' }]}>{revealed ? `${ageOn(pp.birth, day)}${pp.death ? '†' : ''}` : ''}</Text>
              {cols.map((p) => {
                const r = byP(p);
                const own = p === player;
                const j = r?.people?.length ? r.people.findIndex((x) => x.id === pp.id) : i;
                const g = r && j >= 0 ? r.guesses?.[j] : undefined;
                const pts = r && j >= 0 ? r.points?.[j] : undefined;
                if (!revealed && !own && !iDone) {
                  return <View key={p} style={[s.mxCellWrap, wrap]}><Text style={[s.mxCell, cell, { color: C.soft }]}>{g ? '✓' : '·'}</Text></View>;
                }
                const colored = revealed && !!r && j >= 0;
                return (
                  <View key={p} style={[s.mxCellWrap, wrap, colored && { backgroundColor: ptsColor(pts) }]}>
                    <Text style={[s.mxCell, cell, colored && { color: '#fff', fontWeight: '600' }]}>{tip(g)}{g?.whoDis ? '*' : ''}</Text>
                  </View>
                );
              })}
            </View>
            {/* Beschreibung als eigene Zeile über die ganze Breite, damit auf dem Handy nichts abgeschnitten wird */}
            {(() => { const t = aboutLine(about[pp.id], revealed ? pp.birth?.slice(0, 4) : ''); return t ? <Text style={s.mxAboutFull}>{t}</Text> : null; })()}
            </View>
          ))}
          {revealed && (
            <View style={[s.mxRow, s.mxTotalRow]}>
              <Text style={[s.mxName, name, { fontWeight: '600' }]}>Punkte</Text>
              <Text style={[s.mxTruth, truth]}> </Text>
              {cols.map((p) => <Text key={p} style={[s.mxCell, cell, { fontWeight: '700', fontSize: cpt ? 15 : 17 }]}>{byP(p)?.total ?? '–'}</Text>)}
            </View>
          )}
          <Text style={s.small}>
            {revealed ? 'Grün 4 Punkte · Blau 2 · Gelb 1 · Schwarz 0. † = verstorben, * = Who dis?' : iDone ? (king ? 'Eure Geschätztheit sind fertig und dürfen die Urteile des Volkes einsehen. Wahre Alter und Punkte folgen, sobald alle gespielt haben.' : 'Du bist fertig, also siehst du die Tipps der anderen. Echte Alter und Punkte kommen, sobald alle gespielt haben.') + ' – = noch nicht getippt, † = verstorben, * = Who dis?' : (king ? 'Die Urteile Eurer Geschätztheit. ✓ = das Volk hat schon getippt.' : 'Deine Tipps. ✓ = die anderen haben schon getippt.') + ' † = verstorben, * = Who dis?'}
          </Text>
        </View>
      )}
    </View>
  );
}

// Ewiger Punktestand je Spieler (Startwerte + aufgedeckte Runden), absteigend sortiert
export function standings(group: Group, all: PlayerResult[] | null | 'loading', todayIso: string) {
  const list = Array.isArray(all) ? all : [];
  return shown(group).map((p) => {
    let pts = group.start[p] ?? 0;
    let days = 0;
    for (const r of list) {
      if (r.player !== p || r.day < group.from || !isRevealed(r.day, todayIso, list, group.members)) continue;
      pts += Number(r.total) || 0; days++;
    }
    return { p, pts, days };
  }).sort((a, b) => b.pts - a.pts);
}
// Spitzenreiter: genau einer. Bei Gleichstand an der Spitze oder ohne Punkte bekommt niemand die Krone.
export function leaders(group: Group, all: PlayerResult[] | null | 'loading', todayIso: string): Player[] {
  // Gäste bekommen keine Krone
  const rows = standings(group, all, todayIso).filter((r) => group.members.includes(r.p));
  if (!rows.length || rows[0].pts <= 0) return [];
  if (rows.length > 1 && rows[1].pts === rows[0].pts) return [];
  return [rows[0].p];
}

export function Eternal({ all, todayIso, player, group }: { all: PlayerResult[] | null | 'loading'; todayIso: string; player: Player | null; group: Group }) {
  const king = useKing();
  const rows = standings(group, all, todayIso);
  const kings = leaders(group, all, todayIso);
  const badges = useGroupBadges(group, all, todayIso);
  return (
    <View style={s.card}>
      <Text style={s.h2}>{king ? 'Ewige Thronfolge' : 'Ewige Rangliste'} · {group.name}</Text>
      {all === null && <Text style={s.small}>Gerade keine Verbindung zur Datenbank, neue Runden fehlen hier noch.</Text>}
      {rows.map((r, i) => (
        <View key={r.p} style={[s.row, i > 0 && s.line]}>
          <Text style={s.rank}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View>
                {kings.includes(r.p) && <View style={{ position: 'absolute', top: -9, left: -2 }} pointerEvents="none"><Crown size={14} /></View>}
                <Text style={s.rowName}>{r.p}</Text>
              </View>
              {r.p === player && <Text style={s.rowName}> (du)</Text>}
              <MiniBadges list={newest(badges[r.p])} />
            </View>
            <Text style={s.rowSub}>Jahr 1{r.days ? ` + ${r.days} ${r.days === 1 ? 'Runde' : 'Runden'} in der App` : ''}</Text>
          </View>
          <Text style={s.rowPts}>{r.pts}</Text>
        </View>
      ))}
    </View>
  );
}

// Statistik (als Gag): nur aufgedeckte Runden, damit nichts verraten wird
export function Stats({ all, todayIso, group }: { all: PlayerResult[] | null | 'loading'; todayIso: string; group: Group }) {
  const king = useKing();
  if (!Array.isArray(all)) return null;
  const rev = all.filter((r) => isRevealed(r.day, todayIso, all, group.members));
  let n = 0, off = 0;
  const cnt: Record<number, number> = { 4: 0, 2: 0, 1: 0, 0: 0 };
  const per: Record<string, number> = Object.fromEntries(shown(group).map((p) => [p, 0]));
  for (const r of rev) {
    (r.guesses ?? []).forEach((g, i) => {
      const person = r.people?.[i];
      if (!person || !g || g.leftApp || g.age == null) return;
      const d = Math.abs(g.age - ageOn(person.birth, r.day));
      n++; off += d;
      if (r.player in per) per[r.player] += d;
      const pt = Number(r.points?.[i] ?? 0);
      cnt[pt] = (cnt[pt] ?? 0) + 1;
    });
  }
  if (!n) return null;
  // Kronen-Tage: wer nach jedem aufgedeckten Spieltag vorne lag
  const crownDays: Record<string, number> = Object.fromEntries(group.members.map((p) => [p, 0]));
  const revDays = Array.from(new Set(rev.map((r) => r.day))).filter((d) => d >= group.from).sort();
  for (const d of revDays) leaders(group, rev.filter((r) => r.day <= d), todayIso).forEach((p) => { crownDays[p]++; });
  const f = (x: number) => x.toLocaleString('de-DE');
  const worst = Object.entries(per).sort((a, b) => b[1] - a[1]);
  return (
    <View style={s.card}>
      <Text style={s.h2}>{king ? 'Königliche Statiste Liste' : 'Statiste Liste'}</Text>
      <Text style={s.statBig}>{f(n)} Geburtstage geschätzt</Text>
      <Text style={s.statBig}>{f(off)} Jahre daneben</Text>
      <Text style={s.small}>Im Schnitt {(off / n).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Jahre pro Tipp.</Text>
      <View style={s.totals}>
        {[4, 2, 1, 0].map((pt) => (
          <View key={pt} style={[s.totalBox, { borderColor: ptsColor(pt) }]}>
            <Text style={[s.totalName, { color: ptsColor(pt) }]}>{pt} {pt === 1 ? 'Punkt' : 'Punkte'}</Text>
            <Text style={s.totalNum}>{f(cnt[pt] ?? 0)}×</Text>
          </View>
        ))}
      </View>
      {revDays.length > 0 && (
        <View style={{ marginBottom: 6 }}>
          {Object.entries(crownDays).sort((a, b) => b[1] - a[1]).map(([p, d], i) => (
            <View key={p} style={[s.row, i > 0 && s.line]}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Crown size={18} /><Text style={s.rowName}>{p} trug die Krone</Text></View>
              <Text style={s.rowPts}>{d} {d === 1 ? 'Tag' : 'Tage'}</Text>
            </View>
          ))}
        </View>
      )}
      {worst.map(([p, y], i) => (
        <View key={p} style={[s.row, i > 0 && s.line]}>
          <Text style={[s.rowName, { flex: 1 }]}>{p} hat sich bereits verschätzt um</Text>
          <Text style={s.rowPts}>{f(y)} J.</Text>
        </View>
      ))}
      <ShameWall group={group} all={all} todayIso={todayIso} />
    </View>
  );
}

// Tagesleiste für die Startseite: heute und alle Tage mit Runden, zum Zurückblättern
export function DayStrip({ days, value, onChange, todayIso }: { days: string[]; value: string; onChange: (d: string) => void; todayIso: string }) {
  if (days.length < 2) return null;
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
      {days.map((d) => {
        const on = d === value;
        const dt = new Date(d + 'T12:00:00');
        return (
          <Pressable key={d} onPress={() => onChange(d)} style={[s.day, on && s.dayOn]}>
            <Text style={[s.dayWd, on && s.dayTxtOn]}>{d === todayIso ? 'Heute' : WD[dt.getDay()]}</Text>
            <Text style={[s.dayNum, on && s.dayTxtOn]}>{dt.getDate()}.{dt.getMonth() + 1}.</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  statBig: { fontSize: 22, fontWeight: '600', color: C.ink, marginTop: 6 },
  days: { gap: 8, paddingBottom: 12 },
  day: { width: 64, paddingVertical: 8, borderRadius: R.key, backgroundColor: C.card, alignItems: 'center' },
  dayOn: { backgroundColor: C.ink },
  dayWd: { fontSize: 12, color: C.soft, fontWeight: '600' },
  dayNum: { fontSize: 16, color: C.ink, fontWeight: '600' },
  dayTxtOn: { color: '#fff' },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 18, marginBottom: 14, borderWidth: 0 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink, marginBottom: 4 },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 6 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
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
  mx: { marginTop: 12 },
  mxRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 3 },
  mxTotalRow: { borderTopWidth: 1.5, borderTopColor: C.ink, marginTop: 2 },
  mxHead: { fontSize: 11, fontWeight: '700', color: C.soft, textTransform: 'uppercase', letterSpacing: 0.5 },
  mxName: { flex: 1, fontSize: 14, color: C.ink, paddingVertical: 4, paddingRight: 4 },
  mxNameWrap: { flex: 1, paddingVertical: 4, paddingRight: 4 },
  mxNameTxt: { fontSize: 14, color: C.ink },
  mxAbout: { fontSize: 11, color: C.soft, lineHeight: 14, marginTop: 1 },
  mxAboutFull: { fontSize: 11, color: C.soft, lineHeight: 14, marginTop: -2, marginBottom: 6 },
  mxTruth: { width: 40, fontSize: 15, color: C.ink, textAlign: 'center' },
  mxCellWrap: { width: 52, alignSelf: 'stretch', marginVertical: 2, borderRadius: R.key, justifyContent: 'center' },
  mxCell: { width: 52, fontSize: 15, color: C.ink, textAlign: 'center' },
  mxCellS: { width: 40, fontSize: 13 },
  mxCellWrapS: { width: 40 },
  mxTruthS: { width: 34, fontSize: 13 },
  mxNameS: { fontSize: 13 },
  mxHeadS: { fontSize: 9, letterSpacing: 0 },
  pillS: { flexGrow: 1, flexBasis: '30%' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rank: { width: 28, fontSize: 18, fontWeight: '600', color: C.flame },
  rowName: { fontSize: 16, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 13, color: C.soft, marginTop: 2 },
  rowPts: { fontSize: 26, fontWeight: '600', color: C.ink },
});
