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
  ties: { status: RoundStatus; forDate: Date }[]; // offene Stechen, an denen ich beteiligt bin
  refresh: () => void;
};

export function useEditor(player: Player | null, group: string, today: Date, all: PlayerResult[] | null, artifactEditor: boolean): EditorInfo {
  const [st, setSt] = useState<(RoundStatus | null)[]>([null, null]);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const iso = isoDay(today);

  useEffect(() => {
    if (!player || inArtifact() || group !== 'mellon') return;
    let alive = true;
    setSt([null, null]);
    const load = () => Promise.all([roundStatus(iso, group), roundStatus(isoDay(addDays(today, 1)), group)]).then((r) => { if (alive) setSt(r); });
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [player, group, iso, today, tick]);

  // Testgruppen spielen die MELLON-Auswahl: keine eigene Redaktion, kein Stechen
  if (!player || group !== 'mellon') return { allowed: [], ties: [], refresh };
  if (inArtifact()) return { allowed: artifactEditor && player === ADMIN && group === 'mellon' ? 'all' : [], ties: [], refresh };
  if (player === ADMIN) {
    return { allowed: 'all', ties: tiesFor(player, today, st), refresh };
  }
  const allowed: Date[] = [];
  [today, addDays(today, 1)].forEach((d, i) => {
    const s = st[i];
    const started = !!all?.some((r) => r.day === isoDay(d));
    if (s?.state === 'picker' && s.pickers?.includes(player) && !started) allowed.push(d);
  });
  return { allowed, ties: tiesFor(player, today, st), refresh };
}

function tiesFor(player: Player, today: Date, st: (RoundStatus | null)[]) {
  const out: { status: RoundStatus; forDate: Date }[] = [];
  st.forEach((s, i) => {
    if (s?.state === 'tie' && s.tied?.includes(player) && !s.guessed?.includes(player)) out.push({ status: s, forDate: addDays(today, i) });
  });
  return out;
}
