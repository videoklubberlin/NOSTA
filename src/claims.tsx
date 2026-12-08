// Baukasten für die Behauptung nach jedem Tipp: Einleitung + Geburt + Lebensstatus, bunt gemischt.
// Ergänzen: einfach Zeilen in die Listen schreiben.
import type { ReactNode } from 'react';

const gen = (n: string) => (/[sßxz]$/.test(n) ? `${n}'` : `${n}s`);

// Einleitung, danach folgt ein Hauptsatz
const INTROS: ((p: string) => string)[] = [
  (p) => `${p} behauptet:`,
  (p) => `${p} ist sich sicher:`,
  (p) => `${p} legt sich fest:`,
  (p) => `${p} tippt:`,
  (p) => `${p} meint:`,
  (p) => `Laut ${p} gilt:`,
  (p) => `Nach ${gen(p)} Rechnung:`,
  (p) => `${p} schwört Stein und Bein:`,
  (p) => `${p} würde ein Bier drauf wetten:`,
  (p) => `${p} lehnt sich weit aus dem Fenster:`,
  (p) => `Ansage von ${p}:`,
  (p) => `${p} hat da so eine Ahnung:`,
  (p) => `Wenn es nach ${p} geht:`,
  (p) => `${p} weiß es ganz genau:`,
  (p) => `Expertenmeinung von ${p}:`,
  (p) => `${p} hat nachgerechnet:`,
  (p) => `${p} hat es im Urin:`,
  (p) => `${p} verkündet feierlich:`,
];

// Geburt. Die Person ist Subjekt, außer bei own: true (dann wird sie im Status-Teil nochmal genannt)
type Birth = { f: (N: ReactNode, Y: ReactNode) => ReactNode; own?: boolean };
const BIRTHS: Birth[] = [
  { f: (N, Y) => <>{N} wurde {Y} geboren</> },
  { f: (N, Y) => <>{N} kam {Y} zur Welt</> },
  { f: (N, Y) => <>{N} erblickte {Y} das Licht der Welt</> },
  { f: (N, Y) => <>{N} ist Jahrgang {Y}</> },
  { f: (N, Y) => <>{N} wurde {Y} in die Welt gesetzt</> },
  { f: (N, Y) => <>{N} ist ein Kind des Jahres {Y}</> },
  { f: (N, Y) => <>{N} wurde {Y} auf die Welt geworfen</> },
  { f: (N, Y) => <>{N} wurde {Y} vom Storch abgeliefert</> },
  { f: (N, Y) => <>{N} schlüpfte {Y} aus dem Ei</> },
  { f: (N, Y) => <>{N} hat {Y} zum ersten Mal geschrien</> },
  { f: (N, Y) => <>{N} wurde {Y} abgenabelt</> },
  { f: (N, Y) => <>{N} ist {Y} vom Band gelaufen</> },
  { f: (N, Y) => <>{N} wurde {Y} ausgepackt</> },
  { f: (N, Y) => <>{N} ist {Y} in die Windeln gestartet</> },
  { f: (N, Y) => <>{N} wurde {Y} unters Volk gebracht</> },
  { f: (N, Y) => <>Die Mutter von {N} hat {Y} gekalbt</>, own: true },
  { f: (N, Y) => <>Der Storch hat {N} {Y} abgeworfen</>, own: true },
  { f: (N, Y) => <>Die Hebamme hat {N} {Y} aus dem Ofen geholt</>, own: true },
];

const ALIVE = [
  'lebt noch',
  'weilt noch unter uns',
  'ist noch am Leben',
  'ist quicklebendig',
  'erfreut sich bester Gesundheit',
  'ist noch gut im Saft',
  'hat noch Puls',
  'atmet noch fröhlich vor sich hin',
  'ist nicht kaputtzukriegen',
  'hüpft noch munter herum',
  'ist noch voll dabei',
  'steht noch voll im Leben',
  'hat den Löffel noch fest in der Hand',
  'ist noch lange nicht reif für die Kiste',
  'tanzt noch auf allen Hochzeiten',
];

const DEAD = [
  'ist bereits verstorben',
  'ist nicht mehr unter uns',
  'hat das Zeitliche gesegnet',
  'ist schon von uns gegangen',
  'weilt nicht mehr unter den Lebenden',
  'sieht die Radieschen von unten',
  'ist schon krepiert',
  'ging bereits über den Jordan',
  'hat den Löffel abgegeben',
  'hat ins Gras gebissen',
  'ist hopsgegangen',
  'spielt jetzt Harfe auf Wolke sieben',
  'liegt längst unter der Erde',
  'hat die Patschen gestellt',
  'hat sich ins Jenseits verabschiedet',
  'ist bereits abgekratzt',
  'hat den letzten Vorhang gesehen',
];

