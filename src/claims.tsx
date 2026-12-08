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
];

// Verschiedene Primzahl-Schritte, damit sich die drei Teile unabhängig mischen
export function claimText(p: string, N: ReactNode, Y: ReactNode, alive: boolean | null, seed: number, king = false): ReactNode {
  const intro = king ? KING_INTROS[(seed * 7) % KING_INTROS.length] : INTROS[(seed * 7) % INTROS.length](p);
  if (king) p = KING;
  const b = BIRTHS[(seed * 11 + 3) % BIRTHS.length];
  const birth = b.f(N, Y);
  if (alive == null) return <>{intro} {birth}. Ob noch am Leben, lässt {p} offen.</>;
  const list = alive ? ALIVE : DEAD;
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
