# NOSTA – Everybody ages. Nobody agrees.

Tägliches Geburtstagsquiz: 10 bekannte Menschen, die heute Geburtstag haben. 15 Sekunden pro Person,
Alter und Lebensstatus schätzen. Eine App für iOS, Android und Web (Expo / React Native).

## Stand (Prototyp, Dezember 2026)

- Tagesrunde mit 10 Personen, Edition Deutschland (5 deutsch, 3 international, 2 historisch)
- Punkte: exakt 4, ±1 → 2, ±2–3 → 1, sonst 0. Falscher Lebensstatus → 0. Verstorbene: hypothetisches heutiges Alter
- 15-Sekunden-Timer, „Who dis?“-Knopf, App verlassen oder Neuladen während einer Frage → 0 Punkte
- Ein Versuch pro Tag (auf dem Gerät gespeichert), teilbares Ergebnis
- Daten: Wikidata (Geburts-/Sterbedatum, Staatsangehörigkeit, Sprachversionen, Follower) für 8.12.2026 bis 18.1.2027

## Projektaufbau

- `App.tsx` – alle Bildschirme (Start, Frage, Auflösung, Ergebnis)
- `src/game.ts` – Spielregeln, Altersberechnung, Tagesauswahl
- `src/storage.ts` – Tagesergebnis speichern
- `src/data/rounds.json` – vorberechnete Tagesrunden
- `scripts/build-rounds.mjs` – erzeugt `rounds.json` neu aus Wikidata (`node scripts/build-rounds.mjs 63`)

## Ausprobieren auf dem eigenen Handy

1. Node.js installieren (nodejs.org)
2. In diesem Ordner: `npm install` und dann `npx expo start`
3. Die App „Expo Go“ aus dem App Store / Play Store installieren und den QR-Code scannen

## Nächste Schritte

- Server (Supabase): tägliche Runde automatisch erzeugen, Zeitmessung und Auswertung serverseitig
- Konten, private Gruppen, Tages-/Monats-/Jahresranglisten, Hall of Shame
- Bessere Bekanntheitswerte mit Wikipedia-Aufrufzahlen, Edition „Global“
- Share-Cards als Bild, Geburtstagskarten
- App-Store-Builds mit EAS (braucht Apple-Developer-Konto, 99 $/Jahr, und Google-Play-Konto, 25 $ einmalig)
