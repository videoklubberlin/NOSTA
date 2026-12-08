// Gestaltung: Bauhaus (Papier, Schwarz, Rot/Blau/Gelb, Geometrie) trifft weiche, körnige Farbverläufe.
export const C = {
  bg: '#ECE6DB', // Papier
  card: 'rgba(255,255,255,0.62)',
  ink: '#151515',
  soft: '#6E675E',
  line: 'rgba(21,21,21,0.12)',
  flame: '#D93A2B', // Bauhaus-Rot
  berry: '#151515',
  gold: '#E8A317', // Bauhaus-Gelb
  mint: '#2C4F9E', // Bauhaus-Blau
  grey: '#BDB5A9',
  green: '#2F7D4E',
};
// Punkte-Farbcode: Grün 4, Blau 2, Gelb 1, Schwarz 0
export const ptsColor = (p?: number | null) => (p === 4 ? C.green : p === 2 ? C.mint : p === 1 ? C.gold : C.ink);
export const R = { card: 6, ctl: 999, key: 4 };
