import { BriefcaseIcon, HouseIcon, SettingsIcon, UsersIcon } from 'lucide-react';
import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppContext, useLoad } from '@/lib/app';
import { startTelegram, webApp } from '@/lib/telegram';
import type { Overview } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Home } from '@/screens/home';
import { People } from '@/screens/people';
import { Settings } from '@/screens/settings';
import { Work } from '@/screens/work';
import './index.css';

const TABS = [
  { id: 'home', name: 'Home', Icon: HouseIcon, screen: <Home /> },
  { id: 'people', name: 'People', Icon: UsersIcon, screen: <People /> },
  { id: 'work', name: 'Work', Icon: BriefcaseIcon, screen: <Work /> },
  { id: 'settings', name: 'Settings', Icon: SettingsIcon, screen: <Settings /> },
];

function App() {
  const [tab, setTab] = useState(TABS[0]);
  const [stack, setStack] = useState<{ id: number; screen: ReactNode; below: number }[]>([]);
  const [message, setMessage] = useState<{ text: string }>();
  const nextId = useRef(1);
  const scrollTo = useRef(0);
  const { timezone = 'UTC', premium = false } = useLoad<Overview>('overview').data ?? {};

  const back = useCallback(() => setStack((old) => {
    scrollTo.current = old.at(-1)?.below ?? 0;
    return old.slice(0, -1);
  }), []);
  const open = useCallback((screen: ReactNode) => {
    const entry = { id: nextId.current++, screen, below: window.scrollY };
    scrollTo.current = 0;
    setStack((old) => [...old, entry]);
  }, []);
  const say = useCallback((text: string) => setMessage({ text }), []);
  const app = useMemo(() => ({ open, back, say, timezone, premium }), [open, back, say, timezone, premium]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(undefined), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  const deep = stack.length > 0;
  useEffect(() => {
    if (!deep) {
      webApp?.BackButton.hide();
      return;
    }
    webApp?.BackButton.show();
    webApp?.BackButton.onClick(back);
    return () => { webApp?.BackButton.offClick(back); };
  }, [deep, back]);
  const top = stack.at(-1);
  useLayoutEffect(() => { window.scrollTo(0, scrollTo.current); }, [top?.id, tab]);

  return (
    <AppContext value={app}>
      <div key={top?.id ?? tab.id} className="min-h-dvh pb-20">{top?.screen ?? tab.screen}</div>
      <p role="status" className={cn('fixed inset-x-0 bottom-24 z-50 mx-auto w-fit max-w-[90%] rounded-lg bg-foreground px-4 py-2.5 text-[15px] text-background', !message && 'invisible')}>{message?.text}</p>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map((item) => (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                aria-current={item.id === tab.id ? 'page' : undefined}
                onClick={() => { scrollTo.current = 0; setTab(item); setStack([]); }}
                className="flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground focus-visible:-outline-offset-2 aria-[current]:font-semibold aria-[current]:text-link"
              >
                <item.Icon aria-hidden className="size-6" />
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </AppContext>
  );
}

startTelegram();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
