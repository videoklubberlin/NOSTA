// Abschiedssprüche nach dem Quiz: „Morgen geht es weiter“. Pro Tag ein Spruch, für alle gleich.
export const TOMORROW: string[] = [
  'Morgen geht es weiter. Wir freuen uns auf dich.',
  'Das war’s für heute. Morgen werden wieder alle ein Jahr älter, jedenfalls einige.',
  'Feierabend. Morgen haben wieder Leute Geburtstag, versprochen.',
  'Bis morgen. Bleib gesund, sonst landest du noch selbst im Quiz.',
  'Für heute ist Schluss. Die Geburtstagskinder von morgen üben schon das Kerzenauspusten.',
  'Morgen geht es weiter. Bis dahin: Niemandem das Alter verraten.',
  'Das Quiz schläft jetzt. Morgen ist es wieder ausgeruht und gemein.',
  'Morgen gibt es neue Promis. Die alten sind ab sofort ein Jahr älter.',
  'Schluss für heute. Geh raus, sprich mit echten Menschen und schätz ihr Alter. Heimlich.',
  'Bis morgen. Wir haben schon Kuchen für die nächsten Geburtstagskinder bestellt.',
  'Für heute bist du durch. Morgen wird wieder gezählt, gerechnet und geflucht.',
  'Morgen geht es weiter. Lies heute Abend ruhig noch ein paar Nachrufe. Zur Vorbereitung.',
  'Das war’s. Morgen um Mitternacht klopft die nächste Runde an.',
  'Feierabend für dein Schätzhirn. Morgen braucht es dich wieder.',
  'Bis morgen. Bitte nicht im Bett noch heimlich Wikipedia lesen.',
  'Heute ist durch. Morgen wird wieder jemand überraschend tot oder überraschend lebendig sein.',
  'Morgen geht es weiter. Die Konfettikanone wird gerade nachgeladen.',
  'Das Quiz ist leer gespielt. Morgen füllen wir nach.',
  'Für heute reicht’s. Morgen gibt es frische Jahrgänge.',
  'Bis morgen. Wir freuen uns, auch wenn du heute danebenlagst.',
  'Ende der Vorstellung. Morgen hebt sich der Vorhang für neue Geburtstagskinder.',
  'Morgen geht es weiter. Trink ein Glas auf alle, die heute Geburtstag haben.',
  'Das war’s für heute. Die Kerzen sind aus, morgen werden neue angezündet.',
  'Pause. Morgen wird wieder geschätzt, als gäbe es kein Morgen.',
  'Bis morgen. Wir halten dir einen Platz in der Rangliste warm.',
  'Für heute geschlossen. Morgen öffnen wir wieder pünktlich zum Älterwerden.',
  'Morgen geht es weiter. Bis dahin altert bitte niemand ohne Ankündigung.',
  'Schluss, aus, Feierabend. Morgen geht das Raten von vorne los.',
  'Bis morgen. Die Redaktion wühlt schon in den Geburtsurkunden.',
  'Das war’s. Wir freuen uns auf morgen, du hoffentlich auch.',
];

export function tomorrowLine(day: string) {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TOMORROW[h % TOMORROW.length];
}
