/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    extend: {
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
