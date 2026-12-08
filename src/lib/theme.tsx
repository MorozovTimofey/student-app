import AsyncStorage from "@react-native-async-storage/async-storage";
import { vars } from "nativewind";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { useColorScheme, View } from "react-native";

export type ThemePreference = "system" | "light" | "dark";
export type Scheme = "light" | "dark";

// Палитры. Одно место, где задаются все цвета приложения
export const PALETTES = {
  light: {
    bg: "#F4F3EF",
    card: "#FFFFFF",
    ink: "#15132B",
    muted: "#5E5B72",
    line: "#E6E4DD",
    primary: "#4B3BF0",
    primaryDark: "#2F22B8",
    primarySoft: "#ECEAFF",
    placeholder: "#8C899E",
  },
  dark: {
    bg: "#0F0E1A",
    card: "#1C1A2E",
    ink: "#F2F1F7",
    muted: "#A3A0B8",
    line: "#2E2B44",
    primary: "#7B6EF6",
    primaryDark: "#C9C3FF",
    primarySoft: "#2A2550",
    placeholder: "#6F6C85",
  },
} as const;

export type Palette = (typeof PALETTES)[Scheme];

// "#4B3BF0" → "75 59 240" — формат для rgb(var(--c-…) / alpha)
function toRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function toVars(p: Palette) {
  return vars({
    "--c-bg": toRgb(p.bg),
    "--c-card": toRgb(p.card),
    "--c-ink": toRgb(p.ink),
    "--c-muted": toRgb(p.muted),
    "--c-line": toRgb(p.line),
    "--c-primary": toRgb(p.primary),
    "--c-primary-dark": toRgb(p.primaryDark),
    "--c-primary-soft": toRgb(p.primarySoft),
  });
}

const THEME_VARS = { light: toVars(PALETTES.light), dark: toVars(PALETTES.dark) };
const STORAGE_KEY = "theme";

type ThemeState = {
  preference: ThemePreference; // что выбрал пользователь
  scheme: Scheme; // что реально показываем
  colors: Palette; // для мест, куда className не передать (вкладки, иконки вкладок)
  setPreference: (value: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeState>({
  preference: "system",
  scheme: "light",
  colors: PALETTES.light,
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme(); // тема телефона
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  // Выбор пользователя хранится на телефоне
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === "light" || saved === "dark" || saved === "system") {
        setPreferenceState(saved);
      }
    });
  }, []);

  function setPreference(value: ThemePreference) {
    setPreferenceState(value);
    AsyncStorage.setItem(STORAGE_KEY, value);
  }

  const scheme: Scheme =
    preference === "system" ? (system === "dark" ? "dark" : "light") : preference;

  return (
    <ThemeContext.Provider
      value={{ preference, scheme, colors: PALETTES[scheme], setPreference }}
    >
      {/* Переменные цветов действуют на всё, что внутри этого View */}
      <View style={{ ...THEME_VARS[scheme], flex: 1, backgroundColor: PALETTES[scheme].bg }}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
