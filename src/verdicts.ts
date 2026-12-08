// Sprüche für das Tagesergebnis (absolute Punkte). Pro Stufe zufällig, aber pro Tag und Spieler fest.
// Ab 20 Punkten und volle Punktzahl sind feste Easter Eggs.
const TIERS: { min: number; lines: string[] }[] = [
  { min: 20, lines: ['GOAT.'] },
  { min: 10, lines: [
    'Verdammt gut. Wie ein Prädikatsexamen.',
    'Zweistellig. Das schaffen die wenigsten.',
    'Ab hier wird es unheimlich. Kennst du die alle persönlich?',
    'Verdammt gut. Die anderen dürfen jetzt neidisch sein.',
  ] },
  { min: 6, lines: [
    'Solide.',
    'Solide geschätzt. Befriedigend mit Tendenz nach oben.',
    'Ordentlich. Damit kann man sich sehen lassen.',
    'Solide. Kein Glanz, aber auch keine Schande.',
  ] },
  { min: 3, lines: [
    'Mit dem falschen Fuß aufgestanden.',
    'Heute war nicht dein Tag. Morgen vielleicht.',
    'Ausbaufähig. Hast du heute schon Kaffee gehabt?',
    'Falscher Fuß, falsche Jahrgänge.',
  ] },
  { min: 2, lines: [
    'Naja, wenigstens bist du gut im Skat … Not.',
    'Zwei Punkte. Immerhin mehr als einer.',
    'Knapp an der Hall of Shame vorbei.',
  ] },
  { min: 0, lines: [
    'Geh Bier trinken.',
    'Geh Bier trinken. Morgen wird alles besser.',
    'Die Hall of Shame hat einen neuen Eintrag.',
    'Mutig geschätzt. Leider daneben.',
  ] },
];

export const FULL_SCORE = 'Host die Spezies olle os deiner Fotzn presst, des des, woast?';

export function verdict(total: number, max: number, seed: string): string {
  if (max > 0 && total >= max) return FULL_SCORE;
  const tier = TIERS.find((t) => total >= t.min) ?? TIERS[TIERS.length - 1];
  let h = 0;
  for (const ch of seed) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return tier.lines[h % tier.lines.length];
}
