/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#1A1A1A',
        surface: '#242424',
        elevated: '#2E2E2E',
        gold: '#F2A900',
        'gold-dim': '#B07C00',
        danger: '#B23A3A',
        divider: '#3A3A3A',
        moss: '#7DAA50',
        cream: '#F5F1E8',
        stone: '#A8A39A',
        pebble: '#6E6A63',
      },
      fontFamily: {
        disp: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
      },
      borderRadius: {
        none: '0',
        sm: '2px',
        DEFAULT: '3px',
        md: '3px',
        lg: '8px',
        full: '9999px',
      },
      maxWidth: {
        phone: '480px',
      },
    },
  },
  plugins: [],
}
