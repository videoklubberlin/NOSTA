import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  ageAtDeath, ageToday, berlinToday, birthdayEstimate, dayKey, fmtDate, Guess, hint, isoDay, Person, QUESTION_SECONDS, roundFor, score,
} from './src/game';
import { DayResult, loadDay, saveDay } from './src/storage';
import { canEdit, deleteMyResult, inArtifact, loadSelection, saveResult } from './src/backend';
import { useEditor } from './src/editor';
import Tiebreak from './src/Tiebreak';
import { autoPicksAsync } from './src/wikidata';
import { pickTrivia, triviaFor, triviaText } from './src/trivia';
import { Eternal, isRevealed, TipsBox, useAllResults } from './src/Social';
import { checkGroupPassword, checkPassword, Group, GroupId, GROUPS, groupsOf, loadGroup, loadPlayer, Player, saveGroup, savePlayer } from './src/players';
import Admin from './src/Admin';
import Candles from './src/Candles';
import Backdrop from './src/Backdrop';
import Intro, { shouldShowIntro } from './src/Intro';
import { verdict } from './src/verdicts';
import { C, ptsColor, R } from './src/theme';


const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

type Screen = 'loading' | 'login' | 'home' | 'question' | 'reveal' | 'summary' | 'admin';

// Eigener Link pro Gruppe: /lusane, /nitene, /mellon
const LINK_GROUPS: Record<string, GroupId> = { lusane: 'lusanero', lusanero: 'lusanero', nitene: 'nitene', mellon: 'mellon' };
const linkGroup = (): GroupId | null => {
  if (typeof window === 'undefined' || !window.location) return null;
  const seg = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  return LINK_GROUPS[seg] ?? null;
};
const wantsAdmin = () => typeof window !== 'undefined' && window.location?.hash === '#admin';

