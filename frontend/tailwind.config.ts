import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0B0D0E",
        surface: "#121517",
        elevated: "#181C1F",
        line: "#23282B",
        ink: "#F5F7F8",
        muted: "#969FA6",
        volt: "#D2FF00",
        coral: "#FF5A1F",
        danger: "#FF3B30",
      },
      fontFamily: {
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
