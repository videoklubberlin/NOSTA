// Medaillen in der App: Vitrine (Startseite), Fenster für neue Medaillen, kleine Medaillen in der Rangliste, Schandmauer.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { loadBadgesSeen, markBadgesSeen } from './backend';
import type { PlayerResult } from './backend';
import { BadgeId, BADGES, badgeDef, computeBadges, Earned } from './badgeRules';
import BadgeIcon from './BadgeIcon';
import type { Group, Player } from './players';
import { shown } from './players';
import { isRevealed, leaders } from './Social';
import { C, R } from './theme';
import { FameId, useFame } from './fame';

// Medaillen gibt es für Runden ab diesem Tag (davor wird nichts rückwirkend verliehen)
export const BADGES_FROM = '2026-12-10';

// Medaillen aller Spieler einer Gruppe, nur aus aufgedeckten Runden
export function groupBadges(group: Group, all: PlayerResult[] | null | 'loading', todayIso: string, fame: Record<string, FameId[]> = {}): Record<string, Earned[]> {
  if (!Array.isArray(all)) return {};
  const rev = all.filter((r) => isRevealed(r.day, todayIso, all, group.members));
  // Kronenträger nach jedem Spieltag: aus allen Runden (sonst stimmt der Punktestand nicht), verliehen wird ab BADGES_FROM
  const days = Array.from(new Set(rev.map((r) => r.day))).filter((d) => d >= group.from).sort();
  const crowns = [{ day: '', kings: leaders(group, [], todayIso) }, ...days.map((d) => ({ day: d, kings: leaders(group, rev.filter((r) => r.day <= d), todayIso) }))];
  return computeBadges(group, rev.filter((r) => r.day >= BADGES_FROM), crowns, BADGES_FROM, fame);
}

export function useGroupBadges(group: Group, all: PlayerResult[] | null | 'loading', todayIso: string) {
  // Nur Personen, deren Alter jemand ab BADGES_FROM exakt getroffen hat, brauchen ihre Wikipedia-Kategorien
  const ids = Array.isArray(all)
    ? all.filter((r) => r.day >= BADGES_FROM).flatMap((r) => (r.people ?? []).filter((_, i) => Number(r.points?.[i]) === 4).map((p) => p.id))
    : [];
  const fame = useFame(ids);
  return useMemo(() => groupBadges(group, all, todayIso, fame), [group, all, todayIso, fame]);
}

