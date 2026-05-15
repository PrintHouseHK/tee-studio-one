import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { translations, type Language, type TranslationKey } from "./translations";

interface I18nContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  isZh: boolean;
}

const I18nContext = createContext<I18nContextType | null>(null);

function detectLanguage(): Language {
  if (typeof window === "undefined") return "en";
  // Check localStorage first
  const saved = localStorage.getItem("tee-studio-lang") as Language | null;
  if (saved && translations[saved]) return saved;
  // Detect from browser
  const browserLang = navigator.language || (navigator as any).userLanguage;
  if (browserLang?.startsWith("zh")) return "zh";
  return "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(detectLanguage());

  const setLang = useCallback((newLang: Language) => {
    setLangState(newLang);
    localStorage.setItem("tee-studio-lang", newLang);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const tr = translations[lang] || translations.en;
      let text = (tr[key] as string) || key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        });
      }
      return text;
    },
    [lang]
  );

  // Update html lang attribute
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t, isZh: lang === "zh" }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
