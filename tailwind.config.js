/** @type {import('tailwindcss').Config} */

// Каждый цвет — в двух вариантах: обычный (светлая тема) и «-night» (тёмная).
// В экранах классы пишутся парой: "bg-card dark:bg-card-night".
// Какая тема включена, решает ThemeProvider (src/lib/theme.tsx) через NativeWind.
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        bg: "#F4F3EF",
        "bg-night": "#0F0E1A",
        card: "#FFFFFF",
        "card-night": "#1C1A2E",
        ink: "#15132B",
        "ink-night": "#F2F1F7",
        muted: "#5E5B72",
        "muted-night": "#A3A0B8",
        line: "#E6E4DD",
        "line-night": "#2E2B44",
        primary: "#4B3BF0",
        "primary-night": "#7B6EF6",
        "primary-dark": "#2F22B8",
        "primary-dark-night": "#C9C3FF",
        "primary-soft": "#ECEAFF",
        "primary-soft-night": "#2A2550",
        accent: "#D7F75B",
        "on-accent": "#15132B", // текст на салатовом — тёмный в обеих темах
      },
    },
  },
  plugins: [],
};