export default function App() {
  const [today] = useState(() => berlinToday());
  const day = isoDay(today);
  const [people, setPeople] = useState<Person[]>([]);
  const [screen, setScreen] = useState<Screen>('loading');
  const [result, setResult] = useState<DayResult>({ day, guesses: [], points: [], finished: false });
  const [editor, setEditor] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);
  const [gid, setGid] = useState<GroupId>('mellon');
  const group = GROUPS[gid];
  const [intro, setIntro] = useState(() => shouldShowIntro(isoDay(berlinToday())));
  const idx = result.guesses.length - 1;
  const allRes = useAllResults(gid);
  const ed = useEditor(player, gid, today, Array.isArray(allRes) ? allRes : null, editor);
  const allowed = ed.allowed;
  const canOpenAdmin = allowed === 'all' || allowed.length > 0;

  const loadRound = useCallback(async (goAdmin: boolean, who: Player | null, g?: GroupId) => {
    if (!who) { setScreen('login'); return; }
    const mine = groupsOf(who);
    const stored = g ?? (await loadGroup());
    const gg: GroupId = stored && mine.includes(stored) ? stored : mine[0] ?? 'mellon';
    setGid(gg);
    const [r, sel, auto] = await Promise.all([loadDay(day, who, gg), loadSelection(dayKey(today), isoDay(today), gg), autoPicksAsync(dayKey(today))]);
    if (r && r.guesses.length > 0) {
      // Wer schon angefangen hat, behält seine Runde. Neuladen während einer Frage zählt 0 Punkte.
      setPeople(r.people?.length ? r.people : roundFor(today, sel.selection, auto));
      setResult(r);
      setScreen(goAdmin ? 'admin' : r.finished ? 'summary' : 'home');
    } else {
      setPeople(roundFor(today, sel.selection, auto));
      setResult({ day, guesses: [], points: [], finished: false });
      setScreen(goAdmin ? 'admin' : 'home');
    }
  }, [day, today]);

  useEffect(() => {
    loadPlayer().then((who) => { setPlayer(who); loadRound(wantsAdmin(), who); });
    canEdit().then(setEditor);
  }, [loadRound]);

  const persist = useCallback((r: DayResult) => {
    setResult(r);
    if (!player) return;
    saveDay(r, player, gid);
    saveResult({
      day: r.day, player, group: gid, points: r.points, total: r.points.reduce((a, b) => a + b, 0), finished: r.finished,
      guesses: r.guesses, people: (r.people ?? []).map((x) => ({ id: x.id, name: x.name, birth: x.birth, death: x.death })),
    });
  }, [player, gid]);

  const login = (who: Player, pw: string, g: GroupId) => { saveGroup(g); savePlayer(who, pw); setPlayer(who); setScreen('loading'); loadRound(false, who, g); };
  const logout = () => { savePlayer(null); setPlayer(null); setScreen('login'); };

  const startQuestion = useCallback(() => {
    // Platzhalter speichern: Abbruch oder Neuladen zählt als „App verlassen“ → 0 Punkte.
    const placeholder: Guess = { age: null, alive: null, leftApp: true };
    const guesses = [...result.guesses, placeholder];
    persist({ ...result, people, guesses, points: [...result.points, 0], finished: guesses.length >= people.length });
    setScreen('question');
  }, [result, people.length, persist]);

  const answer = useCallback((g: Guess) => {
    const i = result.guesses.length - 1;
    const guesses = result.guesses.slice(); guesses[i] = g;
    const points = result.points.slice(); points[i] = score(people[i], g, today);
    persist({ ...result, guesses, points, finished: i === people.length - 1 });
    setScreen('reveal');
  }, [result, people, today, persist]);

  const next = () => {
    if (result.guesses.length >= people.length) setScreen('summary');
    else startQuestion();
  };

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <Backdrop />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.wrap}>
          {screen === 'loading' && <Text style={s.soft}>Lade …</Text>}
          {screen === 'login' && <Login onLogin={login} />}
                    {screen === 'home' && player && (
            <Home today={today} group={group} count={people.length} answered={result.guesses.length} onStart={startQuestion}
              player={player} onLogout={logout}
              onAdmin={canOpenAdmin ? () => setScreen('admin') : undefined}
              ties={ed.ties.map((t) => (
                <Tiebreak key={t.status.day} status={t.status} player={player!} group={gid} showDesc={!group.hideDesc} all={Array.isArray(allRes) ? allRes : null} onDone={ed.refresh} />
              ))}
              adminLabel={allowed === 'all' ? 'Redaktion: Geburtstagskinder auswählen' : `Du hast gewonnen! Stelle die Runde für ${allowed[0] && isoDay(allowed[0]) === day ? 'heute' : 'morgen'} zusammen`} />
          )}
          {screen === 'admin' && (
            <Admin today={today} group={gid} allowed={canOpenAdmin ? allowed : 'all'} onClose={() => { setScreen('loading'); loadRound(false, player, gid); }} />
          )}
          {screen === 'question' && people[idx] && (
            <Question key={idx} person={people[idx]} n={idx + 1} total={people.length} onAnswer={answer} showDesc={!group.hideDesc} />
          )}
          {screen === 'reveal' && people[idx] && (
            <Reveal person={people[idx]} guess={result.guesses[idx]} today={today} player={player ?? ''} index={idx} round={people}
              last={idx === people.length - 1} onNext={next} />
          )}
          {screen === 'summary' && (
            <Summary people={people} result={result} today={today} player={player} group={group}
              extra={<>
                {ed.ties.map((t) => (
                  <Tiebreak key={t.status.day} status={t.status} player={player!} group={gid} showDesc={!group.hideDesc} all={Array.isArray(allRes) ? allRes : null} onDone={ed.refresh} />
                ))}
                {canOpenAdmin && allowed !== 'all' && <Btn label={`Du hast gewonnen! Stelle die Runde für ${allowed[0] && isoDay(allowed[0]) === day ? 'heute' : 'morgen'} zusammen`} onPress={() => setScreen('admin')} />}
              </>}
              onReset={() => { if (player) Promise.all([saveDay({ day, guesses: [], points: [], finished: false }, player, gid), deleteMyResult(gid, day)]).then(() => { setScreen('loading'); loadRound(false, player, gid); }); }} />
          )}
        </View>
      </ScrollView>
      {intro && <Intro dayIso={day} onDone={() => setIntro(false)} />}
    </View>
  );
}

