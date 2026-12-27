/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    extend: {
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1.125rem" }],
        sm: ["0.875rem", { lineHeight: "1.375rem" }],
        base: ["0.9375rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.625rem" }],
        xl: ["1.25rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
        "4xl": ["2.25rem", { lineHeight: "2.625rem" }],
        "5xl": ["2.875rem", { lineHeight: "3.25rem" }],
      },
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"],
        display: ["Space Grotesk", "system-ui", "sans-serif"],
      },
      colors: {
        emeraldDeep: "#081510",
        emeraldCard: "#12271E",
        emeraldElevated: "#19352A",
        emeraldBorder: "#294239",
        limeAccent: "#B9F568",
        emeraldAccent: "#10B981",
        amberImpact: "#D9B878",
        inkPrimary: "#EDF4E9",
        inkMuted: "#8EA99A",
      },
    },
  },
  plugins: [],
};
