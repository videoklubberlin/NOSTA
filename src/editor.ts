// Wer darf die Runde zusammenstellen?
// Der Gewinner von Tag X stellt die Runde für Tag X+1 zusammen, solange dort noch niemand gespielt hat.
// Wer Tag X selbst ausgewählt hat, wird übersprungen. Gleichstand → Stechen. Robin (Admin) darf immer.
// Die Regeln prüft der Server (round_status, save_selection); hier wird nur angezeigt.
import { useCallback, useEffect, useState } from 'react';
import { inArtifact, PlayerResult, roundStatus, RoundStatus } from './backend';
import { isoDay } from './game';
import type { Player } from './players';

export const ADMIN: Player = 'Robin';
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export type EditorInfo = {
  allowed: Date[] | 'all';
  ties: { status: RoundStatus; forDate: Date }[]; // offene Stechen, an denen ich beteiligt bin (auch wenn ich schon getippt habe und auf die anderen warte)
  refresh: () => void;
  role: EditorRole | null; // warum (nicht) ich auswähle, für den Hinweistext
};

export type EditorRole = { kind: 'best' | 'second' | 'blocked' | 'override'; forToday: boolean };

// Wer war am Vortag vorn, und wurde jemand übersprungen, weil er schon die letzte Runde gewählt hat?
function rolesFor(player: Player, today: Date, st: (RoundStatus | null)[], all: PlayerResult[] | null): EditorRole | null {
  for (let i = 0; i < 2; i++) {
    const s = st[i];
    if (!s) continue;
    const d = addDays(today, i);
    if (s.override && s.pickers?.includes(player)) return { kind: 'override', forToday: i === 0 };
    if (all?.some((r) => r.day === isoDay(d))) continue; // schon gestartet
    const prev = isoDay(addDays(d, -1));
    const tot: Record<string, number> = {};
    (all ?? []).filter((r) => r.day === prev).forEach((r) => { tot[r.player] = r.total; });
    const max = Math.max(-1, ...Object.values(tot));
    const sk = s.skipped ?? null;
    const forToday = i === 0;
    if (sk === player && tot[player] === max && max > 0 && (s.state === 'picker' || s.state === 'tie')) return { kind: 'blocked', forToday };
    if (s.state === 'picker' && s.pickers?.includes(player)) {
      const second = !!sk && sk !== player && (tot[sk] ?? -1) > (tot[player] ?? -1);
      return { kind: second ? 'second' : 'best', forToday };
    }
  }
  return null;
}

export function useEditor(player: Player | null, group: string, today: Date, all: PlayerResult[] | null, artifactEditor: boolean): EditorInfo {
  const [st, setSt] = useState<(RoundStatus | null)[]>([null, null]);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const iso = isoDay(today);

  // Beim Wechsel von Spieler, Gruppe oder Tag alten Stand verwerfen. Beim bloßen Neuladen (refresh) nicht:
  // sonst verschwindet die Stechen-Karte kurz, wird neu aufgebaut und springt wieder auf „Stechen starten“.
  useEffect(() => { setSt([null, null]); }, [player, group, iso]);

  useEffect(() => {
    if (!player || inArtifact() || group !== 'mellon') return;
    let alive = true;
    const load = () => Promise.all([roundStatus(iso, group), roundStatus(isoDay(addDays(today, 1)), group)]).then((r) => { if (alive) setSt(r); });
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [player, group, iso, today, tick]);

  // Testgruppen spielen die MELLON-Auswahl: keine eigene Redaktion, kein Stechen
  if (!player || group !== 'mellon') return { allowed: [], ties: [], refresh, role: null };
  if (inArtifact()) return { allowed: artifactEditor && player === ADMIN && group === 'mellon' ? 'all' : [], ties: [], refresh, role: null };
  const role = rolesFor(player, today, st, all);
  // Robin (Admin) bekommt in der App keinen Sonderknopf mehr, er folgt denselben Regeln wie alle
  const allowed: Date[] = [];
  [today, addDays(today, 1)].forEach((d, i) => {
    const s = st[i];
    const started = !!all?.some((r) => r.day === isoDay(d));
    if (s?.state === 'picker' && s.pickers?.includes(player) && (!started || s.override)) allowed.push(d);
  });
  return { allowed, ties: tiesFor(player, today, st), refresh, role };
}

function tiesFor(player: Player, today: Date, st: (RoundStatus | null)[]) {
  const out: { status: RoundStatus; forDate: Date }[] = [];
  st.forEach((s, i) => {
    if (s?.state === 'tie' && s.tied?.includes(player)) out.push({ status: s, forDate: addDays(today, i) });
  });
  return out;
}
