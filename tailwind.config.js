/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#07070A",
        card: "rgba(14, 15, 22, 0.92)",
        border: "rgba(255, 252, 0, 0.22)",
        primary: "#FFFC00",
        "primary-hover": "#FFD700",
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        display: ['Outfit', 'Space Grotesk', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