// Für den Spitzenreiter: höfische Anrede („Eure Geschätztheit“)
export const KING = 'Eure Geschätztheit';
const KING_INTROS: string[] = [
  'Eure Geschätztheit geruhen zu verkünden:',
  'Eure Geschätztheit belieben zu behaupten:',
  'Ein Erlass Eurer Geschätztheit:',
  'Aus dem Thronsaal verlautet:',
  'Eure Geschätztheit haben entschieden:',
  'Eure Geschätztheit lassen verkünden:',
  'Hört, hört! Eure Geschätztheit sprechen:',
  'Eure Geschätztheit diktieren dem Hofschreiber:',
  'Kraft ihrer Krone stellen Eure Geschätztheit fest:',
  'Eure Geschätztheit wissen es selbstverständlich besser:',
  'Von allerhöchster Stelle wird mitgeteilt:',
  'Der Hofstaat notiert die Weisheit Eurer Geschätztheit:',
  'Fanfaren! Eure Geschätztheit haben getippt:',
  'Ein königliches Dekret, gesiegelt mit rotem Wachs:',
  'Der Herold ruft über den Marktplatz:',
  'Eure Geschätztheit lassen huldvoll wissen:',
  'Vom Throne herab wird verkündet:',
  'Eure Geschätztheit geben dem gemeinen Volk bekannt:',
  'Unfehlbar wie immer stellen Eure Geschätztheit fest:',
  'Nach reiflicher Beratung mit dem Hofnarren verkünden Eure Geschätztheit:',
  'Eure Geschätztheit unterbrechen kurz das Bankett und verkünden:',
  'Laut Protokoll des Hofes gilt fortan:',
  'Eure Majestät verkündet:',
  'Eure Geschätztheit verkündet:',
];
// Lebensstatus in höfischen Worten (nur für den Spitzenreiter)
const KING_ALIVE = [
  'weilt noch huldvoll unter den Lebenden',
  'wird weiterhin bei Hofe erwartet',
  'hat noch eine Einladung zum nächsten Bankett',
  'steht noch auf der Gästeliste des Königshauses',
  'ist laut Hofarzt kerngesund',
  'darf weiterhin vor dem Throne erscheinen',
  'atmet noch mit allerhöchster Erlaubnis',
  'erfreut sich der Gnade des Lebens',
  'wurde vom Hofe noch nicht abberufen',
  'zahlt noch fleißig den Zehnten',
  'tanzt noch auf den Bällen des Reiches',
  'ist noch im Besitz aller Titel und Ländereien',
  'genießt noch das Wohlwollen der Krone',
  'trinkt noch vom Wein des Königs',
  'reitet noch durch die Lande',
  'steht noch in der Gunst des Schicksals',
  'wurde noch nicht in die Ahnengalerie gehängt',
  'lebt, solange Eure Geschätztheit es dulden',
  'hat den Ritterschlag des Lebens noch',
  'sitzt noch mit am Tisch der Lebenden',
];
const KING_DEAD = [
  'ruht bereits in der Familiengruft',
  'hängt längst in der Ahnengalerie',
  'wurde mit allen Ehren beigesetzt',
  'hat das irdische Reich verlassen',
  'tafelt nun im himmlischen Festsaal',
  'wurde vom Hofe für immer abberufen',
  'ist mit Trompeten und Trauerflor verabschiedet worden',
  'hat Krone, Zepter und Leben abgegeben',
  'liegt unter Marmor und Wappen',
  'hat seine letzte Audienz längst hinter sich',
  'wurde aus der Gästeliste des Lebens gestrichen',
  'residiert nun im Mausoleum',
  'hat das Zeitliche mit Hofzeremoniell gesegnet',
  'ist zu den Vorfahren heimgekehrt',
  'hat den letzten Thronsaal betreten',
  'wird nur noch in Chroniken erwähnt',
  'hat sein Lehen an den Tod verloren',
  'wurde vom Sensenmann zur Audienz gebeten',
  'empfängt keine Gäste mehr',
  'ist nur noch Stoff für die Hofbarden',
];
const KING_WHODIS: string[] = [
  'Eure Geschätztheit haben allerdings keinen blassen Schimmer, wer das ist.',
  'Selbst Eure Geschätztheit kennen diese Person nicht. Skandal bei Hofe.',
  'Eure Geschätztheit geruhen, diese Person nicht zu kennen.',
  'Der Hofstaat hat versäumt, Eure Geschätztheit über diese Person zu unterrichten.',
  'Eure Geschätztheit verkehren nicht mit solchem Volk.',
  'Diese Person wurde Eurer Geschätztheit nie vorgestellt.',
  'Eure Geschätztheit halten das für einen Bauern aus dem Nachbardorf.',
  'Ein Name, der nie bis in den Thronsaal vorgedrungen ist.',
  'Der Hofmarschall wird für diese Wissenslücke ausgepeitscht.',
  'Eure Geschätztheit vermuten einen Stallburschen.',
  'Wer das ist, steht in keiner Chronik, die Eure Geschätztheit je gelesen haben.',
  'Eure Geschätztheit lassen den Namen vom Hofgelehrten nachschlagen.',
  'Diese Person ist offenbar nicht adelig genug für Eure Geschätztheit.',
  'Eure Geschätztheit rümpfen bei diesem Namen nur die Nase.',
  'Der Herold flüstert: Niemand bei Hofe kennt diese Person.',
  'Eure Geschätztheit befehlen, diese Person umgehend vorzuführen.',
  'Eure Geschätztheit haben wohl gerade beim Bankett gefehlt, als sie vorgestellt wurde.',
  'Eure Geschätztheit halten das für einen Hofnarren aus einem fremden Reich.',
  'Nicht einmal der Hofstaat weiß, wer das sein soll.',
  'Eure Geschätztheit tippen aus reiner Gnade, nicht aus Wissen.',
];

