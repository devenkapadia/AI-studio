/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#101114',
        surface: '#191B20',
        surface2: '#20232A',
        line: '#2A2D35',
        ink: '#F5F3EE',
        mute: '#A3A5AD',
        yellow: '#F7D44A',
        red: '#F05B52',
        green: '#7BD6A2',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Archivo Variable"', 'Archivo', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
