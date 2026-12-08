// Intro-Animation beim Öffnen der App, höchstens einmal pro Tag (Berlin) und Gerät.
// Nur in der Web-Version; antippen überspringt.
import { createElement, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { inArtifact } from './backend';

const KEY = 'nosta:intro';

export function shouldShowIntro(dayIso: string) {
  if (Platform.OS !== 'web' || inArtifact()) return false;
  try { return window.localStorage.getItem(KEY) !== dayIso; } catch { return false; }
}

export default function Intro({ dayIso, onDone }: { dayIso: string; onDone: () => void }) {
  const [fading, setFading] = useState(false);
  const finish = () => {
    if (fading) return;
    try { window.localStorage.setItem(KEY, dayIso); } catch {}
    setFading(true);
    setTimeout(onDone, 450);
  };
  useEffect(() => { const t = setTimeout(finish, 20000); return () => clearTimeout(t); }, []); // Sicherheitsnetz

  return (
    <Pressable onPress={finish} style={[s.wrap, { opacity: fading ? 0 : 1 }]} accessibilityLabel="Intro überspringen">
      {createElement('video', {
        src: '/intro.mp4', poster: '/intro-poster.jpg', autoPlay: true, muted: true, playsInline: true, preload: 'auto',
        onEnded: finish, onError: finish,
        style: { width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#E6DECD', display: 'block' },
      })}
      <View style={s.skip}><Text style={s.skipTxt}>Tippen zum Überspringen</Text></View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: '#E6DECD', justifyContent: 'center', transitionProperty: 'opacity', transitionDuration: '450ms' } as object,
  skip: { position: 'absolute', bottom: 28, left: 0, right: 0, alignItems: 'center' },
  skipTxt: { color: 'rgba(21,21,21,0.45)', fontSize: 13, letterSpacing: 0.5 },
});
