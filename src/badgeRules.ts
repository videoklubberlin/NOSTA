// Medaillen (Achievements): werden nur aus aufgedeckten Runden berechnet, damit nichts vorab verraten wird.
// Keine neuen Daten nötig: alles steckt in den gespeicherten Tipps, Punkten und Personen.
import type { PlayerResult } from './backend';
import type { Group, Player } from './players';
import { shown } from './players';
import type { FameId } from './fame';

export type BadgeId =
  | 'punktlandung' | 'zweistellig' | 'douze' | 'hattrick' | 'hellseher' | 'bestatter' | 'thronraeuber' | 'dauerregent' | 'stammgast' | 'gekroent' | 'jahresgast' | 'kaiser'
  | 'nulpoints' | 'lebendig' | 'lazarus' | 'jahrhundert' | 'whodis' | 'fahnenflucht' | 'geteilt'
  | FameId | 'grabstein';

// ehre: Ehrenmedaillen für ein exakt getroffenes Alter bei einer bestimmten Promi-Sorte. Die Regel bleibt geheim.
export type BadgeDef = { id: BadgeId; name: string; rule: string; kind: 'goat' | 'ruhm' | 'schande' | 'ehre'; line?: string };

export const BADGES: BadgeDef[] = [
  { id: 'douze', kind: 'goat', name: 'Douze Points', rule: 'Die volle Punktzahl: jedes Alter exakt getroffen.', line: '„NOSTA, douze points!“' },
  { id: 'jahresgast', kind: 'goat', name: 'Ganzjahresgast', rule: 'Ein Jahr lang am Stück gespielt.', line: 'Ein ganzes Jahr NOSTA. Respekt.' },
  { id: 'kaiser', kind: 'goat', name: 'Kaiserkrone', rule: 'Die Krone einen Monat lang (30 Tage am Stück) getragen.', line: 'Aus dem König wird ein Kaiser.' },
  { id: 'punktlandung', kind: 'ruhm', name: 'Punktlandung', rule: 'Ein Alter exakt getroffen (4 Punkte).', line: 'Auf den Tag genau. Fast unheimlich.' },
  { id: 'zweistellig', kind: 'ruhm', name: 'Zweistellig', rule: 'Eine Runde mit 10 Punkten oder mehr.', line: 'Endlich zweistellig.' },
  { id: 'hattrick', kind: 'ruhm', name: 'Hattrick', rule: 'Dreimal exakt in einer einzigen Runde.', line: 'Drei Volltreffer an einem Tag.' },
  { id: 'hellseher', kind: 'ruhm', name: 'Hellseher', rule: 'Eine ganze Runde ohne einen einzigen 0-Punkte-Tipp.', line: 'Kein einziger Ausrutscher.' },
  { id: 'bestatter', kind: 'ruhm', name: 'Bestatter vom Dienst', rule: '50 Verstorbene richtig als tot getippt.', line: 'Fünfzig Verblichene, alle richtig erkannt.' },
  { id: 'gekroent', kind: 'ruhm', name: 'Gekrönt', rule: 'Die Krone geholt.', line: 'Eure Geschätztheit!' },
  { id: 'thronraeuber', kind: 'ruhm', name: 'Thronräuber', rule: 'Jemand anderem die Krone abgenommen.', line: 'Die Krone hat den Kopf gewechselt.' },
  { id: 'dauerregent', kind: 'ruhm', name: 'Dauerregent', rule: 'Die Krone 7 Tage am Stück getragen.', line: 'Eine Woche Herrschaft am Stück.' },
  { id: 'stammgast', kind: 'ruhm', name: 'Stammgast', rule: '30 Tage am Stück gespielt.', line: 'Dein Platz am Stammtisch ist reserviert.' },
  { id: 'nulpoints', kind: 'schande', name: 'Nul Points', rule: 'Eine komplette Runde mit 0 Punkten.', line: '„NOSTA, zéro points.“' },
  { id: 'lebendig', kind: 'schande', name: 'Lebendig begraben', rule: 'Fünfmal jemanden für tot gehalten, der noch lebt.', line: 'Fünf Lebende vorzeitig unter die Erde gebracht.' },
  { id: 'lazarus', kind: 'schande', name: 'Lazarus', rule: 'Jemanden für lebendig gehalten, der seit mehr als 20 Jahren tot ist.', line: 'Steh auf und wandle.' },
  { id: 'jahrhundert', kind: 'schande', name: 'Jahrhundertirrtum', rule: 'Bei einem Tipp um 30 Jahre oder mehr daneben.', line: 'Knapp eine Generation daneben.' },
  { id: 'whodis', kind: 'schande', name: 'Unbeschriebenes Blatt', rule: 'Fünfmal „Who dis?“ in einer Runde.', line: 'Kennst du überhaupt jemanden?' },
  { id: 'fahnenflucht', kind: 'schande', name: 'Fahnenflucht', rule: 'Die App mitten in einer Frage verlassen.', line: 'Einfach abgehauen.' },
  { id: 'geteilt', kind: 'schande', name: 'Geteiltes Leid', rule: 'Exakt denselben falschen Tipp abgegeben wie jemand anderes.', line: 'Gemeinsam daneben ist halb so schlimm.' },
  { id: 'oscar', kind: 'ehre', name: 'NOSTA-Oscar', rule: 'Alter eines Oscar-Gewinners exakt getroffen.', line: 'And the NOSTA goes to … dir.' },
  { id: 'grammy', kind: 'ehre', name: 'NOSTA-Grammy', rule: 'Alter eines Grammy-Gewinners exakt getroffen.', line: 'Musik in unseren Ohren.' },
  { id: 'emmy', kind: 'ehre', name: 'NOSTA-Emmy', rule: 'Alter eines Emmy-Gewinners exakt getroffen.', line: 'Fernsehreif.' },
  { id: 'fussball', kind: 'ehre', name: 'Goldener Fußball', rule: 'Alter eines Fußballers exakt getroffen.', line: 'Volley ins Kreuzeck.' },
  { id: 'meisterschale', kind: 'ehre', name: 'Meisterschale', rule: 'Alter eines deutschen Fußballmeisters exakt getroffen.', line: 'Die Schale ist das Ding.' },
  { id: 'wmpokal', kind: 'ehre', name: 'WM-Pokal', rule: 'Alter eines Fußballweltmeisters exakt getroffen.', line: 'Weltmeisterlich geschätzt.' },
  { id: 'verdienstkreuz', kind: 'ehre', name: 'Bundesverdienstkreuz', rule: 'Alter eines deutschen Politikers exakt getroffen.', line: 'Für besondere Verdienste um das Schätzwesen.' },
  { id: 'olympia', kind: 'ehre', name: 'Olympia-Gold', rule: 'Alter eines Olympiasiegers exakt getroffen.', line: 'Dabei sein ist nicht alles.' },
  { id: 'nobel', kind: 'ehre', name: 'NOSTA-Nobelpreis', rule: 'Alter eines Nobelpreisträgers exakt getroffen.', line: 'Für Verdienste um die Menschheit. Und ums Alter.' },
  { id: 'formel1', kind: 'ehre', name: 'Zielflagge', rule: 'Alter eines Formel-1-Fahrers exakt getroffen.', line: 'Pole Position.' },
  { id: 'uno', kind: 'ehre', name: 'UNO-Flagge', rule: 'Alter eines internationalen Politikers exakt getroffen.', line: 'Diplomatisch einwandfrei geschätzt.' },
  { id: 'grabstein', kind: 'ehre', name: 'Goldener Grabstein', rule: 'Alter eines Verstorbenen exakt getroffen.', line: 'Ruhe in Frieden. Auf den Tag genau.' },
  { id: 'royal', kind: 'ehre', name: 'Diadem', rule: 'Alter eines Royals exakt getroffen.', line: 'Hoheitlich geschätzt.' },
  { id: 'rocknroll', kind: 'ehre', name: 'Goldene Gitarre', rule: 'Alter eines Mitglieds der Rock and Roll Hall of Fame exakt getroffen.', line: 'Rock and Roll!' },
  { id: 'komik', kind: 'ehre', name: 'Rote Nase', rule: 'Alter eines Komikers exakt getroffen.', line: 'Wer zuletzt lacht …' },
];
export const badgeDef = (id: BadgeId) => BADGES.find((b) => b.id === id)!;

