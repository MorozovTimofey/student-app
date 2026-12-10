import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColorScheme } from "nativewind";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { Platform, View } from "react-native";

export type ThemePreference = "system" | "light" | "dark";
export type Scheme = "light" | "dark";

// Те же цвета, что в tailwind.config.js, — для мест, куда класс не передать
// (панель вкладок, индикатор обновления, анимации)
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

const STORAGE_KEY = "theme";

type ThemeState = {
  preference: ThemePreference; // что выбрал пользователь
  scheme: Scheme; // что реально показываем
  colors: Palette;
  setPreference: (value: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeState>({
  preference: "system",
  scheme: "light",
  colors: PALETTES.light,
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  // NativeWind сам следит за темой телефона и включает классы dark:
  const { colorScheme, setColorScheme } = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const scheme: Scheme = colorScheme === "dark" ? "dark" : "light";

  // Выбор пользователя хранится на телефоне
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === "light" || saved === "dark" || saved === "system") {
        setPreferenceState(saved);
        setColorScheme(saved);
      }
    });
  }, [setColorScheme]);

  // В браузере классы dark: срабатывают от класса "dark" на <html>
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", scheme === "dark");
    }
  }, [scheme]);

  function setPreference(value: ThemePreference) {
    setPreferenceState(value);
    setColorScheme(value);
    AsyncStorage.setItem(STORAGE_KEY, value);
  }

  return (
    <ThemeContext.Provider
      value={{ preference, scheme, colors: PALETTES[scheme], setPreference }}
    >
      <View style={{ flex: 1, backgroundColor: PALETTES[scheme].bg }}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
