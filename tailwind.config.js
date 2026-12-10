/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Petrol teal: the ink of the ledger. Used for navigation, primary
        // actions and the balance panel.
        brand: {
          50: '#eef8f8',
          100: '#d5eeee',
          200: '#aedcde',
          300: '#7bc4c8',
          400: '#47a5ab',
          500: '#298991',
          600: '#1b6e77',
          700: '#175962',
          800: '#154951',
          900: '#123c43',
          950: '#07262c',
        },
        // Marigold: the highlighter. Reserved for the one thing to act on.
        accent: {
          100: '#fff1cc',
          300: '#ffd877',
          400: '#f9c349',
          500: '#f2a91c',
          600: '#d48a0b',
          700: '#a86808',
        },
        income: {
          DEFAULT: '#1f9d6b',
          soft: '#d3f1e3',
          dark: '#0f5f40',
        },
        expense: {
          DEFAULT: '#e2513f',
          soft: '#fde0db',
          dark: '#98281b',
        },
        // App surfaces (mapped through CSS variables for theming)
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-muted': 'rgb(var(--surface-muted) / <alpha-value>)',
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        content: 'rgb(var(--content) / <alpha-value>)',
        'content-muted': 'rgb(var(--content-muted) / <alpha-value>)',
      },
      spacing: {
        4.5: '1.125rem',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        sans: [
          '"Instrument Sans"',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(7 38 44 / 0.05)',
        'card-hover': '0 18px 40px -16px rgb(7 38 44 / 0.28)',
        fab: '0 10px 24px -8px rgb(168 104 8 / 0.65)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'scale-in': {
          '0%': { transform: 'scale(0.96)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.25s ease-out',
        'scale-in': 'scale-in 0.18s ease-out',
      },
    },
  },
  plugins: [],
};
