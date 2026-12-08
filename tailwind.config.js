/** @type {import('tailwindcss').Config} */

// Цвета берутся из CSS-переменных: их значения задаёт ThemeProvider
// (src/lib/theme.tsx) — свои для светлой и тёмной темы.
// <alpha-value> позволяет писать прозрачность: bg-primary/20
const themed = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: themed("primary"),
        "primary-dark": themed("primary-dark"),
        "primary-soft": themed("primary-soft"),
        accent: "#D7F75B",
        "on-accent": "#15132B", // текст на салатовом — тёмный в обеих темах
        bg: themed("bg"),
        card: themed("card"),
        ink: themed("ink"),
        muted: themed("muted"),
        line: themed("line"),
      },
    },
  },
  plugins: [],
};
