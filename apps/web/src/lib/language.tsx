import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import translations from "./translations.json";
export type Language = "pl" | "en";
const messages: Record<string, string> = translations;
export function translate(value: string, language: Language): string {
  if (language === "pl") return value;
  const key = value.replace(/\s+/g, " ").trim();
  if (messages[key]) return messages[key];
  return value
    .replace(
      /^Odczyt tekstu · strona (\d+) z (\d+)$/,
      "Extracting text · page $1 of $2",
    )
    .replace(
      /^Rozpoznawanie skanu · strona (\d+) \(może potrwać dłużej\)$/,
      "Recognizing scan · page $1 (may take longer)",
    )
    .replace(
      /^Dokument ma zbyt wiele stron. Limit: (\d+)\.$/,
      "The document has too many pages. Limit: $1.",
    )
    .replace(
      /^Strona (\d+): brak odczytanej treści. Wynik może nie uwzględniać istotnych informacji\.$/,
      "Page $1: no readable content. The result may be missing important information.",
    );
}
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (value: Language) => void;
}>({ language: "pl", setLanguage: () => {} });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem("pdf-insight-language") === "en"
        ? "en"
        : "pl";
    } catch {
      return "pl";
    }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    document.title =
      language === "pl"
        ? "PDF Insight — z dokumentu do konkretów"
        : "PDF Insight — from documents to insight";
    try {
      localStorage.setItem("pdf-insight-language", language);
    } catch {
      /* Language remains usable without storage. */
    }
  }, [language]);
  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  return {
    ...context,
    t: (value: string) => translate(value, context.language),
    locale: context.language === "pl" ? "pl-PL" : "en-GB",
  };
}
