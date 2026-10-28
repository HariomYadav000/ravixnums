/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: "#0c0a09",
        foreground: "#f5e6d6",
        card: {
          DEFAULT: "rgba(18, 14, 12, 0.94)",
          foreground: "#f5e6d6",
        },
        border: "rgba(255, 146, 51, 0.24)",
        primary: {
          DEFAULT: "#f97316",
          foreground: "#000000",
          hover: "#ea580c",
        },
        secondary: {
          DEFAULT: "rgba(255, 255, 255, 0.07)",
          foreground: "#e5d5c5",
        },
        muted: {
          DEFAULT: "#1c1815",
          foreground: "#a89a8c",
        },
        destructive: {
          DEFAULT: "#ef4444",
          foreground: "#ffffff",
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        heading: ['Space Grotesk', 'sans-serif'],
        display: ['Space Grotesk', 'Outfit', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