const fmtDay = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.`;

// Kleine Medaillen neben dem Namen in der Rangliste
export function MiniBadges({ list }: { list: Earned[] }) {
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginLeft: 8 }}>
      {list.map((b) => <BadgeIcon key={b.id} id={b.id} size={22} />)}
    </View>
  );
}

// Vitrine: alle Medaillen eines Spielers, fehlende als graue Umrisse. Antippen zeigt die Regel.
export function Vitrine({ group, all, todayIso, player }: { group: Group; all: PlayerResult[] | null | 'loading'; todayIso: string; player: Player | null }) {
  const badges = useGroupBadges(group, all, todayIso);
  const people = shown(group);
  const [who, setWho] = useState<Player>(player && people.includes(player) ? player : people[0]);
  const [open, setOpen] = useState<BadgeId | null>(null);
  if (!Array.isArray(all)) return null;
  const mine = badges[who] ?? [];
  const has = (id: BadgeId) => mine.find((b) => b.id === id);
  const sel = open ? badgeDef(open) : null;
  const selHas = open ? has(open) : undefined;
  // Ehrenmedaillen: Sobald jemand aus der Gruppe sie hat, wird verraten, wofür und für wen
  const holders = open && sel?.kind === 'ehre'
    ? people.flatMap((p) => { const e = (badges[p] ?? []).find((b) => b.id === open); return e ? [{ p, e }] : []; })
    : [];
  const section = (kind: 'goat' | 'ruhm' | 'schande' | 'ehre', label: string) => (
    <View style={{ marginTop: 12 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.grid}>
        {BADGES.filter((b) => b.kind === kind).map((b) => {
          const e = has(b.id);
          return (
            <Pressable key={b.id} onPress={() => setOpen(open === b.id ? null : b.id)} style={[s.slot, open === b.id && s.slotOn]} accessibilityLabel={b.name}>
              <BadgeIcon id={b.id} size={46} count={e?.count ?? 0} locked={!e} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
  return (
    <View style={s.card}>
      <Text style={s.h2}>Vitrine · {group.name}</Text>
      <View style={s.who}>
        {people.map((p) => (
          <Pressable key={p} onPress={() => setWho(p)} style={[s.pill, who === p && s.pillOn]}>
            <Text style={[s.pillTxt, who === p && { color: '#fff' }]}>{p}</Text>
          </Pressable>
        ))}
      </View>
      {todayIso < BADGES_FROM && <Text style={s.small}>Ab morgen werden Medaillen verliehen. Gezählt wird ab der Runde vom 10.12.</Text>}
      <Text style={s.small}>{who === player ? 'Du hast' : `${who} hat`} {mine.length} von {BADGES.length} Medaillen.</Text>
      {section('goat', 'GOAT')}
      {section('ruhm', 'Ruhm')}
      {section('ehre', 'Ehrenmedaillen')}
      {section('schande', 'Schande')}
      {sel ? (
        <View style={s.info}>
          <Text style={s.infoName}>{sel.name}{selHas && selHas.count > 1 ? ` ×${selHas.count}` : ''}</Text>
          <Text style={s.infoRule}>{sel.kind === 'ehre' && !holders.length ? 'Wofür es die gibt, bleibt geheim.' : sel.rule}</Text>
          {holders.map(({ p, e }) => (
            <Text key={p} style={s.infoFor}>
              <Text style={{ fontWeight: '600' }}>{p}</Text>{e.for?.length ? `: ${e.for.map((x) => `${x.name} (${fmtDay(x.day)})`).join(', ')}` : ''}
            </Text>
          ))}
          {!selHas && <Text style={s.small}>{holders.length ? `${who} hat sie noch nicht.` : 'Noch nicht geholt.'}</Text>}
        </View>
      ) : (
        <Text style={s.small}>Graue Umrisse sind noch zu holen. Antippen zeigt mehr. Ehrenmedaillen verraten erst, wofür es sie gibt, wenn jemand sie geholt hat.</Text>
      )}
    </View>
  );
}

// Schandmauer (in der Statistik): wie oft wer welche Schande-Medaille geholt hat
export function ShameWall({ group, all, todayIso }: { group: Group; all: PlayerResult[] | null | 'loading'; todayIso: string }) {
  const badges = useGroupBadges(group, all, todayIso);
  const rows = shown(group)
    .map((p) => ({ p, list: (badges[p] ?? []).filter((b) => badgeDef(b.id).kind === 'schande') }))
    .filter((r) => r.list.length)
    .sort((a, b) => b.list.reduce((n, x) => n + x.count, 0) - a.list.reduce((n, x) => n + x.count, 0));
  if (!rows.length) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={s.wallTitle}>Schandmauer</Text>
      {rows.map((r, i) => (
        <View key={r.p} style={[s.wallRow, i > 0 && s.line]}>
          <Text style={s.wallName}>{r.p}</Text>
          <View style={s.wallBadges}>
            {r.list.map((b) => <BadgeIcon key={b.id} id={b.id} size={30} count={b.count} />)}
          </View>
        </View>
      ))}
    </View>
  );
}

// Fenster für neu verdiente Medaillen. Jede Medaille poppt nur einmal auf: Sobald das Fenster erscheint,
// gilt sie als gesehen. Gemerkt wird auf dem Gerät und in der Datenbank (überlebt Browser- und Gerätewechsel).
type Seen = Record<string, number>;
const seenKey = (g: string, p: string) => `nosta:badges:${g}:${p}`;
const mergeSeen = (...xs: (Seen | null | undefined)[]) => {
  const out: Seen = {};
  for (const x of xs) for (const [k, v] of Object.entries(x ?? {})) out[k] = Math.max(out[k] ?? 0, Number(v) || 0);
  return out;
};
export function NewBadgePopup({ group, all, todayIso, player }: { group: Group; all: PlayerResult[] | null | 'loading'; todayIso: string; player: Player | null }) {
  const badges = useGroupBadges(group, all, todayIso);
  const [queue, setQueue] = useState<(Earned & { before: number })[]>([]);
  const marked = useRef<Record<string, Seen>>({}); // in dieser Sitzung schon gezeigt
  const mine = player ? badges[player] ?? [] : [];
  const sig = mine.map((b) => `${b.id}:${b.count}`).join(',');
  useEffect(() => {
    if (!player || !Array.isArray(all) || !mine.length) return;
    let alive = true;
    const k = seenKey(group.id, player);
    Promise.all([
      AsyncStorage.getItem(k).then((raw) => (raw ? (JSON.parse(raw) as Seen) : {})).catch(() => ({} as Seen)),
      loadBadgesSeen(group.id),
    ]).then(([local, remote]) => {
      if (!alive) return;
      const seen = mergeSeen(local, remote, marked.current[k]);
      const fresh = mine.filter((b) => b.count > (seen[b.id] ?? 0));
      const now = mergeSeen(seen, Object.fromEntries(fresh.map((b) => [b.id, b.count])));
      marked.current[k] = now;
      // Sofort als gesehen speichern, damit nichts beim nächsten Öffnen nochmal kommt
      AsyncStorage.setItem(k, JSON.stringify(now)).catch(() => {});
      // Datenbank nachziehen, wenn ihr etwas fehlt (z. B. bisher nur auf diesem Gerät gemerkt)
      if (Object.entries(now).some(([id, n]) => (remote?.[id] ?? 0) < n)) markBadgesSeen(group.id, now);
      if (fresh.length) setQueue((q) => [...q, ...fresh.filter((b) => !q.some((x) => x.id === b.id)).map((b) => ({ ...b, before: seen[b.id] ?? 0 }))]);
    });
    return () => { alive = false; };
  }, [sig, player, group.id]);
  if (!player || !queue.length) return null;
  const b = queue[0];
  const def = badgeDef(b.id);
  const shame = def.kind === 'schande';
  const close = () => setQueue(queue.slice(1));
  return (
    <View style={s.overlay}>
      <View style={s.pop}>
        <Text style={s.kicker}>{b.before > 0 ? 'Schon wieder' : 'Neue Medaille'}</Text>
        <View style={{ alignItems: 'center', marginVertical: 16 }}>
          <View style={s.bigRing}><BadgeIcon id={b.id} size={140} /></View>
        </View>
        <Text style={s.popName}>{def.name}{b.count > 1 ? ` ×${b.count}` : ''}</Text>
        {def.line && <Text style={s.popLine}>{def.line}</Text>}
        <Text style={[s.small, { textAlign: 'center' }]}>{def.rule}</Text>
        {def.kind === 'ehre' && b.for?.length ? (
          <Text style={[s.small, { textAlign: 'center', color: C.ink }]}>Für {b.for.slice(b.before).map((x) => x.name).join(', ') || b.for[b.for.length - 1].name}</Text>
        ) : null}
        <Pressable onPress={close} style={s.btn}><Text style={s.btnTxt}>{shame ? 'Mit Würde tragen' : 'Stolz annehmen'}</Text></Pressable>
        {queue.length > 1 && <Text style={[s.small, { textAlign: 'center' }]}>Noch {queue.length - 1} weitere</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 18, marginBottom: 14 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink, marginBottom: 4 },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 6 },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { padding: 2, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  slotOn: { borderColor: C.ink },
  who: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  pill: { borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 5, paddingHorizontal: 12 },
  pillOn: { backgroundColor: C.ink },
  pillTxt: { fontSize: 14, fontWeight: '600', color: C.ink },
  info: { marginTop: 12, padding: 12, borderRadius: R.key, backgroundColor: 'rgba(21,21,21,0.05)' },
  infoName: { fontSize: 16, fontWeight: '600', color: C.ink },
  infoRule: { fontSize: 14, color: C.ink, marginTop: 2 },
  infoFor: { fontSize: 14, color: C.ink, marginTop: 6, lineHeight: 19 },
  wallTitle: { fontSize: 17, fontWeight: '600', color: C.ink, marginBottom: 4 },
  wallRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  wallName: { width: 70, fontSize: 15, fontWeight: '600', color: C.ink },
  wallBadges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  line: { borderTopWidth: 1, borderTopColor: C.line },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40, backgroundColor: 'rgba(21,21,21,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  pop: { backgroundColor: C.bg, borderRadius: 8, padding: 24, width: '100%', maxWidth: 340 },
  kicker: { fontSize: 12, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase', color: C.soft, textAlign: 'center' },
  bigRing: { padding: 6, borderRadius: 999, borderWidth: 3, borderColor: C.ink },
  popName: { fontSize: 28, fontWeight: '600', color: C.ink, textAlign: 'center' },
  popLine: { fontSize: 16, color: C.ink, textAlign: 'center', marginTop: 4 },
  btn: { backgroundColor: C.ink, borderRadius: R.ctl, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  btnTxt: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
