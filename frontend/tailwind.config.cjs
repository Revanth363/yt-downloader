/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0f172a",
        card: "#1e293b",
        border: "#334155",
        text: "#e5e7eb",
        muted: "#94a3b8",

        primary: "#6366f1",
        primaryHover: "#4f46e5",

        danger: "#ef4444",
        dangerHover: "#dc2626",
      },
      boxShadow: {
        "primary": "0 10px 30px -5px rgba(99, 102, 241, 0.4)",
      },
    },
  },
  plugins: [],
};