// Verschiedene Primzahl-Schritte, damit sich die drei Teile unabhängig mischen
export function claimText(p: string, N: ReactNode, Y: ReactNode, alive: boolean | null, seed: number, king = false): ReactNode {
  const intro = king ? KING_INTROS[(seed * 7) % KING_INTROS.length] : INTROS[(seed * 7) % INTROS.length](p);
  if (king) p = KING;
  const b = BIRTHS[(seed * 11 + 3) % BIRTHS.length];
  const birth = b.f(N, Y);
  if (alive == null) return <>{intro} {birth}. Ob noch am Leben, lässt {p} offen.</>;
  const list = king ? (alive ? KING_ALIVE : KING_DEAD) : alive ? ALIVE : DEAD;
  const status = list[(seed * 13 + 5) % list.length];
  return b.own ? <>{intro} {birth}, und {N} {status}.</> : <>{intro} {birth} und {status}.</>;
}

// Zusatz, wenn jemand "Who dis?" angekreuzt hat
const WHODIS: ((p: string) => string)[] = [
  (p) => `${p} ist aber zu doof, um zu wissen, wer das ist.`,
  (p) => `${p} hat aber keinen blassen Schimmer, wer das sein soll.`,
  (p) => `${p} hat allerdings nicht die leiseste Ahnung, wer das ist.`,
  (p) => `Wer das ist, weiß ${p} aber nicht mal ansatzweise.`,
  (p) => `${p} hat den Namen aber noch nie im Leben gehört.`,
  (p) => `${p} würde die Person aber nicht mal erkennen, wenn sie vor der Tür stünde.`,
  (p) => `${p} hat aber geraten wie ein Blinder beim Dartspielen.`,
  (p) => `${p} kennt die Person aber ungefähr so gut wie den Hausmeister vom Bundestag.`,
  (p) => `Ehrlich gesagt: ${p} hat keinen Plan, wer das ist.`,
  (p) => `${p} versteht bei dem Namen aber nur Bahnhof.`,
  (p) => `${p} tappt bei der Person aber völlig im Dunkeln.`,
  (p) => `${p} hat aber nur ins Blaue geschossen.`,
  (p) => `${p} hat bei dem Namen aber erst mal an eine Zahnpasta gedacht.`,
  (p) => `${p} müsste die Person aber erst googeln.`,
  (p) => `${p} hält das aber für einen ausgedachten Namen.`,
  (p) => `${p} hat davon aber so viel Ahnung wie eine Kuh vom Sonntag.`,
  (p) => `${p} kennt die Person aber nur vom Hörensagen, und zwar von gerade eben.`,
  (p) => `${p} zuckt bei dem Namen aber nur mit den Schultern.`,
  (p) => `${p} hat aber keinen Schimmer, nicht mal einen ganz kleinen.`,
  (p) => `${p} gibt aber offen zu: Who dis?`,
  (p) => `${p} hat bei dem Namen aber nur ein großes Fragezeichen im Gesicht.`,
  (p) => `${p} könnte die Person aber nicht mal aus einer Reihe von zwei Leuten rauspicken.`,
  (p) => `${p} hat aber nach Gefühl getippt, und das Gefühl war leer.`,
  (p) => `${p} hält die Person aber für jemanden aus dem Dschungelcamp, ganz sicher ist das nicht.`,
];

export function whoDisText(p: string, seed: number, king = false): string {
  if (king) return KING_WHODIS[(seed * 17 + 2) % KING_WHODIS.length];
  return WHODIS[(seed * 17 + 2) % WHODIS.length](p);
}

