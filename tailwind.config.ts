import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// Design tokens: SPEC §10.1
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", lg: "1.5rem" },
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: "var(--primary-600)",
          700: "var(--primary-700)",
          600: "var(--primary-600)",
          500: "var(--primary-500)",
          100: "var(--primary-100)",
        },
        accent: "var(--accent)",
        neutral: { 900: "var(--neutral-900)", 500: "var(--neutral-500)", 50: "var(--neutral-50)" },
        warning: "var(--warning)",
        danger: "var(--danger)",
        border: "var(--border)",
      },
      borderRadius: { sm: "8px", md: "8px", lg: "12px" },
      boxShadow: { card: "0 1px 2px rgb(20 83 45 / .06), 0 4px 16px rgb(20 83 45 / .06)" },
      // Mini-cart battery fill (FR-CRT-01).
      keyframes: { charge: { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } } },
      animation: { charge: "charge 0.9s ease-out" },
      fontFamily: {
        heading: ["var(--font-manrope)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [animate],
};
export default config;
