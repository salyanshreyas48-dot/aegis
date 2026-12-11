/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { getInitialThemeMode, type AppearanceSettings } from '../types/user';

export function useThemeAppearance(category: 'student' | 'senior') {
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => ({
    theme: getInitialThemeMode(),
    fontSize: 16,
    highContrast: false,
    reduceMotion: false,
  }));

  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  // Listen to OS color scheme changes for 'system' theme
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const darkMode =
    appearance.theme === 'dark' || (appearance.theme === 'system' && systemPrefersDark);

  // Apply theme, font size, high-contrast, and reduce-motion globally
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('aegis_theme_mode', appearance.theme);
    localStorage.setItem('aegis_theme', darkMode ? 'dark' : 'light');
  }, [darkMode, appearance.theme]);

  useEffect(() => {
    const isSenior = category === 'senior';
    if (isSenior) {
      document.documentElement.classList.add('senior-mode');
    } else {
      document.documentElement.classList.remove('senior-mode');
    }

    const effectiveFontSize =
      typeof appearance.fontSize === 'number' && !Number.isNaN(appearance.fontSize)
        ? Math.min(22, Math.max(14, appearance.fontSize))
        : isSenior
        ? 18
        : 16;
    document.documentElement.style.fontSize = `${effectiveFontSize}px`;

    if (appearance.highContrast) {
      document.documentElement.classList.add('high-contrast');
    } else {
      document.documentElement.classList.remove('high-contrast');
    }

    if (appearance.reduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [category, appearance.fontSize, appearance.highContrast, appearance.reduceMotion]);

  return {
    appearance,
    setAppearance,
    darkMode,
  };
}
