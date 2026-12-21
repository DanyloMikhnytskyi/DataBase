import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import common from './strings/common';
import profile from './strings/profile';
import discover from './strings/discover';
import order from './strings/order';

export type Lang = 'en' | 'pl';
export const LANGS: Lang[] = ['en', 'pl'];
const STORAGE_KEY = 'tgtg.lang';

const en = { ...common.en, ...profile.en, ...discover.en, ...order.en };
const pl = { ...common.pl, ...profile.pl, ...discover.pl, ...order.pl };
export type TKey = keyof typeof en;
export type TParams = Record<string, string | number>;
const dict: Record<Lang, Record<TKey, string>> = { en, pl };

/*
 * Де зберігається обрана мова.
 * Web: globalThis.localStorage (синхронно, переживає перезавантаження).
 * iOS/Android: лише в пам'яті, тож після перезапуску застосунку мова знову англійська.
 * Для збереження на пристрої потрібен @react-native-async-storage/async-storage,
 * який чекає на погодження студента (CLAUDE.md: нові залежності лише після погодження).
 */
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const ls: KV | undefined = (globalThis as { localStorage?: KV }).localStorage;
const storage = {
  get(): Lang | null {
    try {
      const v = ls?.getItem(STORAGE_KEY);
      return v === 'en' || v === 'pl' ? v : null;
    } catch {
      return null;
    }
  },
  set(l: Lang): void {
    try {
      ls?.setItem(STORAGE_KEY, l);
    } catch {
      /* лише пам'ять */
    }
  },
};

let currentLang: Lang = storage.get() ?? 'en';
export const getLang = (): Lang => currentLang;
export const hasKey = (k: string): k is TKey => k in dict.en;

const fill = (s: string, p?: TParams) =>
  p ? s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? String(p[k]) : m)) : s;

/** Працює і поза React (api.ts, контексти). */
export function translate(key: TKey, params?: TParams, lang: Lang = currentLang): string {
  return fill(dict[lang][key] ?? dict.en[key] ?? key, params);
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: TKey, params?: TParams) => string };
const LanguageContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // localStorage читається синхронно, тож стан одразу стартує зі збереженого значення
  const [lang, setLangState] = useState<Lang>(currentLang);
  const setLang = useCallback((l: Lang) => {
    currentLang = l;
    setLangState(l);
    storage.set(l);
  }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (k, p) => translate(k, p, lang) }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang(): Ctx {
  const c = useContext(LanguageContext);
  if (!c) throw new Error('useLang must be used inside LanguageProvider');
  return c;
}
export function useT(): Ctx['t'] {
  return useLang().t;
}
