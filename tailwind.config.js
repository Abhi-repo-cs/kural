/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Noto Sans Tamil', 'system-ui', 'sans-serif'],
      },
      colors: {
        kural: {
          bg: '#050811',
          surface: '#0B1120',
          card: '#111827',
          border: '#334155',
          accent: '#FACC15',
          cyan: '#22D3EE',
          emerald: '#34D399',
        },
      },
    },
  },
  plugins: [],
};