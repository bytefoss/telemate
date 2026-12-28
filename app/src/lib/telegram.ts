/** The parts of Telegram's telegram-web-app.js this app uses. */
type CallError = Error & { type?: string; parameters?: { code?: string } };
interface WebApp {
  initData: string;
  colorScheme: 'light' | 'dark';
  ready(): void;
  expand(): void;
  onEvent(name: 'themeChanged', handler: () => void): void;
  BackButton: { show(): void; hide(): void; onClick(handler: () => void): void; offClick(handler: () => void): void };
  Serverless?: { call(name: string, input: object, done: (error: CallError | null, result: unknown) => void): void };
}
declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

export const webApp = window.Telegram?.WebApp;
export const inTelegram = Boolean(webApp?.initData);

/** Calls an endpoint in tgcloud/endpoints. Telegram adds the signed identity of the caller. */
export const call = <T>(name: string, input: object = {}) =>
  new Promise<T>((resolve, reject) => {
    try {
      webApp!.Serverless!.call(name, input, (error, result) => (error ? reject(error) : resolve(result as T)));
    } catch {
      reject(new Error('Open this app from your bot in an up-to-date Telegram.')); // thrown when there is no signed identity to send
    }
  });

export function startTelegram() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const paint = () => document.documentElement.classList.toggle('dark', inTelegram ? webApp?.colorScheme === 'dark' : dark.matches);
  paint();
  dark.addEventListener('change', paint);
  webApp?.onEvent('themeChanged', paint);
  webApp?.ready();
  webApp?.expand();
}
