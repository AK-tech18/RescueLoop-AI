/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    extend: {
      fontSize: {
        xs: ["14px", "20px"],
        sm: ["16px", "24px"],
        base: ["17px", "26px"],
        lg: ["21px", "29px"],
        xl: ["24px", "32px"],
        "2xl": ["32px", "40px"],
        "3xl": ["36px", "44px"],
        "4xl": ["42px", "50px"],
        "5xl": ["50px", "58px"],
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