// Ein Eintrag pro Medaille, die jemand hat: wie oft und wann zuletzt verdient
// for: bei Ehrenmedaillen die Promis, deren Alter getroffen wurde (mit Tag)
export type Earned = { id: BadgeId; count: number; last: string; for?: { name: string; day: string }[] };

const ageOn = (birth: string, day: string) => parseInt(day, 10) - parseInt(birth, 10);
const year = (s: string) => parseInt(s, 10);
const nextDay = (d: string) => {
  const t = new Date(d + 'T12:00:00');
  t.setDate(t.getDate() + 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

// revealed: nur aufgedeckte Ergebnisse; crowns: Kronenträger nach jedem aufgedeckten Spieltag (aufsteigend)
export function computeBadges(group: Group, revealed: PlayerResult[], crowns: { day: string; kings: Player[] }[], from = '', fame: Record<string, FameId[]> = {}): Record<string, Earned[]> {
  const out: Record<string, Earned[]> = {};
  const players = shown(group);
  const add = (p: string, id: BadgeId, day: string, n = 1) => {
    if (n <= 0) return;
    const list = (out[p] ??= []);
    const e = list.find((x) => x.id === id);
    if (e) { e.count += n; if (day > e.last) e.last = day; } else list.push({ id, count: n, last: day });
  };
  // Schwellen-Medaillen (50 Tote, 5 Lebende, 30 Tage): Zähler über alle Runden, nach Tag sortiert
  const deadOk: Record<string, number> = {};
  const aliveDead: Record<string, number> = {};
  const rs = revealed.filter((r) => players.includes(r.player as Player)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

  for (const r of rs) {
    const p = r.player;
    const gs = r.guesses ?? [];
    const pts = r.points ?? [];
    const people = r.people ?? [];
    const exact = pts.filter((x) => Number(x) === 4).length;
    add(p, 'punktlandung', r.day, exact);
    if (exact >= 3) add(p, 'hattrick', r.day);
    if ((Number(r.total) || 0) >= 10) add(p, 'zweistellig', r.day);
    if (r.finished && pts.length > 0 && exact === pts.length) add(p, 'douze', r.day);
    if (r.finished && pts.length >= 10 && pts.every((x) => Number(x) > 0)) add(p, 'hellseher', r.day);
    if (r.finished && pts.length >= 10 && (Number(r.total) || 0) === 0) add(p, 'nulpoints', r.day);
    if (gs.filter((g) => g?.whoDis).length >= 5) add(p, 'whodis', r.day);
    add(p, 'fahnenflucht', r.day, gs.filter((g) => g?.leftApp).length);
    gs.forEach((g, i) => {
      const person = people[i];
      if (!g || !person || g.whoDis || g.leftApp) return;
      if (Number(pts[i]) === 4) {
        const honor = (id: BadgeId) => {
          add(p, id, r.day);
          const e = out[p].find((x) => x.id === id)!;
          (e.for ??= []).push({ name: person.name, day: r.day });
        };
        for (const f of fame[person.id] ?? []) honor(f);
        if (person.death) honor('grabstein');
      }
      const dead = !!person.death;
      if (dead && g.alive === false) {
        const before = deadOk[p] ?? 0;
        deadOk[p] = before + 1;
        if (Math.floor(deadOk[p] / 50) > Math.floor(before / 50)) add(p, 'bestatter', r.day);
      }
      if (!dead && g.alive === false) {
        const before = aliveDead[p] ?? 0;
        aliveDead[p] = before + 1;
        if (Math.floor(aliveDead[p] / 5) > Math.floor(before / 5)) add(p, 'lebendig', r.day);
      }
      if (dead && g.alive === true && year(r.day) - year(person.death) > 20) add(p, 'lazarus', r.day);
      if (g.age != null && Math.abs(g.age - ageOn(person.birth, r.day)) >= 30) add(p, 'jahrhundert', r.day);
    });
  }

  // Geteiltes Leid: gleicher falscher Tipp (Alter und Lebensstatus) bei derselben Person am selben Tag
  const byDay: Record<string, PlayerResult[]> = {};
  for (const r of rs) (byDay[r.day] ??= []).push(r);
  for (const [day, list] of Object.entries(byDay)) {
    for (const r of list) {
      const shared = (r.people ?? []).some((person, i) => {
        const g = r.guesses?.[i];
        if (!g || g.age == null || g.whoDis || g.leftApp || Number(r.points?.[i]) === 4) return false;
        return list.some((o) => {
          if (o.player === r.player) return false;
          const j = (o.people ?? []).findIndex((x) => x.id === person.id);
          const h = j >= 0 ? o.guesses?.[j] : undefined;
          return !!h && h.age === g.age && h.alive === g.alive && !h.whoDis && !h.leftApp;
        });
      });
      if (shared) add(r.player, 'geteilt', day);
    }
  }

  // Stammgast: 30 Kalendertage am Stück fertig gespielt
  for (const p of players) {
    const days = Array.from(new Set(rs.filter((r) => r.player === p && r.finished).map((r) => r.day))).sort();
    let run = 0, prev = '';
    for (const d of days) {
      run = prev && nextDay(prev) === d ? run + 1 : 1;
      prev = d;
      if (run % 30 === 0) add(p, 'stammgast', d);
    }
    // Ganzjahresgast: 360 Spieltage innerhalb von 365 Kalendertagen
    const t = days.map((d) => Date.parse(d + 'T12:00:00Z') / 86400000);
    for (let i = 0, j = 0; j < days.length; j++) {
      while (t[j] - t[i] > 364) i++;
      if (j - i + 1 >= 360) { add(p, 'jahresgast', days[j]); i = j + 1; }
    }
  }

  // Krone: Thronräuber (Krone von jemand anderem übernommen), Dauerregent (7 Spieltage am Stück)
  let prevKing: Player | null = null;
  let lastDayKing: Player | null = null; // Kronenträger am Vortag (null bei Gleichstand)
  const streak: Record<string, number> = {};
  for (const { day, kings } of crowns) {
    const k = kings[0] ?? null;
    if (day < from) { prevKing = k ?? prevKing; lastDayKing = k; continue; }
    if (k && k !== lastDayKing) add(k, 'gekroent', day);
    lastDayKing = k;
    if (k && prevKing && k !== prevKing) add(k, 'thronraeuber', day);
    for (const p of Object.keys(streak)) if (p !== k) streak[p] = 0;
    if (k) {
      streak[k] = (streak[k] ?? 0) + 1;
      if (streak[k] % 7 === 0) add(k, 'dauerregent', day);
      if (streak[k] % 30 === 0) add(k, 'kaiser', day);
      prevKing = k;
    }
  }

  // Reihenfolge wie in der Liste oben
  for (const p of Object.keys(out)) out[p].sort((a, b) => BADGES.findIndex((x) => x.id === a.id) - BADGES.findIndex((x) => x.id === b.id));
  return out;
}

// Die neuesten Medaillen zuerst (für die Rangliste)
export const newest = (list: Earned[] = [], n = 3) => [...list].sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0)).slice(0, n);
