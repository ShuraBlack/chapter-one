import { invoke } from "@tauri-apps/api/core";
import en from "./locales/en";
import de from "./locales/de";

export type Key = keyof typeof en;
type Language = { name: string; strings: Partial<Record<Key, string>> };

const BUILTIN: Record<string, Language> = { en: { name: "English", strings: en }, de: { name: "Deutsch", strings: de } };

export const i18n = $state({ languages: { ...BUILTIN } as Record<string, Language>, current: "en" });

/** Built-in languages plus user files from the languages folder (which may also override built-in texts). */
export async function loadLanguages() {
  const extra = await invoke<Record<string, Language>>("list_languages").catch(() => ({}));
  const all = { ...BUILTIN };
  for (const [code, lang] of Object.entries(extra)) {
    all[code] = { name: lang.name, strings: { ...BUILTIN[code]?.strings, ...lang.strings } };
  }
  i18n.languages = all;
}

export const systemLanguage = () => (navigator.language.toLowerCase().startsWith("de") ? "de" : "en");

export function setLanguage(setting: string) {
  i18n.current = setting !== "auto" && i18n.languages[setting] ? setting : systemLanguage();
  document.documentElement.lang = i18n.current;
}

/** Translated text; `{name}` placeholders are filled from `params`. Missing texts fall back to English. */
export function t(key: Key, params?: Record<string, string | number>) {
  const text = i18n.languages[i18n.current]?.strings[key] ?? en[key];
  return params ? text.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : text;
}

/** Backend errors arrive as codes where the frontend knows a translation. */
export const errorText = (e: unknown) => (String(e) === "NO_AUDIO" ? t("error.noAudio") : String(e));

export const template = () => ({ name: "My language", strings: en });