function HomeBoards({ today, player, group }: { today: Date; player: Player; group: Group }) {
  const all = useAllResults(group.id);
  const todayIso = isoDay(today);
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1, 12);
  const yIso = isoDay(y);
  const hasYesterday = Array.isArray(all) && all.some((r) => r.day === yIso);
  return (
    <View>
      <TipsBox day={todayIso} title="Die Tipps von heute" todayIso={todayIso} all={all} player={player} group={group} />
      {hasYesterday && <TipsBox day={yIso} title="Die Tipps von gestern" todayIso={todayIso} all={all} player={player} group={group} />}
      <Eternal all={all} todayIso={todayIso} player={player} group={group} />
    </View>
  );
}

function Logo({ claim = true }: { claim?: boolean }) {
  return (
    <View style={s.logoWrap}>
      <Text style={s.presents}>MELLON 2000 presents</Text>
      <View style={s.logo}>
        <Text style={s.logoText}>NOSTA</Text>
        <View style={s.candles}><Candles size={96} /></View>
      </View>
      {claim && <Text style={s.tagline}>Everybody ages. Nobody agrees.</Text>}
    </View>
  );
}

function Login({ onLogin }: { onLogin: (p: Player, pw: string, g: GroupId) => void }) {
  // Ohne Gruppen-Link: MELLON 2000. Die Testgruppen kommen nur über ihren eigenen Link rein und sehen keine anderen Gruppen.
  const fixed: GroupId = linkGroup() ?? 'mellon';
  const [g, setG] = useState<GroupId | null>(fixed);
  const [gateOk, setGateOk] = useState(fixed ? !GROUPS[fixed].gate : false);
  const [gatePw, setGatePw] = useState('');
  const [who, setWho] = useState<Player | null>(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const pick = (id: GroupId) => { setG(id); setWho(null); setPw(''); setErr(''); setGateOk(!GROUPS[id].gate); setGatePw(''); };
  const openGate = () => {
    if (g && checkGroupPassword(g, gatePw)) { setGateOk(true); setErr(''); } else setErr('Falsches Gruppen-Passwort.');
  };
  const submit = () => {
    if (!g) return;
    if (!who) return setErr('Wer bist du?');
    if (!checkPassword(who, pw)) return setErr('Falsches Passwort. Tipp: dein Alter, ausgeschrieben.');
    onLogin(who, pw, g);
  };
  return (
    <View>
      <Logo />
      <View style={s.card}>
        <Text style={s.h1}>{fixed ? GROUPS[fixed].name : 'Welche Gruppe?'}</Text>
        <View style={s.groupBar}>
          {(Object.keys(GROUPS) as GroupId[]).filter((id) => !fixed).map((id) => (
            <Pressable key={id} onPress={() => pick(id)} style={[s.groupBtn, s.groupBtnBig, g === id && s.groupBtnOn]}>
              <Text style={[s.groupTxt, g === id && { color: '#fff' }]}>{GROUPS[id].name}</Text>
            </Pressable>
          ))}
        </View>
        {g && !gateOk && (
          <>
            <Text style={s.ageLabelLeft}>Pedo mellon a minno.</Text>
            <TextInput value={gatePw} onChangeText={(t) => { setGatePw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
              placeholder="Passwort" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={openGate} />
            {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
            <Btn label="Weiter" onPress={openGate} disabled={!gatePw} />
          </>
        )}
        {g && gateOk && (
          <>
            <Text style={[s.h2, { marginTop: 18 }]}>Wer spielt?</Text>
            <View style={[s.status, { flexWrap: 'wrap' }]}>
              {GROUPS[g].members.map((p) => (
                <View key={p} style={s.loginCell}><Toggle label={p} active={who === p} color={C.ink} onPress={() => { setWho(p); setErr(''); }} /></View>
              ))}
            </View>
            <Text style={s.ageLabelLeft}>Passwort</Text>
            <TextInput value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
              placeholder="dein Alter in Worten" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={submit} />
            {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
            <Btn label="Anmelden" onPress={submit} disabled={!who || !pw} />
          </>
        )}
      </View>
    </View>
  );
}

function Home({ today, group, count, answered, onStart, onAdmin, adminLabel, ties, player, onLogout }: {
  today: Date; group: Group; count: number; answered: number; onStart: () => void; onAdmin?: () => void; adminLabel?: string; ties?: ReactNode; player: Player; onLogout: () => void;
}) {
  const total = birthdayEstimate(today);
  const dateText = `${WEEKDAYS[today.getDay()]}, ${today.getDate()}. ${MONTHS[today.getMonth()]}`;
  return (
    <View>
      <View style={s.userBar}>
        <Text style={s.userTxt}>Hallo {player}</Text>
        <Pressable onPress={onLogout}><Text style={s.userLink}>Abmelden</Text></Pressable>
      </View>
      <Logo />
      <View style={s.card}>
        <Text style={s.kicker}>{dateText} · Edition Deutschland · {group.name}</Text>
        <Text style={s.h1}>{`${total.toLocaleString('de-DE')} Menschen haben heute Geburtstag.`}</Text>
        <Text style={s.picked}>Für das Quiz {count === 1 ? 'wurde 1 Person' : `wurden ${count} Leute`} ausgewählt.</Text>
        <Text style={[s.small, { marginTop: 0, marginBottom: 6 }]}>Hochrechnung aus Weltbevölkerung und Geburtstagsverteilung.</Text>
        <Text style={s.body}>Wie alt werden sie heute, und leben sie noch? Du hast 15 Sekunden pro Person und nur einen Versuch.</Text>
        <View style={s.rules}>
          {[
            ['4', 'Alter exakt'], ['2', '1 Jahr daneben'], ['1', '2 bis 3 Jahre daneben'], ['0', 'sonst, oder falscher Lebensstatus'],
          ].map(([p, t]) => (
            <View key={p} style={s.ruleRow}>
              <View style={s.ruleDot}><Text style={s.rulePts}>{p}</Text></View>
              <Text style={s.ruleTxt}>{t}</Text>
            </View>
          ))}
        </View>
        <Text style={s.small}>Bei Verstorbenen zählt das Alter, das sie heute hätten. Wer die App während einer Frage verlässt, bekommt für diese Frage 0 Punkte.</Text>
        <Btn label={answered > 0 ? `Weiter mit Person ${answered + 1}` : 'Runde starten'} onPress={onStart} disabled={count === 0} />
        {count === 0 && <Text style={s.small}>Für heute sind noch keine Daten vorhanden.</Text>}
      </View>
      {ties}
      {onAdmin && adminLabel?.startsWith('Du hast') && <Btn label={adminLabel} onPress={onAdmin} />}
      <HomeBoards today={today} player={player} group={group} />
      {onAdmin && !adminLabel?.startsWith('Du hast') && (
        <Pressable onPress={onAdmin} style={s.whoDis}>
          <Text style={s.whoDisTxt}>{adminLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Question({ person, n, total, onAnswer, showDesc = true }: { person: Person; n: number; total: number; onAnswer: (g: Guess) => void; showDesc?: boolean }) {
  const [digits, setDigits] = useState('');
  const [alive, setAlive] = useState<boolean | null>(null);
  const [whoDis, setWhoDis] = useState(false);
  const [left, setLeft] = useState(QUESTION_SECONDS);
  const started = useRef(Date.now());
  const done = useRef(false);
  const state = useRef({ digits, alive, whoDis });
  state.current = { digits, alive, whoDis };

  const submit = useCallback((extra: Partial<Guess> = {}) => {
    if (done.current) return;
    done.current = true;
    const { digits: d, alive: a, whoDis: w } = state.current;
    onAnswer({ age: d ? Number(d) : null, alive: a, ...(w ? { whoDis: true } : {}), ...extra });
  }, [onAnswer]);

  useEffect(() => {
    const t = setInterval(() => {
      const rest = QUESTION_SECONDS - (Date.now() - started.current) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) submit({ timedOut: true });
    }, 100);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') submit({ leftApp: true });
    });
    return () => { clearInterval(t); sub.remove(); };
  }, [submit]);

  const press = (k: string) => {
    if (k === '⌫') setDigits((d) => d.slice(0, -1));
    else setDigits((d) => (d.length >= 3 ? d : (d + k).replace(/^0+(?=\d)/, '')));
  };
  const ready = digits !== '' && alive !== null;
  const pct = left / QUESTION_SECONDS;
  const h = showDesc ? hint(person.desc) : '';

  return (
    <View>
      <View style={s.qHead}>
        <Text style={s.kicker}>Person {n} von {total}</Text>
        <Text style={[s.timerNum, left < 5 && { color: C.flame }]}>{Math.ceil(left)}</Text>
      </View>
      <View style={s.timerTrack}>
        <View style={[s.timerFill, { width: `${pct * 100}%`, backgroundColor: left < 5 ? C.flame : C.ink }]} />
      </View>
      <View style={s.card}>
        <Text style={s.name}>{person.name}</Text>
        {!!h && <Text style={s.desc}>{h}</Text>}
        <Text style={s.ageLabel}>wird heute</Text>
        <Text style={[s.ageBig, !digits && { color: C.grey }]}>{digits || '?'}</Text>
        <View style={s.status}>
          <Toggle label="Lebt" active={alive === true} color={C.mint} onPress={() => setAlive(true)} />
          <Toggle label="Verstorben" active={alive === false} color={C.ink} onPress={() => setAlive(false)} />
        </View>
        <View style={s.pad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
            k ? (
              <Pressable key={i} onPress={() => press(k)} style={({ pressed }) => [s.key, pressed && s.keyDown]}
                accessibilityLabel={k === '⌫' ? 'Löschen' : k}>
                <Text style={s.keyTxt}>{k}</Text>
              </Pressable>
            ) : <View key={i} style={[s.key, { backgroundColor: 'transparent' }]} />,
          )}
        </View>
        <Pressable onPress={() => setWhoDis((v) => !v)} style={s.wdRow} accessibilityRole="checkbox" accessibilityState={{ checked: whoDis }}>
          <View style={[s.wdBox, whoDis && s.wdBoxOn]}>{whoDis && <Text style={s.wdMark}>✓</Text>}</View>
          <Text style={s.wdTxt}>Who dis? Ich weiß nicht, wer das ist</Text>
        </Pressable>
        <Btn label="Tipp abgeben" onPress={() => submit()} disabled={!ready} />
      </View>
    </View>
  );
}

function guessText(g?: Guess) {
  if (!g || g.leftApp) return '–';
  if (g.whoDis) return 'Who dis?';
  return `${g.age ?? '?'}, ${g.alive == null ? '?' : g.alive ? 'lebt' : 'verstorben'}`;
}

// Nach jeder Frage: nur die Behauptung (in wechselnden Worten), dazu ein Trivia vom Tag. Aufgelöst wird, wenn alle gespielt haben.
const gen = (n: string) => (/[sßxz]$/.test(n) ? `${n}'` : `${n}s`);
function claimText(p: string, N: ReactNode, Y: ReactNode, alive: boolean | null, v: number): ReactNode {
  if (alive == null) return <>{p} behauptet, dass {N} im Jahr {Y} geboren wurde. Ob noch am Leben: keine Angabe.</>;
  const live = [
    <>{p} behauptet, dass {N} im Jahr {Y} geboren wurde und noch am Leben ist.</>,
    <>Laut {p} kam {N} {Y} zur Welt und weilt noch unter uns.</>,
    <>{p} legt sich fest: {N}, Jahrgang {Y}, lebt.</>,
    <>{p} ist sich sicher: {N} wurde {Y} geboren und ist quicklebendig.</>,
    <>Nach {gen(p)} Rechnung ist {N} Jahrgang {Y} und noch am Leben.</>,
    <>{p} tippt: {N} erblickte {Y} das Licht der Welt und ist noch da.</>,
  ];
  const dead = [
    <>{p} behauptet, dass {N} im Jahr {Y} geboren wurde und bereits verstorben ist.</>,
    <>Laut {p} kam {N} {Y} zur Welt und ist inzwischen verstorben.</>,
    <>{p} legt sich fest: {N}, Jahrgang {Y}, ist nicht mehr unter uns.</>,
    <>{p} ist sich sicher: {N} wurde {Y} geboren und hat das Zeitliche gesegnet.</>,
    <>Nach {gen(p)} Rechnung ist {N} Jahrgang {Y} und bereits gestorben.</>,
    <>{p} tippt: {N} erblickte {Y} das Licht der Welt und ist schon von uns gegangen.</>,
  ];
  const list = alive ? live : dead;
  return list[v % list.length];
}

function Reveal({ person, guess, today, last, onNext, player, index, round }: {
  person: Person; guess: Guess; today: Date; last: boolean; onNext: () => void; player: string; index: number; round: Person[];
}) {
  const year = guess.age != null ? today.getFullYear() - guess.age : null;
  const [trivia, setTrivia] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    triviaFor(dayKey(today)).then((l) => {
      const t = pickTrivia(l, isoDay(today), index, round);
      if (alive && t) setTrivia(triviaText(t, today.getFullYear()));
    });
    return () => { alive = false; };
  }, [index]);
  const N = <Text style={s.claimStrong}>{person.name}</Text>;
  let text: ReactNode;
  if (guess.leftApp) text = <>{player} hat die App verlassen und gibt für {N} keinen Tipp ab.</>;
  else if (year == null) text = <>{player} hat bei {N} kein Alter eingegeben.</>;
  else text = claimText(player, N, <Text style={s.claimStrong}>{year}</Text>, guess.alive, index + today.getDate());
  return (
    <View>
      <View style={s.card}>
        <Text style={s.kicker}>Tipp gespeichert</Text>
        <Text style={s.claim}>{text}</Text>
        {guess.whoDis && <Text style={s.small}>Und gibt zu: Who dis? Keine Ahnung, wer das ist.</Text>}
        {guess.timedOut && <Text style={s.small}>Die Zeit war abgelaufen.</Text>}
        <Text style={s.small}>Ob das stimmt, siehst du, sobald alle gespielt haben.</Text>
        {!!trivia && (
          <View style={s.trivia}>
            <Text style={s.triviaKicker}>An diesem Tag</Text>
            <Text style={s.triviaTxt}>{trivia}</Text>
          </View>
        )}
        <Btn label={last ? 'Zur Übersicht' : 'Nächste Person'} onPress={onNext} />
      </View>
    </View>
  );
}

function Summary({ people, result, today, onReset, player, group, extra }: { people: Person[]; result: DayResult; today: Date; onReset: () => void; player: Player | null; group: Group; extra?: ReactNode }) {
  const total = result.points.reduce((a, b) => a + b, 0);
  const all = useAllResults(group.id);
  const todayIso = isoDay(today);
  const revealed = Array.isArray(all) && isRevealed(result.day, todayIso, all, group.members);
  const max = people.length * 4;
  const [copied, setCopied] = useState(false);
  const squares = result.points.map((p) => (p === 4 ? '🟩' : p === 2 ? '🟦' : p === 1 ? '🟨' : '⬛')).join('');
  const shareText = `NOSTA ${today.getDate()}.${today.getMonth() + 1}. · ${total}/${max}\n${squares}\nEverybody ages. Nobody agrees.`;
  const share = async () => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
      } else await Share.share({ message: shareText });
    } catch {}
  };
  const verdictText = verdict(total, max, `${result.day}:${player ?? ''}`);
  return (
    <View>
      <Logo />
      {revealed ? (
        <View style={s.card}>
          <Text style={s.kicker}>Dein Ergebnis heute</Text>
          <Text style={s.totalNum}>{total}<Text style={s.totalMax}> / {max}</Text></Text>
          <Text style={s.h2}>{verdictText}</Text>
          <Text style={s.squares}>{squares}</Text>
          <Btn label={copied ? 'Kopiert!' : 'Ergebnis teilen'} onPress={share} />
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.kicker}>Alle Tipps abgegeben</Text>
          <Text style={s.h2}>Jetzt heißt es warten.</Text>
          <Text style={s.body}>Ausgewertet wird, sobald alle aus {group.name} gespielt haben, spätestens um Mitternacht. Dann erscheinen die echten Zahlen und die Punkte.</Text>
        </View>
      )}
      {extra}
      <TipsBox day={result.day} title="Die Tipps von heute" todayIso={todayIso} all={all} player={player} group={group} />
      <Eternal all={all} todayIso={todayIso} player={player} group={group} />
      <Text style={[s.small, { textAlign: 'center' }]}>Morgen gibt es neue Geburtstagskinder.</Text>
      {/* Nur im Prototyp: erlaubt erneutes Testen. In der echten App gibt es einen Versuch pro Tag. */}
      {player === 'Robin' && (
        <Pressable onPress={onReset} style={s.whoDis}>
          <Text style={s.resetTxt}>Testmodus: Runde zurücksetzen (löscht dein heutiges Ergebnis)</Text>
        </Pressable>
      )}
    </View>
  );
}

