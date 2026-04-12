/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'primary':                   '#a83100',
        'primary-container':         '#ff784d',
        'background':                '#fff4f3',
        'surface':                   '#fff4f3',
        'surface-container-lowest':  '#ffffff',
        'surface-container-low':     '#ffedeb',
        'surface-container':         '#ffe1e0',
        'surface-container-high':    '#ffdad8',
        'surface-container-highest': '#ffd2d0',
        'on-surface':                '#4e2120',
        'on-surface-variant':        '#834c4b',
        'secondary':                 '#176a21',
        'secondary-container':       '#9df197',
        'secondary-fixed':           '#9df197',
        'outline':                   '#a26765',
        'outline-variant':           '#e09c99',
        'tertiary':                  '#833e9a',
        'tertiary-container':        '#e699fd',
        'error':                     '#b31b25',
        'error-container':           '#fb5151',
        'on-primary':                '#ffffff',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        body:    ['"Be Vietnam Pro"', 'sans-serif'],
      },
      keyframes: {
        'fade-up': {
          '0%':   { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pulse-ring': {
          '0%, 100%': { transform: 'scale(1)',    opacity: '1' },
          '50%':       { transform: 'scale(1.05)', opacity: '0.85' },
        },
      },
      animation: {
        'fade-up':    'fade-up 0.5s ease-out forwards',
        'fade-in':    'fade-in 0.4s ease-out forwards',
        'pulse-ring': 'pulse-ring 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
