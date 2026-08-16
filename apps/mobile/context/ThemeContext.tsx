import React, { createContext, useContext, useState, useEffect } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Theme = "light" | "dark" | "system";

interface ThemeColors {
  background: string;
  surface: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  primary: string;
  primaryLight: string;
  danger: string;
  dangerLight: string;
  warning: string;
  warningLight: string;
  info: string;
  infoLight: string;
}

const lightColors: ThemeColors = {
  background: "#F8FAFB",
  surface: "#FFFFFF",
  surfaceSecondary: "#F3F4F6",
  text: "#262626",
  textSecondary: "#737373",
  textTertiary: "#A3A3A3",
  border: "#E5E7EB",
  primary: "#0D9488",
  primaryLight: "#F0FDFA",
  danger: "#EF4444",
  dangerLight: "#FEE2E2",
  warning: "#F59E0B",
  warningLight: "#FEF3C7",
  info: "#3B82F6",
  infoLight: "#DBEAFE",
};

const darkColors: ThemeColors = {
  background: "#0F172A",
  surface: "#1E293B",
  surfaceSecondary: "#334155",
  text: "#F1F5F9",
  textSecondary: "#94A3B8",
  textTertiary: "#64748B",
  border: "#334155",
  primary: "#14B8A6",
  primaryLight: "#134E4A",
  danger: "#F87171",
  dangerLight: "#7F1D1D",
  warning: "#FBBF24",
  warningLight: "#78350F",
  info: "#60A5FA",
  infoLight: "#1E3A5F",
};

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  colors: ThemeColors;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "system",
  isDark: false,
  colors: lightColors,
  setTheme: () => {},
});

const THEME_STORAGE_KEY = "neuroshield_theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [theme, setThemeState] = useState<Theme>("system");
  const [storedTheme, setStoredTheme] = useState<Theme | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((value) => {
      if (value === "light" || value === "dark" || value === "system") {
        setStoredTheme(value);
        setThemeState(value);
      }
    });
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
    setStoredTheme(newTheme);
    AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
  }, []);

  const isDark =
    storedTheme === "dark" ||
    (storedTheme === null && systemColorScheme === "dark");

  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ theme, isDark, colors, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
