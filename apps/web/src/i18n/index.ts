import { useCallback } from "react";
import { useUiStore, type AppLanguage } from "../stores/ui.store";
import { en } from "./en";
import { th, type TranslationKey } from "./th";

const DICTIONARIES: Record<AppLanguage, Record<TranslationKey, string>> = {
  th,
  en,
};

export function translate(
  lang: AppLanguage,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = DICTIONARIES[lang] ?? th;
  let text = dict[key] ?? th[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{{${k}}}`, String(v));
    }
  }
  return text;
}

export function useT() {
  const lang = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
    [lang]
  );

  const bi = useCallback(
    (thText: string, enText: string) => (lang === "th" ? thText : enText),
    [lang]
  );

  return { lang, setLanguage, t, bi };
}

export type { AppLanguage, TranslationKey };