// ---------- Keine Wiederholungen: pro Spieler zuerst die noch nie gezeigten Sprüche ----------
// Welche Sprüche gezeigt wurden, steht im Tipp (guess.lines) und damit in der Datenbank.
export type Lines = { k?: 1; i: number; b: number; s?: number; w?: number };
export type Usage = Record<string, number[]>;
type GuessLike = { lines?: Lines; alive: boolean | null; whoDis?: boolean };

const cat = {
  intro: (k: boolean) => (k ? 'kintro' : 'intro'),
  status: (k: boolean, alive: boolean) => (k ? (alive ? 'kalive' : 'kdead') : alive ? 'alive' : 'dead'),
  whodis: (k: boolean) => (k ? 'kwhodis' : 'whodis'),
};
const SIZE: Record<string, number> = {
  intro: INTROS.length, kintro: KING_INTROS.length, birth: BIRTHS.length,
  alive: ALIVE.length, dead: DEAD.length, kalive: KING_ALIVE.length, kdead: KING_DEAD.length,
  whodis: WHODIS.length, kwhodis: KING_WHODIS.length,
};

const bump = (u: Usage, c: string, i: number | undefined) => {
  if (i == null || !(c in SIZE)) return;
  if (!u[c]) u[c] = Array(SIZE[c]).fill(0);
  if (i >= 0 && i < SIZE[c]) u[c][i]++;
};
export function usageFrom(guesses: GuessLike[]): Usage {
  const u: Usage = {};
  for (const g of guesses) {
    const l = g?.lines;
    if (!l) continue;
    const k = !!l.k;
    bump(u, cat.intro(k), l.i);
    bump(u, 'birth', l.b);
    if (g.alive != null) bump(u, cat.status(k, g.alive), l.s);
    if (g.whoDis) bump(u, cat.whodis(k), l.w);
  }
  return u;
}
// am seltensten benutzter Spruch, bei Gleichstand per Zufallszahl
function least(u: Usage, c: string, seed: number): number {
  const counts = u[c] ?? Array(SIZE[c]).fill(0);
  const min = Math.min(...counts);
  const cand = counts.map((n, i) => (n === min ? i : -1)).filter((i) => i >= 0);
  return cand[Math.abs(seed) % cand.length];
}
export function pickLines(u: Usage, seed: number, king: boolean, alive: boolean | null, whoDis: boolean): Lines {
  const l: Lines = { i: least(u, cat.intro(king), seed * 7 + 1), b: least(u, 'birth', seed * 11 + 3) };
  if (king) l.k = 1;
  if (alive != null) l.s = least(u, cat.status(king, alive), seed * 13 + 5);
  if (whoDis) l.w = least(u, cat.whodis(king), seed * 17 + 2);
  return l;
}
export function claimFromLines(p: string, N: ReactNode, Y: ReactNode, alive: boolean | null, l: Lines): ReactNode {
  const king = !!l.k;
  const intro = king ? KING_INTROS[l.i % KING_INTROS.length] : INTROS[l.i % INTROS.length](p);
  if (king) p = KING;
  const b = BIRTHS[l.b % BIRTHS.length];
  const birth = b.f(N, Y);
  if (alive == null) return <>{intro} {birth}. Ob noch am Leben, lässt {p} offen.</>;
  const list = king ? (alive ? KING_ALIVE : KING_DEAD) : alive ? ALIVE : DEAD;
  const status = list[(l.s ?? 0) % list.length];
  return b.own ? <>{intro} {birth}, und {N} {status}.</> : <>{intro} {birth} und {status}.</>;
}
export function whoDisFromLines(p: string, l: Lines): string {
  return l.k ? KING_WHODIS[(l.w ?? 0) % KING_WHODIS.length] : WHODIS[(l.w ?? 0) % WHODIS.length](p);
}

// Für den Spruch-Zähler in der Redaktion: alle Sprüche als Text
const flat = (n: ReactNode): string => {
  if (n == null || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(flat).join('');
  const props = (n as { props?: { children?: ReactNode } }).props;
  return props ? flat(props.children) : '';
};
export const CATALOG: { key: string; label: string; texts: string[] }[] = [
  { key: 'intro', label: 'Einleitung', texts: INTROS.map((f) => f('X')) },
  { key: 'birth', label: 'Geburt', texts: BIRTHS.map((b) => flat(b.f('Promi', 'Jahr'))) },
  { key: 'alive', label: 'Lebt', texts: ALIVE },
  { key: 'dead', label: 'Tot', texts: DEAD },
  { key: 'whodis', label: 'Who dis', texts: WHODIS.map((f) => f('X')) },
  { key: 'kintro', label: 'Krone: Einleitung', texts: KING_INTROS },
  { key: 'kalive', label: 'Krone: Lebt', texts: KING_ALIVE },
  { key: 'kdead', label: 'Krone: Tot', texts: KING_DEAD },
  { key: 'kwhodis', label: 'Krone: Who dis', texts: KING_WHODIS },
];
