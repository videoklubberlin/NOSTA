// Spitzenreiter-Modus: wer die Krone trägt, wird überall höfisch angesprochen
import { createContext, useContext } from 'react';
export const KingCtx = createContext(false);
export const useKing = () => useContext(KingCtx);
// normal oder königlich, je nachdem wer schaut
export const useRoyal = () => { const k = useContext(KingCtx); return (normal: string, royal: string) => (k ? royal : normal); };
