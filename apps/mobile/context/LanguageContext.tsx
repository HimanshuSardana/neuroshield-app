import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type LanguageCtx = {
  isLoading: boolean;
  language: string;
  setLanguage: (lang: string) => Promise<void>;
};

const Ctx = createContext<LanguageCtx>({
  isLoading: true,
  language: "en-IN",
  setLanguage: async () => {},
});

const KEY_LANGUAGE = "neuroshield_language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [language, setLanguageState] = useState("en-IN");

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(KEY_LANGUAGE);
        if (saved) {
          setLanguageState(saved);
        }
      } catch {}
      setIsLoading(false);
    })();
  }, []);

  const setLanguage = async (lang: string) => {
    await AsyncStorage.setItem(KEY_LANGUAGE, lang);
    setLanguageState(lang);
  };

  return (
    <Ctx.Provider value={{ isLoading, language, setLanguage }}>
      {children}
    </Ctx.Provider>
  );
}

export const useLanguage = () => useContext(Ctx);