function Btn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, disabled && s.btnOff, pressed && !disabled && { transform: [{ scale: 0.98 }] }]}>
      <Text style={s.btnTxt}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ label, active, color, onPress }: { label: string; active: boolean; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.toggle, active && { backgroundColor: color, borderColor: color }]}>
      <Text style={[s.toggleTxt, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, overflow: 'hidden' },
  scroll: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 40, paddingBottom: 40 },
  wrap: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  logoWrap: { alignItems: 'center', marginTop: 4, marginBottom: 18 },
  presents: { fontSize: 13, fontWeight: '500', color: C.ink, letterSpacing: 2, marginBottom: 4 },
  logo: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  logoText: { fontSize: 72, fontWeight: '700', color: C.ink, letterSpacing: 1, lineHeight: 76, marginBottom: 0 },
  candles: { marginLeft: 6 },
  picked: { fontSize: 18, color: C.flame, fontWeight: '500', marginTop: 6, marginBottom: 4 },
  tagline: { textAlign: 'center', color: C.ink, fontSize: 17, fontWeight: '400', marginTop: 6 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 20, marginBottom: 14, borderWidth: 0 },
  kicker: { color: C.soft, fontSize: 14, fontWeight: '500', marginBottom: 8 },
  h1: { fontSize: 30, fontWeight: '600', color: C.ink, lineHeight: 34, marginBottom: 10 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink, marginBottom: 8 },
  body: { fontSize: 16, color: C.ink, lineHeight: 23 },
  bodyStrong: { fontSize: 16, color: C.ink, fontWeight: '700' },
  soft: { fontSize: 16, color: C.soft },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 8 },
  rules: { marginVertical: 14, gap: 6 },
  ruleRow: { flexDirection: 'row', alignItems: 'center' },
  ruleDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rulePts: { fontWeight: '700', color: C.ink, fontSize: 15 },
  ruleTxt: { fontSize: 15, color: C.ink, flex: 1 },
  btn: { backgroundColor: C.ink, borderRadius: R.ctl, paddingVertical: 17, alignItems: 'center', marginTop: 18 },
  btnOff: { backgroundColor: C.grey },
  btnTxt: { color: C.bg, fontSize: 17, fontWeight: '600', letterSpacing: 0.3 },
  qHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 },
  timerNum: { fontSize: 30, fontWeight: '500', color: C.ink, fontVariant: ['tabular-nums'] },
  timerTrack: { height: 3, backgroundColor: C.line, overflow: 'hidden', marginBottom: 16 },
  timerFill: { height: 3 },
  name: { fontSize: 32, fontWeight: '600', color: C.ink, lineHeight: 36 },
  desc: { fontSize: 16, color: C.soft, marginTop: 6, lineHeight: 22 },
  ageLabel: { textAlign: 'center', color: C.soft, marginTop: 18, fontSize: 15 },
  ageBig: { textAlign: 'center', fontSize: 88, fontWeight: '300', color: C.ink, lineHeight: 96, fontVariant: ['tabular-nums'] },
  status: { flexDirection: 'row', gap: 10, marginTop: 6, marginBottom: 14 },
  loginCell: { width: '31%', flexDirection: 'row' },
  groupBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  groupBtn: { flexGrow: 1, flexBasis: '30%', paddingHorizontal: 6, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 9, alignItems: 'center' },
  groupBtnBig: { paddingVertical: 16, flexBasis: '100%' },
  userGroup: { fontWeight: '400', color: C.soft, letterSpacing: 1 },
  groupBtnOn: { backgroundColor: C.ink },
  groupTxt: { fontSize: 13, fontWeight: '600', letterSpacing: 2, color: C.ink },
  toggle: { flex: 1, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 12, alignItems: 'center' },
  toggleTxt: { fontSize: 16, fontWeight: '600', color: C.ink },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  key: { width: '31.5%', height: 56, borderRadius: R.key, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  keyDown: { backgroundColor: C.ink },
  keyTxt: { fontSize: 26, fontWeight: '400', color: C.ink },
  wdRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  wdBox: { width: 22, height: 22, borderWidth: 1.5, borderColor: C.ink, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  wdBoxOn: { backgroundColor: C.ink },
  wdMark: { color: '#fff', fontSize: 14, fontWeight: '700' },
  wdTxt: { fontSize: 15, color: C.ink },
  claim: { fontSize: 22, lineHeight: 31, color: C.ink, marginTop: 4 },
  claimStrong: { fontWeight: '600' },
  trivia: { marginTop: 18, paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: C.mint },
  triviaKicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: C.mint, marginBottom: 4 },
  triviaTxt: { fontSize: 15, lineHeight: 21, color: C.mint },
  whoDis: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  userBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  userTxt: { fontSize: 15, fontWeight: '600', color: C.ink },
  userLink: { fontSize: 14, color: C.soft, textDecorationLine: 'underline' },
  ageLabelLeft: { color: C.soft, fontSize: 14, marginTop: 4 },
  input: { borderBottomWidth: 1.5, borderColor: C.ink, paddingHorizontal: 2, paddingVertical: 12, fontSize: 20, color: C.ink, marginTop: 6 },
  rank: { width: 28, fontSize: 18, fontWeight: '600', color: C.flame },
  resetTxt: { color: C.soft, fontSize: 13, textDecorationLine: 'underline' },
  whoDisTxt: { color: C.ink, fontSize: 15, fontWeight: '500', textDecorationLine: 'underline' },
  pointsBadge: { alignSelf: 'center', alignItems: 'center', borderRadius: 999, width: 130, height: 130, justifyContent: 'center', marginBottom: 14 },
  pointsNum: { fontSize: 56, fontWeight: '500', color: '#fff', lineHeight: 60 },
  pointsLbl: { color: '#fff', fontWeight: '500', fontSize: 14 },
  fact: { fontSize: 44, fontWeight: '600', color: C.flame, marginTop: 14 },
  yourGuess: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  link: { color: C.berry, fontSize: 13, marginTop: 12, textDecorationLine: 'underline' },
  totalNum: { fontSize: 88, fontWeight: '300', color: C.ink, lineHeight: 96 },
  totalMax: { fontSize: 28, color: C.soft, fontWeight: '700' },
  squares: { fontSize: 20, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  rowName: { fontSize: 16, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 13, color: C.soft, marginTop: 2 },
  rowPts: { fontSize: 26, fontWeight: '500', minWidth: 40, textAlign: 'right', color: C.ink },
});
