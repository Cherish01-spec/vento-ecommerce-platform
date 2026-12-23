import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  const requested = useRef(theme);
  const reveal = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const changed = root.dataset.theme !== theme;
    if (changed) root.dataset.themeSwitching = '';
    root.dataset.theme = theme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme);
    try {
      localStorage.setItem('vento.theme', theme);
    } catch {
      // Keep the in-memory selection when browser storage is disabled.
    }
    if (!changed) return;

    // Let the complete palette paint once before restoring local hover/focus transitions.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => delete root.dataset.themeSwitching);
    });
    return () => {
      cancelAnimationFrame(frame);
      delete root.dataset.themeSwitching;
    };
  }, [theme]);

  function toggleTheme() {
    requested.current = requested.current === 'light' ? 'dark' : 'light';
    if (reveal.current || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Rapid taps take effect immediately, even before the first snapshot is ready.
      reveal.current?.skipTransition();
      setTheme(requested.current);
      return;
    }

    const root = document.documentElement;
    const transition = document.startViewTransition(() => {
      root.dataset.themeReveal = '';
      flushSync(() => setTheme(requested.current));
    });
    reveal.current = transition;
    // WebKit rejects ready when a second tap skips a pending snapshot.
    transition.ready.catch(() => {});
    transition.finished.finally(() => {
      reveal.current = null;
      delete root.dataset.themeReveal;
    });
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}
