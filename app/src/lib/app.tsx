import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { call } from './telegram';

interface App {
  /** Opens a screen on top of this one. */
  open(screen: ReactNode): void;
  back(): void;
  /** Shows a short message at the bottom, also read out by screen readers. */
  say(text: string): void;
  timezone: string;
  /** The owner has Telegram Premium, which Telegram asks for headings, lists, tables and more. */
  premium: boolean;
}
export const AppContext = createContext<App | null>(null);
export const useApp = () => useContext(AppContext)!;

// The last answers, so that going back shows a screen at once while it loads again.
const seen = new Map<string, unknown>();

/** Loads an endpoint when the screen opens. `reload` keeps the old data until the new data is there. */
export function useLoad<T>(name: string, input: object = {}) {
  const key = JSON.stringify(input);
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key, data: seen.get(name + key) as T | undefined });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const data = await call<T>(name, JSON.parse(key));
      seen.set(name + key, data);
      if (mine === latest.current) setState({ key, data });
    } catch (error) {
      if (mine === latest.current) setState((old) => ({ key, data: old.key === key ? old.data : undefined, error: (error as Error).message }));
    }
  }, [name, key]);
  useEffect(() => {
    void reload();
    return () => void latest.current++; // answers for a closed screen are dropped
  }, [reload]);
  return { ...state, reload, set: (data: T) => { latest.current++; seen.set(name + key, data); setState({ key, data }); } };
}

/** Runs one action at a time and keeps its error for the screen to show. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    setError(undefined);
    try {
      await work();
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export const useWhen = () => {
  const { timezone } = useApp();
  return (ts: number) => {
    const date = new Date(ts * 1000);
    const day = (d: Date) => d.toLocaleDateString('en-GB', { timeZone: timezone });
    const time = date.toLocaleTimeString('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });
    return day(date) === day(new Date()) ? time : `${date.toLocaleDateString('en-GB', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  };
};
export const ago = (ts: number) => {
  const minutes = Math.max(1, Math.round((Date.now() / 1000 - ts) / 60));
  return minutes < 60 ? `${minutes} min` : minutes < 2880 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} days`;
};
